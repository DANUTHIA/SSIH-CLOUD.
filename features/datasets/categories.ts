import { supabase } from "../../app/lib/supabase";

export type DatasetCategory = {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
  retired: boolean;
};

export type DatasetTheme = DatasetCategory & {
  subThemes: DatasetCategory[];
};

export async function loadDatasetCategories(): Promise<DatasetCategory[]> {
  if (!supabase) throw new Error("Supabase not configured");

  const { data, error } = await supabase
    .from("dataset_categories")
    .select("id, name, parent_id, sort_order, retired")
    .eq("retired", false)
    .order("sort_order", { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export function buildDatasetThemes(categories: DatasetCategory[]): DatasetTheme[] {
  return categories
    .filter((category) => category.parent_id === null)
    .map((theme) => ({
      ...theme,
      subThemes: categories.filter((category) => category.parent_id === theme.id),
    }));
}
