import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import { sendNotification } from "../../../../features/notifications/notificationService";

export async function POST(request: NextRequest) {
  const result = await requireVerifiedUser(request);
  if ("response" in result) return result.response;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid notification payload." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;

  // Validate required fields
  if (!body.userId || typeof body.userId !== "string") {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
  }
  if (!body.type || typeof body.type !== "string") {
    return NextResponse.json({ error: "type is required." }, { status: 400 });
  }
  if (!body.title || typeof body.title !== "string") {
    return NextResponse.json({ error: "title is required." }, { status: 400 });
  }
  if (!body.body || typeof body.body !== "string") {
    return NextResponse.json({ error: "body is required." }, { status: 400 });
  }

  // Prevent users from sending notifications to other users (unless admin)
  if (body.userId !== result.user.id) {
    const { data: authData } = await result.supabase
      .from("user_authorizations")
      .select("is_platform_admin")
      .eq("user_id", result.user.id)
      .maybeSingle();

    if (!authData?.is_platform_admin) {
      return NextResponse.json({ error: "Cannot send notifications to other users." }, { status: 403 });
    }
  }

  const notificationPayload = {
    userId: body.userId,
    type: body.type,
    title: body.title,
    body: body.body,
    data: body.data as Record<string, unknown> || {},
    channels: body.channels as ("email" | "in_app" | "push")[] || ["in_app", "email"],
    priority: body.priority as "low" | "normal" | "high" || "normal",
  };

  const result_notif = await sendNotification(result.supabase, notificationPayload);

  if (!result_notif.success) {
    return NextResponse.json({ error: result_notif.error || "Failed to send notification." }, { status: 503 });
  }

  return NextResponse.json({ success: true, notificationId: result_notif.notificationId });
}