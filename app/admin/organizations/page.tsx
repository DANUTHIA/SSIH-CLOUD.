"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../app/lib/supabase";

type Organization = {
  id: string;
  canonical_name: string;
  organization_type: string;
  jurisdiction_code: string | null;
  verification_status: "pending" | "verified" | "suspended" | "revoked";
  verified_by: string | null;
  verified_at: string | null;
  verification_expires_at: string | null;
  badge_asset_url: string | null;
  created_at: string;
};

async function loadOrganizations(): Promise<Organization[]> {
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function verifyOrganization(id: string, status: "verified" | "suspended" | "revoked", adminId: string) {
  if (!supabase) throw new Error("Supabase not configured");
  const updates: any = { verification_status: status, verified_at_admin: new Date().toISOString(), verified_by_admin: adminId };
  if (status === "verified") {
    updates.verified_by = adminId;
    updates.verified_at = new Date().toISOString();
  }
  const { error } = await supabase.from("organizations").update(updates).eq("id", id);
  if (error) throw new Error(error.message);
}

async function uploadBadge(id: string, file: File) {
  if (!supabase) throw new Error("Supabase not configured");
  const path = `org-badges/${id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
  const { error: uploadError } = await supabase.storage.from("spatial-uploads").upload(path, file);
  if (uploadError) throw new Error(uploadError.message);
  
  const { error } = await supabase.from("organizations").update({ badge_asset_url: path }).eq("id", id);
  if (error) throw new Error(error.message);
  return path;
}

export default function AdminOrganizations() {
  const queryClient = useQueryClient();
  const { data: organizations, isLoading, error } = useQuery({ queryKey: ["admin", "organizations"], queryFn: loadOrganizations });
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const verifyMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "verified" | "suspended" | "revoked" }) => {
      if (!supabase) throw new Error("Supabase not configured");
      const { data: { user } } = await supabase.auth.getUser();
      return verifyOrganization(id, status, user?.id || "");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "organizations"] });
      setSuccessMessage("Organization status updated");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const badgeMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => uploadBadge(id, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "organizations"] });
      setSuccessMessage("Badge uploaded");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const handleVerify = (id: string, status: "verified" | "suspended" | "revoked") => {
    if (!window.confirm(`Set organization status to ${status}?`)) return;
    verifyMutation.mutate({ id, status });
  };

  const handleBadgeUpload = (id: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select an image file");
      return;
    }
    badgeMutation.mutate({ id, file });
    event.target.value = "";
  };

  if (isLoading) return <p className="p-6 text-sm text-slate-600">Loading organizations…</p>;
  if (error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error.message}</p>;

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Administration</p>
        <h2 className="mt-1 text-2xl font-bold">Organization verification</h2>
        <p className="mt-2 text-sm text-slate-600">Manage organization verification status and badges. Verified organizations show a badge next to their name across the platform.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{successMessage}</p>}

      <section className="space-y-3">
        {organizations?.length === 0 && <p className="text-sm text-slate-500">No organizations registered yet.</p>}
        {organizations?.map((org) => (
          <article key={org.id} className="border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 text-sm text-slate-700">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-900">{org.canonical_name}</p>
                  {org.verification_status === "verified" && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700">
                      {org.badge_asset_url && <span className="text-emerald-600">🏷️</span>}
                      Verified
                    </span>
                  )}
                  {org.verification_status === "pending" && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-700">Pending</span>
                  )}
                  {org.verification_status === "suspended" && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-rose-100 text-rose-700">Suspended</span>
                  )}
                  {org.verification_status === "revoked" && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">Revoked</span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{org.organization_type} · {org.jurisdiction_code ?? "—"}</p>
                <p className="text-xs text-slate-500">Created {new Date(org.created_at).toLocaleDateString()}</p>
                {org.verified_at && <p className="text-xs text-emerald-700">Verified {new Date(org.verified_at).toLocaleDateString()}</p>}
              </div>
              
              <div className="flex flex-col gap-2 w-full sm:w-auto">
                {org.verification_status !== "verified" && (
                  <button onClick={() => handleVerify(org.id, "verified")} className="h-9 rounded bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700">Verify</button>
                )}
                {org.verification_status === "verified" && (
                  <>
                    <button onClick={() => handleVerify(org.id, "suspended")} className="h-9 rounded border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-700 hover:bg-amber-50">Suspend</button>
                    <button onClick={() => handleVerify(org.id, "revoked")} className="h-9 rounded border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50">Revoke</button>
                  </>
                )}
                
                {org.badge_asset_url ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Badge uploaded</span>
                    <input type="file" accept="image/*" onChange={(e) => handleBadgeUpload(org.id, e)} className="sr-only" id={`badge-${org.id}`} />
                    <button onClick={() => document.getElementById(`badge-${org.id}`)?.click()} className="h-9 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Change badge</button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <input type="file" accept="image/*" onChange={(e) => handleBadgeUpload(org.id, e)} className="sr-only" id={`badge-${org.id}`} />
                    <label htmlFor={`badge-${org.id}`} className="h-9 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Upload badge</label>
                  </div>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}