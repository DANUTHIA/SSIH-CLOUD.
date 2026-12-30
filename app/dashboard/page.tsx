"use client";

import { Suspense } from "react";
import Dashboard from "../../features/dashboard/DashboardPage";

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
          <section className="flex flex-col justify-between gap-4 border-b border-[var(--color-pin)]/20 pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 h-3 w-56 animate-pulse rounded bg-[var(--color-pin)]/15" />
              <h1 className="h-8 w-72 animate-pulse rounded bg-[var(--color-ink)]/10" />
              <p className="mt-1 h-4 w-96 max-w-2xl animate-pulse rounded bg-[var(--color-ink)]/10" />
            </div>
          </section>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4">
                <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
                <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
                <div className="mt-4 h-3 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
                <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-[var(--color-ink)]/5" />
              </div>
            ))}
          </section>
        </div>
      </main>
    }>
      <Dashboard />
    </Suspense>
  );
}
