"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Card, Badge, Button } from "@/components/ui";
import Link from "next/link";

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
          .eq("owner_organization", orgId)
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

  if (resolving) return <div className="p-8 text-center text-[#0D3C25]/50">Loading datasets...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!hasOrganization) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-[#0D3C25]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (!loaded) return <div className="p-8 text-center text-[#0D3C25]/50">Loading datasets...</div>;
  if (loadError) return <div className="p-8 text-center text-red-600">{loadError}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D3C25]">My Datasets</h1>
          <p className="text-[#0D3C25]/60 mt-1">Datasets owned by your organization.</p>
        </div>
        <Link href="/org-dashboard/upload">
          <Button variant="primary">Upload Dataset</Button>
        </Link>
      </header>

      {datasets.length === 0 ? (
        <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl p-12 text-center">
          <p className="text-sm text-[#0D3C25]/70">No datasets found. Upload your first dataset to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {datasets.map((dataset) => (
            <Card key={dataset.id} className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-semibold text-[#0D3C25]">{dataset.title}</p>
                  <p className="text-xs text-[#0D3C25]/70">{dataset.document_type} · {dataset.format} · {dataset.county} · {dataset.year}</p>
                  <p className="text-xs text-[#0D3C25]/70">{dataset.access_level} access</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={dataset.lifecycle_state === "draft" ? "default" : dataset.lifecycle_state === "published" ? "success" : dataset.lifecycle_state === "archived" ? "warning" : "danger"} size="sm">
                    {dataset.lifecycle_state}
                  </Badge>
                  <Badge variant={dataset.access_level === "open" ? "success" : "warning"} size="sm">{dataset.access_level}</Badge>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
