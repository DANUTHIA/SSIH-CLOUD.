"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../app/lib/supabase";
import { Badge, Button, Card, CardHeader, EmptyState } from "../../components/ui";

type RefundRow = {
  id: string;
  dataset_id: string;
  payer_id: string;
  amount_kes: number;
  status: string;
  refund_status: "review_pending" | "approved";
  refund_reason: string | null;
  mpesa_receipt_number: string | null;
  completed_at: string | null;
  created_at: string;
  dataset: { id: string; title: string; owner_id: string; owner_organization_id: string | null } | null;
  buyer: { id: string; name: string | null; email: string | null; organization: string | null };
};

type EarningsBucket = {
  key: string;
  label: string;
  gross: number;
  completed: number;
  pending: number;
  needsReview: number;
  refundReview: number;
};

type PaymentSummary = {
  totals: EarningsBucket & { subscriptionRevenue: number };
  byOrganization: EarningsBucket[];
  byProfessional: EarningsBucket[];
  byDataset: EarningsBucket[];
  bySubscriptionTier: { tier: string; revenue: number }[];
};

function formatNairobiDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  }).format(new Date(value));
}

function EarningsBreakdown({ title, rows }: { title: string; rows: EarningsBucket[] }) {
  return (
    <Card className="bg-[var(--color-surface)]">
      <CardHeader title={title} subtitle="Gross settled, completed, pending, and refund-review amounts in KES" />
      {rows.length === 0 ? (
        <p className="py-4 text-sm text-[var(--color-ink)]/60">No payment records.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-xs text-[var(--color-ink)]/60">
                <th className="py-2 pr-3 font-semibold">Owner / dataset</th>
                <th className="py-2 pr-3 font-semibold">Gross</th>
                <th className="py-2 pr-3 font-semibold">Completed</th>
                <th className="py-2 pr-3 font-semibold">Active checkout</th>
                <th className="py-2 pr-3 font-semibold">Needs review</th>
                <th className="py-2 font-semibold">Refund review</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 20).map((row) => (
                <tr key={row.key} className="border-b border-[var(--color-border)]/60">
                  <td className="max-w-64 truncate py-2 pr-3" title={row.label}>{row.label}</td>
                  <td className="py-2 pr-3 tabular-nums">KES {row.gross.toLocaleString()}</td>
                  <td className="py-2 pr-3 tabular-nums">KES {row.completed.toLocaleString()}</td>
                  <td className="py-2 pr-3 tabular-nums">KES {row.pending.toLocaleString()}</td>
                  <td className="py-2 pr-3 tabular-nums">KES {row.needsReview.toLocaleString()}</td>
                  <td className="py-2 tabular-nums">KES {row.refundReview.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function AdminPayments() {
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();

  const refundsQuery = useQuery({
    queryKey: ["admin", "refunds"],
    queryFn: async () => {
    if (!supabase) {
      throw new Error("Sign in to load refund reviews.");
    }
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.access_token) {
      throw new Error(sessionError?.message ?? "Sign in to load refund reviews.");
    }
    const response = await fetch("/api/admin/refunds", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    });
    const body = await response.json();
    if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Could not load refund reviews.");
    return Array.isArray(body.refunds) ? body.refunds as RefundRow[] : [];
    },
  });
  const summaryQuery = useQuery({
    queryKey: ["admin", "payment-summary"],
    queryFn: async () => {
      if (!supabase) throw new Error("Sign in to load payment analytics.");
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        throw new Error(sessionError?.message ?? "Sign in to load payment analytics.");
      }
      const response = await fetch("/api/admin/payments/summary", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Could not load payment analytics.");
      return body as PaymentSummary;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ refundId, action }: { refundId: string; action: "approve" | "reject" | "mark_paid" }) => {
      if (!supabase) throw new Error("Sign in before changing a refund.");
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) throw new Error("Sign in again before changing a refund.");
      const response = await fetch(`/api/admin/refunds/${refundId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Could not update refund status.");
      return action;
    },
    onSuccess: async (action) => {
      setMessage(action === "mark_paid"
        ? "Refund marked as paid after provider processing."
        : action === "approve"
          ? "Refund approved. Issue it through the payment provider, then record it as paid."
          : "Refund review rejected. The buyer's paid-access denial remains in effect.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "refunds"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "payment-summary"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
      ]);
    },
  });
  const updateRefund = (refund: RefundRow, action: "approve" | "reject" | "mark_paid") => {
    setMessage("");
    updateMutation.mutate({ refundId: refund.id, action });
  };
  const error = refundsQuery.error ?? updateMutation.error;

  return (
    <section className="space-y-5">
      <CardHeader title="Payments and refund review" subtitle="Review denied paid access and record provider refunds only after they are processed." />
      {error && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">{error.message}</p>}
      {message && <p role="status" className="rounded-md border border-[var(--color-mint)]/40 p-3 text-sm text-[var(--color-ink)]">{message}</p>}
      {summaryQuery.error && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">{summaryQuery.error.message}</p>}
      {summaryQuery.data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            {[
              ["Gross settled", summaryQuery.data.totals.gross],
              ["Completed", summaryQuery.data.totals.completed],
              ["Active checkout", summaryQuery.data.totals.pending],
              ["Needs review", summaryQuery.data.totals.needsReview],
              ["Refund review", summaryQuery.data.totals.refundReview],
              ["Subscription revenue", summaryQuery.data.totals.subscriptionRevenue],
            ].map(([label, amount]) => (
              <Card key={String(label)} className="bg-[var(--color-surface)]">
                <p className="text-xs font-semibold text-[var(--color-ink)]/60">{label}</p>
                <p className="mt-2 text-lg font-bold tabular-nums">KES {Number(amount).toLocaleString()}</p>
              </Card>
            ))}
          </div>
          <EarningsBreakdown title="Organization earnings" rows={summaryQuery.data.byOrganization} />
          <EarningsBreakdown title="Professional earnings" rows={summaryQuery.data.byProfessional} />
          <EarningsBreakdown title="Dataset payment breakdown" rows={summaryQuery.data.byDataset} />
          <Card className="bg-[var(--color-surface)]">
            <CardHeader title="Platform subscription revenue" subtitle="Annual subscription payments are reported separately from dataset-owner earnings." />
            {summaryQuery.data.bySubscriptionTier.length === 0
              ? <p className="text-sm text-[var(--color-ink)]/60">No completed subscription payments.</p>
              : summaryQuery.data.bySubscriptionTier.map((tier) => (
                <p key={tier.tier} className="text-sm">{tier.tier}: KES {tier.revenue.toLocaleString()}</p>
              ))}
          </Card>
        </>
      )}
      {refundsQuery.isPending ? (
        <p className="text-sm text-[var(--color-ink)]/60">Loading refund reviews…</p>
      ) : (refundsQuery.data ?? []).length === 0 ? (
        <EmptyState title="No refund reviews" description="Owner-denied paid grants awaiting review will appear here." />
      ) : (
        <div className="space-y-3">
          {(refundsQuery.data ?? []).map((refund) => (
            <Card key={refund.id} className="bg-[var(--color-surface)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <CardHeader title={refund.dataset?.title ?? `Dataset ${refund.dataset_id}`} />
                  <p className="text-sm text-[var(--color-ink)]/70">
                    Buyer: {refund.buyer.organization ?? refund.buyer.name ?? refund.buyer.email ?? refund.payer_id}
                    {refund.buyer.email ? ` · ${refund.buyer.email}` : ""}
                  </p>
                  <p className="text-sm text-[var(--color-ink)]/70">
                    KES {Number(refund.amount_kes).toLocaleString()} · {refund.mpesa_receipt_number ?? "No receipt reference"} · {formatNairobiDate(refund.completed_at ?? refund.created_at)}
                  </p>
                  {refund.refund_reason && <p className="text-sm text-[var(--color-ink)]/70">{refund.refund_reason}</p>}
                  <Badge variant={refund.refund_status === "approved" ? "warning" : "info"} size="sm">
                    {refund.refund_status === "approved" ? "Approved — payment to be issued" : "Refund review pending"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {refund.refund_status === "review_pending" ? (
                    <>
                      <Button disabled={updateMutation.isPending} onClick={() => updateRefund(refund, "approve")}>Approve refund</Button>
                      <Button variant="secondary" disabled={updateMutation.isPending} onClick={() => updateRefund(refund, "reject")}>Reject review</Button>
                    </>
                  ) : (
                    <Button disabled={updateMutation.isPending} onClick={() => updateRefund(refund, "mark_paid")}>Record refund paid</Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
