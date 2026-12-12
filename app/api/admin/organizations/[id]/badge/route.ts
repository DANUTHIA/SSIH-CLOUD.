import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "../../../../../../app/lib/admin-server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const adminResult = await requireAdmin(req);
    if ("response" in adminResult) return adminResult.response;

    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });

    const { data, error } = await supabase
      .from("organizations")
      .select("verification_status, badge_asset_url, verified_at")
      .eq("id", id)
      .single();

    if (error || !data) {
      return NextResponse.json({ verification_status: null }, { status: 404 });
    }

    return NextResponse.json({
      verification_status: data.verification_status,
      badge_asset_url: data.badge_asset_url ? `${supabaseUrl}/storage/v1/object/public/spatial-uploads/${data.badge_asset_url}` : null,
      verified_at: data.verified_at,
    });
  } catch (error) {
    console.error("Organization badge fetch error:", error);
    return NextResponse.json({ verification_status: null }, { status: 500 });
  }
}
