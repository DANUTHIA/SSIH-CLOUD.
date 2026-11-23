"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../app/lib/supabase";

type PersonalData = {
  auth_user: {
    id: string;
    email: string | null;
    email_confirmed_at: string | null;
    created_at: string | null;
    user_metadata: Record<string, unknown> | null;
    app_metadata: Record<string, unknown> | null;
  } | null;
  registration_application: {
    id: string;
    auth_user_id: string;
    portal: string;
    email: string;
    full_name: string;
    institution: string | null;
    program: string | null;
    student_id: string | null;
    organization_name: string | null;
    organization_type: string | null;
    occupation: string | null;
    role: string | null;
    phone: string | null;
    verification_document_path: string | null;
    status: string;
    submitted_at: string | null;
    created_at: string | null;
  } | null;
  user_authorization: {
    id: string;
    user_id: string;
    registration_id: string;
    portal: string;
    role: string;
    access_status: string;
    is_active: boolean;
    granted_at: string | null;
    created_at: string | null;
  } | null;
  owned_datasets: Array<{ id: string; title: string; access_level: string; created_at: string }>;
};

export default function AccountSettingsPage() {
  const [data, setData] = useState<PersonalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      if (!supabase) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      if (userError || !user) {
        setError("You must be signed in to view account settings.");
        setLoading(false);
        return;
      }

      const [regResult, authzResult, datasetsResult] = await Promise.all([
        supabase
          .from("registration_applications")
          .select("*")
          .eq("auth_user_id", user.id)
          .maybeSingle(),
        supabase
          .from("user_authorizations")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("platform_datasets")
          .select("id, title, access_level, created_at")
          .eq("owner_id", user.id),
      ]);

      if (!active) return;

      setData({
        auth_user: {
          id: user.id,
          email: user.email ?? null,
          email_confirmed_at: user.email_confirmed_at ?? null,
          created_at: user.created_at ?? null,
          user_metadata: user.user_metadata ?? null,
          app_metadata: user.app_metadata ?? null,
        },
        registration_application: regResult.error ? null : (regResult.data as PersonalData["registration_application"]),
        user_authorization: authzResult.error ? null : (authzResult.data as PersonalData["user_authorization"]),
        owned_datasets: (datasetsResult.data ?? []) as PersonalData["owned_datasets"],
      });
      setLoading(false);
    };

    void loadData();
    return () => { active = false; };
  }, []);

  const handleExport = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ssih-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice("Personal data exported successfully.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!data) return;
    if (!window.confirm("Permanently delete your account and all personal data? This cannot be undone.")) return;
    if (data.owned_datasets.length > 0) {
      setError("Cannot delete account: you own published datasets. Withdraw or transfer them first.");
      return;
    }
    setDeleting(true);
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      if (!data.auth_user) throw new Error("No user data available.");
      const { error: deleteError } = await supabase.auth.admin.deleteUser(data.auth_user.id);
      if (deleteError) throw deleteError;
      setNotice("Account deleted successfully.");
      setTimeout(() => { window.location.href = "/"; }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6 text-sm text-slate-600">
        <div className="rounded border border-[#dbe3eb] bg-white p-6">Loading account settings…</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6 text-[#0b1c30]">
        <section className="w-full max-w-md rounded border border-[#fecaca] bg-[#fef2f2] p-6">
          <h1 className="text-xl font-bold text-[#991b1b]">Error</h1>
          <p className="mt-2 text-sm text-[#991b1b]">{error}</p>
          <Link href="/dashboard" className="mt-5 inline-block text-sm font-semibold text-[#006194] underline">Return to dashboard</Link>
        </section>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6 text-[#0b1c30]">
        <section className="w-full max-w-md rounded border border-[#dbe3eb] bg-white p-6">
          <h1 className="text-xl font-bold text-[#0b1c30]">No account data</h1>
          <p className="mt-2 text-sm text-[#526174]">Unable to load your personal data.</p>
          <Link href="/dashboard" className="mt-5 inline-block text-sm font-semibold text-[#006194] underline">Return to dashboard</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f3f6fa] px-5 py-10 text-[#0b1c30] sm:px-8">
      <section className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#006194]">Account</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Account settings</h1>
          </div>
          <Link href="/dashboard" className="text-xs font-semibold text-[#006194] hover:text-[#00527c]">Back to dashboard</Link>
        </div>

        {notice && (
          <p className="mb-6 rounded border border-[#bbf7d0] bg-[#ecfdf5] px-3 py-2 text-xs text-[#166534]" role="status">{notice}</p>
        )}
        {error && (
          <p className="mb-6 rounded border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]" role="alert">{error}</p>
        )}

        <section className="rounded-2xl border border-[#dbe3eb] bg-white p-6 sm:p-8">
          <h2 className="text-lg font-bold mb-6">Your personal data</h2>

          <div className="space-y-4">
            <div className="border-b border-[#e2e8f0] pb-4">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#718096]">Auth account</p>
              <p className="mt-1 text-sm text-[#334155]"><strong>Email:</strong> {data.auth_user?.email ?? "Not available"}</p>
              <p className="mt-1 text-sm text-[#334155]"><strong>User ID:</strong> {data.auth_user?.id ?? "Not available"}</p>
              <p className="mt-1 text-sm text-[#334155]"><strong>Email confirmed:</strong> {data.auth_user?.email_confirmed_at ? "Yes" : "No"}</p>
              <p className="mt-1 text-sm text-[#334155]"><strong>Account created:</strong> {data.auth_user?.created_at ?? "Not available"}</p>
            </div>

            {data.registration_application && (
              <div className="border-b border-[#e2e8f0] pb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#718096]">Registration application</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Full name:</strong> {data.registration_application.full_name}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Portal:</strong> {data.registration_application.portal}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Organization:</strong> {data.registration_application.organization_name ?? "Not stated"}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Phone:</strong> {data.registration_application.phone ?? "Not stated"}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Status:</strong> {data.registration_application.status}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Submitted:</strong> {data.registration_application.submitted_at ?? "Not available"}</p>
              </div>
            )}

            {data.user_authorization && (
              <div className="border-b border-[#e2e8f0] pb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#718096]">Access authorization</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Role:</strong> {data.user_authorization.role}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Access status:</strong> {data.user_authorization.access_status}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Active:</strong> {data.user_authorization.is_active ? "Yes" : "No"}</p>
                <p className="mt-1 text-sm text-[#334155]"><strong>Granted:</strong> {data.user_authorization.granted_at ?? "Not available"}</p>
              </div>
            )}

            {data.owned_datasets.length > 0 && (
              <div className="border-b border-[#e2e8f0] pb-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#718096]">Datasets you own</p>
                <p className="mt-1 text-sm text-[#334155]">{data.owned_datasets.length} dataset(s) owned — account deletion is blocked until these are withdrawn or transferred.</p>
                <ul className="mt-2 text-sm text-[#526174] list-disc list-inside space-y-1">
                  {data.owned_datasets.map((ds) => (
                    <li key={ds.id}>{ds.title} ({ds.access_level})</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex h-11 items-center justify-center rounded-md border border-[#cbd5e1] bg-white px-4 text-xs font-semibold text-[#334155] disabled:opacity-60 transition-colors hover:bg-[#f1f5f9]"
            >
              {exporting ? "Exporting…" : "Export personal data (JSON)"}
            </button>

            <button
              onClick={handleDelete}
              disabled={deleting || data.owned_datasets.length > 0}
              className={`inline-flex h-11 items-center justify-center rounded-md border px-4 text-xs font-semibold transition-colors disabled:opacity-60 ${
                data.owned_datasets.length > 0
                  ? "border-[#cbd5e1] bg-[#f1f5f9] text-[#9ca3af] cursor-not-allowed"
                  : "border-[#fecaca] text-[#991b1b] hover:bg-[#fef2f2]"
              }`}
            >
              {deleting ? "Deleting…" : "Delete my account"}
            </button>
          </div>

          <p className="mt-4 text-[10px] text-[#64748b]">
            Exporting downloads a JSON file containing your personal data as stored by the platform. Deleting your account
            removes or anonymises your personal data. Payment records and audit logs that the platform must legally keep
            are retained in anonymised form. If you own datasets, you must withdraw or transfer them before deletion.
          </p>
        </section>
      </section>
    </main>
  );
}
