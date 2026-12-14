"use client";

import Link from "next/link";
import { Button, PageHeader } from "@/components/ui";

export default function OrgUploadPage() {
  return (
    <div className="p-6 sm:p-8 mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Upload dataset"
        description="Upload spatial data for your organization. New datasets are Restricted by default; only your organization can approve access."
        actions={<Button asChild href="/dashboard/upload" variant="primary">Open upload workspace</Button>}
      />

      <section aria-label="Upload workspace">
        <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">Upload workspace</h2>
        <p className="mt-2 text-sm text-[var(--color-ink)]/70 text-pretty max-w-2xl">
          The upload workspace supports single-file and bulk uploads, metadata templates, pricing models (free, fixed price, organisational subscription), access conditions, and scheduled publishing.
        </p>
        <p className="mt-3 text-sm text-[var(--color-ink)]/70">
          All datasets uploaded from the workspace are owned by your organization. Access requests for your datasets can be reviewed in the{" "}
          <Link href="/org-dashboard/access-requests" className="text-[var(--color-pin)] underline underline-offset-4 hover:underline">Access requests</Link> section.
        </p>
      </section>
    </div>
  );
}
