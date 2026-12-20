"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import WorkspaceShell from "../../../components/WorkspaceShell";
import { supabase } from "../../lib/supabase";

const UploadWorkspace = dynamic(() => import("../../../features/upload/UploadWorkspace"), {
  ssr: false,
  loading: () => <div className="p-8 text-slate-500">Loading upload workspace...</div>,
});

export default function UploadPage() {
  const router = useRouter();
  const [accountCategory, setAccountCategory] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active) return;
      if (!user) { setLoaded(true); setAccountCategory("student"); return; }
      const { data: auth } = await supabase
        .from("user_authorizations")
        .select("account_category")
        .eq("user_id", user.id)
        .single();
      if (active) setAccountCategory(auth?.account_category ?? "student");
      if (active) setLoaded(true);
    });
    return () => { active = false; };
  }, [setAccountCategory, setLoaded]);

  useEffect(() => {
    if (loaded && (accountCategory === "student" || accountCategory === "researcher")) {
      router.replace("/dashboard?notice=Publishing+is+not+available+to+student+or+researcher+accounts");
    }
  }, [loaded, accountCategory, router]);

  if (!loaded || accountCategory === "student" || accountCategory === "researcher") {
    return null;
  }

  return (
    <WorkspaceShell>
      <main className="min-h-[calc(100vh-4rem)] bg-[#F7F4EC] px-4 py-5 text-[#0D3C25] sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1500px]">
          <UploadWorkspace />
        </div>
      </main>
    </WorkspaceShell>
  );
}
