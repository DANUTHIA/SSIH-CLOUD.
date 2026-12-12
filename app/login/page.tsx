"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getDemoSession, hasApprovedAccess, resolveDemoLogin, setDemoSession, supabase, DEMO_LOGIN_ENABLED } from "../lib/supabase";
import ContinueWithGoogleButton from "../../features/auth/ContinueWithGoogleButton";

const portalConfig = {
  professional: {
    label: "High-Access Professionals & Organisations",
    shortLabel: "Institutional portal",
    description: "Access secure datasets, manage institutional workflows, and coordinate geospatial exchange requests.",
    accent: "Institutional access",
  },
  student: {
    label: "Students",
    shortLabel: "Student portal",
    description: "Access teaching resources, approved datasets, and learning-focused spatial tools for academic use.",
    accent: "Academic access",
  },
} as const;

function C2Mark({ className = "h-9 w-9" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      role="img"
      aria-label="SSIH logo"
    >
      <rect width="100" height="100" rx="16" fill="#0D3C25" />
      <path
        d="M25 50 C30 35, 45 35, 50 50 C55 65, 70 65, 75 50"
        stroke="#62F8B3"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="30" cy="42" r="5" fill="#62F8B3" />
      <circle cx="50" cy="50" r="5" fill="#62F8B3" />
      <circle cx="70" cy="58" r="5" fill="#62F8B3" />
      <circle cx="40" cy="58" r="5" fill="#62F8B3" />
      <circle cx="60" cy="42" r="5" fill="#62F8B3" />
      <circle cx="50" cy="50" r="8" fill="none" stroke="#62F8B3" strokeWidth="2" />
    </svg>
  );
}

function KenyaNodeMapMini({ className = "w-full h-[200px]" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 200"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Kenya node network map"
    >
      <rect width="300" height="200" fill="#0D3C25" />
      <path d="M30 150c35-20 75-15 115-35 35-18 50-45 95-55 50-12 80 15 130-8" stroke="#62F8B3" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="6 8" />
      <path d="M25 170c30-15 65-25 100-45 30-15 45-40 85-50 45-12 70 10 115-5" stroke="#62F8B3" strokeOpacity="0.2" strokeWidth="1" />
      <path d="M130 80 142 92 138 105 145 115 142 125 148 132 147 145 155 152" stroke="#1E7A55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M130 80 142 92 138 105 145 115 142 125 148 132 147 145 155 152" stroke="#62F8B3" strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      <circle cx="125" cy="75" r="4" fill="#1E7A55" stroke="#F7F4EC" strokeWidth="1" />
      <circle cx="150" cy="140" r="4" fill="#1E7A55" stroke="#F7F4EC" strokeWidth="1" />
      <circle cx="158" cy="185" r="4" fill="#1E7A55" stroke="#F7F4EC" strokeWidth="1" />
      <circle cx="200" cy="100" r="2.5" fill="#F7F4EC" stroke="#62F8B3" strokeWidth="1" />
      <circle cx="90" cy="110" r="2.5" fill="#F7F4EC" stroke="#62F8B3" strokeWidth="1" />
      <circle cx="200" cy="100" r="6" stroke="#62F8B3" strokeOpacity="0.4" />
      <circle cx="90" cy="110" r="6" stroke="#62F8B3" strokeOpacity="0.4" />
      <circle cx="55" cy="130" r="3" fill="#62F8B3" />
      <circle cx="80" cy="50" r="3" fill="#62F8B3" />
      <circle cx="175" cy="40" r="3" fill="#62F8B3" />
      <circle cx="240" cy="150" r="3" fill="#62F8B3" />
      <circle cx="260" cy="75" r="3" fill="#62F8B3" />
      <circle cx="190" cy="170" r="3" fill="#62F8B3" />
      <circle cx="40" cy="100" r="3" fill="#62F8B3" />
      <circle cx="275" cy="125" r="3" fill="#62F8B3" />
    </svg>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedPortal = searchParams.get("portal") === "student" ? "student" : "professional";
  const portal = portalConfig[selectedPortal];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(() => (
    searchParams.get("access") === "pending"
      ? "Your account is awaiting administrative approval. You can sign in after it is approved."
      : ""
  ));
  const [message] = useState(searchParams.get("reset-password") === "success" ? "Your password was reset successfully. Please sign in with your new password." : "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const demoSession = getDemoSession();
    if (demoSession) {
      router.replace("/dashboard");
      return;
    }

    if (!supabase) return;
    const client = supabase;

    let active = true;
    const checkExistingSession = async () => {
      const { data: { user } } = await client.auth.getUser();
      if (!active || !user) return;

      if (await hasApprovedAccess(user.id)) {
        router.replace("/dashboard");
        return;
      }

      await client.auth.signOut();
      if (active) setError("Your account is awaiting administrative approval. You can sign in after it is approved.");
    };

    void checkExistingSession();
    return () => { active = false; };
  }, [router]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    if (DEMO_LOGIN_ENABLED) {
      const demoLogin = resolveDemoLogin(email, password);
      if (demoLogin) {
        setDemoSession(demoLogin.email, demoLogin.name, demoLogin.portal);
        setIsSubmitting(false);
        router.replace("/dashboard");
        return;
      }
    }

    if (!supabase) {
      setError("Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, or use the demo credentials below.");
      setIsSubmitting(false);
      return;
    }

    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      const message = signInError.message.toLowerCase();

      if (message.includes("invalid api key") || message.includes("api key") || (message.includes("project") && message.includes("not found"))) {
        setError("Supabase configuration is invalid or stale. Check the project URL and anon key in .env.local, then restart the app.");
      } else if (message.includes("invalid login credentials") || message.includes("email or password") || message.includes("invalid credentials")) {
        setError("The email or password is incorrect. Please verify your account details and try again.");
      } else if (message.includes("email not confirmed") || message.includes("email is not confirmed")) {
        setError("Confirm your email using the link we sent before signing in. Check your inbox and spam folder.");
      } else {
        setError(signInError.message);
      }

      setIsSubmitting(false);
      return;
    }

    if (!data.user || !(await hasApprovedAccess(data.user.id))) {
      await supabase.auth.signOut();
      setError("Your account is awaiting administrative approval. You can sign in after it is approved.");
      setIsSubmitting(false);
      return;
    }

    router.replace("/dashboard");
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#F7F4EC] text-[#0D3C25]">
      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[#1E7A55]/20 bg-[#F7F4EC] px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark />
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide">Sovereign Spatial</span>
            <span className="hidden text-xs text-[#0D3C25]/60 sm:block">Kenya National GIS Data Mesh</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#1E7A55]" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-[#62F8B3]" /> Secure gateway
          </span>
          <Link
            href="/admin/login"
            className="whitespace-nowrap rounded-lg bg-[#EF4444] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-white transition-colors hover:bg-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444]"
            aria-label="Admin portal login"
          >
            Admin Login
          </Link>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-10 px-5 pb-10 pt-8 md:grid-cols-[1fr_420px] md:px-8 lg:gap-12">
        <section className="max-w-lg pl-0 md:pl-8">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Republic of Kenya · KNSDI Portal</p>
          <h1 className="mt-3 text-3xl font-bold leading-[0.95] tracking-tight sm:text-5xl text-balance">{portal.label}</h1>
          <p className="mt-4 max-w-md text-base leading-6 text-[#0D3C25]/70 text-pretty">{portal.description}</p>

          <div className="mt-6 flex items-center gap-3">
            <span className="rounded border border-[#62F8B3]/30 bg-[#F7F4EC] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">{portal.accent}</span>
            <Link href="/" className="text-xs font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Change portal</Link>
          </div>
        </section>

        <form onSubmit={handleSubmit} className="w-full rounded-2xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-6 shadow-[0_10px_30px_rgba(13,60,37,0.08)] sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Portal access</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0D3C25] text-balance">Sign in to your {selectedPortal === "student" ? "student" : "professional"} account</h2>
          <p className="mt-2 text-sm text-[#0D3C25]/60">Enter your registered email and password.</p>

          <div className="mt-6">
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#0D3C25]/70">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
              placeholder={selectedPortal === "student" ? "name@student.ac.ke" : "name@organization.go.ke"}
              aria-describedby="email-hint"
              aria-invalid={!!error}
            />
            <span id="email-hint" className="sr-only">Enter your registered email address</span>
          </div>

          <div className="mt-4">
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#0D3C25]/70">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20"
              aria-describedby="password-hint"
              aria-invalid={!!error}
            />
            <span id="password-hint" className="sr-only">Enter your password</span>
          </div>

          {error && (
            <p id="login-error" role="alert" className="mt-4 rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{error}</p>
          )}
          {message && (
            <p id="login-message" role="status" className="mt-4 rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{message}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 h-11 w-full rounded-lg bg-[#0D3C25] px-4 text-xs font-semibold uppercase tracking-wide text-[#F7F4EC] transition-colors duration-200 hover:bg-[#0D3C25]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[#0D3C25]"
          >
            {isSubmitting ? "Signing in..." : `Sign in to ${selectedPortal === "student" ? "student" : "professional"} portal`}
          </button>

          <div className="mt-4 flex items-center gap-3 text-xs uppercase tracking-wide text-[#0D3C25]/40" aria-hidden="true">
            <span className="h-px flex-1 bg-[#1E7A55]/20" />
            <span>or</span>
            <span className="h-px flex-1 bg-[#1E7A55]/20" />
          </div>
          <ContinueWithGoogleButton />

          <div className="mt-4 flex items-center justify-between border-t border-[#1E7A55]/20 pt-4 text-xs text-[#0D3C25]/60">
            <span>Need an account?</span>
            <Link href="/signup" className="font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Create one</Link>
          </div>
          <div className="mt-2 flex justify-center">
            <Link href="/auth/reset-password" className="font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Forgot password?</Link>
          </div>

          <p className="mt-4 text-xs leading-4 text-[#0D3C25]/50">Access is verified by the identity provider and database policies.</p>
        </form>
      </div>
      <KenyaNodeMapMini className="absolute bottom-0 right-0 w-full max-w-xs h-[200px] opacity-30 pointer-events-none md:bottom-10 md:right-10" />
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <main className="min-h-dvh bg-[#F7F4EC] text-[#0D3C25]">
        <div className="flex min-h-dvh items-center justify-center px-5">
          <div className="rounded-lg border border-[#1E7A55]/20 bg-[#F7F4EC] px-6 py-4 text-sm font-medium text-[#0D3C25]/70">
            Loading portal...
          </div>
        </div>
      </main>
    }>
      <LoginPageContent />
    </Suspense>
  );
}