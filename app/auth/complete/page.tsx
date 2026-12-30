"use client";

import Link from "next/link";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { hasVerifiedEmail, supabase } from "../../lib/supabase";

type Portal = "student" | "researcher" | "professional" | "administrator" | "organization";
type RegistrationProfile = {
  fullName: string;
  institution: string;
  program: string;
  studentId: string;
  studyYear: string;
  researcherId: string;
  fieldOfStudy: string;
  researcherEmail: string;
  department: string;
  researchTopic: string;
  organizationName: string;
  organizationType: string;
  organizationRegistrationNumber: string;
  orgEmail: string;
  occupation: string;
  role: string;
  phone: string;
  hqCounty: string;
  baseCounty: string;
  reasonForJoining: string;
  adminEmail: string;
  adminAccessCode: string;
};

const emptyProfile: RegistrationProfile = {
  fullName: "",
  institution: "",
  program: "",
  studentId: "",
  studyYear: "",
  researcherId: "",
  fieldOfStudy: "",
  researcherEmail: "",
  department: "",
  researchTopic: "",
  organizationName: "",
  organizationType: "",
  organizationRegistrationNumber: "",
  orgEmail: "",
  occupation: "",
  role: "",
  phone: "",
  hqCounty: "",
  baseCounty: "",
  reasonForJoining: "",
  adminEmail: "",
  adminAccessCode: "",
};

export default function AuthOnboardingPage() {
  const router = useRouter();
  const [portal, setPortal] = useState<Portal>("student");
  const [profile, setProfile] = useState(emptyProfile);
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [verificationFile, setVerificationFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(supabase));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(() => supabase ? "" : "Authentication is not configured.");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    const loadProfile = async () => {
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError || !user || !hasVerifiedEmail(user)) {
        router.replace("/login");
        return;
      }

      const { data: application, error: applicationError } = await client
        .from("registration_applications")
        .select("id")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (applicationError) throw new Error(applicationError.message);
      if (application) {
        router.replace("/auth/callback");
        return;
      }

      if (!active) return;
      const metadataName = user.user_metadata.full_name ?? user.user_metadata.name;
      const metadataPortal = user.user_metadata.user_type;
      setEmail(user.email ?? "");
      setUserId(user.id);
      setPortal((metadataPortal as Portal) ?? "student");
      setProfile((current) => ({
        ...current,
        fullName: typeof metadataName === "string" ? metadataName : "",
        institution: typeof user.user_metadata.institution === "string" ? user.user_metadata.institution : "",
        program: typeof user.user_metadata.program === "string" ? user.user_metadata.program : "",
        studentId: typeof user.user_metadata.student_id === "string" ? user.user_metadata.student_id : "",
        studyYear: typeof user.user_metadata.study_year === "string" ? user.user_metadata.study_year : "",
        researcherId: typeof user.user_metadata.researcher_id === "string" ? user.user_metadata.researcher_id : "",
        fieldOfStudy: typeof user.user_metadata.field_of_study === "string" ? user.user_metadata.field_of_study : "",
        researcherEmail: typeof user.user_metadata.researcher_email === "string" ? user.user_metadata.researcher_email : "",
        department: typeof user.user_metadata.department === "string" ? user.user_metadata.department : "",
        researchTopic: typeof user.user_metadata.research_topic === "string" ? user.user_metadata.research_topic : "",
        organizationName: typeof user.user_metadata.organization_name === "string" ? user.user_metadata.organization_name : "",
        organizationType: typeof user.user_metadata.organization_type === "string" ? user.user_metadata.organization_type : "",
        organizationRegistrationNumber: typeof user.user_metadata.organization_registration_number === "string" ? user.user_metadata.organization_registration_number : "",
        orgEmail: typeof user.user_metadata.org_email === "string" ? user.user_metadata.org_email : "",
        occupation: typeof user.user_metadata.occupation === "string" ? user.user_metadata.occupation : "",
        role: typeof user.user_metadata.role === "string" ? user.user_metadata.role : "",
        phone: typeof user.user_metadata.phone === "string" ? user.user_metadata.phone : "",
        hqCounty: typeof user.user_metadata.hq_county === "string" ? user.user_metadata.hq_county : "",
        baseCounty: typeof user.user_metadata.base_county === "string" ? user.user_metadata.base_county : "",
        reasonForJoining: typeof user.user_metadata.reason_for_joining === "string" ? user.user_metadata.reason_for_joining : "",
        adminEmail: typeof user.user_metadata.admin_email === "string" ? user.user_metadata.admin_email : "",
        adminAccessCode: typeof user.user_metadata.admin_access_code === "string" ? user.user_metadata.admin_access_code : "",
      }));
      setIsLoading(false);
    };

    void loadProfile().catch((loadError: unknown) => {
      if (!active) return;
      setError(loadError instanceof Error ? loadError.message : "Could not load account details.");
      setIsLoading(false);
    });

    return () => { active = false; };
  }, [router]);

  const updateProfile = (field: keyof RegistrationProfile, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setVerificationFile(file);
    setFileError(null);
    if (!file) return;
    const maxBytes = 10 * 1024 * 1024;
    const name = file.name.toLowerCase();
    const validType = name.endsWith(".pdf") || name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png");
    if (!validType) {
      setFileError("Only PDF, JPG, and PNG files are allowed.");
      setVerificationFile(null);
      return;
    }
    if (file.size > maxBytes) {
      setFileError("File must be smaller than 10MB.");
      setVerificationFile(null);
      return;
    }
  };

  const submitApplication = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }
    if (profile.fullName.trim().length < 2) {
      setError("Enter your full name to continue.");
      return;
    }
    if (!verificationFile) {
      setError("A verification document is required to register. Choose a PDF, JPG, or PNG file (max 10MB).");
      return;
    }
    if (fileError) {
      setError(fileError);
      return;
    }

    setIsSubmitting(true);
    let verificationDocumentPath: string | null = null;
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token || session.user.id !== userId) {
        throw new Error(sessionError?.message ?? "Your Google session expired. Sign in again to continue.");
      }

      if (verificationFile) {
        const safeName = verificationFile.name.replace(/[^a-zA-Z0-9._-]/g, "-");
        const objectPath = `${userId}/${Date.now()}-${safeName}`;
        const { data, error: uploadError } = await supabase.storage
          .from("verification-documents")
          .upload(objectPath, verificationFile, { cacheControl: "3600", upsert: false });
        if (uploadError) throw new Error(uploadError.message);
        verificationDocumentPath = data.path;
      }

      const response = await fetch("/api/auth/onboarding", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          portal,
          ...profile,
          verificationDocumentPath,
        }),
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? `Registration failed (${response.status}).`);
      }

      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) console.error("Could not sign out after registration:", signOutError.message);
      setSuccess("Your registration was submitted for administrator review.");
      router.replace("/login?access=pending");
    } catch (submitError: unknown) {
      if (verificationDocumentPath && supabase) {
        const { error: cleanupError } = await supabase.storage
          .from("verification-documents")
          .remove([verificationDocumentPath]);
        if (cleanupError) console.error("Could not remove unreferenced verification document:", cleanupError.message);
      }
      setError(submitError instanceof Error ? submitError.message : "Could not submit your registration.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return     <main className="flex min-h-screen items-center justify-center bg-[var(--color-cream)] p-6 text-sm text-[var(--color-ink)]">Loading account…</main>;
  }
  if (!userId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--color-cream)] p-6 text-sm text-[var(--color-ink)]">
        <section className="w-full max-w-md rounded border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6">
          <h1 className="text-xl font-bold text-[var(--color-ink)]">Registration unavailable</h1>
          <p className="mt-3 text-sm text-[var(--color-ink)]" role="alert">{error || "Sign in with a verified Google account to continue."}</p>
          <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-[var(--color-pin)] underline focus-visible:outline-[var(--color-mint)]">Return to sign in</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[var(--color-cream)] px-5 py-10 text-[var(--color-ink)]">
      <section className="mx-auto max-w-2xl rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)]">Choose your access path</h1>
        <p className="mt-2 text-sm text-[var(--color-ink)]/60">Your identity provider verifies your email. Your portal details and evidence are still reviewed before access is approved.</p>
        <p className="mt-4 rounded bg-[var(--color-surface-hover)] px-3 py-2 text-sm text-[var(--color-ink)]/70">{email}</p>

        {error && <p className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]" role="alert">{error}</p>}
        {success && <p className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]" role="status">{success}</p>}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {(["student", "researcher", "professional", "administrator", "organization"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPortal(value)}
              className={`rounded border px-3 py-2 text-sm font-semibold capitalize ${portal === value ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-cream)]" : "border-[var(--color-pin)]/30 bg-[var(--color-surface)] text-[var(--color-ink)]/70"}`}
            >
              {value === "student" ? "Student" : value === "researcher" ? "Researcher" : value === "professional" ? "Professional" : value === "administrator" ? "Admin" : "Organization"}
            </button>
          ))}
        </div>

        <form onSubmit={submitApplication} className="mt-5 space-y-4">
          <label className="block text-sm font-semibold">
            {portal === "organization" ? "Contact person" : "Full name"}
            <input
              required
              minLength={2}
              maxLength={160}
              value={profile.fullName}
              onChange={(event: ChangeEvent<HTMLInputElement>) => updateProfile("fullName", event.target.value)}
              className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal"
            />
          </label>

          {portal === "student" ? (
            <>
              <label className="block text-sm font-semibold">
                Institution / university
                <input maxLength={200} value={profile.institution} onChange={(event) => updateProfile("institution", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Program / course
                <input maxLength={200} value={profile.program} onChange={(event) => updateProfile("program", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Student identity / registration number
                <input maxLength={120} value={profile.studentId} onChange={(event) => updateProfile("studentId", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Year of study
                <input maxLength={60} value={profile.studyYear} onChange={(event) => updateProfile("studyYear", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Phone number
                <input type="tel" maxLength={40} value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Occupation
                <input maxLength={160} value={profile.occupation} onChange={(event) => updateProfile("occupation", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Base county (optional)
                <input maxLength={120} value={profile.baseCounty} onChange={(event) => updateProfile("baseCounty", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Reason for joining (optional)
                <textarea maxLength={1000} value={profile.reasonForJoining} onChange={(event) => updateProfile("reasonForJoining", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-20 font-normal" />
              </label>
            </>
          ) : portal === "researcher" ? (
            <>
              <label className="block text-sm font-semibold">
                Institution / research center
                <input maxLength={200} value={profile.institution} onChange={(event) => updateProfile("institution", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Field of study
                <input maxLength={200} value={profile.fieldOfStudy} onChange={(event) => updateProfile("fieldOfStudy", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Researcher ID / staff number
                <input maxLength={120} value={profile.researcherId} onChange={(event) => updateProfile("researcherId", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Researcher email
                <input type="email" maxLength={254} value={profile.researcherEmail} onChange={(event) => updateProfile("researcherEmail", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Department
                <input maxLength={200} value={profile.department} onChange={(event) => updateProfile("department", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Research topic
                <input maxLength={300} value={profile.researchTopic} onChange={(event) => updateProfile("researchTopic", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Phone number
                <input type="tel" maxLength={40} value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Occupation
                <input maxLength={160} value={profile.occupation} onChange={(event) => updateProfile("occupation", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Base county (optional)
                <input maxLength={120} value={profile.baseCounty} onChange={(event) => updateProfile("baseCounty", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Reason for joining (optional)
                <textarea maxLength={1000} value={profile.reasonForJoining} onChange={(event) => updateProfile("reasonForJoining", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-20 font-normal" />
              </label>
            </>
          ) : portal === "professional" ? (
            <>
              <label className="block text-sm font-semibold">
                Organization
                <input maxLength={200} value={profile.organizationName} onChange={(event) => updateProfile("organizationName", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Organization type
                <input maxLength={120} value={profile.organizationType} onChange={(event) => updateProfile("organizationType", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Occupation / job title
                <input maxLength={160} value={profile.occupation} onChange={(event) => updateProfile("occupation", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Office role
                <input maxLength={160} value={profile.role} onChange={(event) => updateProfile("role", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Phone
                <input maxLength={40} value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Base county (optional)
                <input maxLength={120} value={profile.baseCounty} onChange={(event) => updateProfile("baseCounty", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Reason for joining (optional)
                <textarea maxLength={1000} value={profile.reasonForJoining} onChange={(event) => updateProfile("reasonForJoining", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-20 font-normal" />
              </label>
            </>
          ) : portal === "administrator" ? (
            <>
              <label className="block text-sm font-semibold">
                Admin email
                <input type="email" maxLength={254} value={profile.adminEmail} onChange={(event) => updateProfile("adminEmail", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Admin access code
                <input maxLength={120} value={profile.adminAccessCode} onChange={(event) => updateProfile("adminAccessCode", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <p className="text-xs text-[var(--color-ink)]/50">Administrator accounts require an access code and are subject to enhanced security review.</p>
            </>
          ) : (
            <>
              <label className="block text-sm font-semibold">
                Organization name
                <input maxLength={200} value={profile.organizationName} onChange={(event) => updateProfile("organizationName", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Organization type
                <input maxLength={120} value={profile.organizationType} onChange={(event) => updateProfile("organizationType", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Registration number
                <input maxLength={120} value={profile.organizationRegistrationNumber} onChange={(event) => updateProfile("organizationRegistrationNumber", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Organization email
                <input type="email" maxLength={254} value={profile.orgEmail} onChange={(event) => updateProfile("orgEmail", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Role in organization
                <input maxLength={160} value={profile.role} onChange={(event) => updateProfile("role", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Phone
                <input maxLength={40} value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                HQ county (optional)
                <input maxLength={120} value={profile.hqCounty} onChange={(event) => updateProfile("hqCounty", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-11 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Reason for joining (optional)
                <textarea maxLength={1000} value={profile.reasonForJoining} onChange={(event) => updateProfile("reasonForJoining", event.target.value)} className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 h-20 font-normal" />
              </label>
            </>
          )}

          <label className="block text-sm font-semibold">
            Verification document (required)
            <input
              required
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleFileChange}
              className="mt-1 block w-full rounded border border-[var(--color-pin)]/30 bg-[var(--color-surface)] p-2 h-11 text-sm font-normal"
            />
          </label>
          {verificationFile && (
            <p className="mt-1 text-xs text-[var(--color-ink)]/50">Attached: {verificationFile.name}</p>
          )}
  {fileError && (
    <p className="mt-1 rounded border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 p-2 text-xs text-[var(--color-ink)]" role="alert">
      {fileError}
    </p>
  )}
          <p className="text-xs text-[var(--color-ink)]/50">A registration remains pending until an administrator reviews it. Google sign-in does not grant upload or publishing privileges.</p>
          <button type="submit" disabled={isSubmitting} className="w-full rounded bg-[var(--color-ink)] px-4 py-3 text-sm font-semibold text-[var(--color-cream)] disabled:opacity-60 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">
            {isSubmitting ? "Submitting registration…" : "Submit for approval"}
          </button>
        </form>

        <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-sky-800 underline">Return to sign in</Link>
      </section>
    </main>
  );
}
