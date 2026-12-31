"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Button } from "@/components/ui";

const DISMISS_KEY = (uid: string) => `ssih.quiet-datasets.dismissed.${uid}`;
const QUIET_WINDOW_DAYS = 30;
const MAX_NUDGE_ITEMS = 3;

type QuietDatasetRow = {
  id: string;
  title: string;
  tags: string[] | null;
  pricing_model: string;
  fixed_price_kes: number | null;
  subscription_tier: string | null;
  owner_organization_id: string | null;
};

type QuietDatasetsNudgeProps = {
  orgId: string | null;
};

export default function QuietDatasetsNudge({ orgId }: QuietDatasetsNudgeProps) {
  const [userId, setUserId] = useState("");
  const [rows, setRows] = useState<QuietDatasetRow[] | null>(null);
  const [quietCount, setQuietCount] = useState(0);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!supabase || !orgId) return;

    void (async () => {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      if (userError || !user) {
        setError(userError?.message ?? "Sign in to see which datasets are quiet.");
        return;
      }
      setUserId(user.id);

      const cutoff = new Date(Date.now() - QUIET_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const { data: owned, error: ownedError } = await supabase
        .from("platform_datasets")
        .select("id, title, tags, pricing_model, fixed_price_kes, subscription_tier, owner_organization_id")
        .or(`owner_id.eq.${user.id},owner_organization_id.eq.${orgId}`);
      if (!active) return;
      if (ownedError) {
        setError(ownedError.message);
        return;
      }

      const ownedRows = (owned ?? []) as QuietDatasetRow[];
      if (ownedRows.length === 0) {
        setRows([]);
        setQuietCount(0);
        return;
      }

      const datasetIds = ownedRows.map((row) => row.id);
      const [requestsResult, grantsResult] = await Promise.all([
        supabase.from("dataset_access_requests")
          .select("dataset_id")
          .in("dataset_id", datasetIds)
          .gte("created_at", cutoff),
        supabase.from("dataset_access_grants")
          .select("dataset_id")
          .in("dataset_id", datasetIds)
          .gte("created_at", cutoff),
      ]);
      if (!active) return;
      if (requestsResult.error || grantsResult.error) {
        setError(requestsResult.error?.message ?? grantsResult.error?.message ?? "Could not check dataset activity.");
        return;
      }

      const busyIds = new Set<string>();
      for (const row of (requestsResult.data ?? []) as Array<{ dataset_id: string }>) busyIds.add(row.dataset_id);
      for (const row of (grantsResult.data ?? []) as Array<{ dataset_id: string }>) busyIds.add(row.dataset_id);

      const quiet = ownedRows.filter((row) => !busyIds.has(row.id));
      setQuietCount(quiet.length);
      setRows(quiet.slice(0, MAX_NUDGE_ITEMS));
    })().catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load quiet datasets.");
    });

    return () => { active = false; };
  }, [orgId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const loadDismissed = async () => {
      try {
        const raw = window.localStorage.getItem(DISMISS_KEY(userId));
        if (active) setDismissed(raw ? (JSON.parse(raw) as string[]) : []);
      } catch {
        if (active) setDismissed([]);
      }
    };
    void loadDismissed();
    return () => { active = false; };
  }, [userId]);

  const dismiss = useCallback((datasetId: string) => {
    setDismissed((current) => {
      const next = current.includes(datasetId) ? current : [...current, datasetId];
      try {
        window.localStorage.setItem(DISMISS_KEY(userId), JSON.stringify(next));
      } catch {
        // Device-local storage unavailable: dismiss reverts on reload.
      }
      return next;
    });
  }, [userId]);

  const visible = (rows ?? []).filter((row) => !dismissed.includes(row.id));

  if (rows === null) return null;

  return (
    <section aria-labelledby="quiet-datasets-heading" className="border border-[var(--color-pin)]/20 bg-[var(--color-surface)] rounded-xl p-4 sm:p-5">
      <h2 id="quiet-datasets-heading" className="text-sm font-bold text-[var(--color-ink)]">Money sitting quiet</h2>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-[var(--color-danger)]">{error}</p>
      ) : visible.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--color-ink)]/70 text-pretty">
          {rows.length === 0
            ? "No datasets you own have gone quiet — each one had an access request or grant in the last 30 days."
            : "You have dismissed every quiet dataset shown. New quiet datasets appear here after 30 days without a request or grant."}
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-[var(--color-ink)]/70 text-pretty">
            No access request or grant in the last 30 days. Refresh tags, set a fair price, or review access conditions so buyers can find each one.
          </p>
          <ul className="mt-4 space-y-3" role="list">
            {visible.map((row) => (
              <li key={row.id} className="border-t border-[var(--color-pin)]/20 pt-3 pb-2 md:pt-3 md:flex md:items-start md:justify-between gap-2 md:gap-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)] truncate">{row.title}</h3>
                  {row.tags && row.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {row.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="inline-flex items-center rounded-full border border-[var(--color-pin)]/20 bg-[var(--color-mint)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-pin)]">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="mt-2 text-xs text-[var(--color-ink)]/70 text-pretty">
                    {row.pricing_model === "fixed" && row.fixed_price_kes !== null
                      ? `Price: KSh ${row.fixed_price_kes.toLocaleString()}`
                      : row.pricing_model === "subscription"
                        ? `Subscription: ${row.subscription_tier ?? "tier not set"}`
                        : "Price not set"}
                    . Review tags, price, and description so buyers can find it.
                  </p>
                </div>
                <div className="flex items-center gap-2 md:ms-auto">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    href="/org-dashboard/datasets"
                  >
                    Edit dataset
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => dismiss(row.id)} aria-label={`Dismiss nudge for ${row.title}`}>
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {quietCount > MAX_NUDGE_ITEMS && (
            <p className="mt-3 text-xs text-[var(--color-ink)]/60">
              {quietCount - MAX_NUDGE_ITEMS} more quiet dataset{quietCount - MAX_NUDGE_ITEMS === 1 ? "" : "s"} — review all of them under Manage datasets.
            </p>
          )}
        </>
      )}
    </section>
  );
}