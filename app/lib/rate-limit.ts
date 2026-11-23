import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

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