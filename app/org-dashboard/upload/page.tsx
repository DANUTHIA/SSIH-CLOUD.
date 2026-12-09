"use client";

import Link from "next/link";
import { supabase } from "@/app/lib/supabase";
import { Card, CardHeader, CardActions, Button, Badge } from "@/components/ui";

export default function OrgUploadPage() {
  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Upload Dataset</h1>
        <p className="text-[#0D3C25]/60 mt-1">Upload a new dataset for your organization. New datasets are Restricted by default; only your organization can approve access.</p>
      </header>

      <Card className="p-6">
        <CardHeader title="Upload workspace" subtitle="Full upload flow with bulk upload, metadata templates, and access-approval management." badge={<Badge variant="info" size="sm">Dataset intake</Badge>} />
        <CardActions>
          <Link href="/dashboard/upload">
            <Button variant="primary">Open Upload Workspace</Button>
          </Link>
        </CardActions>
        <p className="mt-4 text-sm text-[#0D3C25]/70">
          The upload workspace supports single-file and bulk uploads, metadata templates, pricing models (free, fixed price, organisational subscription), access conditions, and scheduled publishing.
        </p>
      </Card>

      <Card className="p-6">
        <CardHeader title="Your organization" badge={<Badge variant="default" size="sm">Org-scoped</Badge>} />
        <p className="text-sm text-[#0D3C25]/70">
          All datasets uploaded from this page are owned by your organization. Access requests for your datasets can be reviewed in the <Link href="/org-dashboard/access-requests" className="text-[#0D3C25] underline">Access Requests</Link> section.
        </p>
      </Card>
    </div>
  );
}
