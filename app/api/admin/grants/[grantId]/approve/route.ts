import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ grantId: string }> },
) {
  try {
    const { grantId } = await context.params;

    const authHeader = request.headers.get("authorization");
    const anonSupabase = createClient(supabaseUrl, supabaseAnonKey, {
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

    // Load the grant by ID
    const { data: grant, error: grantError } = await supabase
      .from("dataset_access_grants")
      .select("id, dataset_id, pending_owner_approval")
      .eq("id", grantId)
      .single();

    if (grantError || !grant) {
      return NextResponse.json({ error: "Grant not found." }, { status: 404 });
    }

    // Load the dataset linked to the grant to verify ownership
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("owner_id")
      .eq("id", grant.dataset_id)
      .single();

    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found." }, { status: 404 });
    }

    // Verify requester is the dataset owner
    if (dataset.owner_id !== user.id) {
      return NextResponse.json({ error: "Only the dataset owner can approve grants." }, { status: 403 });
    }

    // Set pending_owner_approval to false (approve the grant)
    const { error: updateError } = await supabase
      .from("dataset_access_grants")
      .update({ pending_owner_approval: false })
      .eq("id", grant.id);

    if (updateError) {
      console.error("Failed to approve grant:", updateError.message);
      return NextResponse.json({ error: "Could not approve grant." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin grant approve error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
