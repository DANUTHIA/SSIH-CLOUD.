import { supabase } from "../../app/lib/supabase";

export type DatasetCategory = {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
  retired: boolean;
  status: string;
};

export type DatasetTheme = DatasetCategory & {
  subThemes: DatasetCategory[];
};

export async function loadDatasetCategories(status?: "approved" | "pending" | "all"): Promise<DatasetCategory[]> {
  if (!supabase) throw new Error("Supabase not configured");

  let query = supabase
    .from("dataset_categories")
    .select("id, name, parent_id, sort_order, retired, status")
    .eq("retired", false);

  if (status === "approved") {
    query = query.eq("status", "approved");
  } else if (status === "pending") {
    query = query.eq("status", "pending");
  }

  const { data, error } = await query.order("sort_order", { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export function buildDatasetThemes(categories: DatasetCategory[]): DatasetTheme[] {
  const seen = new Set<string>();
  const deduped: DatasetCategory[] = [];
  for (const category of categories ?? []) {
    if (seen.has(category.id)) continue;
    seen.add(category.id);
    deduped.push(category);
  }
  return deduped
    .filter((category) => category.parent_id === null)
    .map((theme) => ({
      ...theme,
      subThemes: deduped.filter((category) => category.parent_id === theme.id),
    }));
}
