"use client";

import Link from "next/link";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import ContinueWithGoogleButton from "../../features/auth/ContinueWithGoogleButton";

type SignUpPath = "student" | "researcher" | "professional";

type StudentFormState = {
  fullName: string;
  institution: string;
  studentEmail: string;
  program: string;
  studentId: string;
  password: string;
  confirmPassword: string;
};

type ResearcherFormState = {
  fullName: string;
  institution: string;
  researcherEmail: string;
  fieldOfStudy: string;
  researcherId: string;
  password: string;
  confirmPassword: string;
};

type ProfessionalFormState = {
  fullName: string;
  occupation: string;
  organizationName: string;
  organizationType: string;
  professionalEmail: string;
  phone: string;
  role: string;
  password: string;
  confirmPassword: string;
};

const studentDefaults: StudentFormState = {
  fullName: "",
  institution: "",
  studentEmail: "",
  program: "",
  studentId: "",
  password: "",
  confirmPassword: "",
};

const researcherDefaults: ResearcherFormState = {
  fullName: "",
  institution: "",
  researcherEmail: "",
  fieldOfStudy: "",
  researcherId: "",
  password: "",
  confirmPassword: "",
};

const professionalDefaults: ProfessionalFormState = {
  fullName: "",
  occupation: "",
  organizationName: "",
  organizationType: "",
  professionalEmail: "",
  phone: "",
  role: "",
  password: "",
  confirmPassword: "",
};

function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Za-z]/.test(password)) {
    return "Password must contain at least one letter.";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must contain at least one number.";
  }
  return null;
}

export default function SignUpPage() {
  const router = useRouter();
  const [selectedPath, setSelectedPath] = useState<SignUpPath>("student");
  const [studentForm, setStudentForm] = useState<StudentFormState>(studentDefaults);
  const [researcherForm, setResearcherForm] = useState<ResearcherFormState>(researcherDefaults);
  const [professionalForm, setProfessionalForm] = useState<ProfessionalFormState>(professionalDefaults);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rateLimitUntil, setRateLimitUntil] = useState<number | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    if (rateLimitUntil === null) return;

    const timeout = window.setTimeout(
      () => setRateLimitUntil(null),
      Math.max(rateLimitUntil - Date.now(), 0),
    );
    return () => window.clearTimeout(timeout);
  }, [rateLimitUntil]);

  const handleStudentChange = (field: keyof StudentFormState, value: string) => {
    setStudentForm((current) => ({ ...current, [field]: value }));
  };

  const handleResearcherChange = (field: keyof ResearcherFormState, value: string) => {
    setResearcherForm((current) => ({ ...current, [field]: value }));
  };

  const handleProfessionalChange = (field: keyof ProfessionalFormState, value: string) => {
    setProfessionalForm((current) => ({ ...current, [field]: value }));
  };

  const submitEmailSignUp = async (
    email: string,
    password: string,
    metadata: Record<string, string>,
    portalLabel: string,
  ) => {
    if (!supabase) {
      throw new Error("Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (signUpError) {
      const signupMessage = signUpError.message.toLowerCase();
      if (signupMessage.includes("rate limit") || signupMessage.includes("too many requests") || signupMessage.includes("email rate")) {
        setRateLimitUntil(Date.now() + 3 * 60 * 1000);
        throw new Error("Too many sign-up attempts. Please wait a few minutes and try again.");
      }
      if (signupMessage.includes("already registered") || signupMessage.includes("already exists") || signupMessage.includes("user already")) {
        throw new Error("This email is already registered. Please sign in instead or use a different email address.");
      }
      throw new Error(signUpError.message);
    }
    if (!data.user) {
      throw new Error("User account was not created. Please try again.");
    }

    if (data.session && (data.user.email_confirmed_at || data.user.user_metadata?.email_verified === true)) {
      router.replace("/auth/complete");
      return;
    }

    setSuccess(
      `Your ${portalLabel} account was created. Check ${email} and confirm your email address. The confirmation link will return you here to finish registration and submit it for review.`,
    );
    setStudentForm((current) => ({ ...current, password: "", confirmPassword: "" }));
    setProfessionalForm((current) => ({ ...current, password: "", confirmPassword: "" }));
  };

  const handleStudentSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (rateLimitUntil && Date.now() < rateLimitUntil) {
      setError("Too many sign-up attempts. Please wait a few minutes and try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (!supabase) {
        throw new Error("Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
      }

      const passwordError = validatePasswordStrength(studentForm.password);
      if (passwordError) throw new Error(passwordError);
      if (studentForm.password !== studentForm.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      if (!termsAccepted) {
        throw new Error("You must accept the Terms and Conditions to register.");
      }

      const email = studentForm.studentEmail.trim().toLowerCase();
      await submitEmailSignUp(email, studentForm.password, {
        full_name: studentForm.fullName.trim(),
        user_type: "student",
        institution: studentForm.institution.trim(),
        program: studentForm.program.trim(),
        student_id: studentForm.studentId.trim(),
        terms_accepted: "true",
        terms_accepted_at: new Date().toISOString(),
      }, "student");
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : "Unable to submit student registration.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResearcherSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (rateLimitUntil && Date.now() < rateLimitUntil) {
      setError("Too many sign-up attempts. Please wait a few minutes and try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (!supabase) {
        throw new Error("Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
      }

      const passwordError = validatePasswordStrength(researcherForm.password);
      if (passwordError) throw new Error(passwordError);
      if (researcherForm.password !== researcherForm.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      if (!termsAccepted) {
        throw new Error("You must accept the Terms and Conditions to register.");
      }

      const email = researcherForm.researcherEmail.trim().toLowerCase();
      await submitEmailSignUp(email, researcherForm.password, {
        full_name: researcherForm.fullName.trim(),
        user_type: "researcher",
        institution: researcherForm.institution.trim(),
        field_of_study: researcherForm.fieldOfStudy.trim(),
        researcher_id: researcherForm.researcherId.trim(),
        terms_accepted: "true",
        terms_accepted_at: new Date().toISOString(),
      }, "researcher");
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : "Unable to submit researcher registration.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProfessionalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (rateLimitUntil && Date.now() < rateLimitUntil) {
      setError("Too many sign-up attempts. Please wait a few minutes and try again.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (!supabase) {
        throw new Error("Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
      }

      const passwordError = validatePasswordStrength(professionalForm.password);
      if (passwordError) throw new Error(passwordError);
      if (professionalForm.password !== professionalForm.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      if (!termsAccepted) {
        throw new Error("You must accept the Terms and Conditions to register.");
      }

      const email = professionalForm.professionalEmail.trim().toLowerCase();
      await submitEmailSignUp(email, professionalForm.password, {
        full_name: professionalForm.fullName.trim(),
        user_type: "professional",
        occupation: professionalForm.occupation.trim(),
        organization_name: professionalForm.organizationName.trim(),
        organization_type: professionalForm.organizationType.trim(),
        role: professionalForm.role.trim(),
        phone: professionalForm.phone.trim(),
        terms_accepted: "true",
        terms_accepted_at: new Date().toISOString(),
      }, "professional");
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : "Unable to submit professional registration.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClassName =
    "mt-1.5 h-11 w-full rounded-md border border-[#cbd5e1] bg-white px-3 text-sm text-[#0f172a] placeholder:text-[#94a3b8] focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#dbeefe]";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#f3f6fa] text-[#0b1c30]">
      <div
        className="absolute inset-0 bg-cover bg-center opacity-90"
        style={{
          backgroundImage: "url('/Gemini_Generated_Image_ymun4iymun4iymun.jfif')",
        }}
      />
      <div className="absolute inset-0 bg-[#f3f6fa]/35" />

      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[#cbd5e1] bg-white/80 px-5 backdrop-blur-sm sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial home">
          <span className="flex h-9 w-9 items-center justify-center rounded bg-[#006194] text-[10px] font-bold tracking-wide text-white">KE</span>
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide">Sovereign Spatial</span>
            <span className="hidden text-[11px] text-[#64748b] sm:block">Republic of Kenya National GIS Data Mesh</span>
          </span>
        </Link>
        <Link href="/login" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#006194] hover:text-[#00527c]">
          Sign in
        </Link>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 px-5 py-8 md:grid-cols-[0.9fr_1.1fr] md:px-8">
        <section className="max-w-xl rounded-2xl border border-white/60 bg-white/75 p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)] backdrop-blur-sm sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#006194]">Create account</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#0f172a] sm:text-4xl">
            Join the national geospatial data platform
          </h1>
          <p className="mt-4 text-sm leading-6 text-[#526174]">
            Choose the access path that matches your role and complete the registration steps required for secure onboarding.
          </p>

          <div className="mt-8 rounded-xl border border-[#dbe3eb] bg-[#f8fbff] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#006194]">
              {selectedPath === "student" ? "Student onboarding" : "Professional onboarding"}
            </p>
            <ul className="mt-3 space-y-3 text-sm text-[#334155]">
              {selectedPath === "student" ? (
                <>
                  <li>• Complete your personal and academic details.</li>
                  <li>• Upload a valid student ID, admission letter, or institutional proof.</li>
                  <li>• Await administrative review before platform access is approved.</li>
                </>
              ) : (
                <>
                  <li>• Confirm your occupation, office role, and organisation details.</li>
                  <li>• Provide a professional email and official contact information.</li>
                  <li>• Submit credentials for account validation and onboarding review.</li>
                </>
              )}
            </ul>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#dbe3eb] bg-white/80 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Fast pathway</p>
              <p className="mt-2 text-sm font-semibold text-[#0f172a]">Students</p>
            </div>
            <div className="rounded-xl border border-[#dbe3eb] bg-white/80 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Verified access</p>
              <p className="mt-2 text-sm font-semibold text-[#0f172a]">Professionals & organisations</p>
            </div>
          </div>
        </section>

        <section className="w-full rounded-2xl border border-[#dbe3eb] bg-white/90 p-5 shadow-[0_12px_35px_rgba(15,23,42,0.06)] backdrop-blur-sm sm:p-7">
          <div className="grid gap-2 rounded-xl border border-[#dbe3eb] bg-[#f8fbff] p-1 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setSelectedPath("student")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                selectedPath === "student"
                  ? "bg-[#006194] text-white shadow-sm"
                  : "text-[#334155] hover:bg-white"
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => setSelectedPath("researcher")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                selectedPath === "researcher"
                  ? "bg-[#006194] text-white shadow-sm"
                  : "text-[#334155] hover:bg-white"
              }`}
            >
              Researcher
            </button>
            <button
              type="button"
              onClick={() => setSelectedPath("professional")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
                selectedPath === "professional"
                  ? "bg-[#006194] text-white shadow-sm"
                  : "text-[#334155] hover:bg-white"
              }`}
            >
              Professional & Organisation
            </button>
          </div>

          {error ? <p className="mt-4 rounded-md border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]">{error}</p> : null}
          {success ? <p className="mt-4 rounded-md border border-[#bbf7d0] bg-[#ecfdf5] px-3 py-2 text-xs text-[#166534]">{success}</p> : null}

          <div className="mt-5 border-b border-[#e2e8f0] pb-5">
            <p className="text-center text-xs text-[#64748b]">Create your account with Google</p>
            <ContinueWithGoogleButton />
            <p className="mt-2 text-center text-[11px] text-[#64748b]">You will still choose a portal and submit the information required for approval.</p>
          </div>

          {selectedPath === "student" ? (
            <form onSubmit={handleStudentSubmit} className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Student registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0f172a]">Create your student account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Full name
                  <input
                    type="text"
                    value={studentForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("fullName", event.target.value)}
                    className={inputClassName}
                    placeholder="Jane Wanjiku"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Institution / university
                  <input
                    type="text"
                    value={studentForm.institution}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("institution", event.target.value)}
                    className={inputClassName}
                    placeholder="University of Nairobi"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Student email
                  <input
                    type="email"
                    value={studentForm.studentEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("studentEmail", event.target.value)}
                    className={inputClassName}
                    placeholder="student@students.uonbi.ac.ke"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Program / course
                  <input
                    type="text"
                    value={studentForm.program}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("program", event.target.value)}
                    className={inputClassName}
                    placeholder="Geospatial Engineering"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Student identity / registration number
                  <input
                    type="text"
                    value={studentForm.studentId}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("studentId", event.target.value)}
                    className={inputClassName}
                    placeholder="UON/2024/12345"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Password
                  <input
                    type="password"
                    value={studentForm.password}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("password", event.target.value)}
                    className={inputClassName}
                    placeholder="Create a password"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Confirm password
                  <input
                    type="password"
                    value={studentForm.confirmPassword}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("confirmPassword", event.target.value)}
                    className={inputClassName}
                    placeholder="Repeat password"
                  />
                </label>

                <p className="text-[11px] text-[#64748b] sm:col-span-2">After confirming your email, you can attach your student ID or enrollment proof before submitting your application for review.</p>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                    className="mt-0.5"
                  />
                  I have read and accept the <Link href="/terms-and-conditions" className="text-[#006194] hover:text-[#00527c] underline">Terms and Conditions</Link> and <Link href="/privacy-policy" className="text-[#006194] hover:text-[#00527c] underline">Privacy Policy</Link>.
                </label>

              </div>

              <button type="submit" disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted} className="mt-6 h-11 w-full rounded-md bg-[#006194] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit student registration"}
              </button>
            </form>
          ) : selectedPath === "researcher" ? (
            <form onSubmit={handleResearcherSubmit} className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Researcher registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0f172a]">Create your researcher account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Full name
                  <input
                    type="text"
                    value={researcherForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("fullName", event.target.value)}
                    className={inputClassName}
                    placeholder="Dr. James Mwangi"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Institution / research center
                  <input
                    type="text"
                    value={researcherForm.institution}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("institution", event.target.value)}
                    className={inputClassName}
                    placeholder="Kenya Medical Research Institute"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Researcher email
                  <input
                    type="email"
                    value={researcherForm.researcherEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("researcherEmail", event.target.value)}
                    className={inputClassName}
                    placeholder="researcher@kemri.go.ke"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Field of study
                  <input
                    type="text"
                    value={researcherForm.fieldOfStudy}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("fieldOfStudy", event.target.value)}
                    className={inputClassName}
                    placeholder="Epidemiology"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Researcher identity / staff number
                  <input
                    type="text"
                    value={researcherForm.researcherId}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("researcherId", event.target.value)}
                    className={inputClassName}
                    placeholder="KEMRI/2024/RES-001"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Password
                  <input
                    type="password"
                    value={researcherForm.password}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("password", event.target.value)}
                    className={inputClassName}
                    placeholder="Create a password"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Confirm password
                  <input
                    type="password"
                    value={researcherForm.confirmPassword}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("confirmPassword", event.target.value)}
                    className={inputClassName}
                    placeholder="Repeat password"
                  />
                </label>

                <p className="text-[11px] text-[#64748b] sm:col-span-2">After confirming your email, you can attach your institutional ID or research appointment letter before submitting your application for review.</p>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                    className="mt-0.5"
                  />
                  I have read and accept the <Link href="/terms-and-conditions" className="text-[#006194] hover:text-[#00527c] underline">Terms and Conditions</Link> and <Link href="/privacy-policy" className="text-[#006194] hover:text-[#00527c] underline">Privacy Policy</Link>.
                </label>

              </div>

              <button type="submit" disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted} className="mt-6 h-11 w-full rounded-md bg-[#006194] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit researcher registration"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleProfessionalSubmit} className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Professional registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0f172a]">Create your institutional account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Full name
                  <input
                    type="text"
                    value={professionalForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("fullName", event.target.value)}
                    className={inputClassName}
                    placeholder="Dr. Grace Okoth"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Occupation / job title
                  <input
                    type="text"
                    value={professionalForm.occupation}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("occupation", event.target.value)}
                    className={inputClassName}
                    placeholder="GIS Analyst"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Role in organisation
                  <input
                    type="text"
                    value={professionalForm.role}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("role", event.target.value)}
                    className={inputClassName}
                    placeholder="Senior Data Manager"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  Organisation name
                  <input
                    type="text"
                    value={professionalForm.organizationName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("organizationName", event.target.value)}
                    className={inputClassName}
                    placeholder="Kenya National Bureau of Statistics"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Organisation type
                  <select
                    value={professionalForm.organizationType}
                    onChange={(event: ChangeEvent<HTMLSelectElement>) => handleProfessionalChange("organizationType", event.target.value)}
                    className={inputClassName}
                  >
                    <option value="">Select type</option>
                    <option value="Government agency">Government agency</option>
                    <option value="Academic institution">Academic institution</option>
                    <option value="Private company">Private company</option>
                    <option value="NGO / development partner">NGO / development partner</option>
                    <option value="Research institute">Research institute</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Professional email
                  <input
                    type="email"
                    value={professionalForm.professionalEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("professionalEmail", event.target.value)}
                    className={inputClassName}
                    placeholder="name@organization.go.ke"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Primary contact number
                  <input
                    type="tel"
                    value={professionalForm.phone}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("phone", event.target.value)}
                    className={inputClassName}
                    placeholder="+254 712 345 678"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Password
                  <input
                    type="password"
                    value={professionalForm.password}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("password", event.target.value)}
                    className={inputClassName}
                    placeholder="Create a password"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#334155]">
                  Confirm password
                  <input
                    type="password"
                    value={professionalForm.confirmPassword}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("confirmPassword", event.target.value)}
                    className={inputClassName}
                    placeholder="Repeat password"
                  />
                </label>

                <p className="text-[11px] text-[#64748b] sm:col-span-2">After confirming your email, you can attach professional credentials before submitting your application for review.</p>

                <label className="block text-xs font-semibold text-[#334155] sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(event) => setTermsAccepted(event.target.checked)}
                    className="mt-0.5"
                  />
                  I have read and accept the <Link href="/terms-and-conditions" className="text-[#006194] hover:text-[#00527c] underline">Terms and Conditions</Link> and <Link href="/privacy-policy" className="text-[#006194] hover:text-[#00527c] underline">Privacy Policy</Link>.
                </label>

              </div>

              <button type="submit" disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted} className="mt-6 h-11 w-full rounded-md bg-[#006194] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit institutional registration"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
