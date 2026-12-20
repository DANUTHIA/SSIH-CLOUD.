"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Badge, Button, PageHeader, SkeletonText, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";
import { EmptyDatasetList } from "@/components/ui/EmptyState";

type Dataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  format: string;
  county: string;
  access_level: string;
  created_at: string;
  lifecycle_state: string;
};

export default function DatasetsPage() {
  const router = useRouter();
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadDatasets = async () => {
      try {
        const { data: ds, error: dsError } = await supabase!
          .from("platform_datasets")
          .select("*")
          .eq("owner_organization_id", orgId)
          .order("created_at", { ascending: false });

        if (dsError) {
          if (active) { setLoadError(dsError.message); setLoaded(true); }
          return;
        }

        if (!active) return;
        setDatasets((ds ?? []) as Dataset[]);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load datasets.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadDatasets();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  if (resolving || !loaded) {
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
  if (loadError) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-6">
      <PageHeader
        title="My Datasets"
        description="Datasets owned by your organization."
        actions={<Button asChild href="/org-dashboard/upload" variant="primary">Upload dataset</Button>}
      />

      {datasets.length === 0 ? (
        <EmptyDatasetList onUpload={() => router.push("/org-dashboard/upload")} />
      ) : (
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Dataset</Th>
              <Th align="center" nowrap>Type</Th>
              <Th align="center" nowrap>Format</Th>
              <Th align="center">County</Th>
              <Th align="center" nowrap>Year</Th>
              <Th align="center">Access</Th>
              <Th align="center">State</Th>
            </Tr>
          </Thead>
          <Tbody>
            {datasets.map((dataset) => (
              <Tr key={dataset.id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                <Td className="font-medium text-[var(--color-ink)] truncate">{dataset.title}</Td>
                <Td align="center" className="font-mono text-[var(--color-ink)]/70 text-xs">{dataset.document_type}</Td>
                <Td align="center" className="font-mono text-[var(--color-ink)]/70 text-xs">{dataset.format}</Td>
                <Td align="center" className="font-mono text-[var(--color-pin)]">{dataset.county}</Td>
                <Td align="center" className="font-mono tabular-nums text-[var(--color-ink)]">{dataset.year}</Td>
                <Td align="center">
                  <Badge variant={dataset.access_level === "open" ? "success" : "warning"} size="sm">{dataset.access_level}</Badge>
                </Td>
                <Td align="center">
                  <Badge variant={dataset.lifecycle_state === "draft" ? "default" : dataset.lifecycle_state === "published" ? "success" : dataset.lifecycle_state === "archived" ? "warning" : "danger"} size="sm">
                    {dataset.lifecycle_state}
                  </Badge>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
    </div>
  );
}
