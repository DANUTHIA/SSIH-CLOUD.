"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Card, CardHeader, Badge, Button } from "@/components/ui";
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
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase not configured");
      setLoading(false);
      return;
    }

    const loadDatasets = async () => {
      if (!supabase) return;
      const { data: { user } } = await supabase!.auth.getUser();
      if (!user) return;

      const orgId = user.user_metadata?.organization_id;
      if (!orgId) return;

      const { data: ds, error: dsError } = await supabase!
        .from("platform_datasets")
        .select("*")
        .eq("owner_organization", orgId)
        .order("created_at", { ascending: false });

      if (dsError) {
        setError(dsError.message);
        setLoading(false);
        return;
      }

      setDatasets((ds ?? []) as Dataset[]);
      setLoading(false);
    };

    loadDatasets().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="p-8 text-center text-[#0D3C25]/50">Loading datasets...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;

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
                  <p className="text-xs text-[#0D3C25]/70">{dataset.document_type} &middot; {dataset.format} &middot; {dataset.county} &middot; {dataset.year}</p>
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
