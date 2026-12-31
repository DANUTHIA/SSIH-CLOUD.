"use client";

import { useEffect, useState } from "react";
import { type AckRecord } from "../../app/lib/ack-store";
import { supabase } from "../../app/lib/supabase";
import { Badge } from "./Badge";

type QueueAgeResponse = {
  available: boolean;
  pendingCount?: number;
  oldestPendingDays?: number;
};

type QueueState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; info: QueueAgeResponse }
  | { status: "error" };

type QueueKind = "registration" | "access-request";

function isQueueKind(kind: AckRecord["kind"]): kind is QueueKind {
  return kind === "registration" || kind === "access-request";
}

function describeWait(queue: QueueState, kind: AckRecord["kind"]): string {
  if (kind !== "registration" && kind !== "access-request") return "";
  if (queue.status === "loading") return "Checking the review queue…";
  if (queue.status !== "ready" || !queue.info.available) return "Estimated wait time is unavailable right now.";
  const pending = queue.info.pendingCount ?? 0;
  if (pending === 0) return "No other requests are ahead in the queue.";
  const oldest = queue.info.oldestPendingDays ?? 0;
  return `${pending} request${pending === 1 ? "" : "s"} ahead in the queue; the oldest has been waiting ${oldest} day${oldest === 1 ? "" : "s"}.`;
}

export interface AckStatusProps {
  record: AckRecord;
  onDismiss?: () => void;
  className?: string;
}

export function AckStatus({ record, onDismiss, className = "" }: AckStatusProps) {
  const initialQueue = isQueueKind(record.kind) ? { status: "loading" as const } : { status: "idle" as const };
  const [queue, setQueue] = useState<QueueState>(initialQueue);

  useEffect(() => {
    if (!isQueueKind(record.kind)) return undefined;
    let active = true;
    const params = new URLSearchParams({ type: record.kind });
    if (record.datasetId) params.set("datasetId", record.datasetId);
    void (async () => {
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
      const headers: Record<string, string> = {};
      if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
      fetch(`/api/queue-age?${params.toString()}`, { cache: "no-store", headers })
        .then((response) => {
          if (!response.ok) throw new Error("queue age unavailable");
          return response.json();
        })
        .then((info: QueueAgeResponse) => { if (active) setQueue({ status: "ready", info }); })
        .catch(() => { if (active) setQueue({ status: "error" }); });
    })();
    return () => { active = false; };
  }, [record.kind, record.datasetId]);

  return (
    <section
      role="status"
      aria-live="polite"
      className={`rounded-xl border border-[var(--color-mint)]/40 bg-[var(--color-surface)] p-4 sm:p-5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="success" size="sm">Received</Badge>
          {record.receivedAt && (
            <span className="text-xs text-[var(--color-ink)]/60">
              {new Date(record.receivedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
            </span>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] rounded-lg px-3 text-xs font-semibold text-[var(--color-pin)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
          >
            Dismiss
          </button>
        )}
      </div>

      <p className="mt-3 text-sm font-semibold text-[var(--color-ink)]">{record.summary}</p>
      <p className="mt-1 break-all text-xs text-[var(--color-ink)]/60">
        Reference: <span className="font-mono">{record.id}</span>
      </p>

      {record.whatNext.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-[var(--color-ink)]">What happens next</p>
          <ul className="mt-1 space-y-1 pl-5 text-xs text-[var(--color-ink)]/70 list-disc">
            {record.whatNext.map((step, index) => <li key={index}>{step}</li>)}
          </ul>
        </div>
      )}

      <div className="mt-3 rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-cream)] px-3 py-2">
        <p className="text-xs font-semibold text-[var(--color-ink)]">Expected wait</p>
        <p className="mt-0.5 text-xs text-[var(--color-ink)]/70">
          {record.kind === "data-wanted" && record.expiresAt
            ? `Open for responses until ${new Date(record.expiresAt).toLocaleDateString(undefined, { dateStyle: "long" })}.`
            : record.kind === "data-wanted"
              ? "Open for responses."
              : describeWait(queue, record.kind)}
        </p>
      </div>
    </section>
  );
}