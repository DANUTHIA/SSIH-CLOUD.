"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Badge } from "@/components/ui";

type ActivityItem = {
  id: string;
  action: string;
  resource_type: string;
  resource_id: string | null;
  actor_id: string | null;
  occurred_at: string;
};

export default function ActivityPage() {
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadActivity = async () => {
      try {
        const { data: datasets } = await supabase!
          .from("platform_datasets")
          .select("id")
          .eq("owner_organization", orgId);

        const datasetIds = (datasets ?? []).map((d) => d.id);

        const { data: acts, error: actsError } = await supabase!
          .from("hub_audit_log")
          .select("*")
          .in("resource_id", datasetIds.length > 0 ? datasetIds : [""])
          .order("occurred_at", { ascending: false })
          .limit(50);

        if (actsError) {
          if (active) { setLoadError(actsError.message); setLoaded(true); }
          return;
        }

        if (!active) return;
        setActivity((acts ?? []) as ActivityItem[]);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load activity.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadActivity();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  if (resolving) return <div className="p-8 text-center text-[#0D3C25]/50">Loading activity...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!hasOrganization) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-[#0D3C25]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (!loaded) return <div className="p-8 text-center text-[#0D3C25]/50">Loading activity...</div>;
  if (loadError) return <div className="p-8 text-center text-red-600">{loadError}</div>;

  const actionLabels: Record<string, string> = {
    INSERT: "Created",
    UPDATE: "Updated",
    DELETE: "Deleted",
    INSERTED: "Created",
    UPDATED: "Updated",
    DELETED: "Deleted",
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-[#0D3C25]">Activity Log</h1>
        <p className="text-[#0D3C25]/60 mt-1">Recent activity across your organization&apos;s datasets.</p>
      </header>

      {activity.length === 0 ? (
        <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl p-12 text-center">
          <p className="text-sm text-[#0D3C25]/70">No recent activity.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activity.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg bg-[#F7F4EC] border border-[#1E7A55]/20">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#0D3C25]/10 flex items-center justify-center">
                <span className="text-[10px] text-[#0D3C25]">{item.action.charAt(0)}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#0D3C25] truncate">
                  {actionLabels[item.action] || item.action} {item.resource_type} {item.resource_id ? `ID ${item.resource_id}` : ""}
                </p>
                <p className="text-xs text-[#0D3C25]/50">{new Date(item.occurred_at).toLocaleString()}</p>
              </div>
              <Badge variant="info" size="sm">{item.resource_type}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
