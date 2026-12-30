import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import { checkInMemoryRateLimit, clientIp, rateLimitResponse } from "../../../../app/lib/rate-limit";

type Portal = "student" | "researcher" | "professional" | "administrator" | "organization";

function optionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > maxLength) {
    return undefined;
  }
  return value.trim() || null;
}

function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  const result = await requireVerifiedUser(request);
  if ("response" in result) return result.response;

  const ipRateLimit = checkInMemoryRateLimit(`onboarding:ip:${clientIp(request)}`, { limit: 5, windowMs: 60 * 60 * 1000 });
  if (!ipRateLimit.allowed) return rateLimitResponse(ipRateLimit.retryAfter!);

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    console.error("Onboarding server misconfiguration: SUPABASE_SERVICE_ROLE_KEY is not set");
    return NextResponse.json({ error: "Internal server error", reason: "rls_insert_denied" }, { status: 500 });
  }
  const supabaseService = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceRoleKey, {
    auth: { persistSession: false },
  });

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
  const validPortals: Portal[] = ["student", "researcher", "professional", "administrator", "organization"];
  if (!validPortals.includes(body.portal as Portal)) {
    return NextResponse.json({ error: "Choose a valid registration portal." }, { status: 400 });
  }

  const fullName = optionalText(body.fullName, 160);
  const institution = optionalText(body.institution, 200);
  const program = optionalText(body.program, 200);
  const studentId = optionalText(body.studentId, 120);
  const studyYear = optionalText(body.studyYear, 60);
  const researcherEmail = optionalText(body.researcherEmail, 254);
  const fieldOfStudy = optionalText(body.fieldOfStudy, 200);
  const researcherId = optionalText(body.researcherId, 120);
  const department = optionalText(body.department, 200);
  const researchTopic = optionalText(body.researchTopic, 300);
  const organizationName = optionalText(body.organizationName, 200);
  const organizationType = optionalText(body.organizationType, 120);
  const organizationRegistrationNumber = optionalText(body.organizationRegistrationNumber, 120);
  const occupation = optionalText(body.occupation, 160);
  const role = optionalText(body.role, 160);
  const phone = optionalText(body.phone, 40);
  const hqCounty = optionalText(body.hqCounty, 120);
  const baseCounty = optionalText(body.baseCounty, 120);
  const reasonForJoining = optionalText(body.reasonForJoining, 1000);
  const adminEmail = optionalText(body.adminEmail, 254);
  const adminAccessCode = optionalText(body.adminAccessCode, 120);
  const orgEmail = optionalText(body.orgEmail, 254);
  const documentPath = optionalText(body.verificationDocumentPath, 1024);

  const portal: Portal = body.portal as Portal;

  // Validate required fields per portal
  if (portal === "student") {
    if (!fullName || !institution || !program || !studentId || !phone || !occupation || !studyYear) {
      return NextResponse.json({ error: "Student registration requires full name, institution, program, student ID, study year, phone, and occupation." }, { status: 400 });
    }
  } else if (portal === "researcher") {
    if (!fullName || !institution || !fieldOfStudy || !researcherId || !researcherEmail || !phone || !occupation || !department || !researchTopic) {
      return NextResponse.json({ error: "Researcher registration requires full name, institution, field of study, researcher ID, researcher email, department, research topic, phone, and occupation." }, { status: 400 });
    }
  } else if (portal === "professional") {
    if (!fullName || !organizationName || !organizationType || !occupation || !role || !phone) {
      return NextResponse.json({ error: "Professional registration requires full name, organization name, organization type, occupation, role, and phone." }, { status: 400 });
    }
  } else if (portal === "administrator") {
    if (!fullName || !adminEmail || !adminAccessCode) {
      return NextResponse.json({ error: "Administrator registration requires full name, admin email, and admin access code." }, { status: 400 });
    }
    const expectedAdminCode = process.env.SSIH_ADMIN_ACCESS_CODE;
    if (!expectedAdminCode) {
      console.error("Onboarding server misconfiguration: SSIH_ADMIN_ACCESS_CODE is not set");
      return NextResponse.json({ error: "Administrator portal access is not configured.", reason: "admin_code_unconfigured" }, { status: 403 });
    }
    if (!constantTimeEqual(adminAccessCode, expectedAdminCode)) {
      return NextResponse.json({ error: "Invalid admin access code." }, { status: 403 });
    }
  } else if (portal === "organization") {
    if (!fullName || !organizationName || !organizationType || !organizationRegistrationNumber || !orgEmail || !role || !phone) {
      return NextResponse.json({ error: "Organization registration requires full name, organization name, type, registration number, email, role, and phone." }, { status: 400 });
    }
  }

  const invalidFields: string[] = [];
  if (body.studyYear !== undefined && studyYear === undefined) invalidFields.push("studyYear");
  if (body.department !== undefined && department === undefined) invalidFields.push("department");
  if (body.researchTopic !== undefined && researchTopic === undefined) invalidFields.push("researchTopic");
  if (body.hqCounty !== undefined && hqCounty === undefined) invalidFields.push("hqCounty");
  if (body.baseCounty !== undefined && baseCounty === undefined) invalidFields.push("baseCounty");
  if (body.reasonForJoining !== undefined && reasonForJoining === undefined) invalidFields.push("reasonForJoining");
  if (invalidFields.length > 0) {
    return NextResponse.json({ error: `One or more fields exceed the allowed length: ${invalidFields.join(", ")}.` }, { status: 400 });
  }

  if (!documentPath) {
    return NextResponse.json({ error: "A verification document is required for registration.", reason: "proof_document_required" }, { status: 400 });
  }
  if (documentPath.split("/")[0] !== result.user.id) {
    return NextResponse.json({ error: "The verification document must belong to this account." }, { status: 400 });
  }

  const { error: proofError } = await supabaseService.storage.from("verification-documents").download(documentPath);
  if (proofError) {
    return NextResponse.json({ error: "Verification document not found in storage.", reason: "proof_document_required" }, { status: 400 });
  }

  const insertData: Record<string, unknown> = {
    auth_user_id: result.user.id,
    email: result.user.email,
    portal,
    full_name: fullName,
    verification_document_path: documentPath,
    status: "pending",
  };

  if (portal === "student") {
    insertData.institution = institution;
    insertData.program = program;
    insertData.student_id = studentId;
    insertData.study_year = studyYear;
    insertData.phone = phone;
    insertData.occupation = occupation;
    insertData.base_county = baseCounty;
    insertData.reason_for_joining = reasonForJoining;
  } else if (portal === "researcher") {
    insertData.institution = institution;
    insertData.field_of_study = fieldOfStudy;
    insertData.researcher_id = researcherId;
    insertData.researcher_email = researcherEmail;
    insertData.department = department;
    insertData.research_topic = researchTopic;
    insertData.phone = phone;
    insertData.occupation = occupation;
    insertData.base_county = baseCounty;
    insertData.reason_for_joining = reasonForJoining;
  } else if (portal === "professional") {
    insertData.organization_name = organizationName;
    insertData.organization_type = organizationType;
    insertData.occupation = occupation;
    insertData.role = role;
    insertData.phone = phone;
    insertData.base_county = baseCounty;
    insertData.reason_for_joining = reasonForJoining;
  } else if (portal === "administrator") {
    insertData.admin_email = adminEmail;
    insertData.admin_access_code = adminAccessCode;
  } else if (portal === "organization") {
    insertData.organization_name = organizationName;
    insertData.organization_type = organizationType;
    insertData.organization_registration_number = organizationRegistrationNumber;
    insertData.org_email = orgEmail;
    insertData.role = role;
    insertData.phone = phone;
    insertData.hq_county = hqCounty;
    insertData.reason_for_joining = reasonForJoining;
  }

  const { data, error } = await supabaseService
    .from("registration_applications")
    .insert(insertData)
    .select("id, status")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "A registration already exists for this account." }, { status: 409 });
    }
    if (error.code === "42501") {
      console.error("onboarding_rejected", { reason: "rls_insert_denied" });
      return NextResponse.json({ error: "Registration requires a verified email and an authenticated account.", reason: "rls_insert_denied" }, { status: 403 });
    }
    console.error("Registration submission failed");
    return NextResponse.json({ error: "Could not submit registration for review." }, { status: 503 });
  }

  return NextResponse.json({ application: data }, { status: 201 });
}