import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/app/lib/admin-server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { userId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  if (userId === result.principal.userId) {
    return NextResponse.json({ error: "Administrators cannot ban themselves." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid ban request." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const reason = typeof body.reason === "string" && body.reason.trim().length >= 10 && body.reason.length <= 2000
    ? body.reason.trim()
    : "Administrative action";

  const { data: targetUser, error: userError } = await result.supabase
    .from("user_authorizations")
    .select("user_id, access_status, is_active, role, is_platform_admin")
    .eq("user_id", userId)
    .maybeSingle();

  if (userError || !targetUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (targetUser.is_platform_admin) {
    return NextResponse.json({ error: "Cannot ban another platform administrator." }, { status: 403 });
  }

  const { error: updateError } = await result.supabase
    .from("user_authorizations")
    .update({
      access_status: "revoked",
      is_active: false,
      revoked_at: new Date().toISOString(),
      revoked_reason: reason,
      revoked_by: result.principal.userId,
    })
    .eq("user_id", userId);

  if (updateError) {
    console.error("Admin ban user failed:", updateError.message);
    return NextResponse.json({ error: "Could not ban user." }, { status: 503 });
  }

  await result.supabase.auth.admin.signOut(userId);

  return NextResponse.json({ success: true, message: "User has been banned and all sessions revoked." });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { userId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }

  const { data: targetUser, error: userError } = await result.supabase
    .from("user_authorizations")
    .select("user_id, access_status, is_platform_admin")
    .eq("user_id", userId)
    .maybeSingle();

  if (userError || !targetUser) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (targetUser.is_platform_admin) {
    return NextResponse.json({ error: "Cannot unban another platform administrator." }, { status: 403 });
  }

  const { error: updateError } = await result.supabase
    .from("user_authorizations")
    .update({
      access_status: "approved",
      is_active: true,
      revoked_at: null,
      revoked_reason: null,
      revoked_by: null,
    })
    .eq("user_id", userId);

  if (updateError) {
    console.error("Admin unban user failed:", updateError.message);
    return NextResponse.json({ error: "Could not unban user." }, { status: 503 });
  }

  return NextResponse.json({ success: true, message: "User has been unbanned. Access restored." });
}