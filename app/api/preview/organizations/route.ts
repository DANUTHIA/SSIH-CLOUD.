import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(req: NextRequest) {
  const accessToken = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  const { data: { user }, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Preview context validated server-side from the is_platform_admin authorization:
  // the client portal choice alone grants nothing.
  const { data: authRow, error: authRowError } = await supabase
    .from("user_authorizations")
    .select("is_platform_admin, access_status, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (authRowError) {
    return NextResponse.json({ error: "Unable to verify platform administrator." }, { status: 503 });
  }

  const isPlatformAdmin =
    Boolean(authRow?.is_platform_admin) && authRow?.access_status === "approved" && Boolean(authRow?.is_active);

  if (!isPlatformAdmin) {
    return NextResponse.json({ error: "Platform administrator access required." }, { status: 403 });
  }

  const { data: organizations, error: organizationsError } = await supabase
    .from("organizations")
    .select("id, canonical_name, organization_type")
    .order("canonical_name", { ascending: true });

  if (organizationsError) {
    return NextResponse.json({ error: "Unable to load organizations." }, { status: 503 });
  }

  return NextResponse.json({ organizations: organizations ?? [] });
}
