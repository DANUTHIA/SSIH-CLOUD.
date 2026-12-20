"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { supabase } from "../app/lib/supabase";
import Greeting from "./Greeting";

const subscribeToMount = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const navigation = [
  { label: "Dashboard & Mesh", href: "/dashboard", section: "governance" },
  { label: "Upload & Access approvals", href: "/dashboard/upload", section: "governance", ifRole: "!student,!researcher" },
  { label: "Raster Digitizer", href: "/dashboard/map-viewer?id=4", section: "tools" },
];

/** Determine if current user matches a role filter expression like "!student" */
function useUserRole() {
  const [accountCategory, setAccountCategory] = useState(null);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active) return;
      if (!user) { setAccountCategory("professional"); return; }
      const { data: auth } = await supabase
        .from("user_authorizations")
        .select("account_category")
        .eq("user_id", user.id)
        .single();
      if (active) setAccountCategory(auth?.account_category ?? "student");
    });
    return () => { active = false; };
  }, [setAccountCategory]);

  return { accountCategory };
}

/** Filter nav items based on the user's account category. */
function filterNavigation(items, accountCategory) {
  return items.filter((item) => {
    if (!item.ifRole) return true;
    if (accountCategory === null) return false;
    const excludedRoles = item.ifRole.split(",").map((role) => role.trim().replace(/^!/, ""));
    return !excludedRoles.includes(accountCategory);
  });
}

/** @param {{ children: import("react").ReactNode, userEmail?: string, onSignOut?: () => void | Promise<void>, compact?: boolean }} props */
export default function WorkspaceShell({ children, userEmail = "", onSignOut = null, compact = false }) {
  const pathname = usePathname();
  const router = useRouter();
  const hasMounted = useSyncExternalStore(subscribeToMount, getClientSnapshot, getServerSnapshot);
  const [currentUserEmail, setCurrentUserEmail] = useState(userEmail);
  const { accountCategory } = useUserRole();
  const activePathname = hasMounted ? pathname : null;

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (active) setCurrentUserEmail(userEmail || user?.email || "");
    });
    return () => { active = false; };
  }, [userEmail]);

  const handleSignOut = onSignOut ?? (async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  });

  function C2Mark({ className = "h-9 w-9" }) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        fill="none"
        className={className}
        role="img"
        aria-label="SSIH logo"
      >
        <rect width="100" height="100" rx="16" fill="#0D3C25" />
        <path
          d="M25 50 C30 35, 45 35, 50 50 C55 65, 70 65, 75 50"
          stroke="#62F8B3"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="30" cy="42" r="5" fill="#62F8B3" />
        <circle cx="50" cy="50" r="5" fill="#62F8B3" />
        <circle cx="70" cy="58" r="5" fill="#62F8B3" />
        <circle cx="40" cy="58" r="5" fill="#62F8B3" />
        <circle cx="60" cy="42" r="5" fill="#62F8B3" />
        <circle cx="50" cy="50" r="8" fill="none" stroke="#62F8B3" strokeWidth="2" />
      </svg>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F7F4EC] font-sans text-[#0D3C25]">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#1E7A55]/20 bg-[#0D3C25] px-4 sm:px-6">
        <Link href={currentUserEmail ? "/dashboard" : "/"} className="flex min-w-0 items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark className="h-9 w-9" />
          <span className="min-w-0">
            <span className="block truncate text-xs font-bold uppercase tracking-wide text-[#F7F4EC] sm:text-sm">Sovereign Spatial</span>
            <span className="hidden text-xs text-[#62F8B3]/80 sm:block">Kenya National GIS Data Mesh</span>
          </span>
        </Link>

        <div className="flex items-center gap-3 sm:gap-5">
          <span className="hidden items-center gap-2 rounded border border-[#62F8B3]/30 bg-[#0D3C25]/50 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#62F8B3] sm:flex" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-[#62F8B3]" />
            Spatial workspace
          </span>
          {currentUserEmail ? (
            <>
              <Greeting />
              <button
              onClick={handleSignOut}
              className="rounded border border-[#62F8B3]/30 px-3 py-1.5 text-xs font-semibold text-[#F7F4EC] transition-colors hover:bg-[#62F8B3]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55]"
            >
              Sign out
            </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded border border-[#62F8B3]/30 px-3 py-1.5 text-xs font-semibold text-[#F7F4EC] transition-colors hover:bg-[#62F8B3]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55]"
            >
              Sign in
            </Link>
          )}
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside className={`hidden shrink-0 flex-col border-r border-[#1E7A55]/20 bg-[#F7F4EC] md:flex ${compact ? "w-14 lg:w-60" : "w-60 lg:w-64"}`}>
          <div className={`flex-1 py-5 ${compact ? "px-2 lg:px-3" : "px-3"}`}>
            <p className={`mb-2 px-3 text-[10px] font-bold uppercase tracking-wide text-[#0D3C25]/50 ${compact ? "hidden lg:block" : ""}`}>Spatial mesh governance</p>
            <nav aria-label="Primary navigation" className="flex flex-col gap-1">
              {filterNavigation(navigation.filter((item) => item.section === "governance"), accountCategory).map((item) => {
                const active = activePathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={compact ? item.label : undefined}
                    title={compact ? item.label : undefined}
                    className={`flex items-center gap-3 rounded px-3 py-2.5 text-xs transition-colors duration-200 ${
                      active
                        ? "border-l-2 border-[var(--color-pin)] bg-[#0D3C25]/10 font-semibold text-[var(--color-ink)]"
                        : "text-[#0D3C25]/60 hover:bg-[#0D3C25]/5 hover:text-[#0D3C25]"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#62F8B3]" : "bg-[#0D3C25]/30"}`} aria-hidden="true" />
                    <span className={compact ? "hidden lg:inline" : ""}>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <p className={`mb-2 mt-7 px-3 text-[10px] font-bold uppercase tracking-wide text-[#0D3C25]/50 ${compact ? "hidden lg:block" : ""}`}>Spatial tools</p>
            <nav aria-label="Spatial tools" className="flex flex-col gap-1">
              {navigation.filter((item) => item.section === "tools").map((item) => {
                const active = activePathname === "/dashboard/map-viewer";
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={compact ? item.label : undefined}
                    title={compact ? item.label : undefined}
                    className={`flex items-center gap-3 rounded px-3 py-2.5 text-xs transition-colors duration-200 ${
                      active
                        ? "border-l-2 border-[var(--color-pin)] bg-[#0D3C25]/10 font-semibold text-[var(--color-ink)]"
                        : "text-[#0D3C25]/60 hover:bg-[#0D3C25]/5 hover:text-[#0D3C25]"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#62F8B3]" : "bg-[#0D3C25]/30"}`} aria-hidden="true" />
                    <span className={compact ? "hidden lg:inline" : ""}>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className={`border-t border-[#1E7A55]/20 bg-[#F7F4EC] p-4 ${compact ? "hidden lg:block" : ""}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#0D3C25]/50">Current section</p>
            <p className="mt-1 truncate text-xs font-semibold text-[#0D3C25]/70">
              {activePathname?.startsWith("/dashboard/upload") ? "Data exchange" : activePathname?.startsWith("/dashboard/map-viewer") ? "Raster digitizer" : "Dataset catalogue"}
            </p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <nav aria-label="Primary navigation" className="flex gap-1 overflow-x-auto border-b border-[#1E7A55]/20 bg-[#F7F4EC] px-3 py-2 md:hidden">
            {filterNavigation(navigation, accountCategory).map((item) => {
              const active = item.section === "tools" ? activePathname === "/dashboard/map-viewer" : activePathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                    className={`shrink-0 rounded px-3 py-2 text-xs font-medium transition-colors duration-200 ${
                      active
                        ? "bg-[#0D3C25]/10 text-[var(--color-ink)]"
                        : "text-[#0D3C25]/60 hover:bg-[#0D3C25]/5"
                    }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {children}
        </div>
      </div>
    </div>
  );
}