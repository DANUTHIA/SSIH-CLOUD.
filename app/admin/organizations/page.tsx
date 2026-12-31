"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { supabase } from "../../../app/lib/supabase";
import { writePreviewState } from "../../../app/lib/preview";
import { Card, CardHeader, CardMeta, CardMetaItem, Button, Badge, Tag } from "../../../components/ui";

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
  const updates: Record<string, unknown> = { verification_status: status, verified_at_admin: new Date().toISOString(), verified_by_admin: adminId };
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

const statusBadgeVariant = (status: string) => {
  switch (status) {
    case "verified": return "success";
    case "pending": return "warning";
    case "suspended": return "danger";
    case "revoked": return "default";
    default: return "default";
  }
};

export default function AdminOrganizations() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { data: organizations, isLoading, error } = useQuery({ queryKey: ["admin", "organizations"], queryFn: loadOrganizations });
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const previewOrganization = (org: Organization) => {
    writePreviewState({ portal: "organization", organizationId: org.id, organizationName: org.canonical_name });
    router.push("/org-dashboard");
  };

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

  if (isLoading) return <div className="p-6 text-sm text-[var(--color-ink)]/50">Loading organizations…</div>;
  if (error) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{error.message}</p>;

  return (
    <div className="space-y-6">
      <section aria-labelledby="organizations-heading">
        <p id="organizations-heading" className="sr-only">Organization verification</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] text-balance">Organization verification</h1>
        <p className="mt-2 text-sm text-[var(--color-ink)]/70 text-pretty">Manage organization verification status and badges. Verified organizations show a badge next to their name across the platform.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-md border border-[var(--color-success)]/40 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-ink)]">{successMessage}</p>}

      <section className="space-y-3">
        {organizations?.length === 0 && <p className="text-sm text-[var(--color-ink)]/60">No organizations registered yet.</p>}
        {organizations?.map((org) => (
          <Card key={org.id} className="bg-[var(--color-surface)]">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex-1 min-w-0">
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
              </div>
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  {org.verification_status !== "verified" && (
                    <Button variant="success" size="sm" onClick={() => handleVerify(org.id, "verified")} className="min-w-[44px] h-10 flex-1 sm:flex-none">Verify</Button>
                  )}
                  {org.verification_status === "verified" && (
                    <>
                      <Button variant="warning" size="sm" onClick={() => handleVerify(org.id, "suspended")} className="min-w-[44px] h-10 flex-1 sm:flex-none">Suspend</Button>
                      <Button variant="danger" size="sm" onClick={() => handleVerify(org.id, "revoked")} className="min-w-[44px] h-10 flex-1 sm:flex-none">Revoke</Button>
                    </>
                  )}
                  <Button variant="outline" size="sm" onClick={() => previewOrganization(org)} className="min-w-[44px] h-10 flex-1 sm:flex-none">Preview dashboard</Button>

                  {org.badge_asset_url ? (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <Tag variant="outlined" size="sm">Badge uploaded</Tag>
                      <input type="file" accept="image/*" onChange={(e) => handleBadgeUpload(org.id, e)} className="sr-only" id={`badge-${org.id}`} />
                      <label htmlFor={`badge-${org.id}`} className="min-h-[44px] h-10 rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-xs font-semibold text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5 cursor-pointer flex items-center justify-center">Change badge</label>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <input type="file" accept="image/*" onChange={(e) => handleBadgeUpload(org.id, e)} className="sr-only" id={`badge-${org.id}`} />
                      <label htmlFor={`badge-${org.id}`} className="min-h-[44px] h-10 rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-xs font-semibold text-[var(--color-ink)]/70 hover:bg-[var(--color-ink)]/5 cursor-pointer flex items-center justify-center flex-1">Upload badge</label>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}