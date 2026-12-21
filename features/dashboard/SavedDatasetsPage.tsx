"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { Button, PageHeader } from "@/components/ui";

type SavedDataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  format: string;
  owner_organization: string;
  publisher: string | null;
  licence: string | null;
  access_level: string;
};

export default function SavedDatasetsPage() {
  const [datasets, setDatasets] = useState<SavedDataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [removingDatasetId, setRemovingDatasetId] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();

  useEffect(() => {
    let active = true;

    const loadSavedDatasets = async () => {
      if (!supabase) {
        setError("Saved datasets are unavailable because Supabase is not configured.");
        setLoading(false);
        return;
      }

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: bookmarks, error: bookmarkError } = await supabase
        .from("dataset_bookmarks")
        .select("dataset_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (bookmarkError) throw bookmarkError;

      const datasetIds = (bookmarks ?? []).map((bookmark) => bookmark.dataset_id);
      if (datasetIds.length === 0) {
        if (active) {
          setDatasets([]);
          setLoading(false);
        }
        return;
      }

      const { data: rows, error: datasetsError } = await supabase
        .from("platform_datasets")
        .select("id, title, document_type, year, format, owner_organization, publisher, licence, access_level")
        .in("id", datasetIds);
      if (datasetsError) throw datasetsError;

      if (!active) return;
      const datasetsById = new Map((rows ?? []).map((dataset) => [dataset.id, dataset as SavedDataset]));
      setDatasets(datasetIds.flatMap((id) => {
        const dataset = datasetsById.get(id);
        return dataset ? [dataset] : [];
      }));
      setLoading(false);
    };

    void loadSavedDatasets().catch((cause: unknown) => {
      if (!active) return;
      const detail = cause instanceof Error ? cause.message : "Unknown error.";
      console.error("Could not load saved datasets:", cause);
      setError(`Could not load saved datasets: ${detail}`);
      setLoading(false);
    });

    return () => { active = false; };
  }, [router]);

  const removeBookmark = async (dataset: SavedDataset) => {
    if (!supabase) {
      setActionError("Supabase is not configured.");
      return;
    }

    setRemovingDatasetId(dataset.id);
    setActionError("");
    setMessage("");

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Sign in to manage saved datasets.");

      const { error: deleteError } = await supabase
        .from("dataset_bookmarks")
        .delete()
        .eq("user_id", user.id)
        .eq("dataset_id", dataset.id);
      if (deleteError) throw deleteError;

      setDatasets((current) => current.filter((savedDataset) => savedDataset.id !== dataset.id));
      setMessage(`Removed ${dataset.title} from saved datasets.`);
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : "Unknown error.";
      console.error("Could not remove dataset bookmark:", cause);
      setActionError(`Could not remove ${dataset.title}: ${detail}`);
    } finally {
      setRemovingDatasetId("");
    }
  };

  return (
    <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-7xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Saved datasets"
        description="Datasets you have bookmarked for later."
        actions={
          <Link href="/search">
            <Button variant="primary">Browse datasets</Button>
          </Link>
        }
      />

      {message && <p role="status" className="rounded-md border border-[#1E7A55]/20 bg-white px-4 py-3 text-sm text-[#0D3C25]">{message}</p>}
      {actionError && <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{actionError}</p>}

      {loading ? (
        <section aria-label="Loading saved datasets" aria-busy="true" className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-xl border border-[#1E7A55]/15 bg-white" />
          ))}
          <span className="sr-only">Loading saved datasets…</span>
        </section>
      ) : error ? (
        <section role="alert" className="rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
          {error}
        </section>
      ) : datasets.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[#1E7A55]/30 bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-semibold text-[#0D3C25]">No saved datasets yet</h2>
          <p className="mt-2 text-sm text-[#0D3C25]/70">Save a dataset from its card and it will appear here.</p>
          <Link href="/search" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#0D3C25] px-4 text-sm font-semibold text-[#F7F4EC] hover:bg-[#0D3C25]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55]">
            Browse datasets
          </Link>
        </section>
      ) : (
        <section aria-label="Saved datasets" className="space-y-3">
          {datasets.map((dataset) => (
            <article key={dataset.id} className="flex flex-col gap-4 rounded-xl border border-[#1E7A55]/20 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#0D3C25]">{dataset.title}</h2>
                <p className="mt-1 text-sm text-[#0D3C25]/70">
                  {dataset.publisher || dataset.owner_organization}
                  {dataset.year ? ` · ${dataset.year}` : ""}
                  {dataset.format ? ` · ${dataset.format}` : ""}
                </p>
                <p className="mt-1 text-xs text-[#0D3C25]/60">
                  {dataset.document_type}
                  {dataset.licence ? ` · ${dataset.licence}` : ""}
                  {dataset.access_level ? ` · ${dataset.access_level} access` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void removeBookmark(dataset)}
                disabled={removingDatasetId === dataset.id}
                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-[#1E7A55]/30 px-4 text-sm font-semibold text-[#0D3C25] transition-colors hover:bg-[#0D3C25]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7A55] disabled:cursor-wait disabled:opacity-60"
              >
                {removingDatasetId === dataset.id ? "Removing…" : "Remove bookmark"}
              </button>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
