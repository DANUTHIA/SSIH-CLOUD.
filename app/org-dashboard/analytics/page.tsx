"use client";

import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { PageHeader, SkeletonText } from "@/components/ui";
import { EarningsCards } from "@/components/analytics/EarningsCards";
import { useEarnings } from "@/components/analytics/useEarnings";

export default function AnalyticsPage() {
  const { resolving, error, hasOrganization } = useCurrentOrganization();
  const earnings = useEarnings("/api/analytics/organization");

  if (resolving) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm space-y-4">
        <SkeletonText lines={3} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{error}</p>
      </div>
    );
  }
  if (!hasOrganization) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">{noOrganizationMessage()}</p>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="Organization Analytics"
        description="Usage, access, and revenue metrics for your organization's datasets."
      />
      <EarningsCards
        stats={earnings.stats}
        error={earnings.error}
        period={earnings.period}
        onPeriodChange={earnings.setPeriod}
        onRetry={earnings.retry}
      />
    </div>
  );
}
