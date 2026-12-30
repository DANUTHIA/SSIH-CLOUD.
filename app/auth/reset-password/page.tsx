"use client";

import { type FormEvent, useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import { C2Mark } from "@/components/ui";

type Step = "request" | "reset" | "success";

function ResetPasswordClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState(() => !supabase ? "Authentication is not configured." : "");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSetPassword, setIsSetPassword] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [awaitingNonce, setAwaitingNonce] = useState(false);
  const [nonce, setNonce] = useState("");
  const [isResending, setIsResending] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const redirectTo = `${origin}/auth/reset-password`;

  useEffect(() => {
    if (!supabase) return;

    const query = new URLSearchParams(searchParams.toString());
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash) {
      try {
        const hashParams = new URLSearchParams(hash.replace(/^#/, ""));
        hashParams.forEach((value, key) => {
          if (!query.has(key)) query.set(key, value);
        });
      } catch {}
    }

    const type = query.get("type");
    const token = query.get("token_hash") ?? query.get("otp");
    const recoveryEmail = query.get("email") ?? "";
    const code = query.get("code");

    const isRecoveryFlow = Boolean(code || (type === "recovery" && token));

    if (!isRecoveryFlow) {
      void supabase.auth.getUser().then(({ data }) => {
        setIsSetPassword(Boolean(data?.user));
        if (data?.user) setStep("reset");
        setSessionReady(true);
      });
      return;
    }

    if (code) {
      void supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error: exchangeError, data }) => {
          if (exchangeError || !data?.session?.user) {
            setError("That password-reset link is expired or invalid. Request a new link below.");
            setStep("request");
          } else {
            setStep("reset");
          }
          setSessionReady(true);
        })
        .catch(() => {
          setError("That password-reset link is expired or invalid. Request a new link below.");
          setStep("request");
          setSessionReady(true);
        });
      return;
    }

    if (type === "recovery" && token) {
      void supabase.auth
        .verifyOtp({ type: "recovery", email: recoveryEmail, token })
        .then(({ error: verifyError }) => {
          if (verifyError) {
            setError("That password-reset link is expired or invalid. Request a new link below.");
            setEmail(recoveryEmail);
            setStep("request");
          } else {
            setEmail(recoveryEmail);
            setStep("reset");
          }
          setSessionReady(true);
        })
        .catch(() => {
          setError("That password-reset link is expired or invalid. Request a new link below.");
          setEmail(recoveryEmail);
          setStep("request");
          setSessionReady(true);
        });
      return;
    }

    if (type === "recovery") {
      setTimeout(() => {
        setError("That password-reset link is expired or invalid. Request a new link below.");
        setEmail(recoveryEmail);
        setStep("request");
        setSessionReady(true);
      }, 0);
    }
  }, [searchParams]);

  const handleRequestSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!supabase || !email) return;
    setIsSubmitting(true);
    const { error: requestError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo,
    });
    setIsSubmitting(false);
    if (requestError) {
      setError(requestError.message ?? "Could not send the reset link. Please try again.");
      return;
    }
    setMessage("A password-reset link has been sent to your email address.");
    setStep("success");
  };

  const handleResetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!supabase) return;
    if (!newPassword || newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setIsSubmitting(true);
    if (awaitingNonce) {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
        nonce,
      });
      setIsSubmitting(false);
      if (updateError) {
        setError("That code is wrong or expired. Request a new code or try again.");
        return;
      }
      setMessage(isSetPassword ? "Your password was set successfully." : "Your password was reset successfully.");
      if (isSetPassword) {
        setStep("success");
        return;
      }
      void new Promise((resolve) => setTimeout(resolve, 1200)).then(() => {
        router.replace("/login?reset-password=success");
      });
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setIsSubmitting(false);
    if (updateError && /current password required/i.test(updateError.message ?? "")) {
      const { error: reauthError } = await supabase.auth.reauthenticate();
      setIsResending(false);
      if (reauthError) {
        setError(reauthError.message ?? "Could not send a sign-in code. Please try again.");
        return;
      }
      setAwaitingNonce(true);
      setNonce("");
      setError("A sign-in code has been sent to your email address. Enter it below to continue.");
      return;
    }
    if (updateError) {
      setError(updateError.message ?? "Could not reset your password. Please request a new link.");
      return;
    }
    setMessage(isSetPassword ? "Your password was set successfully." : "Your password was reset successfully.");
    if (isSetPassword) {
      setStep("success");
      return;
    }
    void new Promise((resolve) => setTimeout(resolve, 1200)).then(() => {
      router.replace("/login?reset-password=success");
    });
  };

  const handleResendCode = async () => {
    setError("");
    if (!supabase) return;
    setIsResending(true);
    const { error: reauthError } = await supabase.auth.reauthenticate();
    setIsResending(false);
    if (reauthError) {
      setError(reauthError.message ?? "Could not send a new code. Please try again.");
      return;
    }
    setNonce("");
    setError("A new sign-in code has been sent to your email address.");
  };

  const requestLink = () => {
    setError("");
    setStep("request");
  };

  if (!sessionReady) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[var(--color-cream)] text-[var(--color-ink)] p-6">
        <p className="text-sm text-[var(--color-ink)]/60">Loading your session…</p>
      </main>
    );
  }

  if (step === "success") {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[var(--color-cream)] text-[var(--color-ink)]">
        <section className="rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-cream)] p-6 sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Password reset</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)]">Password reset successful</h2>
          <p className="mt-3 text-sm text-[var(--color-ink)]/70">{message}</p>
          <Link
            href={isSetPassword ? "/admin/login" : "/login?reset-password=success"}
            className="mt-5 inline-block rounded-lg border border-[var(--color-pin)]/30 bg-white px-4 py-2 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-cream)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
          >
            {isSetPassword ? "Go to admin sign in" : "Go to sign in"}
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[var(--color-cream)] text-[var(--color-ink)]">
      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[var(--color-pin)]/20 bg-[var(--color-cream)] px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark />
        </Link>
        <Link
          href={isSetPassword ? "/admin/login" : "/login"}
          className="text-xs font-semibold uppercase tracking-wide text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
        >
          {isSetPassword ? "Back to admin sign in" : "Back to sign in"}
        </Link>
      </header>

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] items-center gap-10 px-5 pb-10 pt-8 sm:px-8">
        <section className="max-w-lg pl-0 md:pl-8 hidden md:block">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Republic of Kenya · KNSDI Portal</p>
          <h1 className="mt-3 text-3xl font-bold leading-[0.95] tracking-tight sm:text-5xl text-balance">Password reset</h1>
          <p className="mt-4 max-w-md text-base leading-6 text-[var(--color-ink)]/70 text-pretty">
            Set a new password for your account using the reset link sent to your email.
          </p>
        </section>

        <form
          onSubmit={step === "reset" ? handleResetSubmit : handleRequestSubmit}
          className="w-full max-w-md rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-cream)] p-6 shadow-[0_10px_30px_rgba(13,60,37,0.08)] sm:p-8"
        >
          {step === "request" ? (
            <>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Forgot your password?</h2>
              <p className="mt-2 text-sm text-[var(--color-ink)]/60">
                Enter your email address and we will send you a secure link to set a new password.
              </p>

              {error && (
                <p id="reset-request-error" role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">
                  {error}
                </p>
              )}
              {message && (
                <p id="reset-request-message" role="status" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">
                  {message}
                </p>
              )}

              <div className="mt-6">
                <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Email address</label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  placeholder="name@example.go.ke"
                  aria-describedby="reset-email-hint"
                />
                <span id="reset-email-hint" className="sr-only">Enter your registered email address</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
              >
                {isSubmitting ? "Sending…" : "Send reset link"}
              </button>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">{isSetPassword ? "Set a password for your account" : "Create a new password"}</h2>
              <p className="mt-2 text-sm text-[var(--color-ink)]/60">{isSetPassword ? "Create a password to sign in with your email address." : "Choose a strong password you have not used before."}</p>

              {error && (
                <p id="reset-error" role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">
                  {error}
                </p>
              )}

              <div className="mt-6">
                <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">New password</label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  placeholder="••••••••"
                  aria-describedby="new-password-hint"
                />
                <span id="new-password-hint" className="sr-only">Enter your new password, at least 8 characters</span>
              </div>

              <div className="mt-4">
                <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Confirm password</label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  placeholder="••••••••"
                  aria-describedby="confirm-password-hint"
                />
                <span id="confirm-password-hint" className="sr-only">Repeat your new password</span>
              </div>

              {awaitingNonce && (
                <>
                  <div className="mt-4">
                    <label htmlFor="reset-code" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Sign-in code</label>
                    <input
                      id="reset-code"
                      type="text"
                      autoComplete="one-time-code"
                      required
                      minLength={6}
                      maxLength={6}
                      value={nonce}
                      onChange={(event) => setNonce(event.target.value)}
                      className="h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                      placeholder="123456"
                      aria-describedby="reset-code-hint"
                    />
                    <span id="reset-code-hint" className="sr-only">Enter the sign-in code sent to your email</span>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isResending}
                      onClick={handleResendCode}
                      className="flex-1 h-10 rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-xs font-semibold text-[var(--color-pin)] transition-colors hover:bg-[var(--color-cream)]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60"
                    >
                      {isResending ? "Resending…" : "Request a new code"}
                    </button>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
              >
                {isSubmitting ? "Resetting…" : "Reset password"}
              </button>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--color-pin)]/20 pt-4 text-xs text-[var(--color-ink)]/60">
                <button
                  type="button"
                  onClick={requestLink}
                  className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
                >
                  Request a new link
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={
      <main className="min-h-dvh flex items-center justify-center bg-[var(--color-cream)] text-[var(--color-ink)] p-6" aria-busy="true">
        <div className="w-full max-w-md space-y-3 rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6" aria-hidden="true">
          <span className="sr-only" role="status">Loading…</span>
          <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="h-11 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
          <div className="h-11 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
        </div>
      </main>
    }>
      <ResetPasswordClient />
    </Suspense>
  );
}
