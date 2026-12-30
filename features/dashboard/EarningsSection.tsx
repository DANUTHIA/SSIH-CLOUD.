"use client";

import { EarningsCards } from "@/components/analytics/EarningsCards";
import { useEarnings } from "@/components/analytics/useEarnings";

export function EarningsSection() {
  const earnings = useEarnings("/api/analytics/owner");

  return (
    <section
      aria-labelledby="earnings-heading"
      className="border border-[var(--color-pin)]/20 bg-[var(--color-cream)] p-4 sm:p-5"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h2 id="earnings-heading" className="text-sm font-bold text-[var(--color-ink)]">
            Earnings
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-ink)]/70 text-pretty">
            Completed payments and access activity for the datasets you own.
          </p>
        </div>
      </div>
      <div className="mt-4">
        <EarningsCards
          stats={earnings.stats}
          error={earnings.error}
          period={earnings.period}
          onPeriodChange={earnings.setPeriod}
          onRetry={earnings.retry}
        />
      </div>
    </section>
  );
}
