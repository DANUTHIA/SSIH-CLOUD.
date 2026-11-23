"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/app/lib/supabase";
import { adminKeys, loadAdminSettings, loadSettingsAuditLog } from "@/features/admin/admin-queries";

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

  if (settingsLoading) return <p className="p-6 text-sm text-slate-600">Loading settings…</p>;
  if (settingsError) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{settingsError.message}</p>;

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Administration</p>
        <h2 className="mt-1 text-2xl font-bold">Platform Settings</h2>
        <p className="mt-2 text-sm text-slate-600">Configure platform-wide settings. All changes are audited and can be reviewed in the audit log.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{successMessage}</p>}

      <section className="flex flex-wrap gap-2 mb-4">
        <button onClick={() => setShowAuditLog(!showAuditLog)} className={`rounded px-4 py-2 text-xs font-semibold ${showAuditLog ? "bg-sky-900 text-white" : "bg-white text-[#334155] border border-slate-200 hover:bg-slate-50"}`}>
          {showAuditLog ? "Hide Audit Log" : "Show Audit Log"}
        </button>
        <div className="flex flex-wrap gap-2 ml-auto">
          {categories.map(cat => (
            <button key={cat} onClick={() => setSelectedCategory(cat)} className={`rounded px-3 py-1.5 text-xs font-semibold ${selectedCategory === cat ? "bg-sky-900 text-white" : "bg-white text-[#334155] border border-slate-200 hover:bg-slate-50"}`}>
              {cat === "all" ? "All" : cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>
      </section>

      {showAuditLog && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold mb-3">Settings Audit Log</h3>
          {auditLoading ? <p className="p-6 text-sm text-slate-600">Loading audit log…</p> : (
            <div className="space-y-2">
              {auditLog.length === 0 ? <p className="text-sm text-slate-500">No audit entries yet.</p> : (
                auditLog.map(entry => (
                  <article key={entry.id} className="border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 text-sm text-slate-700">
                        <p className="font-semibold text-slate-900">{entry.setting_key}</p>
                        <p className="text-xs">Old: <span className="font-mono text-slate-500">{entry.old_value ?? "(empty)"}</span></p>
                        <p className="text-xs">New: <span className="font-mono text-slate-900">{entry.new_value}</span></p>
                        <p className="text-xs text-slate-500">Changed by {entry.changer_email ?? entry.changed_by} · {new Date(entry.changed_at).toLocaleString()}</p>
                        {entry.change_reason && <p className="text-xs text-slate-500">Reason: {entry.change_reason}</p>}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <h3 className="text-sm font-bold">Settings by Category</h3>
        {Object.entries(groupedSettings).map(([category, settings]) => (
          <section key={category} className="border border-slate-200 bg-white rounded overflow-hidden">
            <h4 className="px-4 py-3 border-b border-slate-200 bg-slate-50 text-sm font-semibold uppercase tracking-wide text-slate-600">{category.charAt(0).toUpperCase() + category.slice(1)}</h4>
            <div className="divide-y divide-slate-200">
              {settings.map(setting => (
                <article key={setting.id} className="px-4 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 text-sm text-slate-700 min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 truncate">{setting.key}</p>
                    <p className="text-xs text-slate-500">{setting.description ?? "—"}</p>
                    <p className="text-[10px] font-semibold uppercase text-slate-500">{setting.value_type}</p>
                  </div>
                  {editingId === setting.id ? (
                    <div className="flex flex-col gap-2 w-full md:flex-row md:flex-1 md:max-w-md">
                      <input value={editValue} onChange={e => setEditValue(e.target.value)} className="flex-1 h-9 rounded border border-sky-300 bg-white px-3 text-sm focus:border-sky-500 focus:outline-none" placeholder="Enter new value" />
                      <div className="flex gap-2">
                        <button onClick={() => handleUpdate(setting.id, editValue)} className="h-9 rounded bg-sky-900 px-3 text-xs font-semibold text-white hover:bg-sky-800">Save</button>
                        <button onClick={() => setEditingId(null)} className="h-9 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      {setting.value_type === "boolean" ? (
                        <button onClick={() => handleToggleBoolean(setting)} className={`h-8 rounded px-3 text-xs font-semibold ${setting.value === "true" ? "bg-sky-900 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
                          {setting.value === "true" ? "Enabled" : "Disabled"}
                        </button>
                      ) : (
                        <button onClick={() => { setEditingId(setting.id); setEditValue(setting.value); }} className="h-8 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Edit</button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </section>
    </div>
  );
}