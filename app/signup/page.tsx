"use client";

import Link from "next/link";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";
import ContinueWithGoogleButton from "../../features/auth/ContinueWithGoogleButton";
import { C2Mark } from "@/components/ui";

type SignUpPath = "student" | "researcher" | "professional" | "administrator" | "organization" | "ngo";

type StudentFormState = {
  fullName: string;
  institution: string;
  studentEmail: string;
  program: string;
  studentId: string;
  studyYear: string;
  phone: string;
  occupation: string;
  baseCounty: string;
  reasonForJoining: string;
  password: string;
};

type ResearcherFormState = {
  fullName: string;
  institution: string;
  researcherEmail: string;
  fieldOfStudy: string;
  researcherId: string;
  department: string;
  researchTopic: string;
  phone: string;
  occupation: string;
  baseCounty: string;
  reasonForJoining: string;
  password: string;
};

type ProfessionalFormState = {
  fullName: string;
  occupation: string;
  organizationName: string;
  organizationType: string;
  professionalEmail: string;
  phone: string;
  role: string;
  baseCounty: string;
  reasonForJoining: string;
  password: string;
};

type AdministratorFormState = {
  fullName: string;
  adminEmail: string;
  adminAccessCode: string;
  password: string;
  confirmPassword: string;
};

type OrganizationFormState = {
  fullName: string;
  organizationName: string;
  organizationType: string;
  organizationRegistrationNumber: string;
  orgEmail: string;
  phone: string;
  role: string;
  hqCounty: string;
  reasonForJoining: string;
  password: string;
};

const studentDefaults: StudentFormState = {
  fullName: "",
  institution: "",
  studentEmail: "",
  program: "",
  studentId: "",
  studyYear: "",
  phone: "",
  occupation: "",
  baseCounty: "",
  reasonForJoining: "",
  password: "",
};

const researcherDefaults: ResearcherFormState = {
  fullName: "",
  institution: "",
  researcherEmail: "",
  fieldOfStudy: "",
  researcherId: "",
  department: "",
  researchTopic: "",
  phone: "",
  occupation: "",
  baseCounty: "",
  reasonForJoining: "",
  password: "",
};

const professionalDefaults: ProfessionalFormState = {
  fullName: "",
  occupation: "",
  organizationName: "",
  organizationType: "",
  professionalEmail: "",
  phone: "",
  role: "",
  baseCounty: "",
  reasonForJoining: "",
  password: "",
};

const administratorDefaults: AdministratorFormState = {
  fullName: "",
  adminEmail: "",
  adminAccessCode: "",
  password: "",
  confirmPassword: "",
};

const organizationDefaults: OrganizationFormState = {
  fullName: "",
  organizationName: "",
  organizationType: "",
  organizationRegistrationNumber: "",
  orgEmail: "",
  phone: "",
  role: "",
  hqCounty: "",
  reasonForJoining: "",
  password: "",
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
  const [administratorForm, setAdministratorForm] = useState<AdministratorFormState>(administratorDefaults);
  const [organizationForm, setOrganizationForm] = useState<OrganizationFormState>(organizationDefaults);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rateLimitUntil, setRateLimitUntil] = useState<number | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showStudentPassword, setShowStudentPassword] = useState(false);
  const [showResearcherPassword, setShowResearcherPassword] = useState(false);
  const [showProfessionalPassword, setShowProfessionalPassword] = useState(false);
  const [showOrganizationPassword, setShowOrganizationPassword] = useState(false);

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

  const handleAdministratorChange = (field: keyof AdministratorFormState, value: string) => {
    setAdministratorForm((current) => ({ ...current, [field]: value }));
  };

  const handleOrganizationChange = (field: keyof OrganizationFormState, value: string) => {
    setOrganizationForm((current) => ({ ...current, [field]: value }));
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
    setStudentForm((current) => ({ ...current, password: "" }));
    setProfessionalForm((current) => ({ ...current, password: "" }));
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
        study_year: studentForm.studyYear.trim(),
        phone: studentForm.phone.trim(),
        occupation: studentForm.occupation.trim(),
        base_county: studentForm.baseCounty.trim(),
        reason_for_joining: studentForm.reasonForJoining.trim(),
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
        department: researcherForm.department.trim(),
        research_topic: researcherForm.researchTopic.trim(),
        phone: researcherForm.phone.trim(),
        occupation: researcherForm.occupation.trim(),
        base_county: researcherForm.baseCounty.trim(),
        reason_for_joining: researcherForm.reasonForJoining.trim(),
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
        base_county: professionalForm.baseCounty.trim(),
        reason_for_joining: professionalForm.reasonForJoining.trim(),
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

  const handleAdministratorSubmit = async (event: FormEvent<HTMLFormElement>) => {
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

      const passwordError = validatePasswordStrength(administratorForm.password);
      if (passwordError) throw new Error(passwordError);
      if (administratorForm.password !== administratorForm.confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      if (!termsAccepted) {
        throw new Error("You must accept the Terms and Conditions to register.");
      }

      const email = administratorForm.adminEmail.trim().toLowerCase();
      await submitEmailSignUp(email, administratorForm.password, {
        full_name: administratorForm.fullName.trim(),
        user_type: "administrator",
        admin_access_code: administratorForm.adminAccessCode.trim(),
        terms_accepted: "true",
        terms_accepted_at: new Date().toISOString(),
      }, "administrator");
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : "Unable to submit administrator registration.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOrganizationSubmit = async (event: FormEvent<HTMLFormElement>) => {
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

      const passwordError = validatePasswordStrength(organizationForm.password);
      if (passwordError) throw new Error(passwordError);

      if (!termsAccepted) {
        throw new Error("You must accept the Terms and Conditions to register.");
      }

      const email = organizationForm.orgEmail.trim().toLowerCase();
      await submitEmailSignUp(email, organizationForm.password, {
        full_name: organizationForm.fullName.trim(),
        user_type: "organization",
        organization_name: organizationForm.organizationName.trim(),
        organization_type: organizationForm.organizationType.trim(),
        organization_registration_number: organizationForm.organizationRegistrationNumber.trim(),
        role: organizationForm.role.trim(),
        phone: organizationForm.phone.trim(),
        hq_county: organizationForm.hqCounty.trim(),
        reason_for_joining: organizationForm.reasonForJoining.trim(),
        terms_accepted: "true",
        terms_accepted_at: new Date().toISOString(),
      }, "organization");
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : "Unable to submit organization registration.";
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputId = (field: string) => `signup-${selectedPath}-${field}`;
  const isNgoTab = selectedPath === "ngo";

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[var(--color-cream)] text-[var(--color-ink)]">
      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[var(--color-pin)]/20 bg-[var(--color-cream)] px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark />
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide">Sovereign Spatial</span>
            <span className="hidden text-xs text-[var(--color-ink)]/60 sm:block">Kenya National GIS Data Mesh</span>
          </span>
        </Link>
        <Link href="/login" className="text-xs font-semibold uppercase tracking-wide text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">
          Sign in
        </Link>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 px-5 py-8 md:grid-cols-[0.9fr_1.1fr] md:px-8">
<section className="max-w-xl rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 shadow-[0_10px_30px_rgba(13,60,37,0.08)] sm:p-8">
  <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl text-balance">
            Join the national geospatial data platform
          </h1>
          <p className="mt-4 text-base leading-6 text-[var(--color-ink)]/70 text-pretty">
            Choose the access path that matches your role and complete the registration steps required for secure onboarding.
          </p>

<div className="mt-8 rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4">
  <ul className="mt-3 space-y-3 text-sm text-[var(--color-ink)]/70 text-pretty">
              {selectedPath === "student" ? (
                <>
                  <li>Complete your personal and academic details.</li>
                  <li>Upload a valid student ID, admission letter, or institutional proof.</li>
                  <li>Await administrative review before platform access is approved.</li>
                </>
              ) : (
                <>
                  <li>Confirm your occupation, office role, and organisation details.</li>
                  <li>Provide a professional email and official contact information.</li>
                  <li>Submit credentials for account validation and onboarding review.</li>
                </>
              )}
            </ul>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-3">
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">Student</p>
            </div>
            <div className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-3">
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">Researcher</p>
            </div>
            <div className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-3">
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">Individual Professional</p>
            </div>
            <div className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-3">
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">Organization</p>
            </div>
            <div className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-3">
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">NGO</p>
            </div>
            <div className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-3 sm:col-span-3">
              <p className="mt-2 text-sm font-semibold text-[var(--color-ink)]">Administrator</p>
            </div>
          </div>
        </section>

        <section className="w-full rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-5 shadow-[0_12px_35px_rgba(13,60,37,0.1)] sm:p-7">
          <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-1" role="tablist" aria-label="Account type selection">
            <button
              type="button"
              role="tab"
              aria-selected={selectedPath === "student"}
              aria-controls="student-panel"
              id="student-tab"
              onClick={() => setSelectedPath("student")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
                selectedPath === "student"
                  ? "bg-[var(--color-ink)] text-[var(--color-cream)] shadow-sm"
                  : "text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5"
              }`}
            >
              Student
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPath === "researcher"}
              aria-controls="researcher-panel"
              id="researcher-tab"
              onClick={() => setSelectedPath("researcher")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
                selectedPath === "researcher"
                  ? "bg-[var(--color-ink)] text-[var(--color-cream)] shadow-sm"
                  : "text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5"
              }`}
            >
              Researcher
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPath === "professional"}
              aria-controls="professional-panel"
              id="professional-tab"
              onClick={() => setSelectedPath("professional")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
                selectedPath === "professional"
                  ? "bg-[var(--color-ink)] text-[var(--color-cream)] shadow-sm"
                  : "text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5"
              }`}
            >
              Individual Professional
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPath === "organization"}
              aria-controls="organization-panel"
              id="organization-tab"
              onClick={() => {
                setSelectedPath("organization");
                setOrganizationForm((current) => ({ ...current, organizationType: "" }));
              }}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-pin)] ${
                selectedPath === "organization"
                  ? "bg-[var(--color-pin)] text-[var(--color-cream)] shadow-sm"
                  : "text-[var(--color-ink)]/70 hover:bg-[var(--color-pin)]/5"
              }`}
            >
              Organization
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPath === "ngo"}
              aria-controls="organization-panel"
              id="ngo-tab"
              onClick={() => {
                setSelectedPath("ngo");
                setOrganizationForm((current) => ({ ...current, organizationType: "NGO / development partner" }));
              }}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-pin)] ${
                selectedPath === "ngo"
                  ? "bg-[var(--color-pin)] text-[var(--color-cream)] shadow-sm"
                  : "text-[var(--color-ink)]/70 hover:bg-[var(--color-pin)]/5"
              }`}
            >
              NGO
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPath === "administrator"}
              aria-controls="administrator-panel"
              id="administrator-tab"
              onClick={() => setSelectedPath("administrator")}
              className={`rounded-lg px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
                selectedPath === "administrator"
                  ? "bg-[var(--color-ink)] text-[var(--color-cream)] shadow-sm"
                  : "text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5"
              }`}
            >
              Administrator
            </button>
          </div>

          {error && (
            <p id="signup-error" role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">
              {error}
            </p>
          )}
          {success && (
            <p id="signup-success" role="status" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">
              {success}
            </p>
          )}

          <div className="mt-5 border-b border-[var(--color-pin)]/20 pb-5">
            <p className="text-center text-sm text-[var(--color-ink)]/60">Create your account with Google</p>
            <ContinueWithGoogleButton />
            <p className="mt-2 text-center text-xs text-[var(--color-ink)]/60">You will still choose a portal and submit the information required for approval.</p>
          </div>

          {selectedPath === "student" ? (
            <form onSubmit={handleStudentSubmit} id="student-panel" role="tabpanel" aria-labelledby="student-tab" className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Student registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Create your student account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={inputId("fullName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Full name
                  <input
                    id={inputId("fullName")}
                    type="text"
                    value={studentForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("fullName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Jane Wanjiku"
                    aria-describedby={`${inputId("fullName")}-hint`}
                  />
                  <span id={`${inputId("fullName")}-hint`} className="sr-only">Enter your full legal name</span>
                </label>

                <label htmlFor={inputId("institution")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Institution / university
                  <input
                    id={inputId("institution")}
                    type="text"
                    value={studentForm.institution}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("institution", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="University of Nairobi"
                    aria-describedby={`${inputId("institution")}-hint`}
                  />
                  <span id={`${inputId("institution")}-hint`} className="sr-only">Enter your institution or university name</span>
                </label>

                <label htmlFor={inputId("studentEmail")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Student email
                  <input
                    id={inputId("studentEmail")}
                    type="email"
                    value={studentForm.studentEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("studentEmail", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="student@students.uonbi.ac.ke"
                    aria-describedby={`${inputId("studentEmail")}-hint`}
                  />
                  <span id={`${inputId("studentEmail")}-hint`} className="sr-only">Enter your student email address</span>
                </label>

                <label htmlFor={inputId("program")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Program / course
                  <input
                    id={inputId("program")}
                    type="text"
                    value={studentForm.program}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("program", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Geospatial Engineering"
                    aria-describedby={`${inputId("program")}-hint`}
                  />
                  <span id={`${inputId("program")}-hint`} className="sr-only">Enter your program or course of study</span>
                </label>

                <label htmlFor={inputId("studentId")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Student identity / registration number
                  <input
                    id={inputId("studentId")}
                    type="text"
                    value={studentForm.studentId}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("studentId", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="UON/2024/12345"
                    aria-describedby={`${inputId("studentId")}-hint`}
                  />
                  <span id={`${inputId("studentId")}-hint`} className="sr-only">Enter your student ID or registration number</span>
                </label>

                <label htmlFor={inputId("studyYear")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Year of study
                  <input
                    id={inputId("studyYear")}
                    type="text"
                    value={studentForm.studyYear}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("studyYear", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Year 3"
                    aria-describedby={`${inputId("studyYear")}-hint`}
                  />
                  <span id={`${inputId("studyYear")}-hint`} className="sr-only">Enter your year of study</span>
                </label>

                <label htmlFor={inputId("phone")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Phone number
                  <input
                    id={inputId("phone")}
                    type="tel"
                    value={studentForm.phone}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("phone", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="+254 712 345 678"
                    aria-describedby={`${inputId("phone")}-hint`}
                  />
                  <span id={`${inputId("phone")}-hint`} className="sr-only">Enter your phone number</span>
                </label>

                <label htmlFor={inputId("occupation")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Occupation
                  <input
                    id={inputId("occupation")}
                    type="text"
                    value={studentForm.occupation}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("occupation", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Student"
                    aria-describedby={`${inputId("occupation")}-hint`}
                  />
                  <span id={`${inputId("occupation")}-hint`} className="sr-only">Enter your occupation</span>
                </label>

                <label htmlFor={inputId("baseCounty")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Base county (optional)
                  <input
                    id={inputId("baseCounty")}
                    type="text"
                    value={studentForm.baseCounty}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("baseCounty", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Nairobi"
                    aria-describedby={`${inputId("baseCounty")}-hint`}
                  />
                  <span id={`${inputId("baseCounty")}-hint`} className="sr-only">Enter your base county</span>
                </label>

                <label htmlFor={inputId("reasonForJoining")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Reason for joining (optional)
                  <textarea
                    id={inputId("reasonForJoining")}
                    value={studentForm.reasonForJoining}
                    onChange={(event: ChangeEvent<HTMLTextAreaElement>) => handleStudentChange("reasonForJoining", event.target.value)}
                    className="mt-1.5 h-20 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Tell us how you plan to use the platform"
                    aria-describedby={`${inputId("reasonForJoining")}-hint`}
                  />
                  <span id={`${inputId("reasonForJoining")}-hint`} className="sr-only">Enter your reason for joining</span>
                </label>

                <div className="relative sm:col-span-2">
                  <label htmlFor={inputId("password")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                    Password
                    <input
                      id={inputId("password")}
                      type={showStudentPassword ? "text" : "password"}
                      value={studentForm.password}
                      onChange={(event: ChangeEvent<HTMLInputElement>) => handleStudentChange("password", event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] pl-3 pr-14 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      placeholder="Create a password"
                      aria-describedby={`${inputId("password")}-hint`}
                      autoComplete="new-password"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowStudentPassword((current) => !current)}
                    aria-label={showStudentPassword ? "Hide password" : "Show password"}
                    aria-pressed={showStudentPassword}
                    className="absolute right-2 top-[30px] flex h-8 items-center rounded px-2 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                  >
                    {showStudentPassword ? "Hide" : "Show"}
                  </button>
                  <span id={`${inputId("password")}-hint`} className="sr-only">Create a password, at least 8 characters with letters and numbers</span>
                </div>

                <p id={`${inputId("proof-hint")}`} className="text-sm text-[var(--color-ink)]/60 sm:col-span-2">After confirming your email, you can attach your student ID or enrollment proof before submitting your application for review.</p>

                <fieldset className="sm:col-span-2" aria-describedby={`${inputId("terms-hint")}`}>
                  <legend className="sr-only">Terms and conditions acceptance</legend>
                  <label htmlFor={inputId("terms")} className="flex items-start gap-2 text-xs font-semibold text-[var(--color-ink)]/70">
                    <input
                      id={inputId("terms")}
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[var(--color-pin)]/30 text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      aria-describedby={`${inputId("terms-hint")}`}
                    />
                    I have read and accept the
                    <Link href="/terms-and-conditions" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Terms and Conditions</Link>
                    and
                    <Link href="/privacy-policy" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Privacy Policy</Link>.
                  </label>
                  <span id={`${inputId("terms-hint")}`} className="sr-only">You must accept the terms and conditions to register</span>
                </fieldset>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
                aria-describedby={!termsAccepted ? `${inputId("terms-hint")}` : rateLimitUntil !== null ? "signup-error" : undefined}
              >
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit student registration"}
              </button>
            </form>
          ) : selectedPath === "researcher" ? (
            <form onSubmit={handleResearcherSubmit} id="researcher-panel" role="tabpanel" aria-labelledby="researcher-tab" className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Researcher registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Create your researcher account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={inputId("fullName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Full name
                  <input
                    id={inputId("fullName")}
                    type="text"
                    value={researcherForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("fullName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Dr. James Mwangi"
                    aria-describedby={`${inputId("fullName")}-hint`}
                  />
                  <span id={`${inputId("fullName")}-hint`} className="sr-only">Enter your full legal name</span>
                </label>

                <label htmlFor={inputId("institution")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Institution / research center
                  <input
                    id={inputId("institution")}
                    type="text"
                    value={researcherForm.institution}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("institution", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Kenya Medical Research Institute"
                    aria-describedby={`${inputId("institution")}-hint`}
                  />
                  <span id={`${inputId("institution")}-hint`} className="sr-only">Enter your institution or research center name</span>
                </label>

                <label htmlFor={inputId("researcherEmail")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Researcher email
                  <input
                    id={inputId("researcherEmail")}
                    type="email"
                    value={researcherForm.researcherEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("researcherEmail", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="researcher@kemri.go.ke"
                    aria-describedby={`${inputId("researcherEmail")}-hint`}
                  />
                  <span id={`${inputId("researcherEmail")}-hint`} className="sr-only">Enter your researcher email address</span>
                </label>

                <label htmlFor={inputId("fieldOfStudy")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Field of study
                  <input
                    id={inputId("fieldOfStudy")}
                    type="text"
                    value={researcherForm.fieldOfStudy}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("fieldOfStudy", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Epidemiology"
                    aria-describedby={`${inputId("fieldOfStudy")}-hint`}
                  />
                  <span id={`${inputId("fieldOfStudy")}-hint`} className="sr-only">Enter your field of study</span>
                </label>

                <label htmlFor={inputId("researcherId")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Researcher identity / staff number
                  <input
                    id={inputId("researcherId")}
                    type="text"
                    value={researcherForm.researcherId}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("researcherId", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="KEMRI/2024/RES-001"
                    aria-describedby={`${inputId("researcherId")}-hint`}
                  />
                  <span id={`${inputId("researcherId")}-hint`} className="sr-only">Enter your researcher ID or staff number</span>
                </label>

                <label htmlFor={inputId("department")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Department
                  <input
                    id={inputId("department")}
                    type="text"
                    value={researcherForm.department}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("department", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Epidemiology"
                    aria-describedby={`${inputId("department")}-hint`}
                  />
                  <span id={`${inputId("department")}-hint`} className="sr-only">Enter your department</span>
                </label>

                <label htmlFor={inputId("researchTopic")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Research topic
                  <input
                    id={inputId("researchTopic")}
                    type="text"
                    value={researcherForm.researchTopic}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("researchTopic", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Spatial data quality"
                    aria-describedby={`${inputId("researchTopic")}-hint`}
                  />
                  <span id={`${inputId("researchTopic")}-hint`} className="sr-only">Enter your research topic</span>
                </label>

                <label htmlFor={inputId("phone")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Phone number
                  <input
                    id={inputId("phone")}
                    type="tel"
                    value={researcherForm.phone}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("phone", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="+254 712 345 678"
                    aria-describedby={`${inputId("phone")}-hint`}
                  />
                  <span id={`${inputId("phone")}-hint`} className="sr-only">Enter your phone number</span>
                </label>

                <label htmlFor={inputId("occupation")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Occupation
                  <input
                    id={inputId("occupation")}
                    type="text"
                    value={researcherForm.occupation}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("occupation", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Researcher"
                    aria-describedby={`${inputId("occupation")}-hint`}
                  />
                  <span id={`${inputId("occupation")}-hint`} className="sr-only">Enter your occupation</span>
                </label>

                <label htmlFor={inputId("baseCounty")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Base county (optional)
                  <input
                    id={inputId("baseCounty")}
                    type="text"
                    value={researcherForm.baseCounty}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("baseCounty", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Nairobi"
                    aria-describedby={`${inputId("baseCounty")}-hint`}
                  />
                  <span id={`${inputId("baseCounty")}-hint`} className="sr-only">Enter your base county</span>
                </label>

                <label htmlFor={inputId("reasonForJoining")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Reason for joining (optional)
                  <textarea
                    id={inputId("reasonForJoining")}
                    value={researcherForm.reasonForJoining}
                    onChange={(event: ChangeEvent<HTMLTextAreaElement>) => handleResearcherChange("reasonForJoining", event.target.value)}
                    className="mt-1.5 h-20 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Tell us how you plan to use the platform"
                    aria-describedby={`${inputId("reasonForJoining")}-hint`}
                  />
                  <span id={`${inputId("reasonForJoining")}-hint`} className="sr-only">Enter your reason for joining</span>
                </label>

                <div className="relative sm:col-span-2">
                  <label htmlFor={inputId("password")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                    Password
                    <input
                      id={inputId("password")}
                      type={showResearcherPassword ? "text" : "password"}
                      value={researcherForm.password}
                      onChange={(event: ChangeEvent<HTMLInputElement>) => handleResearcherChange("password", event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] pl-3 pr-14 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      placeholder="Create a password"
                      aria-describedby={`${inputId("password")}-hint`}
                      autoComplete="new-password"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowResearcherPassword((current) => !current)}
                    aria-label={showResearcherPassword ? "Hide password" : "Show password"}
                    aria-pressed={showResearcherPassword}
                    className="absolute right-2 top-[30px] flex h-8 items-center rounded px-2 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                  >
                    {showResearcherPassword ? "Hide" : "Show"}
                  </button>
                  <span id={`${inputId("password")}-hint`} className="sr-only">Create a password, at least 8 characters with letters and numbers</span>
                </div>

                <p id={`${inputId("proof-hint")}`} className="text-sm text-[var(--color-ink)]/60 sm:col-span-2">After confirming your email, you can attach your institutional ID or research appointment letter before submitting your application for review.</p>

                <fieldset className="sm:col-span-2" aria-describedby={`${inputId("terms-hint")}`}>
                  <legend className="sr-only">Terms and conditions acceptance</legend>
                  <label htmlFor={inputId("terms")} className="flex items-start gap-2 text-xs font-semibold text-[var(--color-ink)]/70">
                    <input
                      id={inputId("terms")}
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[var(--color-pin)]/30 text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      aria-describedby={`${inputId("terms-hint")}`}
                    />
                    I have read and accept the
                    <Link href="/terms-and-conditions" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Terms and Conditions</Link>
                    and
                    <Link href="/privacy-policy" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Privacy Policy</Link>.
                  </label>
                  <span id={`${inputId("terms-hint")}`} className="sr-only">You must accept the terms and conditions to register</span>
                </fieldset>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
                aria-describedby={!termsAccepted ? `${inputId("terms-hint")}` : rateLimitUntil !== null ? "signup-error" : undefined}
              >
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit researcher registration"}
              </button>
            </form>
          ) : selectedPath === "professional" ? (
            <form onSubmit={handleProfessionalSubmit} id="professional-panel" role="tabpanel" aria-labelledby="professional-tab" className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Professional registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Create your institutional account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={inputId("fullName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Full name
                  <input
                    id={inputId("fullName")}
                    type="text"
                    value={professionalForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("fullName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Dr. Grace Okoth"
                    aria-describedby={`${inputId("fullName")}-hint`}
                  />
                  <span id={`${inputId("fullName")}-hint`} className="sr-only">Enter your full legal name</span>
                </label>

                <label htmlFor={inputId("occupation")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Occupation / job title
                  <input
                    id={inputId("occupation")}
                    type="text"
                    value={professionalForm.occupation}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("occupation", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="GIS Analyst"
                    aria-describedby={`${inputId("occupation")}-hint`}
                  />
                  <span id={`${inputId("occupation")}-hint`} className="sr-only">Enter your occupation or job title</span>
                </label>

                <label htmlFor={inputId("role")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Role in organisation
                  <input
                    id={inputId("role")}
                    type="text"
                    value={professionalForm.role}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("role", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Senior Data Manager"
                    aria-describedby={`${inputId("role")}-hint`}
                  />
                  <span id={`${inputId("role")}-hint`} className="sr-only">Enter your role in the organisation</span>
                </label>

                <label htmlFor={inputId("organizationName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Organisation name
                  <input
                    id={inputId("organizationName")}
                    type="text"
                    value={professionalForm.organizationName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("organizationName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Kenya National Bureau of Statistics"
                    aria-describedby={`${inputId("organizationName")}-hint`}
                  />
                  <span id={`${inputId("organizationName")}-hint`} className="sr-only">Enter your organisation name</span>
                </label>

                <label htmlFor={inputId("organizationType")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Organisation type
                  <select
                    id={inputId("organizationType")}
                    value={professionalForm.organizationType}
                    onChange={(event: ChangeEvent<HTMLSelectElement>) => handleProfessionalChange("organizationType", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    aria-describedby={`${inputId("organizationType")}-hint`}
                  >
                    <option value="">Select type</option>
                    <option value="Government agency">Government agency</option>
                    <option value="Academic institution">Academic institution</option>
                    <option value="Private company">Private company</option>
                    <option value="NGO / development partner">NGO / development partner</option>
                    <option value="Research institute">Research institute</option>
                  </select>
                  <span id={`${inputId("organizationType")}-hint`} className="sr-only">Select your organisation type</span>
                </label>

                <label htmlFor={inputId("professionalEmail")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Professional email
                  <input
                    id={inputId("professionalEmail")}
                    type="email"
                    value={professionalForm.professionalEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("professionalEmail", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="name@organization.go.ke"
                    aria-describedby={`${inputId("professionalEmail")}-hint`}
                  />
                  <span id={`${inputId("professionalEmail")}-hint`} className="sr-only">Enter your professional email address</span>
                </label>

                <label htmlFor={inputId("phone")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Primary contact number
                  <input
                    id={inputId("phone")}
                    type="tel"
                    value={professionalForm.phone}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("phone", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="+254 712 345 678"
                    aria-describedby={`${inputId("phone")}-hint`}
                  />
                  <span id={`${inputId("phone")}-hint`} className="sr-only">Enter your primary contact number</span>
                </label>

                <label htmlFor={inputId("baseCounty")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Base county (optional)
                  <input
                    id={inputId("baseCounty")}
                    type="text"
                    value={professionalForm.baseCounty}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("baseCounty", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Nairobi"
                    aria-describedby={`${inputId("baseCounty")}-hint`}
                  />
                  <span id={`${inputId("baseCounty")}-hint`} className="sr-only">Enter your base county</span>
                </label>

                <label htmlFor={inputId("reasonForJoining")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Reason for joining (optional)
                  <textarea
                    id={inputId("reasonForJoining")}
                    value={professionalForm.reasonForJoining}
                    onChange={(event: ChangeEvent<HTMLTextAreaElement>) => handleProfessionalChange("reasonForJoining", event.target.value)}
                    className="mt-1.5 h-20 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Tell us how you plan to use the platform"
                    aria-describedby={`${inputId("reasonForJoining")}-hint`}
                  />
                  <span id={`${inputId("reasonForJoining")}-hint`} className="sr-only">Enter your reason for joining</span>
                </label>

                <div className="relative sm:col-span-2">
                  <label htmlFor={inputId("password")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                    Password
                    <input
                      id={inputId("password")}
                      type={showProfessionalPassword ? "text" : "password"}
                      value={professionalForm.password}
                      onChange={(event: ChangeEvent<HTMLInputElement>) => handleProfessionalChange("password", event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] pl-3 pr-14 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      placeholder="Create a password"
                      aria-describedby={`${inputId("password")}-hint`}
                      autoComplete="new-password"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowProfessionalPassword((current) => !current)}
                    aria-label={showProfessionalPassword ? "Hide password" : "Show password"}
                    aria-pressed={showProfessionalPassword}
                    className="absolute right-2 top-[30px] flex h-8 items-center rounded px-2 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                  >
                    {showProfessionalPassword ? "Hide" : "Show"}
                  </button>
                  <span id={`${inputId("password")}-hint`} className="sr-only">Create a password, at least 8 characters with letters and numbers</span>
                </div>

                <p id={`${inputId("proof-hint")}`} className="text-sm text-[var(--color-ink)]/60 sm:col-span-2">After confirming your email, you can attach professional credentials before submitting your application for review.</p>

                <fieldset className="sm:col-span-2" aria-describedby={`${inputId("terms-hint")}`}>
                  <legend className="sr-only">Terms and conditions acceptance</legend>
                  <label htmlFor={inputId("terms")} className="flex items-start gap-2 text-xs font-semibold text-[var(--color-ink)]/70">
                    <input
                      id={inputId("terms")}
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[var(--color-pin)]/30 text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      aria-describedby={`${inputId("terms-hint")}`}
                    />
                    I have read and accept the
                    <Link href="/terms-and-conditions" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Terms and Conditions</Link>
                    and
                    <Link href="/privacy-policy" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Privacy Policy</Link>.
                  </label>
                  <span id={`${inputId("terms-hint")}`} className="sr-only">You must accept the terms and conditions to register</span>
                </fieldset>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
                aria-describedby={!termsAccepted ? `${inputId("terms-hint")}` : rateLimitUntil !== null ? "signup-error" : undefined}
              >
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit institutional registration"}
              </button>
            </form>
          ) : selectedPath === "administrator" ? (
            <form onSubmit={handleAdministratorSubmit} id="administrator-panel" role="tabpanel" aria-labelledby="administrator-tab" className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Administrator registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Create your platform administrator account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={inputId("fullName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Full name
                  <input
                    id={inputId("fullName")}
                    type="text"
                    value={administratorForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleAdministratorChange("fullName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Mark Omars"
                    aria-describedby={`${inputId("fullName")}-hint`}
                  />
                  <span id={`${inputId("fullName")}-hint`} className="sr-only">Enter your full legal name</span>
                </label>

                <label htmlFor={inputId("adminEmail")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Administrator email
                  <input
                    id={inputId("adminEmail")}
                    type="email"
                    value={administratorForm.adminEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleAdministratorChange("adminEmail", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="admin@ssih.go.ke"
                    aria-describedby={`${inputId("adminEmail")}-hint`}
                  />
                  <span id={`${inputId("adminEmail")}-hint`} className="sr-only">Enter your administrator email address</span>
                </label>

                <label htmlFor={inputId("adminAccessCode")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Admin access code
                  <input
                    id={inputId("adminAccessCode")}
                    type="text"
                    value={administratorForm.adminAccessCode}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleAdministratorChange("adminAccessCode", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="SSIH-ADMIN-XXXX"
                    aria-describedby={`${inputId("adminAccessCode")}-hint`}
                  />
                  <span id={`${inputId("adminAccessCode")}-hint`} className="sr-only">Enter the admin access code provided by the platform</span>
                </label>

                <label htmlFor={inputId("password")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Password
                  <input
                    id={inputId("password")}
                    type="password"
                    value={administratorForm.password}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleAdministratorChange("password", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Create a password"
                    aria-describedby={`${inputId("password")}-hint`}
                    autoComplete="new-password"
                  />
                  <span id={`${inputId("password")}-hint`} className="sr-only">Create a password, at least 8 characters with letters and numbers</span>
                </label>

                <label htmlFor={inputId("confirmPassword")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Confirm password
                  <input
                    id={inputId("confirmPassword")}
                    type="password"
                    value={administratorForm.confirmPassword}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleAdministratorChange("confirmPassword", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Repeat password"
                    aria-describedby={`${inputId("confirmPassword")}-hint`}
                    autoComplete="new-password"
                  />
                  <span id={`${inputId("confirmPassword")}-hint`} className="sr-only">Repeat your password for confirmation</span>
                </label>

                <p id={`${inputId("proof-hint")}`} className="text-sm text-[var(--color-ink)]/60 sm:col-span-2">Administrator accounts require an access code and are subject to enhanced security review. 2FA will be enforced on first login.</p>

                <fieldset className="sm:col-span-2" aria-describedby={`${inputId("terms-hint")}`}>
                  <legend className="sr-only">Terms and conditions acceptance</legend>
                  <label htmlFor={inputId("terms")} className="flex items-start gap-2 text-xs font-semibold text-[var(--color-ink)]/70">
                    <input
                      id={inputId("terms")}
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[var(--color-pin)]/30 text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      aria-describedby={`${inputId("terms-hint")}`}
                    />
                    I have read and accept the
                    <Link href="/terms-and-conditions" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Terms and Conditions</Link>
                    and
                    <Link href="/privacy-policy" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Privacy Policy</Link>.
                  </label>
                  <span id={`${inputId("terms-hint")}`} className="sr-only">You must accept the terms and conditions to register</span>
                </fieldset>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
                aria-describedby={!termsAccepted ? `${inputId("terms-hint")}` : rateLimitUntil !== null ? "signup-error" : undefined}
              >
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit administrator registration"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleOrganizationSubmit} id="organization-panel" role="tabpanel" aria-labelledby={isNgoTab ? "ngo-tab" : "organization-tab"} className="mt-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Organization / NGO registration</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Create your organization representative account</h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label htmlFor={inputId("fullName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Contact person
                  <input
                    id={inputId("fullName")}
                    type="text"
                    value={organizationForm.fullName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleOrganizationChange("fullName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Jane Wanjiku"
                    aria-describedby={`${inputId("fullName")}-hint`}
                  />
                  <span id={`${inputId("fullName")}-hint`} className="sr-only">Enter the contact person&apos;s full legal name</span>
                </label>

                <label htmlFor={inputId("organizationName")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  {isNgoTab ? "NGO name" : "Organisation name"}
                  <input
                    id={inputId("organizationName")}
                    type="text"
                    value={organizationForm.organizationName}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleOrganizationChange("organizationName", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Kenya Red Cross Society"
                    aria-describedby={`${inputId("organizationName")}-hint`}
                  />
                  <span id={`${inputId("organizationName")}-hint`} className="sr-only">{isNgoTab ? "Enter your NGO name" : "Enter your organisation name"}</span>
                </label>

                <label htmlFor={inputId("organizationType")} className={`block text-xs font-semibold text-[var(--color-ink)]/70 ${isNgoTab ? "hidden" : ""}`}>
                  Organisation type
                  <select
                    id={inputId("organizationType")}
                    value={organizationForm.organizationType}
                    onChange={(event: ChangeEvent<HTMLSelectElement>) => handleOrganizationChange("organizationType", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    aria-describedby={`${inputId("organizationType")}-hint`}
                  >
                    <option value="">Select type</option>
                    <option value="Government agency">Government agency</option>
                    <option value="Academic institution">Academic institution</option>
                    <option value="Private company">Private company</option>
                    <option value="NGO / development partner">NGO / development partner</option>
                    <option value="Research institute">Research institute</option>
                    <option value="Community organization">Community organization</option>
                    <option value="International organization">International organization</option>
                  </select>
                  <span id={`${inputId("organizationType")}-hint`} className="sr-only">Select your organisation type</span>
                </label>

                <label htmlFor={inputId("hqCounty")} className="block text-xs font-semibold text-[var(--color-ink)]/70 hq-county">
                  HQ county (optional)
                  <input
                    id={inputId("hqCounty")}
                    type="text"
                    value={organizationForm.hqCounty}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleOrganizationChange("hqCounty", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Nairobi"
                    aria-describedby={`${inputId("hqCounty")}-hint`}
                  />
                  <span id={`${inputId("hqCounty")}-hint`} className="sr-only">Enter your HQ county</span>
                </label>

                <label htmlFor={inputId("reasonForJoining")} className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
                  Reason for joining (optional)
                  <textarea
                    id={inputId("reasonForJoining")}
                    value={organizationForm.reasonForJoining}
                    onChange={(event: ChangeEvent<HTMLTextAreaElement>) => handleOrganizationChange("reasonForJoining", event.target.value)}
                    className="mt-1.5 h-20 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="Tell us how your organisation plans to use the platform"
                    aria-describedby={`${inputId("reasonForJoining")}-hint`}
                  />
                  <span id={`${inputId("reasonForJoining")}-hint`} className="sr-only">Enter your reason for joining</span>
                </label>

                <label htmlFor={inputId("orgEmail")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Organisation email
                  <input
                    id={inputId("orgEmail")}
                    type="email"
                    value={organizationForm.orgEmail}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleOrganizationChange("orgEmail", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="info@kenyaredcross.org"
                    aria-describedby={`${inputId("orgEmail")}-hint`}
                  />
                  <span id={`${inputId("orgEmail")}-hint`} className="sr-only">Enter your organisation email address</span>
                </label>

                <label htmlFor={inputId("phone")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                  Primary contact number
                  <input
                    id={inputId("phone")}
                    type="tel"
                    value={organizationForm.phone}
                    onChange={(event: ChangeEvent<HTMLInputElement>) => handleOrganizationChange("phone", event.target.value)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                    placeholder="+254 712 345 678"
                    aria-describedby={`${inputId("phone")}-hint`}
                  />
                  <span id={`${inputId("phone")}-hint`} className="sr-only">Enter your primary contact number</span>
                </label>

                <div className="relative sm:col-span-2">
                  <label htmlFor={inputId("password")} className="block text-xs font-semibold text-[var(--color-ink)]/70">
                    Password
                    <input
                      id={inputId("password")}
                      type={showOrganizationPassword ? "text" : "password"}
                      value={organizationForm.password}
                      onChange={(event: ChangeEvent<HTMLInputElement>) => handleOrganizationChange("password", event.target.value)}
                      className="mt-1.5 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] pl-3 pr-14 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      placeholder="Create a password"
                      aria-describedby={`${inputId("password")}-hint`}
                      autoComplete="new-password"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowOrganizationPassword((current) => !current)}
                    aria-label={showOrganizationPassword ? "Hide password" : "Show password"}
                    aria-pressed={showOrganizationPassword}
                    className="absolute right-2 top-[30px] flex h-8 items-center rounded px-2 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                  >
                    {showOrganizationPassword ? "Hide" : "Show"}
                  </button>
                  <span id={`${inputId("password")}-hint`} className="sr-only">Create a password, at least 8 characters with letters and numbers</span>
                </div>

                <p id={`${inputId("proof-hint")}`} className="text-sm text-[var(--color-ink)]/60 sm:col-span-2">After confirming your email, you can attach your organisation registration certificate before submitting your application for review.</p>

                <fieldset className="sm:col-span-2" aria-describedby={`${inputId("terms-hint")}`}>
                  <legend className="sr-only">Terms and conditions acceptance</legend>
                  <label htmlFor={inputId("terms")} className="flex items-start gap-2 text-xs font-semibold text-[var(--color-ink)]/70">
                    <input
                      id={inputId("terms")}
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(event) => setTermsAccepted(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[var(--color-pin)]/30 text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      aria-describedby={`${inputId("terms-hint")}`}
                    />
                    I have read and accept the
                    <Link href="/terms-and-conditions" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Terms and Conditions</Link>
                    and
                    <Link href="/privacy-policy" className="text-[var(--color-pin)] hover:text-[var(--color-ink)] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Privacy Policy</Link>.
                  </label>
                  <span id={`${inputId("terms-hint")}`} className="sr-only">You must accept the terms and conditions to register</span>
                </fieldset>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || rateLimitUntil !== null || !termsAccepted}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-pin)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-pin)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[var(--color-pin)]"
                aria-describedby={!termsAccepted ? `${inputId("terms-hint")}` : rateLimitUntil !== null ? "signup-error" : undefined}
              >
                {isSubmitting ? "Submitting..." : rateLimitUntil !== null ? "Please wait..." : "Submit organization registration"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}