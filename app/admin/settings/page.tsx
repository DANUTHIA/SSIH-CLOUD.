"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/app/lib/supabase";
import { adminKeys, loadAdminSettings, loadSettingsAuditLog } from "@/features/admin/admin-queries";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Input, Select, Badge, Tag } from "@/components/ui";

type PlatformSetting = {
  id: string;
  key: string;
  value: string;
  description: string | null;
  category: string;
  value_type: "string" | "integer" | "boolean" | "json";
  is_admin_only: boolean;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
};

type SettingsAuditEntry = {
  id: string;
  setting_key: string;
  old_value: string | null;
  new_value: string;
  changed_by: string;
  changed_at: string;
  change_reason: string | null;
  changer_email: string | null;
};

export default function AdminSettings() {
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showAuditLog, setShowAuditLog] = useState(false);

  const { data: settingsData, isLoading: settingsLoading, error: settingsError } = useQuery({
    queryKey: adminKeys.settings(),
    queryFn: loadAdminSettings,
  });

  const { data: auditLogData, isLoading: auditLoading } = useQuery({
    queryKey: adminKeys.settingsAudit(),
    queryFn: loadSettingsAuditLog,
    enabled: showAuditLog,
  });

  const settings = settingsData?.settings ?? [];
  const auditLog = auditLogData?.entries ?? [];

  const categories = ["all", "pricing", "preview", "georeferencing", "security", "limits", "api", "general"];

  const filteredSettings = settings.filter(s => selectedCategory === "all" || s.category === selectedCategory);

  const updateMutation = useMutation({
    mutationFn: async ({ id, value, reason }: { id: string; value: string; reason: string }) => {
      const { error } = await supabase!
        .from("platform_settings")
        .update({ value, updated_by: (await supabase!.auth.getUser()).data.user?.id, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.settings() });
      queryClient.invalidateQueries({ queryKey: adminKeys.settingsAudit() });
      setEditingId(null);
      setEditValue("");
      setSuccessMessage("Setting updated");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const handleUpdate = (id: string, value: string) => {
    if (!editValue.trim()) {
      setErrorMessage("Value cannot be empty");
      return;
    }
    updateMutation.mutate({ id, value: editValue, reason: "Admin update" });
  };

  const handleToggleBoolean = async (setting: PlatformSetting) => {
    const newValue = setting.value === "true" ? "false" : "true";
    const { error } = await supabase!
      .from("platform_settings")
      .update({ value: newValue, updated_by: (await supabase!.auth.getUser()).data.user?.id, updated_at: new Date().toISOString() })
      .eq("id", setting.id);
    if (error) {
      setErrorMessage(error.message);
    } else {
      setSuccessMessage("Setting toggled");
      setTimeout(() => setSuccessMessage(""), 3000);
    }
  };

  const groupedSettings = filteredSettings.reduce((acc: Record<string, PlatformSetting[]>, setting: PlatformSetting) => {
    if (!acc[setting.category]) acc[setting.category] = [];
    acc[setting.category].push(setting);
    return acc;
  }, {} as Record<string, PlatformSetting[]>);

  if (settingsLoading) return <div className="p-6 text-sm text-[#0D3C25]/50">Loading settings…</div>;
  if (settingsError) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{settingsError.message}</p>;

  return (
    <div className="space-y-5">
      <CardHeader
        title="Platform Settings"
        subtitle="Configure platform-wide settings. All changes are audited and can be reviewed in the audit log."
        badge={<Badge variant="info" size="sm">Administration</Badge>}
      />

      {errorMessage && <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-3 text-sm text-[#EF4444]">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 p-3 text-sm text-[#0D3C25]">{successMessage}</p>}

      <section className="flex flex-wrap gap-2 mb-4">
        <Button variant={showAuditLog ? "primary" : "ghost"} size="sm" onClick={() => setShowAuditLog(!showAuditLog)}>
          {showAuditLog ? "Hide Audit Log" : "Show Audit Log"}
        </Button>
        <div className="flex flex-wrap gap-2 ml-auto">
          {categories.map(cat => (
            <Button key={cat} variant={selectedCategory === cat ? "primary" : "ghost"} size="sm" onClick={() => setSelectedCategory(cat)}>
              {cat === "all" ? "All" : cat.charAt(0).toUpperCase() + cat.slice(1)}
            </Button>
          ))}
        </div>
      </section>

      {showAuditLog && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[#0D3C25]">Settings Audit Log</h3>
          {auditLoading ? <p className="p-6 text-sm text-[#0D3C25]/50">Loading audit log…</p> : (
            <Card>
              {auditLog.length === 0 ? <p className="p-6 text-sm text-[#0D3C25]/60">No audit entries yet.</p> : (
                <div className="divide-y divide-[#1E7A55]/20">
                  {auditLog.map(entry => (
                    <div key={entry.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 text-sm text-[#0D3C25]/70">
                          <p className="font-semibold text-[#0D3C25]">{entry.setting_key}</p>
                          <p className="text-xs">Old: <span className="font-mono text-[#0D3C25]/50">{entry.old_value ?? "(empty)"}</span></p>
                          <p className="text-xs">New: <span className="font-mono text-[#0D3C25]">{entry.new_value}</span></p>
                          <p className="text-xs text-[#0D3C25]/50">Changed by {entry.changer_email ?? entry.changed_by} · {new Date(entry.changed_at).toLocaleString()}</p>
                          {entry.change_reason && <p className="text-xs text-[#0D3C25]/50">Reason: {entry.change_reason}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </section>
      )}

      <section className="space-y-4">
        <h3 className="text-sm font-bold text-[#0D3C25]">Settings by Category</h3>
        {Object.entries(groupedSettings).map(([category, settings]) => (
          <Card key={category} className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E7A55]/20 bg-[#F7F4EC]">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-[#0D3C25]/50">{category.charAt(0).toUpperCase() + category.slice(1)}</h4>
            </div>
            <div className="divide-y divide-[#1E7A55]/20">
              {settings.map(setting => (
                <article key={setting.id} className="px-4 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-sm text-[#0D3C25]/70 min-w-0 flex-1">
                    <p className="font-semibold text-[#0D3C25] truncate">{setting.key}</p>
                    <p className="text-xs text-[#0D3C25]/50">{setting.description ?? "—"}</p>
                    <Badge variant="default" size="sm">{setting.value_type}</Badge>
                  </div>
                  {editingId === setting.id ? (
                    <CardActions>
                      <Input label="" id={`edit-${setting.id}`} value={editValue} onChange={e => setEditValue(e.target.value)} placeholder="Enter new value" className="flex-1" />
                      <Button variant="primary" size="sm" onClick={() => handleUpdate(setting.id, editValue)}>Save</Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>Cancel</Button>
                    </CardActions>
                  ) : (
                    <CardActions>
                      {setting.value_type === "boolean" ? (
                        <Button
                          variant={setting.value === "true" ? "success" : "ghost"}
                          size="sm"
                          onClick={() => handleToggleBoolean(setting)}
                        >
                          {setting.value === "true" ? "Enabled" : "Disabled"}
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => { setEditingId(setting.id); setEditValue(setting.value); }}>
                          Edit
                        </Button>
                      )}
                    </CardActions>
                  )}
                </article>
              ))}
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}