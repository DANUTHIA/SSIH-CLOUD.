"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase, clearDemoSession } from "@/app/lib/supabase";
import WorkspaceShell from "@/components/WorkspaceShell";

const orgNavItems = [
  { href: "/org-dashboard", label: "Overview", icon: HomeIcon },
  { href: "/org-dashboard/datasets", label: "My Datasets", icon: DatasetIcon },
  { href: "/org-dashboard/upload", label: "Upload Data", icon: UploadIcon },
  { href: "/org-dashboard/access-requests", label: "Access Requests", icon: RequestIcon },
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
      <div className="flex h-screen bg-[#f3f6fa]">
        <aside className="w-64 border-r border-[#dbe3eb] bg-white flex flex-col">
          <div className="p-4 border-b border-[#dbe3eb]">
            <Link href="/org-dashboard" className="flex items-center gap-3">
              <svg aria-hidden="true" viewBox="0 0 100 100" fill="none" className="h-8 w-8">
                <rect width="100" height="100" rx="16" fill="#0D3C25" />
                <path d="M25 50 C30 35, 45 35, 50 50 C55 65, 70 65, 75 50" stroke="#62F8B3" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <circle cx="30" cy="42" r="5" fill="#62F8B3" />
                <circle cx="50" cy="50" r="5" fill="#62F8B3" />
                <circle cx="70" cy="58" r="5" fill="#62F8B3" />
                <circle cx="40" cy="58" r="5" fill="#62F8B3" />
                <circle cx="60" cy="42" r="5" fill="#62F8B3" />
                <circle cx="50" cy="50" r="8" fill="none" stroke="#62F8B3" strokeWidth="2" />
              </svg>
              <span className="font-bold text-[#0D3C25]">Org Portal</span>
            </Link>
          </div>
          <nav className="flex-1 p-4 space-y-1" aria-label="Organization navigation">
            {orgNavItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/org-dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#0D3C25]/10 text-[#0D3C25]"
                      : "text-[#0D3C25]/70 hover:bg-[#0D3C25]/5 hover:text-[#0D3C25]"
                  }`}
                >
                  <item.icon />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="p-4 border-t border-[#dbe3eb]">
            <p className="text-xs text-[#0D3C25]/50">Signed in as</p>
            <p className="text-sm font-medium text-[#0D3C25] truncate">{userEmail || "Loading..."}</p>
          </div>
        </aside>
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </WorkspaceShell>
  );
}