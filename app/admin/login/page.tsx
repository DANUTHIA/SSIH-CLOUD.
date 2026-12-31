"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase, hasVerifiedEmail } from "@/app/lib/supabase";
import ContinueWithGoogleButton from "../../../features/auth/ContinueWithGoogleButton";
import { C2Mark } from "@/components/ui";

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
  const redirectPath = searchParams.get("redirect");
  const safeRedirect =
    redirectPath && redirectPath.startsWith("/") && !redirectPath.startsWith("//")
      ? redirectPath
      : null;
  const adminDestination = safeRedirect ?? "/admin";

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    const checkExistingSession = async () => {
      const { data: { user } } = await client.auth.getUser();
      if (!active || !user) return;
      if (await hasApprovedAdminAccess(user.id)) {
        router.replace(adminDestination);
        return;
      }
    };
    void checkExistingSession();
    return () => { active = false; };
  }, [router, adminDestination]);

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

    router.replace(adminDestination);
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
      isValid = (await verify({ token: normalizedCode, secret })).valid;
    } else if (authData.two_factor_backup_codes?.includes(normalizedCode.toUpperCase())) {
      isValid = true;
      const newCodes = authData.two_factor_backup_codes.filter((c: string) => c !== normalizedCode.toUpperCase());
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

    router.replace(adminDestination);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[var(--color-cream)] text-[var(--color-ink)]">
      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[var(--color-pin)]/20 bg-[var(--color-cream)] px-5 sm:px-8">
        <a href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark />
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide">Sovereign Spatial</span>
            <span className="hidden text-xs text-[var(--color-ink)]/60 sm:block">Kenya National GIS Data Mesh</span>
          </span>
        </a>
        <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-pin)]" aria-hidden="true">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-mint)]" /> Admin Portal
        </span>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-md items-center gap-10 px-5 pb-10 pt-8">
        <section className="max-w-lg pl-0 md:pl-8 hidden md:block">
          <h1 className="mt-3 text-3xl font-bold leading-[0.95] tracking-tight sm:text-5xl text-balance">Platform Administration</h1>
          <p className="mt-4 max-w-md text-base leading-6 text-[var(--color-ink)]/70 text-pretty">
            Secure access for platform administrators. Two-factor authentication is enforced.
          </p>
        </section>

        <form onSubmit={step === "credentials" ? handleCredentialsSubmit : handle2FASubmit} className="w-full rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 shadow-[0_10px_30px_rgba(13,60,37,0.08)] sm:p-8">
          {step === "credentials" ? (
            <>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Sign in to admin portal</h2>
              <p className="mt-2 text-sm text-[var(--color-ink)]/60">Enter your admin credentials. 2FA will be required.</p>

              <div className="mt-6">
                <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Email address</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  placeholder="admin@ssih.go.ke"
                  aria-describedby="email-hint"
                  aria-invalid={!!error}
                />
                <span id="email-hint" className="sr-only">Enter your admin email address</span>
              </div>

              <div className="mt-4">
                <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Password</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  aria-describedby="password-hint"
                  aria-invalid={!!error}
                />
                <span id="password-hint" className="sr-only">Enter your password</span>
              </div>

              <ContinueWithGoogleButton next={adminDestination} />

              {error && (
                <p id="login-error" role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{error}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
              >
                {isSubmitting ? "Signing in..." : "Continue to 2FA"}
              </button>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--color-pin)]/20 pt-4 text-xs text-[var(--color-ink)]/60">
                <span>Not an admin?</span>
                <a href="/login" className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">User portal</a>
              </div>
              <div className="mt-2 flex justify-center">
                <a href="/auth/reset-password" className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Forgot password?</a>
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Enter 2FA code</h2>
              <p className="mt-2 text-sm text-[var(--color-ink)]/60">Enter the 6-digit code from your authenticator app, or use a backup code.</p>

              <div className="mt-6">
                <label htmlFor="totp" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">2FA Code</label>
                <input
                  id="totp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  value={totpCode}
                  onChange={(event) => setTotpCode(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20 tracking-widest text-center"
                  placeholder="000000"
                  aria-describedby="totp-hint"
                  aria-invalid={!!error}
                />
                <span id="totp-hint" className="sr-only">Enter 6-digit authenticator code or backup code</span>
              </div>

              {error && (
                <p id="2fa-error" role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{error}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
              >
                {isSubmitting ? "Verifying..." : "Sign in to admin portal"}
              </button>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--color-pin)]/20 pt-4 text-xs text-[var(--color-ink)]/60">
                <button type="button" onClick={() => { setStep("credentials"); setTotpCode(""); setUserId(null); }} className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Back</button>
                <a href="/login" className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">User portal</a>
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
    <Suspense fallback={<main className="min-h-dvh bg-[var(--color-surface)] text-[var(--color-ink)]" aria-busy="true">
      <div className="flex min-h-dvh items-center justify-center px-5">
        <div className="w-full max-w-md rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] px-6 py-4" aria-hidden="true">
          <span className="sr-only" role="status">Loading admin portal…</span>
          <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="mt-4 h-3 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="mt-4 h-11 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
          <div className="mt-2 h-11 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
        </div>
      </div>
    </main>}>
      <AdminLoginContent />
    </Suspense>
  );
}