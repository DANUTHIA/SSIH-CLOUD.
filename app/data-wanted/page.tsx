import { Suspense } from "react";
import DataWantedPageClient from "./DataWantedPageClient";

export default function DataWantedPage() {
  return (
    <Suspense fallback={<main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8" aria-busy="true">
      <span className="sr-only" role="status">Loading Data Wanted board…</span>
      <div className="mx-auto flex max-w-[1500px] flex-col gap-5" aria-hidden="true">
        <div className="rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4">
          <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className="rounded-xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-4">
              <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
              <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/5" />
            </div>
          ))}
        </div>
      </div>
    </main>}>
      <DataWantedPageClient />
    </Suspense>
  );
}
