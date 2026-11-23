import { NextResponse, type NextRequest } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";

type Portal = "student" | "professional";

function optionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > maxLength) {
    return undefined;
  }
  return value.trim() || null;
}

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
    return NextResponse.json({ error: "Invalid registration details." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  if (body.portal !== "student" && body.portal !== "professional") {
    return NextResponse.json({ error: "Choose a valid registration portal." }, { status: 400 });
  }

  const fullName = optionalText(body.fullName, 160);
  const institution = optionalText(body.institution, 200);
  const program = optionalText(body.program, 200);
  const studentId = optionalText(body.studentId, 120);
  const organizationName = optionalText(body.organizationName, 200);
  const organizationType = optionalText(body.organizationType, 120);
  const occupation = optionalText(body.occupation, 160);
  const role = optionalText(body.role, 160);
  const phone = optionalText(body.phone, 40);
  const documentPath = optionalText(body.verificationDocumentPath, 1024);

  if (
    fullName === undefined || !fullName || fullName.length < 2
    || institution === undefined || program === undefined || studentId === undefined
    || organizationName === undefined || organizationType === undefined
    || occupation === undefined || role === undefined || phone === undefined
    || documentPath === undefined
  ) {
    return NextResponse.json({ error: "One or more registration fields are invalid." }, { status: 400 });
  }
  if (documentPath && documentPath.split("/")[0] !== result.user.id) {
    return NextResponse.json({ error: "The verification document must belong to this account." }, { status: 400 });
  }

  const portal: Portal = body.portal;
  const { data, error } = await result.supabase
    .from("registration_applications")
    .insert({
      auth_user_id: result.user.id,
      email: result.user.email,
      portal,
      full_name: fullName,
      institution: portal === "student" ? institution : null,
      program: portal === "student" ? program : null,
      student_id: portal === "student" ? studentId : null,
      organization_name: portal === "professional" ? organizationName : null,
      organization_type: portal === "professional" ? organizationType : null,
      occupation: portal === "professional" ? occupation : null,
      role: portal === "professional" ? role : null,
      phone: portal === "professional" ? phone : null,
      verification_document_path: documentPath,
    })
    .select("id, status")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "A registration already exists for this account." }, { status: 409 });
    }
    if (error.code === "42501") {
      return NextResponse.json({ error: "Registration requires a verified email and an authenticated account." }, { status: 403 });
    }
    console.error("OAuth registration submission failed:", error.message);
    return NextResponse.json({ error: "Could not submit registration for review." }, { status: 503 });
  }

  return NextResponse.json({ application: data }, { status: 201 });
}
