"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";
import { useRealtimeSubscription } from "../realtime/useRealtimeSubscription";
import { Card, CardActions, CardHeader, Button, Badge } from "../../components/ui";

type BreachReport = {
  id: string;
  title: string;
  description: string;
  reportedBy: string;
  reportedAt: string;
  status: "open" | "investigating" | "resolved";
};

function relativeTime(value: string, now: number) {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, length] of units) {
    if (Math.abs(seconds) >= length) return formatter.format(Math.round(seconds / length), unit);
  }
  return "just now";
}

function WeeklyUploadsChart({ items }: { items: { label: string; count: number }[] }) {
  const maxCount = Math.max(...items.map((item) => item.count), 1);
  if (items.every((item) => item.count === 0)) {
    return <p className="py-8 text-center text-sm text-[var(--color-ink)]/55">No dataset uploads recorded in the last 8 weeks.</p>;
  }

  return (
    <div className="grid h-48 grid-cols-8 items-end gap-2 pt-5" role="img" aria-label="Weekly dataset uploads bar chart">
      {items.map((item) => (
        <div key={item.label} className="flex h-full flex-col items-center justify-end gap-2">
          <span className="text-xs font-semibold tabular-nums text-[var(--color-ink)]/70">{item.count}</span>
          <div className="flex h-32 w-full items-end rounded-t bg-[var(--color-pin)]/10">
            <div
              className="w-full rounded-t bg-[var(--color-pin)] transition-all"
              style={{ height: item.count ? `${Math.max(6, (item.count / maxCount) * 100)}%` : "0%" }}
              aria-label={`${item.count} uploads`}
            />
          </div>
          <span className="text-center text-[10px] leading-tight text-[var(--color-ink)]/55">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function HorizontalBarChart({
  items,
  nameKey,
  emptyMessage,
}: {
  items: { [key: string]: string | number }[];
  nameKey: string;
  emptyMessage: string;
}) {
  const maxCount = Math.max(...items.map((item) => Number(item.count)), 1);
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-[var(--color-ink)]/55">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-4" role="img" aria-label="Horizontal bar chart">
      {items.map((item) => (
        <div key={String(item[nameKey])}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-[var(--color-ink)]/80">{String(item[nameKey])}</span>
            <span className="font-semibold tabular-nums text-[var(--color-ink)]">{Number(item.count)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--color-pin)]/10">
            <div
              className="h-full rounded-full bg-[var(--color-pin)]"
              style={{ width: `${(Number(item.count) / maxCount) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminOverview() {
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [breachReports, setBreachReports] = useState<BreachReport[]>([]);
  const [breachTitle, setBreachTitle] = useState("");
  const [breachDescription, setBreachDescription] = useState("");
  const [breachReportedBy, setBreachReportedBy] = useState("");

  const refreshOverview = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.overview });
  }, [queryClient]);
  const realtime = useRealtimeSubscription({
    table: "hub_audit_log",
    event: "INSERT",
    onInsert: refreshOverview,
  });
  const query = useQuery({
    queryKey: adminKeys.overview,
    queryFn: loadAdminOverview,
    refetchInterval: realtime.isConnected ? false : 30_000,
  });

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const handleRecordBreach = (event: React.FormEvent) => {
    event.preventDefault();
    if (!breachTitle.trim() || !breachDescription.trim() || !breachReportedBy.trim()) return;
    const report: BreachReport = {
      id: crypto.randomUUID(),
      title: breachTitle.trim(),
      description: breachDescription.trim(),
      reportedBy: breachReportedBy.trim(),
      reportedAt: new Date().toISOString(),
      status: "open",
    };
    setBreachReports([report, ...breachReports]);
    setBreachTitle("");
    setBreachDescription("");
    setBreachReportedBy("");
  };

  if (query.isPending) return <div className="p-6 text-sm text-[var(--color-ink)]/50">Loading administration overview…</div>;
  if (query.error) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{query.error.message}</p>;
  const overview = query.data;
  const publicationUnavailable = /not (?:part|included) in (?:the )?publication|publication.*not|realtimedisabledforconfiguration|not enabled for realtime/i.test(realtime.error?.message ?? "");

  const metrics = [
    { label: "Total datasets", count: overview.totalDatasets, context: "All catalogue datasets", href: "/admin/analytics" },
    { label: "Active users", count: overview.activeAuthorizations, context: "Approved, active authorizations", href: "/admin/users" },
    { label: "Pending registrations", count: overview.pendingApplications, context: "Awaiting registration review", href: "/admin/approvals" },
    { label: "Active access grants", count: overview.activeGrants, context: "Current, unrevoked grants", href: "/admin/analytics" },
  ];

  return (
    <div className="space-y-6">
      <section aria-labelledby="overview-heading">
        <p id="overview-heading" className="sr-only">Administration overview</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] text-balance">Administration overview</h1>
        <p className="mt-2 text-sm text-[var(--color-ink)]/70 text-pretty">A live view of catalogue growth, access, approvals, and platform activity.</p>
      </section>

      <section aria-label="Administrative key performance indicators" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Link key={metric.label} href={metric.href} className="block">
            <Card className="h-full bg-[var(--color-surface)] transition-colors hover:border-[var(--color-pin)]/50">
              <p className="text-sm font-medium text-[var(--color-ink)]/65">{metric.label}</p>
              <p className="mt-3 text-3xl font-bold tabular-nums text-[var(--color-ink)]">{metric.count.toLocaleString()}</p>
              <p className="mt-2 text-xs text-[var(--color-ink)]/55">{metric.context}</p>
            </Card>
          </Link>
        ))}
      </section>

      <section aria-label="Platform charts" className="grid gap-4 xl:grid-cols-2">
        <Card className="bg-[var(--color-surface)]">
          <CardHeader title="Dataset uploads" subtitle="Weekly uploads over the last 8 weeks" />
          <WeeklyUploadsChart items={overview.uploadsPerWeek} />
        </Card>
        <Card className="bg-[var(--color-surface)]">
          <CardHeader title="Datasets by theme" subtitle="Catalogue datasets grouped by their linked theme" />
          <HorizontalBarChart
            items={overview.datasetsByTheme.map((item) => ({ theme: item.theme, count: item.count }))}
            nameKey="theme"
            emptyMessage="No datasets are available to group by theme."
          />
        </Card>
        <Card className="bg-[var(--color-surface)] xl:col-span-2">
          <CardHeader title="Access requests" subtitle="All visible requests grouped by their current status" />
          <HorizontalBarChart
            items={overview.accessRequestsByStatus.map((item) => ({ status: item.status, count: item.count }))}
            nameKey="status"
            emptyMessage="No access requests have been recorded."
          />
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        <Card className="bg-[var(--color-surface)]">
          <CardHeader
            title="Live activity"
            subtitle="Latest administrative and platform events"
            badge={<Badge variant={realtime.isConnected ? "success" : "warning"} size="sm">{realtime.isConnected ? "Live" : "Polling every 30s"}</Badge>}
          />
          {realtime.error && (
            <p role="status" className="mb-3 rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-warning)]">
              {publicationUnavailable
                ? "hub_audit_log is not in the Supabase Realtime publication. Activity is refreshing every 30 seconds."
                : `Realtime updates are unavailable; activity is refreshing every 30 seconds. ${realtime.error.message}`}
            </p>
          )}
          {overview.activity.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-ink)]/55">No activity has been recorded yet.</p>
          ) : (
            <ol className="divide-y divide-[var(--color-border)]">
              {overview.activity.map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--color-ink)]">{entry.description}</p>
                    <p className="mt-1 text-xs text-[var(--color-ink)]/55">{entry.actor}</p>
                  </div>
                  <time className="shrink-0 text-xs text-[var(--color-ink)]/50" dateTime={entry.occurredAt}>
                    {relativeTime(entry.occurredAt, now)}
                  </time>
                </li>
              ))}
            </ol>
          )}
          <CardActions className="justify-end">
            <Link href="/admin/audit-log" className="text-sm font-semibold text-[var(--color-pin)] hover:underline">View audit log</Link>
          </CardActions>
        </Card>

        <Card className="bg-[var(--color-cream)]">
          <CardHeader title="Needs attention" subtitle="Items requiring administrative review" />
          <ul className="space-y-2">
            {[
              { label: "Failed previews", count: overview.failedPreviews, href: "/admin/analytics" },
              { label: "Pending registrations", count: overview.pendingApplications, href: "/admin/approvals" },
              { label: "Organizations pending verification", count: overview.pendingOrganizations, href: "/admin/organizations" },
            ].map((item) => (
              <li key={item.label}>
                <Link href={item.href} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 hover:border-[var(--color-pin)]/40">
                  <span className="text-sm font-medium text-[var(--color-ink)]">{item.label}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${item.count > 0 ? "bg-[var(--color-warning)]/20 text-[var(--color-warning)]" : "bg-[var(--color-pin)]/10 text-[var(--color-pin)]"}`}>
                    {item.count.toLocaleString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <Card className="border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)]">
        <CardHeader title="System monitoring is not connected" badge={<Badge variant="warning" size="sm">Warning</Badge>} />
        <p className="text-sm text-[var(--color-warning)]">{overview.monitoring.reason}</p>
      </Card>

      <Card className="border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)]">
        <CardHeader title="Data breach report" badge={<Badge variant="danger" size="sm">Security</Badge>} />
        <p className="mb-3 text-xs text-[var(--color-danger)]">
          Record a personal-data breach incident. Under the Kenya Data Protection Act, 2019, affected users and the Data Commissioner must be notified where required.
        </p>
        <form onSubmit={handleRecordBreach} className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[var(--color-ink)]/70">
              Incident title
              <input
                id="breach-title"
                required
                value={breachTitle}
                onChange={(event) => setBreachTitle(event.target.value)}
                placeholder="e.g. Unauthorised access to user data"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              />
            </label>
            <label className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
              Reported by
              <input
                id="breach-reported-by"
                required
                value={breachReportedBy}
                onChange={(event) => setBreachReportedBy(event.target.value)}
                placeholder="Administrator name or handle"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-[var(--color-ink)]/70">
            Description
            <textarea
              id="breach-description"
              required
              rows={3}
              value={breachDescription}
              onChange={(event) => setBreachDescription(event.target.value)}
              placeholder="Describe what happened, what data was affected, and how many users may be impacted."
              className="mt-1.5 min-h-24 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20 resize-y"
            />
          </label>
          <CardActions>
            <Button variant="danger" type="submit" disabled={!breachTitle.trim() || !breachDescription.trim() || !breachReportedBy.trim()}>
              Record breach report
            </Button>
          </CardActions>
        </form>

        {breachReports.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-danger)]">Recent breach reports</p>
            <div className="space-y-1">
              {breachReports.map((report) => (
                <Card key={report.id} className="border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-2">
                  <p className="font-semibold text-[var(--color-danger)]">{report.title}</p>
                  <p className="mt-1 text-xs text-[var(--color-danger)]">{report.description}</p>
                  <p className="mt-1 text-[10px] text-[var(--color-danger)]">
                    Reported by {report.reportedBy} on {new Date(report.reportedAt).toLocaleString()} — status: {report.status}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}