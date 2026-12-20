"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase, clearDemoSession } from "@/app/lib/supabase";
import WorkspaceShell from "@/components/WorkspaceShell";
import { C2Mark } from "@/components/ui";

const orgNavItems = [
  { href: "/org-dashboard", label: "Overview", icon: HomeIcon },
  { href: "/org-dashboard/datasets", label: "My Datasets", icon: DatasetIcon },
  { href: "/org-dashboard/upload", label: "Upload Data", icon: UploadIcon },
  { href: "/org-dashboard/access-requests", label: "Access Requests", icon: RequestIcon },
  { href: "/org-dashboard/activity", label: "Activity", icon: ActivityIcon },
  { href: "/org-dashboard/analytics", label: "Analytics", icon: AnalyticsIcon },
  { href: "/org-dashboard/members", label: "Team Members", icon: MembersIcon },
] as const;

function HomeIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="9 22 9 12 15 12 15 22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function DatasetIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="3.27 6.96 12 12.01 20.73 6.96" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="22.08" x2="12" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function UploadIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="17 8 12 3 7 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="3" x2="12" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function RequestIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><polyline points="22,6 12,13 2,6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function ActivityIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M22 12h-4l-3 9L9 3l-3 9H2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function AnalyticsIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><line x1="18" y1="20" x2="18" y2="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="20" x2="12" y2="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><line x1="6" y1="20" x2="6" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function MembersIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

export default function OrgDashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string>("");

  const handleLogout = async () => {
    clearDemoSession();
    if (supabase) await supabase.auth.signOut();
    window.location.href = "/login";
  };

  useEffect(() => {
    if (!supabase) return;
    const loadUser = async () => {
      const { data: { user } } = await supabase!.auth.getUser();
      if (user?.email) setUserEmail(user.email);
    };
    void loadUser();
  }, []);

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <div className="flex h-dvh bg-[#F7F4EC]">
        <aside className="shrink-0 w-64 border-r border-[var(--color-border)] bg-[#FFFFFF] flex flex-col">
          <div className="p-4 border-b border-[var(--color-border)]">
            <Link href="/org-dashboard" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub organization portal">
              <C2Mark className="h-8 w-8" />
              <span className="font-bold text-[var(--color-ink)]">Org Portal</span>
            </Link>
          </div>
          <nav className="flex-1 p-4 space-y-1" aria-label="Organization navigation">
            {orgNavItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/org-dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--color-ink)]/10 text-[var(--color-ink)]"
                      : "text-[var(--color-ink)]/70 hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
                  }`}
                >
                  <item.icon />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="p-4 border-t border-[var(--color-border)]">
            <p className="text-xs text-[var(--color-ink)]/50">Signed in as</p>
            <p className="text-sm font-medium text-[var(--color-ink)] truncate">{userEmail || "Loading..."}</p>
          </div>
        </aside>
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </WorkspaceShell>
  );
}
