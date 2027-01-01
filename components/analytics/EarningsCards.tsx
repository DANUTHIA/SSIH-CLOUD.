"use client";

import {
  EARNINGS_PERIODS,
  EARNINGS_PERIOD_LABELS,
  type EarningsPeriod,
  type EarningsStats,
} from "./useEarnings";

export function formatKes(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  return `KES ${value.toLocaleString()}`;
}

interface EarningsCardProps {
  label: string;
  value: string;
  note?: string;
  unavailable?: boolean;
}

function EarningsCard({ label, value, note, unavailable = false }: EarningsCardProps) {
  return (
    <div className="min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-ink)]/50">
        {label}
      </p>
      <p
        className={`mt-1.5 text-2xl font-bold tabular-nums break-words ${
          unavailable ? "text-[var(--color-ink)]/50" : "text-[var(--color-ink)]"
        }`}
      >
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-[var(--color-ink)]/50">{note}</p>}
    </div>
  );
}

interface PeriodSelectorProps {
  period: EarningsPeriod;
  onPeriodChange: (period: EarningsPeriod) => void;
}

export function PeriodSelector({ period, onPeriodChange }: PeriodSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Reporting period"
      className="flex flex-wrap gap-2"
    >
      {EARNINGS_PERIODS.map((p) => {
        const active = period === p;
        return (
          <button
            key={p}
            type="button"
            aria-pressed={active}
            onClick={() => onPeriodChange(p)}
            className={`min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
              active
                ? "bg-[var(--color-ink)] text-[var(--color-cream)]"
                : "border border-[var(--color-border)] bg-[var(--color-cream)] text-[var(--color-ink)]/70 hover:bg-[var(--color-surface-hover)]"
            }`}
          >
            {EARNINGS_PERIOD_LABELS[p]}
          </button>
        );
      })}
    </div>
  );
}

function EarningsSkeleton() {
  return (
    <div
      aria-label="Loading earnings"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5"
        >
          <div className="h-3 w-20 rounded bg-[var(--color-muted)]" />
          <div className="mt-3 h-6 w-32 rounded bg-[var(--color-muted)]" />
        </div>
      ))}
    </div>
  );
}

interface EarningsCardsProps {
  stats: EarningsStats | null;
  error: string | null;
  period: EarningsPeriod;
  onPeriodChange: (period: EarningsPeriod) => void;
  onRetry: () => void;
}

export function EarningsCards({
  stats,
  error,
  period,
  onPeriodChange,
  onRetry,
}: EarningsCardsProps) {
  if (!stats && !error) {
    return <EarningsSkeleton />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center sm:p-5"
      >
        <p className="text-sm text-[var(--color-danger)]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 min-h-11 rounded-lg px-3 text-xs font-semibold text-[var(--color-pin)] underline-offset-2 transition-colors hover:text-[var(--color-ink)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PeriodSelector period={period} onPeriodChange={onPeriodChange} />
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <EarningsCard
            label="Revenue"
            value={formatKes(stats.revenue)}
            note="Completed payments for your datasets"
          />
          <EarningsCard
            label="Requests"
            value={stats.requests.toLocaleString()}
            note="Access requests in period"
          />
          <EarningsCard
            label="Approvals"
            value={stats.approvals.toLocaleString()}
            note="Access requests approved"
          />
          <EarningsCard
            label="Grant records"
            value={stats.downloads.toLocaleString()}
            note="Access grants, not tracked file downloads"
          />
          <EarningsCard
            label="Pending payments"
            value={formatKes(stats.pendingRevenue)}
            note="Payment confirmation is pending"
          />
          <EarningsCard
            label="Refund review"
            value={formatKes(stats.refundReviewRevenue)}
            note="Completed payments flagged for review"
          />
          <EarningsCard
            label="Views"
            value="Not tracked yet"
            unavailable
          />
        </div>
      )}
    </div>
  );
}
