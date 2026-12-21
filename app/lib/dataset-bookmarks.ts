import { supabase } from "@/app/lib/supabase";

export async function loadDatasetBookmarks(
  datasetIds: string[],
  userId: string,
): Promise<Set<string>> {
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  if (!userId || datasetIds.length === 0) {
    return new Set();
  }

  const { data, error } = await supabase
    .from("dataset_bookmarks")
    .select("dataset_id")
    .eq("user_id", userId)
    .in("dataset_id", datasetIds);

  if (error) {
    throw new Error(error.message);
  }

  return new Set((data ?? []).map((row) => row.dataset_id));
}
