"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Badge, PageHeader, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";

type DataRequest = {
  id: number;
  kind: string;
  direction: string;
  recipient: string;
  subject: string;
  details: string;
  status: string;
  created_at: string;
};

export default function CollaborationsPage() {
  const [items, setItems] = useState<DataRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase not configured");
      setLoading(false);
      return;
    }
    const load = async () => {
      const { data, error: err } = await supabase!
        .from("data_requests")
        .select("*")
        .order("created_at", { ascending: false });
      if (err) {
        setError(err.message);
        setLoading(false);
        return;
      }
      setItems((data ?? []) as DataRequest[]);
      setLoading(false);
    };
    void load();
  }, []);

  if (loading) return <div className="p-6 text-center text-[#0D3C25]/50">Loading collaborations…</div>;
  if (error) return <div className="p-6 text-center text-[#991B1B]">{error}</div>;

  return (
    <div className="p-6 sm:p-8 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Collaborations"
        description="Dataset exchange and collaboration requests."
      />

      {items.length === 0 ? (
        <section className="border border-dashed border-[#1E7A55]/30 rounded-xl p-12 sm:p-16 text-center text-[#0D3C25]/70">
          No collaboration records yet.
        </section>
      ) : (
        <section aria-label="Collaborations">
          <Table size="sm">
            <Thead>
              <Tr>
                <Th>Subject</Th>
                <Th align="center">Direction</Th>
                <Th align="center">Kind</Th>
                <Th>Recipient</Th>
                <Th align="center">Status</Th>
                <Th align="center" nowrap>Created</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item) => (
                <Tr key={item.id} className="hover:bg-[#F0F7F3] transition-colors">
                  <Td className="font-medium text-[#0D3C25]">{item.subject}</Td>
                  <Td align="center" className="text-sm text-[#0D3C25]/70">{item.direction}</Td>
                  <Td align="center" className="text-sm text-[#0D3C25]/70">{item.kind}</Td>
                  <Td className="text-sm text-[#0D3C25]/70 truncate max-w-[24ch]">{item.recipient}</Td>
                  <Td align="center">
                    <Badge variant="info" size="sm">{item.status}</Badge>
                  </Td>
                  <Td align="center" className="font-mono tabular-nums text-[var(--color-pin)]">{new Date(item.created_at).toLocaleDateString()}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </section>
      )}
    </div>
  );
}
