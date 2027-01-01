"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";

export type EarningsPeriod = "7d" | "30d" | "90d" | "1y" | "all";

export const EARNINGS_PERIODS: EarningsPeriod[] = ["7d", "30d", "90d", "1y", "all"];

export const EARNINGS_PERIOD_LABELS: Record<EarningsPeriod, string> = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
  "1y": "1 year",
  all: "All time",
};

export type EarningsStats = {
  revenue: number;
  pendingRevenue: number;
  refundReviewRevenue: number;
  requests: number;
  approvals: number;
  downloads: number;
  viewsAvailable: boolean;
};

export type EarningsState = {
  stats: EarningsStats | null;
  error: string | null;
  period: EarningsPeriod;
  setPeriod: (period: EarningsPeriod) => void;
  retry: () => void;
};

export function useEarnings(endpoint: string): EarningsState {
  const [stats, setStats] = useState<EarningsStats | null>(null);
  const [period, setPeriod] = useState<EarningsPeriod>("30d");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setError(null);

      if (!supabase) {
        if (active) {
          setError("Supabase is not configured.");
        }
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        if (active) {
          setError("Sign in to view earnings.");
        }
        return;
      }

      try {
        const response = await fetch(`${endpoint}?period=${period}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => null) as { error?: string } | null;
          throw new Error(payload?.error ?? `Earnings are unavailable (${response.status}).`);
        }
        const payload = await response.json() as {
          summary?: {
            revenue?: number | string | null;
            pendingRevenue?: number | string | null;
            refundReviewRevenue?: number | string | null;
            requests?: number | string | null;
            approvals?: number | string | null;
            downloads?: number | string | null;
            viewsAvailable?: boolean;
          };
        };
        if (!active) return;
        const summary = payload.summary ?? {};
        setStats({
          revenue: Number(summary.revenue ?? 0),
          pendingRevenue: Number(summary.pendingRevenue ?? 0),
          refundReviewRevenue: Number(summary.refundReviewRevenue ?? 0),
          requests: Number(summary.requests ?? 0),
          approvals: Number(summary.approvals ?? 0),
          downloads: Number(summary.downloads ?? 0),
          viewsAvailable: summary.viewsAvailable ?? false,
        });
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load earnings.");
      }
    };

    void load();
    return () => { active = false; };
  }, [endpoint, period, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { stats, error, period, setPeriod, retry };
}
