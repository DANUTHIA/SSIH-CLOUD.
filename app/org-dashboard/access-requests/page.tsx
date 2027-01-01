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

type PaidGrant = {
  id: string;
  dataset: { id: string; title: string; format: string } | null;
  buyer: { id: string; name: string | null; email: string | null; organization: string | null };
  payment: {
    id: string;
    amountKes: number;
    status: string;
    receiptReference: string | null;
    paidAt: string;
    resultDescription: string | null;
    refundReason: string | null;
    refundReview: boolean;
  } | null;
  canApprove: boolean;
  canDeny: boolean;
  isOwner: boolean;
};

export default function AccessRequestsPage() {
  const router = useRouter();
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [paidGrants, setPaidGrants] = useState<PaidGrant[]>([]);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyRequestId, setBusyRequestId] = useState("");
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
          if (active) { setRequests([]); setPaidGrants([]); setLoaded(true); }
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

        const { data: { session }, error: sessionError } = await supabase!.auth.getSession();
        if (sessionError) throw new Error(sessionError.message);
        if (!session?.access_token) throw new Error("Sign in again to load paid access requests.");
        const paidResponse = await fetch(
          `/api/admin/grants/pending?organizationId=${encodeURIComponent(orgId)}`,
          { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" },
        );
        const paidBody = await paidResponse.json();
        if (!paidResponse.ok) {
          throw new Error(typeof paidBody.error === "string" ? paidBody.error : "Failed to load paid access requests.");
        }
        if (!Array.isArray(paidBody.paidGrants)) {
          throw new Error("Paid access request response was invalid.");
        }
        if (!active) return;
        setPaidGrants(paidBody.paidGrants as PaidGrant[]);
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
    setBusyRequestId(request.id);
    setActionError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (status === "approved") {
        // Server API: service-role + owner verification; never widens RLS
        const response = await fetch(`/api/admin/access-requests/${request.id}/approve`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          },
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(typeof body.error === "string" ? body.error : "Could not approve this request.");
        }
      } else {
        const { error } = await supabase!
          .from("dataset_access_requests")
          .update({ status, reviewed_at: new Date().toISOString() })
          .eq("id", request.id)
          .eq("status", "pending");
        if (error) {
          throw new Error(error.message);
        }
      }
      setRequests((current) => current.map((r) => (r.id === request.id ? { ...r, status } : r)));
      setActionError("");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `We could not ${status === "approved" ? "approve" : "deny"} this request: ${err.message}. The request is still pending — try again.`
          : "Something went wrong. The request is still pending — try again.",
      );
    } finally {
      setBusyRequestId("");
    }
  };

  const updatePaidGrant = async (grant: PaidGrant, decision: "approve" | "deny") => {
    if (!supabase) return;
    setBusyRequestId(grant.id);
    setActionError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        throw new Error(sessionError?.message ?? "Sign in again to review this paid request.");
      }
      const response = await fetch(`/api/admin/grants/${grant.id}/${decision}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(typeof body.error === "string" ? body.error : `Could not ${decision} this paid grant.`);
      }
      setPaidGrants((current) => current.filter((item) => item.id !== grant.id));
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `We could not ${decision} this paid request: ${err.message}.`
          : `We could not ${decision} this paid request. Please retry.`,
      );
    } finally {
      setBusyRequestId("");
    }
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

      {actionError && (
        <div className="mb-4 p-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)] text-sm">
          {actionError}
        </div>
      )}

      {requests.length === 0 && paidGrants.length === 0 ? (
        <EmptyState
          title="No access requests"
          description="Free access requests and paid grants awaiting owner approval will appear here."
          action={{ label: "Manage datasets", variant: "outline", onClick: () => router.push("/org-dashboard/datasets") }}
        />
      ) : (
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Requester / buyer</Th>
              <Th>Dataset</Th>
              <Th align="center">Format / amount</Th>
              <Th>Purpose / payment details</Th>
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
                        <Button variant="success" size="sm" disabled={busyRequestId === request.id} onClick={() => updateRequest(request, "approved")}>Approve</Button>
                        <Button variant="danger" size="sm" disabled={busyRequestId === request.id} onClick={() => updateRequest(request, "denied")}>Deny</Button>
                      </div>
                    ) : (
                      <span className="text-[var(--color-ink)]/50 text-xs">{request.status}</span>
                    )}
                  </Td>
                </Tr>
              );
            })}
            {paidGrants.map((grant) => {
              const payment = grant.payment;
              const receiptReference = payment?.receiptReference ?? (payment ? `Payment ${payment.id.slice(-8)}` : "No payment reference");
              return (
                <Tr key={`paid-${grant.id}`} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                  <Td className="text-[var(--color-ink)] truncate">
                    <span className="block font-medium">{grant.buyer.organization ?? "Individual buyer"}</span>
                    <span className="block text-xs text-[var(--color-ink)]/70">
                      {grant.buyer.name ?? `User ${grant.buyer.id.slice(0, 8)}`}
                      {grant.buyer.email ? ` · ${grant.buyer.email}` : ""}
                    </span>
                  </Td>
                  <Td className="text-[var(--color-ink)]/70 truncate">{grant.dataset?.title ?? "Unknown dataset"}</Td>
                  <Td align="center" className="font-mono text-[var(--color-ink)]/70 text-xs">
                    {payment ? `KSh ${payment.amountKes.toLocaleString()}` : "Amount unavailable"}
                  </Td>
                  <Td className="text-[var(--color-ink)]/70">
                    <span className="block text-xs">Payment: {payment?.status ?? "unavailable"}</span>
                    <span className="block text-xs">Receipt: {receiptReference}</span>
                    <span className="block text-xs">
                      Paid: {payment ? new Date(payment.paidAt).toLocaleString() : "date unavailable"}
                    </span>
                    {payment?.refundReview && (
                      <span className="block text-xs text-[var(--color-danger)]">
                        Refund review: {payment.refundReason ?? payment.resultDescription ?? "pending"}
                      </span>
                    )}
                  </Td>
                  <Td align="center">
                    <div className="flex flex-col items-center gap-1">
                      <Badge variant="warning" size="sm">Manual approval</Badge>
                      <Badge variant={grant.canApprove ? "warning" : "default"} size="sm">
                        {grant.canApprove ? "Awaiting approval" : "Under review"}
                      </Badge>
                    </div>
                  </Td>
                  <Td align="center">
                    {grant.canApprove || grant.canDeny ? (
                      <div className="flex items-center justify-center gap-2">
                        {grant.canApprove && (
                          <Button
                            variant="success"
                            size="sm"
                            disabled={busyRequestId === grant.id}
                            onClick={() => void updatePaidGrant(grant, "approve")}
                          >
                            Approve
                          </Button>
                        )}
                        {grant.canDeny && (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busyRequestId === grant.id}
                            onClick={() => void updatePaidGrant(grant, "deny")}
                          >
                            {payment?.refundReview ? "Finish denial" : "Deny / refund review"}
                          </Button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[var(--color-ink)]/50 text-xs">Owner/admin/uploader action required</span>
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
