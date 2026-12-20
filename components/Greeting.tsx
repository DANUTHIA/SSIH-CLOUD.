"use client";

import { useEffect, useState } from "react";
import { getDemoSession, supabase } from "../app/lib/supabase";

const ACCOUNT_LABELS: Record<string, string> = {
  student: "Student account",
  researcher: "Researcher account",
  professional: "Professional account",
  organization: "Organization account",
  ngo: "NGO account",
  administrator: "Administrator account",
  admin: "Administrator account",
  reviewer: "Reviewer account",
  manager: "Manager account",
};

function accountLabel(authorization: { account_category?: string | null; role?: string | null; is_platform_admin?: boolean | null } | null): string {
  if (authorization?.is_platform_admin) return "Administrator account";
  const key = ((authorization?.account_category ?? authorization?.role ?? "").toString().toLowerCase());
  return ACCOUNT_LABELS[key] ?? "Account";
}

function nairobiGreeting(): string {
  const hour = Number(new Date().toLocaleString("en-US", { timeZone: "Africa/Nairobi", hour12: false, hour: "numeric" }));
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

function firstOf(value: string): string {
  return value.trim().split(/\s+/, 1)[0] ?? "";
}

export default function Greeting() {
  const [greeting, setGreeting] = useState("");
  const [account, setAccount] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const demo = getDemoSession();
      if (demo) {
        setGreeting(`Welcome back, ${firstOf(demo.name) || firstOf(demo.email.split("@")[0] || "")}`);
        setAccount(demo.portal === "student" ? "Student account" : "Professional account");
        setMounted(true);
        return;
      }
      if (!supabase) {
        setMounted(true);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) {
        setMounted(true);
        return;
      }
      const email: string = user.email ?? "";
      const emailPrefix = email.split("@")[0] || "";
      const metadataName: string | undefined = (user.user_metadata?.full_name ?? user.user_metadata?.name) as string | undefined;

      const { data: authorization } = await supabase
        .from("user_authorizations")
        .select("role, account_category, portal, access_status, is_active, last_login_at, institution_name, organization_id, is_platform_admin")
        .eq("user_id", user.id)
        .maybeSingle();
      const { data: application } = await supabase
        .from("registration_applications")
        .select("full_name, organization_name, institution")
        .eq("auth_user_id", user.id)
        .maybeSingle();

      if (!active) return;
      if (!authorization || authorization.access_status !== "approved" || !authorization.is_active) {
        setMounted(true);
        return; // pending / unapproved: no greeting, no account-type leak
      }

      const fullName = application?.full_name || metadataName || emailPrefix;
      const name = firstOf(fullName ?? "");
      const org = authorization.institution_name ?? application?.organization_name ?? application?.institution;
      const isFirstLogin = authorization.last_login_at == null;
      const base = isFirstLogin ? "Welcome to SSIH" : name ? nairobiGreeting() : "Welcome back";
      setGreeting(name ? `${base}, ${name}` : base);
      setAccount(accountLabel(authorization) + (org ? ` · ${org}` : ""));
      setMounted(true);
    };
    void load();
    return () => { active = false; };
  }, []);

  if (!mounted || !greeting) return null;
  return (
    <div className="flex flex-col gap-0.5 hidden sm:flex">
      <p className="text-xs font-semibold text-[#F7F4EC] truncate max-w-[32ch]" title={greeting}>{greeting}</p>
      <p className="text-[10px] text-[#62F8B3]/80 truncate max-w-[32ch]" title={account}>{account}</p>
    </div>
  );
}
