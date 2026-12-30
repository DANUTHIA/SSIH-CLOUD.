"use client";

import { useState } from "react";
import { supabase } from "../../app/lib/supabase";

function formatGoogleAuthError(message: string) {
  const normalized = message.toLowerCase();

  if (
    normalized.includes("missing oauth secret") ||
    normalized.includes("unsupported provider") ||
    normalized.includes("provider not configured")
  ) {
    return "Google sign-in is not configured yet. Add the Google OAuth client ID and secret in Supabase Auth → Providers → Google, then try again.";
  }

  if (
    normalized.includes("redirect uri") ||
    normalized.includes("invalid redirect") ||
    normalized.includes("callback")
  ) {
    return "Google sign-in is blocked by a redirect URL mismatch. Make sure the app callback is allowed in Supabase and Google OAuth settings.";
  }

  return message;
}

export default function ContinueWithGoogleButton({ next, lastUsed, onStart }: { next?: string; lastUsed?: boolean; onStart?: () => void } = {}) {
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState("");

  const continueWithGoogle = async () => {
    setError("");
    if (!supabase) {
      setError("Supabase is not configured. Google sign-in is unavailable.");
      setIsStarting(false);
      return;
    }

    if (onStart) onStart();

    setIsStarting(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });
      if (oauthError) throw oauthError;
    } catch (oauthError: unknown) {
      const message = oauthError instanceof Error ? oauthError.message : "Could not start Google sign-in.";
      setError(formatGoogleAuthError(message));
      setIsStarting(false);
    }
  };

  return (
    <div className="mt-4">
      <button
        type="button"
        disabled={isStarting}
        onClick={() => void continueWithGoogle()}
        className="flex h-11 w-full items-center justify-center rounded border border-[#cbd5e1] bg-white px-4 text-sm font-semibold text-[#1f2937] hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
      >
        {isStarting ? "Connecting to Google…" : "Continue with Google"}
        {lastUsed && (
          <span className="ml-2 inline-block rounded border border-current px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide opacity-80">Last used</span>
        )}
      </button>
      {error && <p className="mt-2 text-xs text-[#991b1b]" role="alert">{error}</p>}
    </div>
  );
}
