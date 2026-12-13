"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Card, CardActions, Button, Badge } from "@/components/ui";

type AccessRequest = {
  id: string;
  dataset_id: string;
  requester_id: string;
  requester_organization: string;
  requested_format: string;
  intended_use: string;
  status: "pending" | "approved" | "denied";
  created_at: string;
  platform_datasets?: { title: string; format: string; access_level: string } | null;
};

export default function AccessRequestsPage() {
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadRequests = async () => {
      try {
        const { data: datasets } = await supabase!
          .from("platform_datasets")
          .select("id")
          .eq("owner_organization", orgId);

        if (!datasets?.length) {
          if (active) { setRequests([]); setLoaded(true); }
          return;
        }

        const { data: reqs, error: reqError } = await supabase!
          .from("dataset_access_requests")
          .select("*, platform_datasets(title, format, access_level)")
          .in("dataset_id", datasets.map((d) => d.id))
          .order("created_at", { ascending: false });

        if (reqError) {
          if (active) { setLoadError(reqError.message); setLoaded(true); }
          return;
        }

        if (!active) return;
        setRequests((reqs ?? []) as AccessRequest[]);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load access requests.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadRequests();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  const updateRequest = async (request: AccessRequest, status: "approved" | "denied") => {
    if (!supabase) return;
    const { error } = await supabase!
      .from("dataset_access_requests")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", request.id)
      .eq("status", "pending");
    if (error) {
      setLoadError(`Could not update request: ${error.message}`);
      return;
    }
    const now = new Date().toISOString();
    if (status === "approved") {
      await supabase!
        .from("dataset_access_grants")
        .upsert(
          {
            dataset_id: request.dataset_id,
            grantee_id: request.requester_id,
            grant_type: "full",
            access_duration: "90_days",
            expires_at: null,
            revoked_at: null,
            revoked_by: null,
            revocation_reason: null,
          },
          { onConflict: "dataset_id, grantee_id" },
        );
    } else {
      await supabase!
        .from("dataset_access_grants")
        .update({ revoked_at: now })
        .eq("dataset_id", request.dataset_id)
        .eq("grantee_id", request.requester_id)
        .is("revoked_at", null);
    }
    setRequests((current) => current.map((r) => (r.id === request.id ? { ...r, status } : r)));
    setLoadError("");
  };

  if (resolving) return <div className="p-8 text-center text-[#0D3C25]/50">Loading access requests...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!hasOrganization) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-[#0D3C25]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (!loaded) return <div className="p-8 text-center text-[#0D3C25]/50">Loading access requests...</div>;
  if (loadError) return <div className="p-8 text-center text-red-600">{loadError}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Access Requests</h1>
        <p className="text-[#0D3C25]/60 mt-1">Review and decide on access requests for your organization&apos;s datasets.</p>
      </header>

      {requests.length === 0 ? (
        <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl p-12 text-center">
          <p className="text-sm text-[#0D3C25]/70">No access requests found for your datasets.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => {
            const dataset = request.platform_datasets;
            return (
              <Card key={request.id} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0D3C25]">{request.requester_organization}</p>
                    <p className="text-xs text-[#0D3C25]/70">
                      Dataset: {dataset?.title ?? "Unknown"} · Format: {dataset?.format ?? "Unknown"} · {dataset?.access_level ?? "Unknown"}
                    </p>
                    <p className="text-xs text-[#0D3C25]/70">{request.intended_use}</p>
                    <p className="text-[10px] text-[#0D3C25]/50">Request ID {request.id} · {new Date(request.created_at).toLocaleString()}</p>
                  </div>
                  <Badge variant={request.status === "pending" ? "warning" : request.status === "approved" ? "success" : "danger"} size="sm">
                    {request.status}
                  </Badge>
                  {request.status === "pending" && (
                    <CardActions className="mt-3 sm:mt-0">
                      <Button variant="success" size="sm" onClick={() => updateRequest(request, "approved")}>Approve</Button>
                      <Button variant="danger" size="sm" onClick={() => updateRequest(request, "denied")}>Deny</Button>
                    </CardActions>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
