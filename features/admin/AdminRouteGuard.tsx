"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminApiError } from "../../app/lib/admin-api";
import { supabase } from "../../app/lib/supabase";
import { adminKeys, loadAdminSession } from "./admin-queries";

const navigation = [
  { href: "/admin", label: "Overview", capability: null },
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
  const queryClient = useQueryClient();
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

  useEffect(() => {
    if (!supabase) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => {
        queryClient.removeQueries({ queryKey: ["admin"] });
        void queryClient.refetchQueries({ queryKey: adminKeys.session, type: "active" });
      }, 0);
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  if (sessionQuery.isPending || sessionQuery.error instanceof AdminApiError && sessionQuery.error.status === 401) {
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
  if (!session) return null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-800">Sovereign Spatial</p>
          <h1 className="mt-1 text-lg font-bold">Administration</h1>
        </div>
        <div className="text-right text-xs text-slate-600">
          <p>{session.email}</p>
          <p className="mt-1 font-semibold uppercase tracking-wide">{session.role}</p>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl gap-5 p-4 md:grid-cols-[210px_minmax(0,1fr)] md:p-6">
        <nav aria-label="Administration" className="flex gap-2 overflow-x-auto md:flex-col">
          {navigation
            .filter((item) => !item.capability || session.capabilities.includes(item.capability))
            .map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`shrink-0 rounded border px-3 py-2.5 text-sm font-medium ${active ? "border-sky-800 bg-sky-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          <Link className="mt-0 rounded px-3 py-2.5 text-sm text-slate-600 underline md:mt-4" href="/dashboard">Back to workspace</Link>
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
