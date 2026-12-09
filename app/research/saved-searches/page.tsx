"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Card, CardHeader, Badge, Button } from "@/components/ui";
import Link from "next/link";

type SavedSearch = {
  id: string;
  user_id: string;
  name: string;
  query: string;
  filters: any;
  created_at: string;
  updated_at: string;
};

export default function SavedSearchesPage() {
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase not configured");
      setLoading(false);
      return;
    }

    const loadSearches = async () => {
      if (!supabase) return;
      const { data: { user } } = await supabase!.auth.getUser();
      if (!user) return;

      const { data: saved, error: savedError } = await supabase!
        .from("saved_searches")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (savedError) {
        setError(savedError.message);
        setLoading(false);
        return;
      }

      setSearches((saved ?? []) as SavedSearch[]);
      setLoading(false);
    };

    loadSearches().catch((e) => {
      setError(e.message);
      setLoading(false);
    });
  }, []);

  const deleteSearch = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase!.from("saved_searches").delete().eq("id", id);
    if (error) {
      setError(`Could not delete search: ${error.message}`);
      return;
    }
    setSearches((current) => current.filter((s) => s.id !== id));
  };

  if (loading) return <div className="p-8 text-center text-[#0D3C25]/50">Loading saved searches...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D3C25]">Saved Searches</h1>
          <p className="text-[#0D3C25]/60 mt-1">Manage your saved dataset searches and alerts.</p>
        </div>
        <Link href="/search">
          <Button variant="primary">Create New Search</Button>
        </Link>
      </header>

      {searches.length === 0 ? (
        <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl p-12 text-center">
          <p className="text-sm text-[#0D3C25]/70">No saved searches yet. Create one from the search page.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {searches.map((search) => (
            <Card key={search.id} className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-semibold text-[#0D3C25]">{search.name}</p>
                  <p className="text-xs text-[#0D3C25]/70">{search.query}</p>
                  <p className="text-[10px] text-[#0D3C25]/50">Saved {new Date(search.created_at).toLocaleString()} &middot; Updated {new Date(search.updated_at).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/search?search=${encodeURIComponent(search.query)}`} className="mt-2 sm:mt-0">
                    <Button variant="ghost" size="sm">Run</Button>
                  </Link>
                  <Button variant="danger" size="sm" onClick={() => deleteSearch(search.id)}>Delete</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
