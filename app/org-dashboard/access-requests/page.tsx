"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Badge, Button, EmptyState, PageHeader, SkeletonText, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";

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
  const router = useRouter();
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
        const { data: datasets, error: datasetsError } = await supabase!
          .from("platform_datasets")
          .select("id")
          .eq("owner_organization_id", orgId);
        if (datasetsError) {
          if (active) { setLoadError(datasetsError.message); setLoaded(true); }
          return;
        }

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
    if (status === "approved") {
      const { error: upsertError } = await supabase!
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
      if (upsertError) {
        setLoadError(`Grant upsert failed: ${upsertError.message}`);
        return;
      }
    }
    setRequests((current) => current.map((r) => (r.id === request.id ? { ...r, status } : r)));
    setLoadError("");
  };

  if (resolving || !loaded) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm space-y-4">
        <SkeletonText lines={3} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{error}</p>
      </div>
    );
  }
  if (!hasOrganization) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-6">
      <PageHeader title="Access Requests" description="Review and decide on access requests for your organization&apos;s datasets." />

      {requests.length === 0 ? (
        <EmptyState
          title="No access requests"
          description="Requests for your organization&apos;s datasets will appear here for review."
          action={{ label: "Manage datasets", variant: "outline", onClick: () => router.push("/org-dashboard/datasets") }}
        />
      ) : (
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Requester</Th>
              <Th>Dataset</Th>
              <Th align="center">Format</Th>
              <Th>Intended use</Th>
              <Th align="center">Status</Th>
              <Th align="center">Decision</Th>
            </Tr>
          </Thead>
          <Tbody>
            {requests.map((request) => {
              const dataset = request.platform_datasets;
              return (
                <Tr key={request.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                  <Td className="font-medium text-[var(--color-ink)] truncate">{request.requester_organization}</Td>
                  <Td className="text-[var(--color-ink)]/70 truncate">{dataset?.title ?? "Unknown"}</Td>
                  <Td align="center" className="font-mono text-[var(--color-ink)]/70 text-xs">{dataset?.format ?? "Unknown"}</Td>
                  <Td className="text-[var(--color-ink)]/70 truncate">{request.intended_use}</Td>
                  <Td align="center">
                    <Badge variant={request.status === "pending" ? "warning" : request.status === "approved" ? "success" : "danger"} size="sm">
                      {request.status}
                    </Badge>
                  </Td>
                  <Td align="center">
                    {request.status === "pending" ? (
                      <div className="flex items-center gap-2">
                        <Button variant="success" size="sm" onClick={() => updateRequest(request, "approved")}>Approve</Button>
                        <Button variant="danger" size="sm" onClick={() => updateRequest(request, "denied")}>Deny</Button>
                      </div>
                    ) : (
                      <span className="text-[var(--color-ink)]/50 text-xs">{request.status}</span>
                    )}
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      )}
    </div>
  );
}
