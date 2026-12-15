"use client";

import { useState } from "react";
import Link from "next/link";

export default function AuthHashBanner() {
  const [error] = useState(() => {
    if (typeof window === "undefined") return "";
    const hash = window.location.hash;
    if (!hash) return "";
    try {
      const params = new URLSearchParams(hash.replace(/^#/, ""));
      const err = params.get("error") || params.get("message");
      if (err && /otp|expired|invalid|auth/i.test(err)) return err;
    } catch {}
    return "";
  });

  if (!error) return null;

  return (
    <div className="mx-auto max-w-2xl p-4 rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] text-[#EF4444] text-sm">
      <p>That sign-in link is expired or invalid.</p>
      <p className="mt-1 text-xs text-[#0D3C25]/70">Request a new password-reset link:</p>
      <Link
        href="/auth/reset-password"
        className="inline-block text-xs font-semibold text-[#1E7A55] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55]"
      >
        Request new link
      </Link>
    </div>
  );
}
