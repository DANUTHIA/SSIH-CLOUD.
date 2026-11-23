import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { AdminDatabase } from "./admin-database";
import { hasVerifiedEmail } from "./supabase";

type AuthenticatedUser = {
  id: string;
  email: string;
};

type AuthResult =
  | { user: AuthenticatedUser; supabase: SupabaseClient<AdminDatabase> }
  | { response: NextResponse };

export async function requireVerifiedUser(request: NextRequest): Promise<AuthResult> {
  const accessToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return { response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return { response: NextResponse.json({ error: "Supabase is not configured." }, { status: 503 }) };
  }

  const supabase = createClient<AdminDatabase>(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data: { user }, error } = await supabase.auth.getUser(accessToken);

  if (error || !user) {
    return { response: NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }) };
  }
  if (!hasVerifiedEmail(user)) {
    return { response: NextResponse.json({ error: "A verified email address is required." }, { status: 403 }) };
  }

  const email = user.email;
  if (!email) {
    return { response: NextResponse.json({ error: "A verified email address is required." }, { status: 403 }) };
  }

  return {
    user: { id: user.id, email },
    supabase,
  };
}
