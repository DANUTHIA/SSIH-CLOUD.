import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface OrgMember {
  user_id: string;
  org_role: string | null;
  account_category: string;
  is_active: boolean;
  created_at: string;
  display_name: string;
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: authRow, error: authRowError } = await supabase
      .from("user_authorizations")
      .select("organization_id, is_platform_admin")
      .eq("user_id", user.id)
      .maybeSingle();

    if (authRowError) {
      console.error("Organization resolution failed:", authRowError.message);
      return NextResponse.json({ error: "Unable to resolve organization." }, { status: 503 });
    }

    // Platform admin preview: read the preview organization from the ssih_preview cookie,
    // validated server-side against is_platform_admin.
    let orgId: string | null = null;
    if (authRow?.is_platform_admin === true) {
      const previewCookie = req.cookies.get("ssih_preview");
      if (previewCookie) {
        try {
          const parsed = JSON.parse(previewCookie.value) as { organizationId?: string | null };
          if (parsed.organizationId) {
            const { data: previewOrg, error: previewOrgError } = await supabase
              .from("organizations")
              .select("id")
              .eq("id", parsed.organizationId)
              .maybeSingle();
            if (!previewOrgError && previewOrg) {
              orgId = parsed.organizationId;
            }
          }
        } catch {
          // Ignore malformed preview cookie.
        }
      }
    }

    if (!orgId) {
      orgId = authRow?.organization_id ?? null;
      if (!orgId) {
        return NextResponse.json({ error: "Forbidden: no organization membership." }, { status: 403 });
      }
    }

    const { data: members, error } = await supabase
      .from("user_authorizations")
      .select("user_id, org_role, account_category, is_active, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    const rows = members ?? [];
    const displayNameByUserId = new Map<string, string>();
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceRoleKey && rows.length > 0) {
      const adminSupabase = createClient(supabaseUrl, serviceRoleKey);
      await Promise.all(rows.map(async (member) => {
        const { data: userData } = await adminSupabase.auth.admin.getUserById(member.user_id);
        const metadata = userData?.user?.user_metadata as Record<string, unknown> | undefined;
        const rawName = metadata?.full_name ?? metadata?.name;
        const displayName = typeof rawName === "string" && rawName.trim().length > 0 ? rawName.trim() : "Member";
        displayNameByUserId.set(member.user_id, displayName);
      }));
    }

    const membersWithDisplayName: OrgMember[] = rows.map((member) => ({
      ...member,
      display_name: displayNameByUserId.get(member.user_id) ?? "Member",
    }));

    return NextResponse.json({ members: membersWithDisplayName });
  } catch (error) {
    console.error("Org members error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}
