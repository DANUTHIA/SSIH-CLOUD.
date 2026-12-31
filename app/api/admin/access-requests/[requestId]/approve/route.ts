import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> },
) {
  try {
    const { requestId } = await context.params;

    const authHeader = request.headers.get("authorization");
    const anonSupabase = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: authHeader || "" } },
    });

    // Authenticate user via bearer token
    const {
      data: { user },
      error: userError,
    } = await anonSupabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!supabaseServiceKey) {
      console.error("Missing SUPABASE_SERVICE_ROLE_KEY environment variable.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Load the access request with dataset info
    const { data: requestData, error: requestError } = await supabase
      .from("dataset_access_requests")
      .select("*, platform_datasets(owner_id, owner_organization, approval_mode)")
      .eq("id", requestId)
      .single();

    if (requestError || !requestData) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    // Verify requester is the dataset owner OR owner-organization admin/uploader
    const dataset = requestData.platform_datasets;
    if (dataset.owner_id !== user.id) {
      // Check if user is org admin/uploader for this dataset's organization
      const { data: userAuth } = await supabase
        .from("user_authorizations")
        .select("org_role, organization_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (
        !userAuth?.org_role ||
        !(userAuth.org_role === "admin" || userAuth.org_role === "uploader")
      ) {
        return NextResponse.json(
          { error: "Only the dataset owner or org admin/uploader can approve this request." },
          { status: 403 },
        );
      }
      const { data: org } = await supabase
        .from("organizations")
        .select("canonical_name")
        .eq("id", userAuth.organization_id!)
        .maybeSingle();
      if (!org?.canonical_name || org.canonical_name !== dataset.owner_organization) {
        return NextResponse.json(
          { error: "Only the dataset owner or org admin/uploader can approve this request." },
          { status: 403 },
        );
      }
    }

    // Update request status to approved
    const { error: requestUpdateError } = await supabase
      .from("dataset_access_requests")
      .update({ status: "approved", reviewed_at: new Date().toISOString() })
      .eq("id", requestId)
      .eq("status", "pending");

    if (requestUpdateError) {
      console.error("Failed to update access request:", requestUpdateError.message);
      return NextResponse.json({ error: "Could not update access request." }, { status: 500 });
    }

    // Create or update the access grant idempotently
    const { error: grantError } = await supabase
      .from("dataset_access_grants")
      .upsert({
        dataset_id: requestData.dataset_id,
        grantee_id: requestData.requester_id,
        grantee_organization_id: requestData.requester_organization,
        grant_type: "full",
        access_duration: "90_days",
        expires_at: null,
        revoked_at: null,
        revoked_by: null,
        revocation_reason: null,
        auto_granted: dataset.approval_mode === "automatic",
        pending_owner_approval: dataset.approval_mode !== "automatic",
        free_category_policy_applied: false,
        owner_exception: false,
      }, { onConflict: "dataset_id, grantee_id" });

    if (grantError) {
      console.error("Failed to create/upsert access grant:", grantError.message);
      return NextResponse.json({ error: "Could not create access grant." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin approve access request error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
