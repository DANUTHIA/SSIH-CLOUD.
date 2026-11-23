"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminKeys, loadAdminOverview } from "./admin-queries";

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

  if (query.isPending) return <p className="p-6 text-sm text-slate-600">Loading administration overview…</p>;
  if (query.error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{query.error.message}</p>;
  const overview = query.data;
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

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Command center</p>
        <h2 className="mt-1 text-2xl font-bold">Administration overview</h2>
        <p className="mt-2 text-sm text-slate-600">Review registrations and manage access grants. Every operation is re-authorized by the backend.</p>
      </section>
      <section aria-label="Administrative summary" className="grid gap-3 sm:grid-cols-3">
        {[
          ["Pending registrations", overview.pendingApplications, "/admin/approvals"],
          ["Active authorizations", overview.activeAuthorizations, "/admin/users"],
          ["Visible document records", overview.visibleDocuments, "/admin/analytics"],
        ].map(([label, count, href]) => (
          <Link key={label} href={String(href)} className="rounded border border-slate-200 bg-white p-5 hover:border-sky-700">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-3 text-3xl font-bold tabular-nums">{count}</p>
          </Link>
        ))}
      </section>
      <section className="rounded border border-amber-200 bg-amber-50 p-4">
        <h3 className="text-sm font-bold text-amber-950">System monitoring is not connected</h3>
        <p className="mt-1 text-sm text-amber-900">{overview.monitoring.reason}</p>
      </section>

      <section className="rounded border border-rose-200 bg-rose-50 p-4">
        <h3 className="text-sm font-bold text-rose-950 mb-3">Data breach report</h3>
        <p className="text-xs text-rose-700 mb-3">
          Record a personal-data breach incident. Under the Kenya Data Protection Act, 2019, affected users and the Data Commissioner must be notified where required.
        </p>
        <form onSubmit={handleRecordBreach} className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold text-rose-800">
              Incident title
              <input
                required
                value={breachTitle}
                onChange={(event) => setBreachTitle(event.target.value)}
                className="mt-1 h-9 w-full rounded border border-rose-300 bg-white px-2 text-xs text-rose-900 focus:border-rose-600 focus:outline-none"
                placeholder="e.g. Unauthorised access to user data"
              />
            </label>
            <label className="text-xs font-semibold text-rose-800 sm:col-span-2">
              Reported by
              <input
                required
                value={breachReportedBy}
                onChange={(event) => setBreachReportedBy(event.target.value)}
                className="mt-1 h-9 w-full rounded border border-rose-300 bg-white px-2 text-xs text-rose-900 focus:border-rose-600 focus:outline-none"
                placeholder="Administrator name or handle"
              />
            </label>
          </div>
          <label className="text-xs font-semibold text-rose-800">
            Description
            <textarea
              required
              rows={3}
              value={breachDescription}
              onChange={(event) => setBreachDescription(event.target.value)}
              className="mt-1 w-full rounded border border-rose-300 bg-white px-2 py-2 text-xs text-rose-900 focus:border-rose-600 focus:outline-none"
              placeholder="Describe what happened, what data was affected, and how many users may be impacted."
            />
          </label>
          <button
            type="submit"
            disabled={!breachTitle.trim() || !breachDescription.trim() || !breachReportedBy.trim()}
            className="h-9 rounded bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            Record breach report
          </button>
        </form>

        {breachReports.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-800 mb-2">Recent breach reports</p>
            <ul className="space-y-1">
              {breachReports.map((report) => (
                <li key={report.id} className="border border-rose-200 rounded bg-white p-2 text-xs">
                  <p className="font-semibold text-rose-900">{report.title}</p>
                  <p className="mt-1 text-rose-700">{report.description}</p>
                  <p className="mt-1 text-[10px] text-rose-600">
                    Reported by {report.reportedBy} on {new Date(report.reportedAt).toLocaleString()} — status: {report.status}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
