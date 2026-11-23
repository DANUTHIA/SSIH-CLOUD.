"use client";

import { useQuery } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";

export default function AdminAnalytics() {
  const query = useQuery({ queryKey: adminKeys.overview, queryFn: loadAdminOverview });

  if (query.isPending) return <p className="p-6 text-sm text-slate-600">Loading available analytics…</p>;
  if (query.error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{query.error.message}</p>;

  return (
    <section className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Platform insights</p>
        <h2 className="mt-1 text-2xl font-bold">Usage & performance analytics</h2>
      </header>
      <article className="rounded border border-slate-200 bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Document records visible to this administrator</p>
        <p className="mt-2 text-3xl font-bold tabular-nums">{query.data.visibleDocuments}</p>
        <p className="mt-2 text-xs text-slate-500">This is the RLS-visible record count, not total storage or PostGIS infrastructure utilization.</p>
      </article>
      <div className="grid gap-3 sm:grid-cols-3">
        {["Upload frequency by county", "Storage by agency", "User activity heatmap"].map((metric) => (
          <article key={metric} className="rounded border border-slate-200 bg-white p-5">
            <h3 className="font-semibold">{metric}</h3>
            <p className="mt-3 text-sm text-slate-600">Not available until a scoped aggregation API is connected.</p>
          </article>
        ))}
      </div>
    </section>
  );
}
