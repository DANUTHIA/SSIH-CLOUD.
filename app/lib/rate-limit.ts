import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

/**
 * In-memory sliding-window rate limiter. Acceptable for a single server instance;
 * state is not shared across instances (multi-instance deployment needs Redis or
 * the Supabase-backed checkRateLimit below).
 */
type RateWindow = { limit: number; windowMs: number; stamps: number[] };
const inMemoryWindows = new Map<string, RateWindow>();

export function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "unknown"
  );
}

export function checkInMemoryRateLimit(
  identifier: string,
  options: { limit: number; windowMs: number },
): { allowed: boolean; remaining: number; retryAfter?: number } {
  const { limit, windowMs } = options;
  const now = Date.now();
  const entry = inMemoryWindows.get(identifier);
  const stamps = (entry?.stamps ?? []).filter((t) => now - t < windowMs);

  if (stamps.length >= limit) {
    const retryAfter = Math.ceil((Math.min(...stamps) + windowMs - now) / 1000);
    inMemoryWindows.set(identifier, { limit, windowMs, stamps });
    return { allowed: false, remaining: 0, retryAfter: Math.max(1, retryAfter) };
  }

  stamps.push(now);
  inMemoryWindows.set(identifier, { limit, windowMs, stamps });
  return { allowed: true, remaining: limit - stamps.length };
}

export function rateLimitResponse(retryAfter: number) {
  return new Response(JSON.stringify({ error: "Too many requests", retryAfter }), {
    status: 429,
    headers: { "Content-Type": "application/json", "Retry-After": String(retryAfter) },
  });
}

/**
 * Check if API key is within rate limits
 * Returns { allowed: boolean, remaining: { minute: number, day: number } }
 */
export async function checkRateLimit(apiKeyId: string, limits: { perMinute: number; perDay: number }): Promise<{
  allowed: boolean;
  remaining: { minute: number; day: number };
  retryAfter?: number;
}> {
  const now = new Date();
  const minuteAgo = new Date(now.getTime() - 60 * 1000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  // Count requests in the last minute
  const { count: minuteCount } = await supabaseAdmin
    .from("api_key_usage")
    .select("*", { count: "exact", head: true })
    .eq("api_key_id", apiKeyId)
    .gte("created_at", minuteAgo.toISOString());
  
  // Count requests in the last day
  const { count: dayCount } = await supabaseAdmin
    .from("api_key_usage")
    .select("*", { count: "exact", head: true })
    .eq("api_key_id", apiKeyId)
    .gte("created_at", dayAgo.toISOString());
  
  const minuteUsed = minuteCount ?? 0;
  const dayUsed = dayCount ?? 0;
  
  const minuteRemaining = Math.max(0, limits.perMinute - minuteUsed);
  const dayRemaining = Math.max(0, limits.perDay - dayUsed);
  
  if (minuteUsed >= limits.perMinute) {
    return {
      allowed: false,
      remaining: { minute: 0, day: dayRemaining },
      retryAfter: 60 // seconds until next minute
    };
  }
  
  if (dayUsed >= limits.perDay) {
    // Calculate seconds until next day
    const tomorrow = new Date(now);
    tomorrow.setHours(0, 0, 0, 0);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const retryAfter = Math.ceil((tomorrow.getTime() - now.getTime()) / 1000);
    
    return {
      allowed: false,
      remaining: { minute: minuteRemaining, day: 0 },
      retryAfter
    };
  }
  
  return {
    allowed: true,
    remaining: { minute: minuteRemaining, day: dayRemaining }
  };
}