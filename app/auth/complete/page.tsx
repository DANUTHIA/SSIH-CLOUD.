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
  researcherId: string;
  fieldOfStudy: string;
  researcherEmail: string;
  organizationName: string;
  organizationType: string;
  organizationRegistrationNumber: string;
  orgEmail: string;
  occupation: string;
  role: string;
  phone: string;
  adminEmail: string;
  adminAccessCode: string;
};

const emptyProfile: RegistrationProfile = {
  fullName: "",
  institution: "",
  program: "",
  studentId: "",
  researcherId: "",
  fieldOfStudy: "",
  researcherEmail: "",
  organizationName: "",
  organizationType: "",
  organizationRegistrationNumber: "",
  orgEmail: "",
  occupation: "",
  role: "",
  phone: "",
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
      setPortal(metadataPortal === "professional" ? "professional" : "student");
      setProfile((current) => ({
        ...current,
        fullName: typeof metadataName === "string" ? metadataName : "",
        institution: typeof user.user_metadata.institution === "string" ? user.user_metadata.institution : "",
        program: typeof user.user_metadata.program === "string" ? user.user_metadata.program : "",
        studentId: typeof user.user_metadata.student_id === "string" ? user.user_metadata.student_id : "",
        organizationName: typeof user.user_metadata.organization_name === "string" ? user.user_metadata.organization_name : "",
        organizationType: typeof user.user_metadata.organization_type === "string" ? user.user_metadata.organization_type : "",
        occupation: typeof user.user_metadata.occupation === "string" ? user.user_metadata.occupation : "",
        role: typeof user.user_metadata.role === "string" ? user.user_metadata.role : "",
        phone: typeof user.user_metadata.phone === "string" ? user.user_metadata.phone : "",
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
    return <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6 text-sm text-slate-600">Loading account…</main>;
  }
  if (!userId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6 text-[#0b1c30]">
        <section className="w-full max-w-md rounded border border-[#dbe3eb] bg-white p-6">
          <h1 className="text-xl font-bold">Registration unavailable</h1>
          <p className="mt-3 text-sm text-rose-800" role="alert">{error || "Sign in with a verified Google account to continue."}</p>
          <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-sky-800 underline">Return to sign in</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f3f6fa] px-5 py-10 text-[#0b1c30]">
      <section className="mx-auto max-w-2xl rounded-xl border border-[#dbe3eb] bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Complete account registration</p>
        <h1 className="mt-2 text-2xl font-bold">Choose your access path</h1>
        <p className="mt-2 text-sm text-slate-600">Your identity provider verifies your email. Your portal details and evidence are still reviewed before access is approved.</p>
        <p className="mt-4 rounded bg-slate-50 px-3 py-2 text-sm text-slate-700">{email}</p>

        {error && <p className="mt-4 rounded border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
        {success && <p className="mt-4 rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{success}</p>}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {(["student", "researcher", "professional", "administrator", "organization"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setPortal(value)}
              className={`rounded border px-3 py-2 text-sm font-semibold capitalize ${portal === value ? "border-sky-800 bg-sky-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              {value === "student" ? "Student" : value === "researcher" ? "Researcher" : value === "professional" ? "Professional" : value === "administrator" ? "Admin" : "Organization"}
            </button>
          ))}
        </div>

        <form onSubmit={submitApplication} className="mt-5 space-y-4">
          <label className="block text-sm font-semibold">
            Full name
            <input
              required
              minLength={2}
              maxLength={160}
              value={profile.fullName}
              onChange={(event: ChangeEvent<HTMLInputElement>) => updateProfile("fullName", event.target.value)}
              className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal"
            />
          </label>

          {portal === "student" ? (
            <>
              <label className="block text-sm font-semibold">
                Institution / university
                <input maxLength={200} value={profile.institution} onChange={(event) => updateProfile("institution", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Program / course
                <input maxLength={200} value={profile.program} onChange={(event) => updateProfile("program", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Student identity / registration number
                <input maxLength={120} value={profile.studentId} onChange={(event) => updateProfile("studentId", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
            </>
          ) : portal === "researcher" ? (
            <>
              <label className="block text-sm font-semibold">
                Institution / research center
                <input maxLength={200} value={profile.institution} onChange={(event) => updateProfile("institution", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Field of study
                <input maxLength={200} value={profile.fieldOfStudy} onChange={(event) => updateProfile("fieldOfStudy", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Researcher ID / staff number
                <input maxLength={120} value={profile.researcherId} onChange={(event) => updateProfile("researcherId", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Researcher email
                <input type="email" maxLength={254} value={profile.researcherEmail} onChange={(event) => updateProfile("researcherEmail", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
            </>
          ) : portal === "professional" ? (
            <>
              <label className="block text-sm font-semibold">
                Organization
                <input maxLength={200} value={profile.organizationName} onChange={(event) => updateProfile("organizationName", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Organization type
                <input maxLength={120} value={profile.organizationType} onChange={(event) => updateProfile("organizationType", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Occupation / job title
                <input maxLength={160} value={profile.occupation} onChange={(event) => updateProfile("occupation", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Office role
                <input maxLength={160} value={profile.role} onChange={(event) => updateProfile("role", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Phone
                <input maxLength={40} value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
            </>
          ) : portal === "administrator" ? (
            <>
              <label className="block text-sm font-semibold">
                Admin email
                <input type="email" maxLength={254} value={profile.adminEmail} onChange={(event) => updateProfile("adminEmail", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Admin access code
                <input maxLength={120} value={profile.adminAccessCode} onChange={(event) => updateProfile("adminAccessCode", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <p className="text-xs text-slate-500">Administrator accounts require an access code and are subject to enhanced security review.</p>
            </>
          ) : (
            <>
              <label className="block text-sm font-semibold">
                Organization name
                <input maxLength={200} value={profile.organizationName} onChange={(event) => updateProfile("organizationName", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Organization type
                <input maxLength={120} value={profile.organizationType} onChange={(event) => updateProfile("organizationType", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Registration number
                <input maxLength={120} value={profile.organizationRegistrationNumber} onChange={(event) => updateProfile("organizationRegistrationNumber", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Organization email
                <input type="email" maxLength={254} value={profile.orgEmail} onChange={(event) => updateProfile("orgEmail", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Role in organization
                <input maxLength={160} value={profile.role} onChange={(event) => updateProfile("role", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
              </label>
              <label className="block text-sm font-semibold">
                Phone
                <input maxLength={40} value={profile.phone} onChange={(event) => updateProfile("phone", event.target.value)} className="mt-1 block w-full rounded border border-slate-300 px-3 py-2 font-normal" />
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
              className="mt-1 block w-full rounded border border-slate-300 p-2 text-sm font-normal"
            />
          </label>
          {verificationFile && (
            <p className="mt-1 text-xs text-slate-500">Attached: {verificationFile.name}</p>
          )}
          {fileError && (
            <p className="mt-1 rounded border border-rose-200 bg-rose-50 p-2 text-xs text-rose-800" role="alert">
              {fileError}
            </p>
          )}
          <p className="text-xs text-slate-500">A registration remains pending until an administrator reviews it. Google sign-in does not grant upload or publishing privileges.</p>
          <button type="submit" disabled={isSubmitting} className="w-full rounded bg-sky-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {isSubmitting ? "Submitting registration…" : "Submit for approval"}
          </button>
        </form>

        <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-sky-800 underline">Return to sign in</Link>
      </section>
    </main>
  );
}
