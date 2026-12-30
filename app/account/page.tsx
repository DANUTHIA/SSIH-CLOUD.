"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../app/lib/supabase";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Badge, Select, Input } from "../../components/ui";

type PersonalData = {
  auth_user: {
    id: string;
    email: string | null;
    email_confirmed_at: string | null;
    created_at: string | null;
    user_metadata: Record<string, unknown> | null;
    app_metadata: Record<string, unknown> | null;
  } | null;
  registration_application: {
    id: string;
    auth_user_id: string;
    portal: string;
    email: string;
    full_name: string;
    institution: string | null;
    program: string | null;
    student_id: string | null;
    organization_name: string | null;
    organization_type: string | null;
    occupation: string | null;
    role: string | null;
    phone: string | null;
    verification_document_path: string | null;
    status: string;
    submitted_at: string | null;
    created_at: string | null;
  } | null;
  user_authorization: {
    id: string;
    user_id: string;
    registration_id: string;
    portal: string;
    role: string;
    access_status: string;
    is_active: boolean;
    granted_at: string | null;
    created_at: string | null;
  } | null;
  owned_datasets: Array<{ id: string; title: string; access_level: string; pricing_model: string; fixed_price_kes: number | null; subscription_tier: string | null; created_at: string }>;
};

export default function AccountSettingsPage() {
  const [data, setData] = useState<PersonalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [editingDatasetId, setEditingDatasetId] = useState<string | null>(null);
  const [editPricingModel, setEditPricingModel] = useState("free");
  const [editSubscriptionTier, setEditSubscriptionTier] = useState("");
  const [editFixedPrice, setEditFixedPrice] = useState("");
  const [editFixedPriceError, setEditFixedPriceError] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      if (!supabase) {
        setError("Supabase is not configured.");
        setLoading(false);
        return;
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      if (userError || !user) {
        setError("You must be signed in to view account settings.");
        setLoading(false);
        return;
      }

      const [regResult, authzResult, datasetsResult] = await Promise.all([
        supabase
          .from("registration_applications")
          .select("*")
          .eq("auth_user_id", user.id)
          .maybeSingle(),
        supabase
          .from("user_authorizations")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("platform_datasets")
          .select("id, title, access_level, pricing_model, fixed_price_kes, subscription_tier, created_at")
          .eq("owner_id", user.id),
      ]);

      if (!active) return;

      setData({
        auth_user: {
          id: user.id,
          email: user.email ?? null,
          email_confirmed_at: user.email_confirmed_at ?? null,
          created_at: user.created_at ?? null,
          user_metadata: user.user_metadata ?? null,
          app_metadata: user.app_metadata ?? null,
        },
        registration_application: regResult.error ? null : (regResult.data as PersonalData["registration_application"]),
        user_authorization: authzResult.error ? null : (authzResult.data as PersonalData["user_authorization"]),
        owned_datasets: (datasetsResult.data ?? []) as PersonalData["owned_datasets"],
      });
      setLoading(false);
    };

    void loadData();
    return () => { active = false; };
  }, []);

  const handleExport = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ssih-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice("Personal data exported successfully.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!data) return;
    if (!window.confirm("Permanently delete your account and all personal data? This cannot be undone.")) return;
    if (data.owned_datasets.length > 0) {
      setError("Cannot delete account: you own published datasets. Withdraw or transfer them first.");
      return;
    }
    setDeleting(true);
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      if (!data.auth_user) throw new Error("No user data available.");
      const { error: deleteError } = await supabase.auth.admin.deleteUser(data.auth_user.id);
      if (deleteError) throw deleteError;
      setNotice("Account deleted successfully.");
      setTimeout(() => { window.location.href = "/"; }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
    } finally {
      setDeleting(false);
    }
  };

  const validateEditFixedPrice = (value: string) => {
    const trimmed = String(value ?? "").trim();
    if (trimmed === "") return "Fixed price is required in whole KES.";
    const n = Number(trimmed);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return "Enter a whole KES amount greater than zero.";
    return null;
  };

  const handleEditPriceChange = (dataset: PersonalData["owned_datasets"][number]) => {
    setEditingDatasetId(dataset.id);
    setEditPricingModel(dataset.pricing_model === "fixed" ? "fixed" : dataset.pricing_model === "subscription" ? "subscription" : "free");
    setEditSubscriptionTier(dataset.subscription_tier ?? "");
    setEditFixedPrice(dataset.fixed_price_kes != null ? String(dataset.fixed_price_kes) : "");
    setEditFixedPriceError("");
    setError("");
  };

  const cancelEdit = () => {
    setEditingDatasetId(null);
    setEditFixedPriceError("");
    setError("");
  };

  const saveEditPricing = async (datasetId: string) => {
    if (!supabase || !data?.auth_user) return;
    if (editPricingModel === "fixed") {
      const error = validateEditFixedPrice(editFixedPrice);
      if (error) { setEditFixedPriceError(error); return; }
      setEditFixedPriceError("");
    } else {
      setEditFixedPriceError("");
    }
    if (editPricingModel === "subscription" && !editSubscriptionTier) {
      setError("Select a subscription tier.");
      return;
    }
    setEditSaving(true);
    setError("");
    try {
      const { error } = await supabase
        .from("platform_datasets")
        .update({
          pricing_model: editPricingModel,
          fixed_price_kes: editPricingModel === "fixed" ? Number(editFixedPrice) : null,
          subscription_tier: editPricingModel === "subscription" ? editSubscriptionTier : null,
        })
        .eq("id", datasetId)
        .eq("owner_id", data.auth_user.id);
      if (error) { setError(`Save failed: ${error.message}`); return; }
      setNotice("Dataset pricing updated.");
      setData((current) => {
        if (!current) return current;
        return {
          ...current,
          owned_datasets: current.owned_datasets.map((ds) =>
            ds.id === datasetId ? { ...ds, pricing_model: editPricingModel, fixed_price_kes: editPricingModel === "fixed" ? Number(editFixedPrice) : null, subscription_tier: editPricingModel === "subscription" ? editSubscriptionTier : null } : ds
          ),
        };
      });
      setEditingDatasetId(null);
    } catch (err: unknown) {
      setError(`Save failed: ${err instanceof Error ? err.message : "unknown error"}`);
    } finally {
      setEditSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--color-cream)] p-6 text-[var(--color-ink)]/60">
        <Card className="max-w-md">Loading account settings…</Card>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--color-cream)] p-6 text-[var(--color-ink)]">
        <Card className="w-full max-w-md border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)]">
          <CardHeader title="Error" badge={<Badge variant="danger" size="sm">Error</Badge>} />
          <p className="text-sm text-[var(--color-danger)]">{error}</p>
          <CardActions>
            <Link href="/dashboard" className="text-sm font-semibold text-[var(--color-success)] underline hover:text-[var(--color-ink)]">Return to dashboard</Link>
          </CardActions>
        </Card>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--color-cream)] p-6 text-[var(--color-ink)]">
        <Card className="w-full max-w-md">
          <CardHeader title="No account data" />
          <p className="text-sm text-[var(--color-ink)]/70">Unable to load your personal data.</p>
          <CardActions>
            <Link href="/dashboard" className="text-sm font-semibold text-[var(--color-success)] underline hover:text-[var(--color-ink)]">Return to dashboard</Link>
          </CardActions>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[var(--color-cream)] px-4 py-8 text-[var(--color-ink)] sm:px-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Account settings</p>
        <h1 className="text-2xl font-bold text-balance">Your account</h1>

        <Card>
          <CardHeader
            title="Account settings"
            subtitle={<Link href="/dashboard" className="text-xs font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] underline">Back to dashboard</Link>}
          />

          {notice && <p role="status" className="rounded-md border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{notice}</p>}
          {error && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

          <section>
            <h2 className="mb-4 text-lg font-bold">Your personal data</h2>

            <div className="space-y-4">
              <CardHeader title="Auth account" badge={<Badge variant="default" size="sm">Auth</Badge>} />
              <CardMeta>
                <CardMetaItem label="Email" value={data.auth_user?.email ?? "Not available"} />
                <CardMetaItem label="User ID" value={data.auth_user?.id ?? "Not available"} />
                <CardMetaItem label="Email confirmed" value={data.auth_user?.email_confirmed_at ? "Yes" : "No"} />
                <CardMetaItem label="Account created" value={data.auth_user?.created_at ?? "Not available"} />
              </CardMeta>

              {data.registration_application && (
                <>
                  <CardHeader title="Registration application" badge={<Badge variant="info" size="sm">Application</Badge>} />
                  <CardMeta>
                    <CardMetaItem label="Full name" value={data.registration_application.full_name} />
                    <CardMetaItem label="Portal" value={data.registration_application.portal} />
                    <CardMetaItem label="Organization" value={data.registration_application.organization_name ?? "Not stated"} />
                    <CardMetaItem label="Phone" value={data.registration_application.phone ?? "Not stated"} />
                    <CardMetaItem label="Status" value={<Badge variant={data.registration_application.status === "approved" ? "success" : data.registration_application.status === "pending" ? "warning" : "default"} size="sm">{data.registration_application.status}</Badge>} />
                    <CardMetaItem label="Submitted" value={data.registration_application.submitted_at ?? "Not available"} />
                  </CardMeta>
                </>
              )}

              {data.user_authorization && (
                <>
                  <CardHeader title="Access authorization" badge={<Badge variant="success" size="sm">Authorized</Badge>} />
                  <CardMeta>
                    <CardMetaItem label="Role" value={data.user_authorization.role} />
                    <CardMetaItem label="Access status" value={<Badge variant={data.user_authorization.access_status === "approved" ? "success" : data.user_authorization.access_status === "pending" ? "warning" : "default"} size="sm">{data.user_authorization.access_status}</Badge>} />
                    <CardMetaItem label="Active" value={data.user_authorization.is_active ? "Yes" : "No"} />
                    <CardMetaItem label="Granted" value={data.user_authorization.granted_at ?? "Not available"} />
                  </CardMeta>
                </>
              )}

              {data.owned_datasets.length > 0 && (
                <>
                  <CardHeader title="Datasets you own" badge={<Badge variant="warning" size="sm">{data.owned_datasets.length}</Badge>} />
                  <p className="text-sm text-[var(--color-ink)]/70">{data.owned_datasets.length} dataset(s) owned — account deletion is blocked until these are withdrawn or transferred.</p>
                  <ul className="mt-2 space-y-2">
                    {data.owned_datasets.map((ds) => {
                      const isEditing = editingDatasetId === ds.id;
                      const openOnly = ds.access_level !== "restricted";
                      return (
                        <Card key={ds.id} className="p-3">
                          <div className="flex items-center gap-2 text-sm text-[var(--color-ink)]/70">
                            <span className="font-semibold">{ds.title}</span>
                            <span>{ds.access_level}</span>
                            <span>· {ds.pricing_model === "fixed" ? `Fixed KES ${ds.fixed_price_kes ?? "-"}` : ds.pricing_model === "subscription" ? `Subscription ${ds.subscription_tier ?? "-"}` : "Free"}</span>
                          </div>
                          {openOnly && (
                            <p className="mt-1 text-xs text-[var(--color-ink)]/50">Open datasets are free; pricing can only be set on restricted datasets.</p>
                          )}
                          <CardActions>
                            {!openOnly && (
                              <Button variant="ghost" size="sm" onClick={() => handleEditPriceChange(ds)} disabled={isEditing ? false : editingDatasetId !== null}>
                                {isEditing ? "Cancel" : "Edit pricing"}
                              </Button>
                            )}
                            {isEditing && !openOnly && (
                              <div className="flex items-center gap-2 flex-wrap">
                                <Select
                                  id={`edit-pricing-model-${ds.id}`}
                                  label="Pricing model"
                                  value={editPricingModel}
                                  onChange={(event) => {
                                    setEditPricingModel(event.target.value);
                                    if (event.target.value === "free") { setEditFixedPrice(""); setEditFixedPriceError(""); setEditSubscriptionTier(""); }
                                    if (event.target.value === "subscription") { setEditFixedPrice(""); setEditFixedPriceError(""); }
                                  }}
                                  options={[
                                    { value: "free", label: "Free" },
                                    { value: "fixed", label: "Fixed price" },
                                    { value: "subscription", label: "Subscription" },
                                  ]}
                                />
                                {editPricingModel === "fixed" && (
                                  <Input
                                    id={`edit-fixed-price-${ds.id}`}
                                    label="Fixed price (KES)"
                                    type="number"
                                    min="0"
                                    step="1"
                                    required
                                    value={editFixedPrice}
                                    onChange={(event) => {
                                      setEditFixedPrice(event.target.value);
                                      setEditFixedPriceError(validateEditFixedPrice(event.target.value) ?? "");
                                    }}
                                    error={editFixedPriceError}
                                  />
                                )}
                                {editPricingModel === "subscription" && (
                                  <Select
                                    id={`edit-subscription-tier-${ds.id}`}
                                    label="Subscription tier"
                                    value={editSubscriptionTier}
                                    onChange={(event) => setEditSubscriptionTier(event.target.value)}
                                    options={[
                                      { value: "", label: "Select tier" },
                                      { value: "small", label: "Small · KES 15,000/year" },
                                      { value: "medium", label: "Medium · KES 35,000/year" },
                                      { value: "large", label: "Large · KES 75,000/year" },
                                    ]}
                                  />
                                )}
                                <Button variant="primary" size="sm" onClick={() => saveEditPricing(ds.id)} disabled={editSaving || (editPricingModel === "fixed" && !!editFixedPriceError) || (editPricingModel === "subscription" && !editSubscriptionTier)}>
                                  {editSaving ? "Saving…" : "Save"}
                                </Button>
                                <Button variant="ghost" size="sm" onClick={cancelEdit}>Cancel</Button>
                              </div>
                            )}
                          </CardActions>
                        </Card>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>

            <CardActions>
              <Button variant="primary" onClick={handleExport} disabled={exporting}>
                {exporting ? "Exporting…" : "Export personal data (JSON)"}
              </Button>
              <Button variant="danger" onClick={handleDelete} disabled={deleting || data.owned_datasets.length > 0}>
                {deleting ? "Deleting…" : "Delete my account"}
              </Button>
            </CardActions>

            <p className="mt-4 text-xs text-[var(--color-ink)]/50 text-pretty">
              Exporting downloads a JSON file containing your personal data as stored by the platform. Deleting your account
              removes or anonymises your personal data. Payment records and audit logs that the platform must legally keep
              are retained in anonymised form. If you own datasets, you must withdraw or transfer them before deletion.
            </p>
          </section>
        </Card>
      </div>
    </main>
  );
}
