"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminApiError } from "../../app/lib/admin-api";
import { supabase } from "../../app/lib/supabase";
import { adminKeys, loadAdminSession } from "./admin-queries";

export default function AdminRouteGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === "/admin/login";
  const sessionQuery = useQuery({
    queryKey: adminKeys.session,
    queryFn: loadAdminSession,
    staleTime: 0,
    refetchInterval: (query) => {
      if (query.state.error instanceof AdminApiError && query.state.error.status === 403) return false;
      return 30_000;
    },
    refetchOnWindowFocus: "always",
  });
  const session = sessionQuery.data;

  useEffect(() => {
    if (sessionQuery.error instanceof AdminApiError && sessionQuery.error.status === 401) {
      if (isLoginPage) return; // unauthenticated users may reach the admin login form
      router.replace("/login");
    }
  }, [router, sessionQuery.error, isLoginPage]);

  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean | null>(null);

  const redirecting = isLoginPage && Boolean(session?.userId) && session.role === "admin";

  useEffect(() => {
    if (redirecting) {
      router.replace("/admin");
    }
  }, [redirecting, router]);

  useEffect(() => {
    let active = true;

    const checkAuthorization = async () => {
      if (!supabase) {
        setIsPlatformAdmin(false);
        return;
      }

      const { data: { session: authSession }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !authSession?.user?.id) {
        setIsPlatformAdmin(false);
        return;
      }

      const { data: authRow, error } = await supabase
        .from("user_authorizations")
        .select("is_platform_admin, access_status, is_active")
        .eq("user_id", authSession.user.id)
        .maybeSingle();

      if (!active) return;

      setIsPlatformAdmin(
        !error
          && Boolean(authRow?.is_platform_admin)
          && authRow?.access_status === "approved"
          && Boolean(authRow?.is_active),
      );
    };

    void checkAuthorization();
    return () => {
      active = false;
    };
  }, []);

  // --- /admin/login: no admin gate; the login form manages its own session ---
  if (isLoginPage) {
    // Authenticated non-admin: clear denial, no redirect loop
    if (sessionQuery.error instanceof AdminApiError && sessionQuery.error.status === 403) {
      return (
        <main className="mx-auto max-w-2xl p-8">
          <h1 className="text-xl font-bold text-slate-900">Administrative access required</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account is not authorized for platform administration.
          </p>
          <Link className="mt-5 inline-block text-sm font-semibold text-sky-800 underline" href="/login">
            Return to login
          </Link>
        </main>
      );
    }
    // Authenticated admin: go straight to /admin (navigation happens in effect)
    if (redirecting) {
      return null;
    }
    // Unauthenticated (or still verifying): render the login form
    return <>{children}</>;
  }

  if (sessionQuery.isPending || isPlatformAdmin === null) {
    return <main className="p-8 text-sm text-slate-600">Verifying administrative access…</main>;
  }

  if (sessionQuery.error) {
    const forbidden = sessionQuery.error instanceof AdminApiError && sessionQuery.error.status === 403;
    return (
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="text-xl font-bold text-slate-900">{forbidden ? "Administrative access required" : "Admin service unavailable"}</h1>
        <p className="mt-2 text-sm text-slate-600">{sessionQuery.error.message}</p>
        <Link className="mt-5 inline-block text-sm font-semibold text-sky-800 underline" href="/dashboard">Return to workspace</Link>
      </main>
    );
  }

  if (!isPlatformAdmin) {
    return (
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="text-xl font-bold text-slate-900">Administrative access required</h1>
        <p className="mt-2 text-sm text-slate-600">Your account is not authorized for platform administration.</p>
        <Link className="mt-5 inline-block text-sm font-semibold text-sky-800 underline" href="/dashboard">Return to workspace</Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F4EC] text-[#0D3C25]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E7A55]/20 bg-white px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#1E7A55]">Sovereign Spatial</p>
          <h1 className="mt-1 text-lg font-bold">Administration</h1>
        </div>
        <div className="flex flex-col items-end gap-1 text-right text-xs text-[#0D3C25]/65">
          <p>{session?.email ?? "-"}</p>
          <p className="mt-1 font-semibold uppercase tracking-wide">{session?.role ?? "-"}</p>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 p-4 md:p-6">
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
