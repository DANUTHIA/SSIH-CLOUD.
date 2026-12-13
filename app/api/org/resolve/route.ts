import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type OrgResolution = {
  organization: {
    id: string;
    canonical_name: string;
    organization_type: string;
    verification_status: string;
  } | null;
  orgRole: string | null;
  role: string | null;
  accessStatus: string | null;
  isActive: boolean | null;
};

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader || "" } },
  });

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: authRow } = await supabase
    .from("user_authorizations")
    .select("organization_id, org_role, role, access_status, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!authRow || !authRow.organization_id) {
    return NextResponse.json<OrgResolution>({
      organization: null,
      orgRole: null,
      role: authRow?.role ?? null,
      accessStatus: authRow?.access_status ?? null,
      isActive: authRow?.is_active ?? null,
    });
  }

  const { data: organization } = await supabase
    .from("organizations")
    .select("id, canonical_name, organization_type, verification_status")
    .eq("id", authRow.organization_id)
    .maybeSingle();

  return NextResponse.json<OrgResolution>({
    organization: organization ?? null,
    orgRole: authRow.org_role,
    role: authRow.role,
    accessStatus: authRow.access_status,
    isActive: authRow.is_active,
  });
}
