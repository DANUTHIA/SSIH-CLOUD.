"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { hasVerifiedEmail, supabase } from "../../lib/supabase";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState(() => supabase ? "" : "Authentication is not configured.");

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let active = true;
    const processSession = async () => {
      const { data: { user }, error: userError } = await client.auth.getUser();
      if (userError || !user) {
        throw new Error(userError?.message ?? "The authentication redirect did not return an authenticated account.");
      }
      if (!hasVerifiedEmail(user)) {
        await client.auth.signOut();
        throw new Error("A verified email address is required to continue.");
      }

      const [authorizationResult, applicationResult] = await Promise.all([
        client
          .from("user_authorizations")
          .select("access_status, is_active")
          .eq("user_id", user.id)
          .maybeSingle(),
        client
          .from("registration_applications")
          .select("status")
          .eq("auth_user_id", user.id)
          .maybeSingle(),
      ]);

      if (authorizationResult.error) throw new Error(authorizationResult.error.message);
      if (applicationResult.error) throw new Error(applicationResult.error.message);
      if (!active) return;

      const authorization = authorizationResult.data;
      const application = applicationResult.data;
      if (authorization?.access_status === "approved" && authorization.is_active) {
        router.replace("/dashboard");
        return;
      }
      if (application?.status === "pending") {
        await client.auth.signOut();
        router.replace("/login?access=pending");
        return;
      }
      if (application || authorization) {
        await client.auth.signOut();
        throw new Error("This account already has an application or authorization that requires administrator review.");
      }

      router.replace("/auth/complete");
    };

    void processSession().catch(async (callbackError: unknown) => {
      if (!active) return;
      await client.auth.signOut();
      setError(callbackError instanceof Error ? callbackError.message : "Could not complete Google sign-in.");
    });

    return () => { active = false; };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6 text-[#0b1c30]">
      <section className="w-full max-w-md rounded border border-[#dbe3eb] bg-white p-6">
        <h1 className="text-xl font-bold">Completing sign-in</h1>
        {error ? (
          <>
            <p className="mt-3 text-sm text-rose-800" role="alert">{error}</p>
            <Link href="/login" className="mt-5 inline-block text-sm font-semibold text-sky-800 underline">Return to sign in</Link>
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-600">Verifying your account and approval status…</p>
        )}
      </section>
    </main>
  );
}
