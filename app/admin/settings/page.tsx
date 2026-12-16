"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/app/lib/supabase";
import { adminKeys, loadAdminSettings, loadSettingsAuditLog } from "@/features/admin/admin-queries";
import { AlertDialog, Badge, Button, Card, CardActions, CardHeader, SkeletonText, SkeletonList } from "@/components/ui";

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

type SettingCopy = {
  label: string;
  description: string;
};

const settingCopy: Record<string, SettingCopy> = {
  price_band_cidp_county_min: { label: "County CIDP minimum price", description: "Lowest price for county-wide CIDP access." },
  price_band_cidp_county_max: { label: "County CIDP maximum price", description: "Highest price for county-wide CIDP access." },
  price_band_cidp_national_min: { label: "National CIDP minimum price", description: "Lowest price for national CIDP access." },
  price_band_cidp_national_max: { label: "National CIDP maximum price", description: "Highest price for national CIDP access." },
  price_band_spatial_county_min: { label: "County GIS minimum price", description: "Lowest price for county-wide GIS dataset access." },
  price_band_spatial_county_max: { label: "County GIS maximum price", description: "Highest price for county-wide GIS dataset access." },
  price_band_spatial_national_min: { label: "National GIS minimum price", description: "Lowest price for national GIS dataset access." },
  price_band_spatial_national_max: { label: "National GIS maximum price", description: "Highest price for national GIS dataset access." },
  price_band_survey_county_min: { label: "County survey minimum price", description: "Lowest price for county-wide survey data access." },
  price_band_survey_county_max: { label: "County survey maximum price", description: "Highest price for county-wide survey data access." },
  price_band_survey_national_min: { label: "National survey minimum price", description: "Lowest price for national survey data access." },
  price_band_survey_national_max: { label: "National survey maximum price", description: "Highest price for national survey data access." },
  price_band_report_county_min: { label: "County report minimum price", description: "Lowest price for county-wide report access." },
  price_band_report_county_max: { label: "County report maximum price", description: "Highest price for county-wide report access." },
  price_band_bim_county_min: { label: "County BIM minimum price", description: "Lowest price for county-wide BIM model access." },
  price_band_bim_county_max: { label: "County BIM maximum price", description: "Highest price for county-wide BIM model access." },
  price_band_other_county_min: { label: "Other county data minimum price", description: "Lowest price for other county-wide data." },
  price_band_other_county_max: { label: "Other county data maximum price", description: "Highest price for other county-wide data." },
  price_band_other_national_min: { label: "Other national data minimum price", description: "Lowest price for other national data." },
  price_band_other_national_max: { label: "Other national data maximum price", description: "Highest price for other national data." },
  preview_vector_max_features: { label: "Maximum vector preview features", description: "Maximum number of features shown in a vector preview." },
  preview_vector_max_size_mb: { label: "Maximum vector preview size", description: "Largest vector file that can be previewed." },
  preview_raster_max_dimension: { label: "Maximum raster preview dimension", description: "Longest side allowed for raster previews." },
  preview_pdf_max_width: { label: "PDF preview width", description: "Maximum width of a PDF thumbnail." },
  preview_tabular_preview_rows: { label: "Table preview rows", description: "Number of rows shown in tabular previews." },
  preview_total_max_size_mb: { label: "Maximum preview storage per dataset", description: "Total preview asset size allowed for each dataset." },
  preview_retry_count: { label: "Preview retry attempts", description: "Number of times preview generation can be retried." },
  ifc_3d_preview_max_size_mb: { label: "Maximum 3D model preview size", description: "Largest IFC model that can be previewed in 3D." },
  georeferencing_rmse_warning_meters: { label: "Georeferencing accuracy warning", description: "Show a warning when the alignment error exceeds this distance." },
  georeferencing_min_control_points: { label: "Minimum map reference points", description: "Minimum control points required to align a map." },
  georeferencing_retry_count: { label: "Georeferencing retry attempts", description: "Number of times georeferencing can be retried." },
  signed_link_lifetime_hours: { label: "Download link lifetime", description: "How long a signed download link remains active." },
  session_timeout_hours: { label: "Session timeout", description: "How long an account can stay signed in without activity." },
  password_min_length: { label: "Minimum password length", description: "Minimum number of characters required in a password." },
  "2fa_required_for_admins": { label: "Two-step sign-in for administrators", description: "Require two-step verification for organization admins and uploaders." },
  "2fa_required_for_uploaders": { label: "Two-step sign-in for uploaders", description: "Require two-step verification for uploaders." },
  device_alert_enabled: { label: "New sign-in alerts", description: "Send an alert when an account signs in from a new device." },
  report_threshold: { label: "Dataset report threshold", description: "Number of unresolved reports before a dataset is flagged." },
  saved_search_limit: { label: "Saved searches per person", description: "Maximum number of searches each person can save." },
  data_wanted_expiry_days: { label: "Data Wanted post duration", description: "How long a Data Wanted post stays open." },
  data_wanted_renewal_days: { label: "Data Wanted renewal period", description: "Wait time before a Data Wanted post can be renewed." },
  max_upload_size_mb: { label: "Maximum upload size", description: "Largest IFC file a person can upload." },
  max_pointcloud_size_mb: { label: "Maximum point cloud upload size", description: "Largest point cloud file a person can upload." },
  api_rate_limit_per_minute: { label: "API requests per minute", description: "Default number of API requests allowed each minute." },
  api_rate_limit_per_day: { label: "API requests per day", description: "Default number of API requests allowed each day." },
  maintenance_mode: { label: "Maintenance mode", description: "Temporarily prevent people from using the platform." },
  registration_open: { label: "New account registration", description: "Allow people to create a new account." },
  default_approval_mode: { label: "Default dataset approval", description: "How newly uploaded datasets are approved by default." },
  default_access_duration: { label: "Default access duration", description: "How long approved dataset access lasts by default." },
};

const categoryLabels: Record<string, string> = {
  security: "Access & Security",
  preview: "Uploads & Previews",
  georeferencing: "Uploads & Previews",
  pricing: "Pricing",
  limits: "Limits",
  api: "API",
  general: "General",
};

const durationOptions = [
  { value: "30_days", label: "30 days" },
  { value: "90_days", label: "90 days" },
  { value: "1_year", label: "1 year" },
  { value: "permanent", label: "Permanent" },
];

function humanize(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function getSettingLabel(key: string) {
  return settingCopy[key]?.label ?? humanize(key);
}

function getSettingDescription(setting: PlatformSetting) {
  return settingCopy[setting.key]?.description ?? setting.description ?? "Configure this platform setting.";
}

function getSettingUnit(setting: PlatformSetting) {
  const key = setting.key.toLowerCase();
  if (setting.category === "pricing") return "KES";
  if (/(^|_)mb($|_)/.test(key)) return "MB";
  if (/(^|_)days($|_)/.test(key)) return "days";
  if (/(^|_)hours($|_)/.test(key)) return "hours";
  if (/(^|_)meters($|_)/.test(key)) return "meters";
  if (key.includes("dimension") || key.endsWith("_width")) return "pixels";
  return null;
}

function getStringOptions(value: string) {
  if (value === "manual" || value === "automatic") {
    return [
      { value: "manual", label: "Manual" },
      { value: "automatic", label: "Automatic" },
    ];
  }
  if (durationOptions.some((option) => option.value === value)) return durationOptions;
  return null;
}

function getStringDisplayValue(value: string) {
  return getStringOptions(value)?.find((option) => option.value === value)?.label ?? value;
}

export default function AdminSettings() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState<PlatformSetting | null>(null);
  const closeConfirmation = useCallback(() => setPendingConfirmation(null), []);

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
  const normalizedSearch = search.trim().toLowerCase();
  const filteredSettings = settings.filter((setting) => {
    if (!normalizedSearch) return true;
    return `${getSettingLabel(setting.key)} ${getSettingDescription(setting)}`.toLowerCase().includes(normalizedSearch);
  });

  const groupedSettings = filteredSettings.reduce((groups: Record<string, PlatformSetting[]>, setting) => {
    if (!groups[setting.category]) groups[setting.category] = [];
    groups[setting.category].push(setting);
    return groups;
  }, {});

  const updateMutation = useMutation({
    mutationFn: async ({ id, value }: { id: string; value: string }) => {
      const { error } = await supabase!
        .from("platform_settings")
        .update({ value, updated_by: (await supabase!.auth.getUser()).data.user?.id, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.settings() }),
        queryClient.invalidateQueries({ queryKey: adminKeys.settingsAudit() }),
      ]);
      setEditingId((current) => (current === variables.id ? null : current));
      setEditValue("");
      setPendingConfirmation(null);
      setToast({ type: "success", message: "Setting saved successfully." });
    },
    onError: (error: Error) => setToast({ type: "error", message: error.message }),
  });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const saveSetting = (setting: PlatformSetting) => {
    if (!editValue.trim()) {
      setToast({ type: "error", message: "Enter a value before saving." });
      return;
    }
    if (setting.value_type === "integer" && !Number.isSafeInteger(Number(editValue))) {
      setToast({ type: "error", message: "Enter a whole number for this setting." });
      return;
    }
    updateMutation.mutate({ id: setting.id, value: editValue });
  };

  const toggleSetting = (setting: PlatformSetting) => {
    const nextValue = setting.value === "true" ? "false" : "true";
    if (setting.key === "maintenance_mode" || setting.key === "registration_open") {
      setPendingConfirmation({ ...setting, value: nextValue });
      return;
    }
    updateMutation.mutate({ id: setting.id, value: nextValue });
  };

  if (settingsLoading) {
    return (
      <div className="space-y-6">
        <CardHeader
          title="Platform Settings"
          subtitle="Manage how the platform works. Your changes are saved individually and recorded in the audit log."
          badge={<Badge variant="info" size="sm">Administration</Badge>}
        />
        <SkeletonText lines={2} className="w-1/2" />
        <SkeletonList items={6} showAvatar={false} lines={2} />
      </div>
    );
  }
  if (settingsError) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{settingsError.message}</p>;

  const confirmationEnabling = pendingConfirmation?.value === "true";

  return (
    <div className="space-y-6">
      <CardHeader
        title="Platform Settings"
        subtitle="Manage how the platform works. Your changes are saved individually and recorded in the audit log."
        badge={<Badge variant="info" size="sm">Administration</Badge>}
      />

      {toast && (
        <p
          role={toast.type === "error" ? "alert" : "status"}
          className={`fixed right-5 top-5 z-[60] max-w-sm rounded-lg border px-4 py-3 text-sm shadow-lg ${
            toast.type === "error"
              ? "border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] text-[var(--color-danger)]"
              : "border-[var(--color-success)]/50 bg-[var(--color-cream)] text-[var(--color-ink)]"
          }`}
        >
          {toast.message}
        </p>
      )}

      <section className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="block flex-1 text-xs font-semibold text-[var(--color-ink)]/70">
          Search settings
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or description"
            className="mt-1.5 h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus-visible:border-[var(--focus-ring-color)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2"
          />
        </label>
        <Button variant={showAuditLog ? "primary" : "ghost"} size="sm" onClick={() => setShowAuditLog(!showAuditLog)} className="min-h-[44px] h-10">
          {showAuditLog ? "Hide audit log" : "Show audit log"}
        </Button>
      </section>

      {showAuditLog && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-[var(--color-ink)]">Settings audit log</h3>
          {auditLoading ? <SkeletonList items={4} showAvatar={false} lines={2} className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg" /> : (
            <Card className="bg-[var(--color-surface)]">
              {auditLog.length === 0 ? <p className="p-6 text-sm text-[var(--color-ink)]/60">No audit entries yet.</p> : (
                <div className="divide-y divide-[var(--color-border)]">
                  {auditLog.map((entry: SettingsAuditEntry) => (
                    <div key={entry.id} className="p-4">
                      <p className="text-sm font-semibold text-[var(--color-ink)]">{getSettingLabel(entry.setting_key)}</p>
                      <p className="mt-1 text-xs text-[var(--color-ink)]/60">
                        Old: <span className="font-mono">{entry.old_value ?? "(empty)"}</span>
                        {" · "}
                        New: <span className="font-mono text-[var(--color-ink)]">{entry.new_value}</span>
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-ink)]/50">
                        Changed by {entry.changer_email ?? entry.changed_by} · {new Date(entry.changed_at).toLocaleString()}
                      </p>
                      {entry.change_reason && <p className="mt-1 text-xs text-[var(--color-ink)]/50">Reason: {entry.change_reason}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[var(--color-ink)]">Settings</h3>
          <p className="mt-1 text-xs text-[var(--color-ink)]/55">{filteredSettings.length} {filteredSettings.length === 1 ? "setting" : "settings"}</p>
        </div>
        {Object.keys(groupedSettings).length === 0 ? (
          <Card className="p-6 text-sm text-[var(--color-ink)]/60">No settings match your search.</Card>
        ) : Object.entries(groupedSettings).map(([category, categorySettings]) => (
          <Card key={category} className="overflow-hidden bg-[var(--color-surface)]">
            <div className="border-b border-[var(--color-border)] bg-[var(--color-cream)] px-5 py-3">
              <h4 className="text-sm font-semibold text-[var(--color-ink)]">
                {categoryLabels[category] ?? humanize(category)}
              </h4>
            </div>
            <div className="divide-y divide-[var(--color-border)]/75">
              {categorySettings.map((setting) => {
                const label = getSettingLabel(setting.key);
                const description = getSettingDescription(setting);
                const unit = setting.value_type === "integer" ? getSettingUnit(setting) : null;
                const options = setting.value_type === "string" ? getStringOptions(setting.value) : null;
                const isEditing = editingId === setting.id;

                return (
                  <article key={setting.id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <h5 className="text-base font-semibold text-[var(--color-ink)]">{label}</h5>
                      <p className="mt-1 text-sm leading-5 text-[var(--color-ink)]/65">{description}</p>
                      <p className="mt-1.5 truncate font-mono text-[11px] text-[var(--color-ink)]/40" title={setting.key}>{setting.key}</p>
                    </div>

                    {setting.value_type === "boolean" ? (
                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={setting.value === "true"}
                          aria-label={`${label}: ${setting.value === "true" ? "Enabled" : "Disabled"}`}
                          disabled={updateMutation.isPending}
                          onClick={() => toggleSetting(setting)}
                          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)] disabled:cursor-wait disabled:opacity-60 ${
                            setting.value === "true" ? "bg-[var(--color-pin)]" : "bg-[var(--color-ink)]/25"
                          }`}
                        >
                          <span className={`inline-block h-5 w-5 rounded-full bg-[var(--color-cream)] shadow transition-transform ${
                            setting.value === "true" ? "translate-x-6" : "translate-x-1"
                          }`} />
                        </button>
                        <span className="w-16 text-sm font-semibold text-[var(--color-ink)]">
                          {setting.value === "true" ? "Enabled" : "Disabled"}
                        </span>
                      </div>
                    ) : isEditing ? (
                      <form
                        className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-72 sm:flex-row sm:items-end"
                        onSubmit={(event) => {
                          event.preventDefault();
                          saveSetting(setting);
                        }}
                      >
                        {options ? (
                          <label className="block flex-1 text-xs font-semibold text-[var(--color-ink)]/70">
                            Value
                            <select
                              aria-label={`${label} value`}
                              value={editValue}
                              onChange={(event) => setEditValue(event.target.value)}
                              className="mt-1.5 h-10 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] px-3 text-sm text-[var(--color-ink)] focus-visible:border-[var(--focus-ring-color)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2"
                            >
                              {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                            </select>
                          </label>
                        ) : (
                          <label className="block min-w-0 flex-1 text-xs font-semibold text-[var(--color-ink)]/70">
                            Value
                            <span className="mt-1.5 flex h-10 items-center overflow-hidden rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-cream)] focus-within:border-[var(--focus-ring-color)] focus-within:ring-2 focus-within:ring-[var(--focus-ring-color)]/20">
                              <input
                                aria-label={`${label} value`}
                                type={setting.value_type === "integer" ? "number" : "text"}
                                step={setting.value_type === "integer" ? "1" : undefined}
                                value={editValue}
                                onChange={(event) => setEditValue(event.target.value)}
                                className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-[var(--color-ink)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
                              />
                              {unit && <span className="px-3 text-xs font-medium text-[var(--color-ink)]/55">{unit}</span>}
                            </span>
                          </label>
                        )}
                        <CardActions className="!mt-0 shrink-0">
                          <Button type="submit" variant="primary" size="sm" isLoading={updateMutation.isPending} className="min-h-[44px] h-10">Save</Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => { setEditingId(null); setEditValue(""); }} className="min-h-[44px] h-10">Cancel</Button>
                        </CardActions>
                      </form>
                    ) : (
                      <div className="flex w-full shrink-0 items-center justify-between gap-4 sm:w-auto sm:justify-end">
                        <p className="min-w-0 text-lg font-semibold text-[var(--color-ink)]">
                          {setting.value_type === "integer" && Number.isFinite(Number(setting.value))
                            ? Number(setting.value).toLocaleString()
                            : getStringDisplayValue(setting.value)}
                          {unit && <span className="ml-1.5 text-sm font-medium text-[var(--color-ink)]/55">{unit}</span>}
                        </p>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={updateMutation.isPending}
                          onClick={() => { setEditingId(setting.id); setEditValue(setting.value); }}
                          className="min-h-[44px] h-10"
                        >
                          Edit
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </Card>
        ))}
      </section>

      <AlertDialog
        isOpen={pendingConfirmation !== null}
        onClose={closeConfirmation}
        onConfirm={() => {
          if (pendingConfirmation) {
            updateMutation.mutate({ id: pendingConfirmation.id, value: pendingConfirmation.value });
          }
        }}
        title={`${confirmationEnabling ? "Enable" : "Disable"} ${pendingConfirmation ? getSettingLabel(pendingConfirmation.key).toLowerCase() : "setting"}?`}
        description={pendingConfirmation?.key === "maintenance_mode"
          ? confirmationEnabling
            ? "People may not be able to use the platform while maintenance mode is on. Continue?"
            : "People will be able to use the platform again. Continue?"
          : confirmationEnabling
          ? "New people will be able to create accounts. Continue?"
          : "New account registrations will be closed. Continue?"}
        confirmText={confirmationEnabling ? "Confirm change" : "Turn off"}
        variant={confirmationEnabling && pendingConfirmation?.key === "maintenance_mode" ? "danger" : "primary"}
        isLoading={updateMutation.isPending}
      />
    </div>
  );
}