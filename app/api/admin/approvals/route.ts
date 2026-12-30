import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request, "approvals");
  if ("response" in result) return result.response;

  const { data, error } = await result.supabase
    .from("registration_applications")
    .select("id, auth_user_id, portal, email, full_name, organization_name, organization_type, occupation, phone, study_year, department, field_of_study, research_topic, researcher_id, student_id, organization_registration_number, hq_county, base_county, reason_for_joining, admin_email, status, review_notes, submitted_at, verification_document_path")
    .eq("status", "pending")
    .order("submitted_at", { ascending: true })
    .limit(100);

  if (error) {
    console.error("Admin approval queue query failed:", error.message);
    return NextResponse.json({ error: "Could not load approval queue." }, { status: 503 });
  }

  const rows = data ?? [];
  const documentPaths = rows.flatMap((application) =>
    application.verification_document_path ? [application.verification_document_path] : [],
  );
  const signedUrls = new Map<string, string>();

  if (documentPaths.length > 0) {
    const { data: signedDocuments, error: signedDocumentsError } = await result.supabase
      .storage
      .from("verification-documents")
      .createSignedUrls(documentPaths, 600);

    if (signedDocumentsError) {
      console.error("Admin verification document links failed:", signedDocumentsError.message);
    } else {
      for (const document of signedDocuments) {
        if (document.path && document.signedUrl) {
          signedUrls.set(document.path, document.signedUrl);
        } else if (document.error) {
          console.error("Admin verification document link failed:", document.error);
        }
      }
    }
  }

  const applications = rows.map((application) => {
    const { verification_document_path: documentPath, ...publicApplication } = application;
    return {
      ...publicApplication,
      verificationDocumentUrl: documentPath ? signedUrls.get(documentPath) ?? null : null,
      verificationDocumentUnavailable: Boolean(documentPath && !signedUrls.has(documentPath)),
    };
  });

  return NextResponse.json({ applications });
}
