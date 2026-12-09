"use client";

import { useQuery } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";
import { Card, CardHeader, Badge, Tag } from "../../components/ui";

export default function AdminAnalytics() {
  const query = useQuery({ queryKey: adminKeys.overview, queryFn: loadAdminOverview });

  if (query.isPending) return <div className="p-6 text-sm text-[#0D3C25]/50">Loading available analytics…</div>;
  if (query.error) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{query.error.message}</p>;

  return (
    <section className="space-y-4">
      <CardHeader
        title="Usage & performance analytics"
        badge={<Badge variant="info" size="sm">Platform insights</Badge>}
      />
      <Card>
        <CardHeader title="Document records visible to this administrator" badge={<Badge variant="default" size="sm">{query.data.visibleDocuments}</Badge>} />
        <p className="text-xs text-[#0D3C25]/50">This is the RLS-visible record count, not total storage or PostGIS infrastructure utilization.</p>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        {["Upload frequency by county", "Storage by agency", "User activity heatmap"].map((metric) => (
          <Card key={metric} className="bg-[#F7F4EC]">
            <CardHeader title={metric} />
            <Tag variant="outlined">Not available until a scoped aggregation API is connected.</Tag>
          </Card>
        ))}
      </div>
    </section>
  );
}