import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export async function GET() {
  if (!supabaseAdmin) {
    return NextResponse.json({ error: "Admin client not configured." }, { status: 503 });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("dataset_categories")
      .select("id, name, parent_id, sort_order, retired")
      .eq("retired", false)
      .order("sort_order");

    if (error) {
      console.error("Categories fetch error:", error.message);
      return NextResponse.json({ error: "Failed to fetch categories." }, { status: 503 });
    }

    type CategoryRow = { id: string; name: string; parent_id: string | null };
    const themes = (data || []).filter((c: CategoryRow) => c.parent_id === null);
    const subThemes = (data || []).filter((c: CategoryRow) => c.parent_id !== null);

    const themeMap = new Map<string, { id: string; name: string; subThemes: Array<{ id: string; name: string }> }>();
    for (const theme of themes) {
      themeMap.set(theme.id, { id: theme.id, name: theme.name, subThemes: [] });
    }
    for (const sub of subThemes) {
      const theme = themeMap.get(sub.parent_id);
      if (theme) {
        theme.subThemes.push({ id: sub.id, name: sub.name });
      }
    }

    return NextResponse.json({ themes: Array.from(themeMap.values()) });
  } catch (e) {
    console.error("Categories fetch error:", e);
    return NextResponse.json({ error: "Failed to fetch categories." }, { status: 503 });
  }
}