"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../app/lib/supabase";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Badge, Tag } from "../../../components/ui";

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

  const statusBadgeVariant = (status: string) => {
    switch (status) {
      case "verified": return "success";
      case "pending": return "warning";
      case "suspended": return "danger";
      case "revoked": return "default";
      default: return "default";
    }
  };

  if (isLoading) return <div className="p-6 text-sm text-[#0D3C25]/50">Loading organizations…</div>;
  if (error) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{error.message}</p>;

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-[#1E7A55]">Administration</p>
        <h2 className="mt-1 text-2xl font-bold text-[#0D3C25] text-balance">Organization verification</h2>
        <p className="mt-2 text-sm text-[#0D3C25]/70 text-pretty">Manage organization verification status and badges. Verified organizations show a badge next to their name across the platform.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-3 text-sm text-[#EF4444]">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 p-3 text-sm text-[#0D3C25]">{successMessage}</p>}

      <section className="space-y-3">
        {organizations?.length === 0 && <p className="text-sm text-[#0D3C25]/60">No organizations registered yet.</p>}
        {organizations?.map((org) => (
          <Card key={org.id}>
            <CardHeader
              title={org.canonical_name}
              badge={<Badge variant={statusBadgeVariant(org.verification_status)} size="sm">{org.verification_status}</Badge>}
            />
            <CardMeta>
              <CardMetaItem label="Type" value={org.organization_type} />
              <CardMetaItem label="Jurisdiction" value={org.jurisdiction_code ?? "—"} />
              <CardMetaItem label="Created" value={new Date(org.created_at).toLocaleDateString()} />
              {org.verified_at && <CardMetaItem label="Verified" value={new Date(org.verified_at).toLocaleDateString()} />}
            </CardMeta>

            <CardActions>
              {org.verification_status !== "verified" && (
                <Button variant="success" size="sm" onClick={() => handleVerify(org.id, "verified")}>Verify</Button>
              )}
              {org.verification_status === "verified" && (
                <>
                  <Button variant="warning" size="sm" onClick={() => handleVerify(org.id, "suspended")}>Suspend</Button>
                  <Button variant="danger" size="sm" onClick={() => handleVerify(org.id, "revoked")}>Revoke</Button>
                </>
              )}

              {org.badge_asset_url ? (
                <div className="flex items-center gap-2">
                  <Tag variant="outlined">Badge uploaded</Tag>
                  <input type="file" accept="image/*" onChange={(e) => handleBadgeUpload(org.id, e)} className="sr-only" id={`badge-${org.id}`} />
                  <label htmlFor={`badge-${org.id}`} className="h-9 rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-xs font-semibold text-[#0D3C25]/70 hover:bg-[#0D3C25]/5 cursor-pointer">Change badge</label>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input type="file" accept="image/*" onChange={(e) => handleBadgeUpload(org.id, e)} className="sr-only" id={`badge-${org.id}`} />
                  <label htmlFor={`badge-${org.id}`} className="h-9 rounded-lg border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 text-xs font-semibold text-[#0D3C25]/70 hover:bg-[#0D3C25]/5 cursor-pointer">Upload badge</label>
                </div>
              )}
            </CardActions>
          </Card>
        ))}
      </section>
    </div>
  );
}