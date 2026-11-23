import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

/**
 * Validate API key and return the key info if valid
 * Returns null if invalid or expired
 */
export async function validateApiKey(key: string): Promise<{
  valid: boolean;
  keyInfo?: {
    id: string;
    organisation_id: string;
    scopes: string[];
    rate_limit_per_minute: number;
    rate_limit_per_day: number;
  } | null;
  error?: string;
}> {
  try {
    // Hash the provided key
    const crypto = await import("crypto");
    const hash = crypto.createHash("sha256").update(key).digest("hex");
    
    const { data: keyInfo, error } = await supabaseAdmin
      .from("api_keys")
      .select("id, organisation_id, scopes, rate_limit_per_minute, rate_limit_per_day, status, expires_at")
      .eq("key_hash", hash)
      .single();
    
    if (error || !keyInfo) {
      return { valid: false, error: "Invalid API key" };
    }
    
    if (keyInfo.status !== "active") {
      return { valid: false, error: "API key is not active" };
    }
    
    if (keyInfo.expires_at && new Date(keyInfo.expires_at) < new Date()) {
      return { valid: false, error: "API key has expired" };
    }
    
    // Update last used timestamp
    await supabaseAdmin
      .from("api_keys")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", keyInfo.id);
    
    return {
      valid: true,
      keyInfo: {
        id: keyInfo.id,
        organisation_id: keyInfo.organisation_id,
        scopes: keyInfo.scopes || [],
        rate_limit_per_minute: keyInfo.rate_limit_per_minute || 60,
        rate_limit_per_day: keyInfo.rate_limit_per_day || 10000,
      }
    };
  } catch (error) {
    console.error("API key validation error:", error);
    return { valid: false, error: "API key validation failed" };
  }
}

/**
 * Check if API key has required scope
 */
export function hasScope(keyInfo: { scopes: string[] }, requiredScope: string): boolean {
  return keyInfo.scopes.includes(requiredScope);
}

/**
 * Middleware to authenticate API requests
 * Usage: export const config = { runtime: 'edge' };
 * export default async function middleware(request) { ... }
 */
export async function apiKeyMiddleware(request: NextRequest, requiredScope?: string): Promise<NextResponse | { keyInfo: any }> {
  const authHeader = request.headers.get("authorization");
  
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      { error: "Missing or invalid Authorization header. Use: Bearer <api_key>" },
      { status: 401 }
    );
  }
  
  const apiKey = authHeader.slice(7); // Remove "Bearer "
  
  const validation = await validateApiKey(apiKey);
  
  if (!validation.valid) {
    return NextResponse.json(
      { error: validation.error || "Invalid API key" },
      { status: 401 }
    );
  }
  
  if (requiredScope && !hasScope(validation.keyInfo!, requiredScope)) {
    return NextResponse.json(
      { error: `Insufficient scope. Required: ${requiredScope}` },
      { status: 403 }
    );
  }
  
  // Check rate limiting
  const keyInfo = validation.keyInfo!;
  const now = new Date();
  const minuteAgo = new Date(now.getTime() - 60 * 1000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  // Check rate limits (would need to track usage in a separate table)
  // For now, we'll rely on the api_key_usage table
  
  return { keyInfo };
}

/**
 * Log API usage
 */
export async function logApiUsage(
  apiKeyId: string,
  endpoint: string,
  method: string,
  statusCode: number,
  responseTimeMs: number,
  request: NextRequest
): Promise<void> {
  try {
    await supabaseAdmin
      .from("api_key_usage")
      .insert({
        api_key_id: apiKeyId,
        endpoint,
        method,
        status_code: statusCode,
        response_time_ms: responseTimeMs,
        ip_address: request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown",
        user_agent: request.headers.get("user-agent") || "unknown",
      });
  } catch (error) {
    console.error("Failed to log API usage:", error);
  }
}