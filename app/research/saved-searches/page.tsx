"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Button, PageHeader, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";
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

  if (loading) return <div className="p-6 text-center text-[#0D3C25]/50">Loading saved searches…</div>;
  if (error) return <div className="p-6 text-center text-[#991B1B]">{error}</div>;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Saved searches"
        description="Manage your saved dataset searches and alerts."
        actions={
          <Link href="/search"><Button variant="primary">Create new search</Button></Link>
        }
      />

      {searches.length === 0 ? (
        <section className="border border-dashed border-[#1E7A55]/30 rounded-xl p-12 sm:p-16 text-center">
          <p className="text-sm text-[#0D3C25]/70">No saved searches yet. Create one from the search page.</p>
        </section>
      ) : (
        <section aria-label="Saved searches">
          <Table size="sm">
            <Thead>
              <Tr>
                <Th>Name</Th>
                <Th>Query</Th>
                <Th align="center" nowrap>Saved</Th>
                <Th align="center" nowrap>Updated</Th>
                <Th align="center">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {searches.map((search) => (
                <Tr key={search.id} className="hover:bg-[#F0F7F3] transition-colors">
                  <Td className="font-medium text-[#0D3C25]">{search.name}</Td>
                  <Td className="text-sm text-[#0D3C25]/70 truncate max-w-[34ch]">{search.query}</Td>
                  <Td align="center" className="font-mono tabular-nums text-[var(--color-pin)]">{new Date(search.created_at).toLocaleDateString()}</Td>
                  <Td align="center" className="font-mono tabular-nums text-[var(--color-pin)]">{new Date(search.updated_at).toLocaleDateString()}</Td>
                  <Td align="center">
                    <div className="flex items-center gap-2">
                      <Link href={`/search?search=${encodeURIComponent(search.query)}`}>
                        <Button variant="ghost" size="sm">Run</Button>
                      </Link>
                      <Button variant="danger" size="sm" onClick={() => deleteSearch(search.id)}>Delete</Button>
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </section>
      )}
    </div>
  );
}
