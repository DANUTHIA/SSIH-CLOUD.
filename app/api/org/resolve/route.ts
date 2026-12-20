import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type OrgResolution = {
  organization: {
    id: string;
  } | null;
  orgRole: string | null;
  role: string | null;
  accessStatus: string | null;
  isActive: boolean | null;
};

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

  const { data: authRow, error: authorizationError } = await supabase
    .from("user_authorizations")
    .select("organization_id, org_role, role, access_status, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (authorizationError) {
    console.error("Organization authorization lookup failed:", authorizationError.message);
    return NextResponse.json({ error: "Unable to resolve organization authorization." }, { status: 503 });
  }

  if (!authRow || !authRow.organization_id) {
    return NextResponse.json<OrgResolution>({
      organization: null,
      orgRole: null,
      role: authRow?.role ?? null,
      accessStatus: authRow?.access_status ?? null,
      isActive: authRow?.is_active ?? null,
    });
  }

  return NextResponse.json<OrgResolution>({
    organization: { id: authRow.organization_id },
    orgRole: authRow.org_role,
    role: authRow.role,
    accessStatus: authRow.access_status,
    isActive: authRow.is_active,
  });
}
