"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getDemoSession, hasApprovedAccess, supabase } from "../app/lib/supabase";

export default function ApprovedWorkspace({ children }: { children: ReactNode }) {
  const [allowed, setAllowed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const verifyAccess = async () => {
      if (getDemoSession()) {
        setAllowed(true);
        return;
      }

      if (!supabase) {
        router.replace("/login");
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;

      if (!user || !(await hasApprovedAccess(user.id))) {
        await supabase.auth.signOut();
        if (active) router.replace("/login?access=pending");
        return;
      }

      if (active) setAllowed(true);
    };

    void verifyAccess();
    return () => { active = false; };
  }, [router]);

  if (!allowed) {
    return <div className="min-h-screen bg-[#f3f6fa] p-8 text-sm text-[#526174]">Verifying account approval...</div>;
  }

  return children;
}