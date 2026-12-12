"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase, hasVerifiedEmail } from "@/app/lib/supabase";
import ContinueWithGoogleButton from "../../../features/auth/ContinueWithGoogleButton";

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

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState(() => (searchParams.get("denied") === "1" ? "Admin access required." : ""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const checkExistingSession = async () => {
      const { data: { user } } = await client.auth.getUser();
      if (!active || !user) return;
      if (await hasApprovedAdminAccess(user.id)) {
        router.replace("/admin");
        return;
      }
    };
    void checkExistingSession();
    return () => { active = false; };
  }, [router]);

  const hasApprovedAdminAccess = async (uid: string) => {
    if (!supabase) return false;
    const { data, error } = await supabase
      .from("user_authorizations")
      .select("is_platform_admin, access_status, is_active, admin_2fa_enforced, two_factor_enabled")
      .eq("user_id", uid)
      .maybeSingle();
    return !error && data?.is_platform_admin && data?.access_status === "approved" && data?.is_active;
  };

  const handleCredentialsSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    if (!supabase) {
      setError("Supabase is not configured.");
      setIsSubmitting(false);
      return;
    }

    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError("Invalid email or password.");
      setIsSubmitting(false);
      return;
    }

    if (!data.user) {
      setError("Authentication failed.");
      setIsSubmitting(false);
      return;
    }

    const { data: authData, error: authError } = await supabase
      .from("user_authorizations")
      .select("is_platform_admin, access_status, is_active, admin_2fa_enforced, two_factor_enabled")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (authError || !authData || !authData.is_platform_admin) {
      await supabase.auth.signOut();
      setError("Admin access required.");
      setIsSubmitting(false);
      return;
    }

    if (authData.access_status !== "approved" || !authData.is_active) {
      await supabase.auth.signOut();
      setError("Admin account is not active or approved.");
      setIsSubmitting(false);
      return;
    }

    if (authData.admin_2fa_enforced && authData.two_factor_enabled) {
      setUserId(data.user.id);
      setStep("2fa");
      setIsSubmitting(false);
      return;
    }

    router.replace("/admin");
  };

  const handle2FASubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    if (!supabase || !userId) {
      setError("Session expired. Please sign in again.");
      setIsSubmitting(false);
      return;
    }

    const { data: authData, error: authError } = await supabase
      .from("user_authorizations")
      .select("two_factor_secret, two_factor_backup_codes")
      .eq("user_id", userId)
      .maybeSingle();

    if (authError || !authData) {
      setError("Could not verify 2FA.");
      setIsSubmitting(false);
      return;
    }

    const { OTP, verify } = await import("otplib");
    const secret = authData.two_factor_secret;
    if (!secret) {
      setError("2FA not configured for this account.");
      setIsSubmitting(false);
      return;
    }

    let isValid = false;
    const normalizedCode = totpCode.trim().replace(/\s/g, "");
    
    if (normalizedCode.length === 6 && /^\d{6}$/.test(normalizedCode)) {
      isValid = verify({ token: normalizedCode, secret }).valid;
    } else if (authData.two_factor_backup_codes?.includes(normalizedCode.toUpperCase())) {
      isValid = true;
      const newCodes = authData.two_factor_backup_codes.filter(c => c !== normalizedCode.toUpperCase());
      await supabase
        .from("user_authorizations")
        .update({ two_factor_backup_codes: newCodes })
        .eq("user_id", userId);
    }

    if (!isValid) {
      setError("Invalid 2FA code or backup code.");
      setIsSubmitting(false);
      return;
    }

    router.replace("/admin");
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#F7F4EC] text-[#0D3C25]">
      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[#1E7A55]/20 bg-[#F7F4EC] px-5 sm:px-8">
        <a href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark />
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide">Sovereign Spatial</span>
            <span className="hidden text-xs text-[#0D3C25]/60 sm:block">Kenya National GIS Data Mesh</span>
          </span>
        </a>
        <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[#EF4444]" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" /> Admin Portal
        </span>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-md items-center gap-10 px-5 pb-10 pt-8">
        <section className="max-w-lg pl-0 md:pl-8 hidden md:block">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Republic of Kenya · KNSDI Admin Portal</p>
          <h1 className="mt-3 text-3xl font-bold leading-[0.95] tracking-tight sm:text-5xl text-balance">Platform Administration</h1>
          <p className="mt-4 max-w-md text-base leading-6 text-[#0D3C25]/70 text-pretty">
            Secure access for platform administrators. Two-factor authentication is enforced.
          </p>
        </section>

        <form onSubmit={step === "credentials" ? handleCredentialsSubmit : handle2FASubmit} className="w-full rounded-2xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-6 shadow-[0_10px_30px_rgba(13,60,37,0.08)] sm:p-8">
          {step === "credentials" ? (
            <>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#EF4444]">Administrator Access</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0D3C25] text-balance">Sign in to admin portal</h2>
              <p className="mt-2 text-sm text-[#0D3C25]/60">Enter your admin credentials. 2FA will be required.</p>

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
                  placeholder="admin@ssih.go.ke"
                  aria-describedby="email-hint"
                  aria-invalid={!!error}
                />
                <span id="email-hint" className="sr-only">Enter your admin email address</span>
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

              <ContinueWithGoogleButton next="/admin" />

              {error && (
                <p id="login-error" role="alert" className="mt-4 rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] px-3 py-2 text-sm text-[#EF4444]">{error}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 h-11 w-full rounded-lg bg-[#EF4444] px-4 text-xs font-semibold uppercase tracking-wide text-white transition-colors duration-200 hover:bg-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[#EF4444]"
              >
                {isSubmitting ? "Signing in..." : "Continue to 2FA"}
              </button>

              <div className="mt-4 flex items-center justify-between border-t border-[#1E7A55]/20 pt-4 text-xs text-[#0D3C25]/60">
                <span>Not an admin?</span>
                <a href="/login" className="font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">User portal</a>
              </div>
              <div className="mt-2 flex justify-center">
                <a href="/auth/reset-password" className="font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Forgot password?</a>
              </div>
            </>
          ) : (
            <>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#EF4444]">Two-Factor Authentication</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0D3C25] text-balance">Enter 2FA code</h2>
              <p className="mt-2 text-sm text-[#0D3C25]/60">Enter the 6-digit code from your authenticator app, or use a backup code.</p>

              <div className="mt-6">
                <label htmlFor="totp" className="mb-1.5 block text-xs font-semibold text-[#0D3C25]/70">2FA Code</label>
                <input
                  id="totp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={totpCode}
                  onChange={(event) => setTotpCode(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20 tracking-widest text-center"
                  placeholder="000000"
                  aria-describedby="totp-hint"
                  aria-invalid={!!error}
                />
                <span id="totp-hint" className="sr-only">Enter 6-digit authenticator code or backup code</span>
              </div>

              {error && (
                <p id="2fa-error" role="alert" className="mt-4 rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] px-3 py-2 text-sm text-[#EF4444]">{error}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 h-11 w-full rounded-lg bg-[#EF4444] px-4 text-xs font-semibold uppercase tracking-wide text-white transition-colors duration-200 hover:bg-[#DC2626] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EF4444] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[#EF4444]"
              >
                {isSubmitting ? "Verifying..." : "Sign in to admin portal"}
              </button>

              <div className="mt-4 flex items-center justify-between border-t border-[#1E7A55]/20 pt-4 text-xs text-[#0D3C25]/60">
                <button type="button" onClick={() => { setStep("credentials"); setTotpCode(""); setUserId(null); }} className="font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Back</button>
                <a href="/login" className="font-semibold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">User portal</a>
              </div>
            </>
          )}
        </form>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={
      <main className="min-h-dvh bg-[#F7F4EC] text-[#0D3C25]">
        <div className="flex min-h-dvh items-center justify-center px-5">
          <div className="rounded-lg border border-[#1E7A55]/20 bg-[#F7F4EC] px-6 py-4 text-sm font-medium text-[#0D3C25]/70">
            Loading admin portal...
          </div>
        </div>
      </main>
    }>
      <AdminLoginContent />
    </Suspense>
  );
}