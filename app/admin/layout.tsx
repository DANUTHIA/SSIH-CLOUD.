"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import AdminRouteGuard from "../../features/admin/AdminRouteGuard";
import { Button } from "../../components/ui";
import { writePreviewState } from "../../app/lib/preview";
import { supabase } from "../../app/lib/supabase";

const navItems = [
  { href: "/admin", label: "Overview", icon: "home" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/approvals", label: "Approvals", icon: "check-circle" },
  { href: "/admin/organizations", label: "Organizations", icon: "building" },
  { href: "/search", label: "Browse Datasets", icon: "folder-tree" },
  { href: "/admin/analytics", label: "Analytics", icon: "bar-chart" },
  { href: "/admin/payments", label: "Payments", icon: "activity" },
  { href: "/admin/monitoring", label: "Monitoring", icon: "activity" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
  { href: "/admin/categories", label: "Categories", icon: "folder-tree" },
  { href: "/admin/audit-log", label: "Audit log", icon: "file-text" },
] as const;

function NavIcon({ name }: { name: string }) {
  const icons: Record<string, React.ReactNode> = {
    home: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
    users: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
    "check-circle": (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
    building: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <path d="M3 9h18" />
        <path d="M9 21V9" />
      </svg>
    ),
    "bar-chart": (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
    activity: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
    settings: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
    "folder-tree": (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M20 10c0 6-8 12-8 12" />
        <path d="M16 10c0 6-8 12-8 12" />
        <path d="M12 10c0 6-8 12-8 12" />
        <path d="M8 10c0 6-8 12-8 12" />
        <path d="M4 10c0 6-8 12-8 12" />
      </svg>
    ),
    "file-text": (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  };
  return icons[name] || null;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [orgOptions, setOrgOptions] = useState<Array<{ id: string; canonical_name: string }>>([]);
  const [previewError, setPreviewError] = useState("");

  const openPreviewPicker = async () => {
    setPreviewOpen(true);
    setPreviewError("");
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data, error } = await supabase
        .from("organizations")
        .select("id, canonical_name")
        .order("canonical_name", { ascending: true });
      if (error) throw error;
      setOrgOptions(data ?? []);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Could not load organizations.");
    }
  };

  const choosePreviewOrg = (orgId: string) => {
    const org = orgOptions.find((o) => o.id === orgId);
    if (!org) return;
    writePreviewState({ portal: "organization", organizationId: org.id, organizationName: org.canonical_name });
    setPreviewOpen(false);
    router.replace("/org-dashboard");
  };

  // The admin login page manages its own session and must not show the
  // authenticated admin navigation chrome.
  if (pathname === "/admin/login") {
    return <AdminRouteGuard>{children}</AdminRouteGuard>;
  }

  return (
    <AdminRouteGuard>
      <div className="min-h-dvh bg-[var(--color-cream)] flex flex-col">
        <header className="sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
            <div className="flex h-16 items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Link href="/admin" className="flex items-center gap-2 text-[var(--color-ink)] hover:opacity-80 transition-opacity" aria-label="Administration home">
                  <svg viewBox="0 0 32 32" fill="none" className="h-7 w-7 text-[var(--color-mint)]" aria-hidden="true">
                    <path d="M16 2C8.28 2 2 8.28 2 16s6.28 14 14 14 14-6.28 14-14S23.72 2 16 2zm0 26C10.48 28 6 23.52 6 16S10.48 4 16 4s10 4.48 10 10-4.48 10-10 10z" fill="currentColor"/>
                    <path d="M16 8a8 8 0 100 16 8 8 0 000-16z" fill="#0D3C25"/>
                    <circle cx="16" cy="16" r="3" fill="#62F8B3"/>
                    <path d="M16 13v6M13 16h6" stroke="#62F8B3" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                  <span className="font-semibold text-lg">Administration</span>
                </Link>
              </div>

              <nav className="hidden md:flex items-center gap-1 overflow-x-auto" aria-label="Admin navigation">
                {navItems.map((item) => {
                  const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                        isActive
                          ? "bg-[var(--color-ink)] text-[var(--color-cream)]"
                          : "text-[var(--color-ink)]/70 hover:bg-[var(--color-muted)] hover:text-[var(--color-ink)]"
                      }`}
                      aria-current={isActive ? "page" : undefined}
                    >
                      <NavIcon name={item.icon} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="min-h-[44px]"
                  onClick={openPreviewPicker}
                  aria-expanded={previewOpen}
                >
                  Preview organization
                </Button>
                <form action="/api/auth/signout" method="POST">
                  <Button variant="ghost" size="sm" type="submit" className="min-w-[44px] h-10">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span className="sr-only">Sign out</span>
                  </Button>
                </form>
              </div>
            </div>
          </div>

          <div className="md:hidden border-t border-[var(--color-border)]">
            <nav className="flex overflow-x-auto px-4 py-2 gap-1" aria-label="Admin navigation (mobile)">
              {navItems.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? "bg-[var(--color-ink)] text-[var(--color-cream)]"
                        : "text-[var(--color-ink)]/70 hover:bg-[var(--color-muted)] hover:text-[var(--color-ink)]"
                    }`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <NavIcon name={item.icon} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="flex-1 mx-auto max-w-[1400px] w-full px-4 sm:px-6 py-6">
          {children}
        </main>

        <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-4">
          <div className="mx-auto max-w-[1400px] px-4 sm:px-6 text-center text-xs text-[var(--color-ink)]/50">
            Sovereign Spatial Intelligence Hub — Administration
          </div>
        </footer>
      </div>
      {previewOpen && (
        <div
          className="fixed inset-0 z-[var(--z-modal-backdrop)] flex items-center justify-center p-4 bg-[var(--color-ink)]/30"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-org-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 shadow-xl">
            <h2 id="preview-org-title" className="text-lg font-bold text-[var(--color-ink)]">Preview organization</h2>
            <p className="mt-1 text-xs text-[var(--color-ink)]/60">Admin preview only. No organization authorization is created.</p>
            {previewError ? (
              <p role="alert" className="mt-4 rounded-md border border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger)]">{previewError}</p>
            ) : orgOptions.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--color-ink)]/60">No organizations exist yet.</p>
            ) : (
              <label htmlFor="preview-org" className="mt-4 block text-xs font-semibold text-[var(--color-ink)]">
                Organization
                <select
                  id="preview-org"
                  className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  onChange={(e) => choosePreviewOrg(e.target.value)}
                >
                  <option value="">Select an organization</option>
                  {orgOptions.map((org) => (
                    <option key={org.id} value={org.id}>{org.canonical_name}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="mt-5 flex gap-2">
              <Button
                variant="primary"
                className="min-h-11 flex-1"
                disabled={orgOptions.length === 0}
                onClick={() => { const sel = (document.getElementById("preview-org") as HTMLSelectElement)?.value; if (sel) choosePreviewOrg(sel); }}
              >
                Open organization dashboard
              </Button>
              <Button variant="outline" className="min-h-11 flex-1" onClick={() => setPreviewOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </AdminRouteGuard>
  );
}