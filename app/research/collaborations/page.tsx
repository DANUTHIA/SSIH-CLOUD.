"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { Card, CardHeader, Badge } from "@/components/ui";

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

  if (loading) return <div className="p-8 text-center text-[#0D3C25]/50">Loading collaborations…</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-[#0D3C25]">Collaborations</h1>
      <p className="text-[#0D3C25]/60">Dataset exchange and collaboration requests.</p>
      {items.length === 0 && (
        <div className="border border-dashed border-[#1E7A55]/30 rounded-xl p-12 text-center text-[#0D3C25]/70">
          No collaboration records yet.
        </div>
      )}
      {items.map((item) => (
        <Card key={item.id} className="p-4">
          <CardHeader
            title={item.subject}
            badge={<Badge variant="info" size="sm">{item.status}</Badge>}
          />
          <p className="text-sm text-[#0D3C25]/70">{item.details}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#0D3C25]/60">
            <span>{item.direction}</span>
            <span>{item.kind}</span>
            <span>{item.recipient}</span>
          </div>
        </Card>
      ))}
    </div>
  );
}
