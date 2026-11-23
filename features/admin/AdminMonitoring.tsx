"use client";

import { useQuery } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";

export default function AdminMonitoring() {
  const query = useQuery({ queryKey: adminKeys.overview, queryFn: loadAdminOverview });

  if (query.isPending) return <p className="p-6 text-sm text-slate-600">Checking monitoring configuration…</p>;
  if (query.error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{query.error.message}</p>;

  return (
    <section className="space-y-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">System diagnostics</p>
        <h2 className="mt-1 text-2xl font-bold">Monitoring console</h2>
        <p className="mt-2 text-sm text-slate-600">Operational metrics must come from trusted backend observability services.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {["API latency", "Georeferencing jobs", "Spatial processing queue", "Active database connections"].map((item) => (
          <article key={item} className="rounded border border-slate-200 bg-white p-5">
            <h3 className="font-semibold">{item}</h3>
            <p className="mt-3 text-sm text-amber-800">Unavailable — no authorized monitoring endpoint is configured.</p>
          </article>
        ))}
      </div>
      <p className="rounded border border-slate-200 bg-white p-4 text-xs text-slate-600">
        Do not expose raw connection strings, credentials, or unrestricted backend logs through this console. Add a server-side metrics adapter with redaction and bounded queries before enabling live telemetry.
      </p>
    </section>
  );
}
