"use client";

import { useQuery } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";
import { Card, CardHeader, Badge, Tag } from "../../components/ui";

export default function AdminMonitoring() {
  const query = useQuery({ queryKey: adminKeys.overview, queryFn: loadAdminOverview });

  if (query.isPending) return <div className="p-6 text-sm text-[var(--color-ink)]/50">Checking monitoring configuration…</div>;
  if (query.error) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{query.error.message}</p>;

  return (
    <section className="space-y-6">
      <CardHeader
        title="Monitoring console"
        subtitle="Operational metrics must come from trusted backend observability services."
        badge={<Badge variant="info" size="sm">System diagnostics</Badge>}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {["API latency", "Georeferencing jobs", "Spatial processing queue", "Active database connections"].map((item) => (
          <Card key={item} className="bg-[var(--color-cream)]">
            <CardHeader title={item} />
            <Tag variant="outlined">Unavailable — no authorized monitoring endpoint configured</Tag>
          </Card>
        ))}
      </div>
      <Card className="border-[var(--color-pin)]/20 bg-[var(--color-cream)]">
        <p className="text-xs text-[var(--color-ink)]/60 text-pretty">
          Do not expose raw connection strings, credentials, or unrestricted backend logs through this console. Add a server-side metrics adapter with redaction and bounded queries before enabling live telemetry.
        </p>
      </Card>
    </section>
  );
}