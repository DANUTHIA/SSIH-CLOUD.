"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdminApiError } from "../../app/lib/admin-api";
import { supabase } from "../../app/lib/supabase";
import { adminKeys, loadAdminSession } from "./admin-queries";

const navigation = [
  { href: "/admin", label: "Overview", capability: "users:manage" },
  { href: "/admin/users", label: "Users & access", capability: "users:manage" },
  { href: "/admin/approvals", label: "Approvals", capability: "approvals:review" },
  { href: "/admin/monitoring", label: "Monitoring", capability: "monitoring:read" },
  { href: "/admin/analytics", label: "Analytics", capability: "analytics:read" },
  { href: "/admin/categories", label: "Categories", capability: "users:manage" },
  { href: "/admin/organizations", label: "Organizations", capability: "users:manage" },
  { href: "/admin/settings", label: "Settings", capability: "users:manage" },
];

export default function AdminRouteGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const sessionQuery = useQuery({
    queryKey: adminKeys.session,
    queryFn: loadAdminSession,
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
  });
  const session = sessionQuery.data;

  useEffect(() => {
    if (sessionQuery.error instanceof AdminApiError && sessionQuery.error.status === 401) {
      router.replace("/login");
    }
  }, [router, sessionQuery.error]);

  const [isPlatformAdmin, setIsPlatformAdmin] = useState<boolean | null>(null);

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
        <div className="text-right text-xs text-[#0D3C25]/65">
          <p>{session?.email ?? "-"}</p>
          <p className="mt-1 font-semibold uppercase tracking-wide">{session?.role ?? "-"}</p>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 p-4 md:grid-cols-[210px_minmax(0,1fr)] md:p-6">
        <nav aria-label="Administration" className="flex gap-2 overflow-x-auto md:flex-col">
          {navigation
            .filter((item) => !item.capability || (session?.capabilities ?? []).includes(item.capability))
            .map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded border px-3 py-2.5 text-sm font-medium ${active ? "border-[#0D3C25] bg-[#0D3C25] text-white" : "border-[#1E7A55]/20 bg-white text-[#0D3C25]/80 hover:bg-[#1E7A55]/5"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          <Link className="mt-0 rounded px-3 py-2.5 text-sm text-[#0D3C25]/65 underline md:mt-4" href="/dashboard">Back to workspace</Link>
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
