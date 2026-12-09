"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Input, Textarea, Badge, Tag } from "../../components/ui";

type BreachReport = {
  id: string;
  title: string;
  description: string;
  reportedBy: string;
  reportedAt: string;
  status: "open" | "investigating" | "resolved";
};

export default function AdminOverview() {
  const query = useQuery({ queryKey: adminKeys.overview, queryFn: loadAdminOverview });

  const [breachReports, setBreachReports] = useState<BreachReport[]>([]);
  const [breachTitle, setBreachTitle] = useState("");
  const [breachDescription, setBreachDescription] = useState("");
  const [breachReportedBy, setBreachReportedBy] = useState("");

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

  if (query.isPending) return <div className="p-6 text-sm text-[#0D3C25]/50">Loading administration overview…</div>;
  if (query.error) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{query.error.message}</p>;
  const overview = query.data;

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-[#1E7A55]">Command center</p>
        <h2 className="mt-1 text-2xl font-bold text-[#0D3C25] text-balance">Administration overview</h2>
        <p className="mt-2 text-sm text-[#0D3C25]/70 text-pretty">Review registrations and manage access grants. Every operation is re-authorized by the backend.</p>
      </section>
      <section aria-label="Administrative summary" className="grid gap-3 sm:grid-cols-4">
        {[
          ["Pending registrations", overview.pendingApplications, "/admin/approvals"],
          ["Active authorizations", overview.activeAuthorizations, "/admin/users"],
          ["Visible document records", overview.visibleDocuments, "/admin/analytics"],
          ["Audit log entries", overview.auditLogCount ?? 0, "/admin/audit-log"],
        ].map(([label, count, href]) => (
          <Card key={label} onClick={() => { window.location.href = href; }} className="cursor-pointer hover:border-[#62F8B3]/40 hover:shadow-[0_12px_35px_-28px_rgba(13,60,37,0.15)] transition-all duration-200">
            <CardHeader title={label} badge={<Badge variant="info" size="sm">{count}</Badge>} />
            <CardMeta>
              <CardMetaItem label="Count" value={count} tabular />
            </CardMeta>
          </Card>
        ))}
      </section>
      <Card className="border-[#FBBF24]/40 bg-[#FBBF24]/10">
        <CardHeader title="System monitoring is not connected" badge={<Badge variant="warning" size="sm">Warning</Badge>} />
        <p className="text-sm text-[#92400E]">{overview.monitoring.reason}</p>
      </Card>

      <Card className="border-[#FCA5A5]/40 bg-[#FCA5A5]/10">
        <CardHeader title="Data breach report" badge={<Badge variant="danger" size="sm">Security</Badge>} />
        <p className="text-xs text-[#991B1B] mb-3">
          Record a personal-data breach incident. Under the Kenya Data Protection Act, 2019, affected users and the Data Commissioner must be notified where required.
        </p>
        <form onSubmit={handleRecordBreach} className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              label="Incident title"
              id="breach-title"
              required
              value={breachTitle}
              onChange={(event) => setBreachTitle(event.target.value)}
              placeholder="e.g. Unauthorised access to user data"
            />
            <Input
              label="Reported by"
              id="breach-reported-by"
              required
              value={breachReportedBy}
              onChange={(event) => setBreachReportedBy(event.target.value)}
              placeholder="Administrator name or handle"
              className="sm:col-span-2"
            />
          </div>
          <Textarea
            label="Description"
            id="breach-description"
            required
            rows={3}
            value={breachDescription}
            onChange={(event) => setBreachDescription(event.target.value)}
            placeholder="Describe what happened, what data was affected, and how many users may be impacted."
          />
          <CardActions>
            <Button variant="danger" type="submit" disabled={!breachTitle.trim() || !breachDescription.trim() || !breachReportedBy.trim()}>
              Record breach report
            </Button>
          </CardActions>
        </form>

        {breachReports.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#991B1B] mb-2">Recent breach reports</p>
            <div className="space-y-1">
              {breachReports.map((report) => (
                <Card key={report.id} className="border-[#FCA5A5]/30 bg-[#FEF2F2] p-2">
                  <p className="font-semibold text-[#991B1B]">{report.title}</p>
                  <p className="mt-1 text-xs text-[#991B1B]">{report.description}</p>
                  <p className="mt-1 text-[10px] text-[#EF4444]">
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