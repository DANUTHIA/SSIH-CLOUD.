import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../../app/lib/admin-server";

const decisions = new Set(["approved", "rejected", "request_changes"]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ applicationId: string }> },
) {
  const result = await requireAdmin(request, "approvals");
  if ("response" in result) return result.response;

  const { applicationId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(applicationId)) {
    return NextResponse.json({ error: "Invalid application ID." }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid review decision." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  if (typeof body.decision !== "string" || !decisions.has(body.decision)) {
    return NextResponse.json({ error: "Unsupported review decision." }, { status: 400 });
  }
  if (typeof body.comment !== "string" || body.comment.trim().length < 3 || body.comment.length > 2000) {
    return NextResponse.json({ error: "A review comment between 3 and 2000 characters is required." }, { status: 400 });
  }

  const { data: current, error: readError } = await result.supabase
    .from("registration_applications")
    .select("id, status, review_notes, updated_at")
    .eq("id", applicationId)
    .maybeSingle();

  if (readError) {
    console.error("Admin application lookup failed:", readError.message);
    return NextResponse.json({ error: "Could not load application for review." }, { status: 503 });
  }
  if (!current) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  if (current.status !== "pending") {
    return NextResponse.json({ error: "This application has already been reviewed." }, { status: 409 });
  }

  const decision = body.decision as "approved" | "rejected" | "request_changes";
  const note = `[${new Date().toISOString()}] ${decision} by ${result.principal.email ?? result.principal.userId}: ${body.comment.trim()}`;
  const reviewNotes = [current.review_notes, note].filter(Boolean).join("\n");
  const status = decision === "request_changes" ? "pending" : decision;

  let update = result.supabase
    .from("registration_applications")
    .update({
      status,
      review_notes: reviewNotes,
      reviewed_by: result.principal.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", applicationId)
    .eq("status", "pending");

  if (current.updated_at) update = update.eq("updated_at", current.updated_at);

  const { data, error } = await update
    .select("id, status, review_notes, reviewed_at")
    .maybeSingle();

  if (error) {
    console.error("Admin application decision failed:", error.message);
    return NextResponse.json({ error: "Could not save review decision." }, { status: 503 });
  }
  if (!data) {
    return NextResponse.json({ error: "Application changed during review. Reload the queue and try again." }, { status: 409 });
  }

  return NextResponse.json({ application: data });
}
