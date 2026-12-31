"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/app/lib/supabase";
import { getDatasetFormatPreviewTier, type DatasetFormat } from "../datasets/catalogue";
import DatasetFormatPicker from "../datasets/DatasetFormatPicker";
import DatasetPreview from "./DatasetPreview";
import { buildDatasetBibTeX, buildDatasetCitation } from "./datasetCitation";

type Dataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  county: string;
  format: DatasetFormat;
  description: string;
  owner_id: string;
  owner_organization: string;
  owner_organization_id: string | null;
  access_level: "open" | "restricted";
  access_conditions: Record<string, boolean>;
  file_name: string;
  storage_path: string;
  cover_image_path: string | null;
  version: string | null;
  publisher: string | null;
  preview_assets: unknown;
  preview_status: string;
  extent: unknown;
  licence: string | null;
  custom_licence_terms: string | null;
  quality: {
    positional_accuracy: string;
    completeness: string;
    collection_method: string;
    source_lineage: string;
    collection_date: string | null;
  } | null;
  lineage: Array<{
    action: string;
    version: string;
    publisher: string;
    date: string;
    method?: string;
    control_points?: number;
    rmse?: number;
    source_crs?: string;
    transform?: string;
  }> | null;
  problem_reports_count: number;
  pricing_model: string;
  fixed_price_kes: number | null;
  subscription_tier: string | null;
  coverage: string | null;
  theme_id: string | null;
  sub_theme_id: string | null;
  tags?: string[] | null;
};

type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: DatasetFormat;
};

type DatasetCardProps = {
  dataset: Dataset;
  request: AccessRequest | undefined;
  userId: string;
  userAccountCategory: "student" | "researcher" | "professional" | "organization" | null;
  organization: string;
  requestingDataset: Dataset | null;
  requestForm: { purpose: string; format: string; licenceAccepted: boolean };
  onRequestAccess: (event: FormEvent<HTMLFormElement>) => void;
  onAccess: (dataset: Dataset) => void;
  onSetRequestingDataset: (dataset: Dataset | null) => void;
  onSetRequestForm: (form: { purpose: string; format: string; licenceAccepted: boolean }) => void;
  onSetOrganization: (org: string) => void;
  hasActiveGrant?: boolean | null;
  hasActiveSubscription?: boolean | null;
  isBookmarked?: boolean;
  bookmarkLoading?: boolean;
  onBookmarkChange?: (datasetId: string, bookmarked: boolean) => void;
};

const buttonPrimary = "inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[var(--color-ink)]";
const buttonSecondary = "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-cream)] px-4 text-xs font-semibold text-[var(--color-pin)] transition-colors duration-200 hover:bg-[var(--color-mint)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-50";
const buttonGhost = "inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 text-xs font-semibold text-[var(--color-ink)] transition-colors duration-200 hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-50";

export default function DatasetCard({
  dataset,
  request,
  userId,
  userAccountCategory,
  organization,
  requestingDataset,
  requestForm,
  onRequestAccess,
  onAccess,
  onSetRequestingDataset,
  onSetRequestForm,
  onSetOrganization,
  hasActiveGrant: hasActiveGrantProp,
  hasActiveSubscription: hasActiveSubscriptionProp,
  isBookmarked = false,
  bookmarkLoading = false,
  onBookmarkChange,
}: DatasetCardProps) {
  const compatible = request?.requested_format === dataset.format;
  const isStudentOrResearcher = userAccountCategory === "student" || userAccountCategory === "researcher";
  const licenceAccepted = requestForm.licenceAccepted === true;
  const isOwner = dataset.owner_id === userId;

  type PayStage = "idle" | "entering" | "sending" | "awaitingPin" | "success" | "failed";
const [payStage, setPayStage] = useState<PayStage>("idle");
  const [payPhone, setPayPhone] = useState("");
  const [payError, setPayError] = useState("");
  const payPollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hasActiveGrant, setHasActiveGrant] = useState<boolean | null>(hasActiveGrantProp ?? null);
  const [hasActiveSubscription, setHasActiveSubscription] = useState<boolean | null>(hasActiveSubscriptionProp ?? null);
  const [optimisticBookmark, setOptimisticBookmark] = useState<boolean | null>(null);
  const bookmarked = optimisticBookmark ?? isBookmarked;
  const [bookmarkSaving, setBookmarkSaving] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [citationMessage, setCitationMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const handleBookmarkToggle = async () => {
    if (!supabase || !userId) {
      setBookmarkMessage("Sign in to save datasets.");
      return;
    }

    const nextBookmarked = !bookmarked;
    setOptimisticBookmark(nextBookmarked);
    setBookmarkSaving(true);
    setBookmarkMessage("");

    try {
      const result = nextBookmarked
        ? await supabase.from("dataset_bookmarks").insert({ user_id: userId, dataset_id: dataset.id })
        : await supabase
          .from("dataset_bookmarks")
          .delete()
          .eq("user_id", userId)
          .eq("dataset_id", dataset.id);
      if (result.error) throw new Error(result.error.message);

      onBookmarkChange?.(dataset.id, nextBookmarked);
      if (onBookmarkChange) setOptimisticBookmark(null);
      setBookmarkMessage(nextBookmarked ? "Dataset saved." : "Bookmark removed.");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unknown error.";
      console.error("Could not update dataset bookmark:", cause);
      setOptimisticBookmark(null);
      setBookmarkMessage(`Could not ${nextBookmarked ? "save" : "remove"} this dataset: ${message}`);
    } finally {
      setBookmarkSaving(false);
    }
  };

  const copyCitation = async (value: string, label: string) => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(value);
      setCitationMessage(`${label} copied.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unknown error.";
      console.error("Could not copy dataset citation:", cause);
      setCitationMessage(`Could not copy ${label.toLowerCase()}: ${message}`);
    }
  };

  useEffect(() => {
    if (hasActiveGrantProp === true) {
      setHasActiveGrant(true);
    }
  }, [hasActiveGrantProp]);

  useEffect(() => {
    setHasActiveSubscription(hasActiveSubscriptionProp ?? null);
  }, [hasActiveSubscriptionProp]);

  const KENYAN_PHONE_REGEX = /^254[71]\d{8}$/;
  const normalizeKenyanPhone = (phone: string): string => {
    let cleaned = phone.replace(/\D/g, "");
    if (cleaned.startsWith("0")) cleaned = "254" + cleaned.slice(1);
    if (cleaned.startsWith("7") || cleaned.startsWith("1")) cleaned = "254" + cleaned;
    if (!cleaned.startsWith("254")) cleaned = "254" + cleaned;
    return cleaned;
  };

  const canAccess = dataset.access_level === "open" || request?.status === "approved" || isOwner || hasActiveGrant === true || hasActiveSubscription === true;
  const payEligible = dataset.access_level === "restricted" && !isOwner && dataset.pricing_model === "fixed" && Boolean(dataset.fixed_price_kes) && hasActiveGrant !== true && hasActiveSubscription !== true && (!request || request.status === "denied");
  const subscriptionRequired = dataset.access_level === "restricted" && !isOwner && dataset.pricing_model === "subscription" && hasActiveSubscription !== true && hasActiveGrant !== true;

  useEffect(() => {
    return () => {
      if (payPollTimer.current !== null) {
        clearTimeout(payPollTimer.current);
        payPollTimer.current = null;
      }
    };
  }, []);

  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [editStatus, setEditStatus] = useState("");
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!dataset.cover_image_path || !supabase) {
      setCoverUrl(null);
      setCoverError(null);
      setCoverLoading(false);
      return;
    }
    setCoverLoading(true);
    setCoverError(null);
    void supabase.storage
      .from("dataset-previews")
      .createSignedUrl(dataset.cover_image_path, 3600)
      .then(({ data, error }) => {
        setCoverLoading(false);
        if (error) {
          setCoverError(error.message ?? "Failed to load cover image.");
          return;
        }
        setCoverUrl(data?.signedUrl ?? null);
      });
  }, [dataset.cover_image_path, supabase]);

  const handleCoverChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!file.type?.startsWith("image/")) {
      setEditStatus("Cover must be an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setEditStatus("Cover image must be under 5 MB.");
      return;
    }
    if (!supabase) {
      setEditStatus("Supabase is not configured.");
      return;
    }
    setChanging(true);
    setEditStatus("");
    const ext = String(file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    const path = `${dataset.owner_id}/${dataset.id}/cover.${ext}`;
    try {
      const { error: uploadError } = await supabase.storage.from("dataset-previews").upload(path, file, {
        contentType: file.type || undefined,
        upsert: true,
      });
      if (uploadError) throw uploadError;
      const { error: updateError } = await supabase
        .from("platform_datasets")
        .update({ cover_image_path: path })
        .eq("id", dataset.id);
      if (updateError) throw updateError;
      setEditStatus("Cover image updated.");
      const { data } = await supabase.storage.from("dataset-previews").createSignedUrl(path, 3600);
      if (data?.signedUrl) setCoverUrl(data.signedUrl);
      event.target.value = "";
    } catch (e) {
      console.error("Cover image update failed:", e);
      setEditStatus(`Cover update failed: ${e instanceof Error ? e.message : "unknown error"}.`);
    } finally {
      setChanging(false);
    }
  };

  const handleRemoveCover = async () => {
    if (!dataset.cover_image_path || !supabase) return;
    setChanging(true);
    setEditStatus("");
    try {
      await supabase.storage.from("dataset-previews").remove([dataset.cover_image_path]);
    } catch {
    }
    const { error } = await supabase.from("platform_datasets").update({ cover_image_path: null }).eq("id", dataset.id);
    if (error) {
      setEditStatus(`Remove failed: ${error.message}`);
    } else {
      setEditStatus("Cover image removed.");
      setCoverUrl(null);
    }
    setChanging(false);
  };

  const stopPaymentPolling = () => {
    if (payPollTimer.current !== null) {
      clearTimeout(payPollTimer.current);
      payPollTimer.current = null;
    }
  };

  const failPayment = (message: string) => {
    stopPaymentPolling();
    setPayStage("failed");
    setPayError(message);
  };

  const startPaymentPolling = (paymentId?: string) => {
    const maxPolls = 60;
    let polls = 0;
    const poll = async () => {
      polls += 1;
      try {
        const now = new Date();
        if (!supabase) return;
        const { data } = await supabase
          .from("dataset_access_grants")
          .select("id, revoked_at, expires_at, pending_owner_approval")
          .eq("dataset_id", dataset.id)
          .eq("grantee_id", userId)
          .maybeSingle();
        const grant = data as { revoked_at: string | null; expires_at: string | null; pending_owner_approval: boolean | null | undefined } | undefined;
        const active = Boolean(grant && !grant.revoked_at && grant.pending_owner_approval === false && (!grant.expires_at || new Date(grant.expires_at) > now));
        if (active) {
          stopPaymentPolling();
          setPayStage("success");
          setHasActiveGrant(true);
          return;
        }
        if (paymentId) {
          const { data: paymentData } = await supabase
            .from("payments")
            .select("status, mpesa_result_code, mpesa_result_desc")
            .eq("id", paymentId)
            .eq("payer_id", userId)
            .maybeSingle();
          const payment = paymentData as { status: string; mpesa_result_code: string | null; mpesa_result_desc: string | null } | undefined;
          if (payment) {
            if (payment.status === "completed") {
              if (grant && grant.pending_owner_approval === false) {
                stopPaymentPolling();
                setPayStage("success");
                setHasActiveGrant(true);
                return;
              }
              setStatusMessage("Payment confirmed — awaiting owner approval");
            } else {
              const code = (payment.mpesa_result_code ?? "").trim();
              const desc = payment.mpesa_result_desc ?? "";
              const cancelled = payment.status === "cancelled" || code === "1032" || /cancel/i.test(desc);
              const timedOut = payment.status === "timeout" || code === "1037" || /timed?\s*out/i.test(desc);
              if (cancelled || timedOut || payment.status === "failed") {
                failPayment(
                  cancelled
                    ? "Payment was cancelled. Nothing was deducted — pay again to continue."
                    : timedOut
                      ? "Payment timed out before you entered your PIN. Nothing was deducted — pay again to continue."
                      : desc || "Payment failed. Nothing was deducted — pay again to continue.",
                );
                return;
              }
            }
          }
        }
      } catch (error) {
        console.error("Payment polling error:", error);
      }
      if (polls >= maxPolls) {
        failPayment("Payment not confirmed within 5 minutes. Please pay again.");
        return;
      }
      const timer = setTimeout(poll, 5000);
      if (payPollTimer.current !== null) clearTimeout(payPollTimer.current);
      payPollTimer.current = timer;
    };
    void poll();
  };

  const handlePay = async () => {
    if (!supabase || !userId) {
      setPayError("You must be signed in to pay.");
      return;
    }
    const phone = normalizeKenyanPhone(payPhone);
    if (!KENYAN_PHONE_REGEX.test(phone)) {
      setPayError("Enter a valid Kenyan number, e.g. 2547XXXXXXXX.");
      return;
    }
    setPayStage("sending");
    setPayError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch("/api/payments/stk-push", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ datasetId: dataset.id, phoneNumber: phone }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPayStage("failed");
        setPayError(typeof body.error === "string" ? body.error : "STK push failed. Please try again.");
        return;
      }
      setPayStage("awaitingPin");
      startPaymentPolling(typeof body.paymentId === "string" ? body.paymentId : undefined);
    } catch {
      setPayStage("failed");
      setPayError("STK push failed. Please try again.");
    }
  };

  const accessAction = (() => {
    if (canAccess) {
      if (hasActiveSubscription === true) {
        return (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">Included with subscription</span>
            <button
              type="button"
              onClick={() => void onAccess(dataset)}
              className={buttonPrimary}
              aria-label={`Access dataset: ${dataset.title}`}
            >
              Access / Download
            </button>
          </div>
        );
      }
      return (
        <button
          type="button"
          onClick={() => void onAccess(dataset)}
          className={buttonPrimary}
          aria-label={`Access dataset: ${dataset.title}`}
        >
          Access / Download
        </button>
      );
    }
    if (request?.status === "pending") {
      return (
        <span className="inline-flex min-h-10 items-center rounded-lg border border-[var(--color-mint)]/30 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
          Request pending
        </span>
      );
    }
    if (subscriptionRequired) {
      return (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[var(--color-danger)]" role="alert">Subscription required</span>
          <span className="text-xs text-[var(--color-ink)]">Your organization needs an active subscription to access this dataset.</span>
        </div>
      );
    }
    if (payEligible) {
      const paying = payStage === "sending" || payStage === "awaitingPin";
      const formattedPhone = normalizeKenyanPhone(payPhone);
      const phoneValid = KENYAN_PHONE_REGEX.test(formattedPhone);
      return (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[var(--color-ink)]">Price: KSh {dataset.fixed_price_kes}</span>
          {payStage === "idle" && (
            <button
              type="button"
              onClick={() => {
                setPayPhone("");
                setPayError("");
                setPayStage("entering");
              }}
              className={buttonPrimary}
              aria-label={`Pay with M-Pesa for ${dataset.title}`}
            >
              Pay with M-Pesa
            </button>
          )}
          {payStage === "entering" && (
            <div className="flex flex-col gap-2">
              <input
                id={`mpesa-phone-${dataset.id}`}
                type="tel"
                value={payPhone}
                onChange={(event) => setPayPhone(event.target.value)}
                placeholder="2547XXXXXXXX"
                maxLength={13}
                className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-xs text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                aria-label="M-Pesa phone number"
              />
              <button
                type="button"
                disabled={!phoneValid || paying}
                onClick={handlePay}
                className={buttonPrimary}
              >
                Pay with M-Pesa
              </button>
              {payError && <p className="text-xs text-[var(--color-danger)]" role="alert">{payError}</p>}
            </div>
          )}
          {payStage === "sending" && (
            <span className="inline-flex min-h-10 items-center rounded-lg border border-[var(--color-mint)]/30 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
              Sending…
            </span>
          )}
          {payStage === "awaitingPin" && (
            <span className="inline-flex min-h-10 items-center rounded-lg border border-[var(--color-mint)]/30 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
              Check your phone for PIN prompt
            </span>
          )}
          {payStage === "success" && (
            <button
              type="button"
              onClick={() => void onAccess(dataset)}
              className={buttonPrimary}
              aria-label={`Access dataset: ${dataset.title}`}
            >
              Access / Download
            </button>
          )}
            {payStage === "failed" && (
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[var(--color-danger)]" role="alert">{payError || "Payment failed or was cancelled."}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPayError("");
                    setPayStage("entering");
                  }}
                  className={buttonSecondary}
                >
                  Pay again
                </button>
              </div>
            )}
            {statusMessage && <p className="text-xs text-[var(--color-ink)] mt-1" role="status">{statusMessage}</p>}
          </div>
        );
    }
    if (request?.status === "denied") {
      return (
        <button
          type="button"
          onClick={() => {
            onSetRequestingDataset(dataset);
            onSetRequestForm({ purpose: "", format: dataset.format, licenceAccepted: false });
          }}
          className={buttonPrimary}
        >
          Request again
        </button>
      );
    }
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            onSetRequestingDataset(dataset);
            onSetRequestForm({ purpose: "", format: dataset.format, licenceAccepted: false });
          }}
          className={buttonPrimary}
        >
          Request Access
        </button>
        {isStudentOrResearcher && dataset.access_level === "restricted" && (
          <button
            type="button"
            onClick={() => {
              window.location.href = `/messages?thread=provider-${dataset.owner_id}&dataset=${dataset.id}`;
            }}
            className={buttonSecondary}
          >
            Ask the provider
          </button>
        )}
      </div>
    );
  })();

  return (
    <article className="border border-[var(--color-pin)]/20 bg-[var(--color-surface)] rounded-xl p-4 sm:p-5">
      {/* Preview panel */}
      {dataset.cover_image_path ? (
        <div className="relative overflow-hidden rounded-lg border border-[var(--color-pin)]/20 mb-4 max-h-[360px]">
          <Link
            href={`/datasets/${dataset.id}`}
            aria-label={`Open ${dataset.title}`}
            className="relative block aspect-[16/9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
          >
            {coverUrl ? (
              <Image
                src={coverUrl}
                alt={`Cover of ${dataset.title}`}
                fill
                unoptimized
                className="object-contain transition-opacity duration-300"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
            ) : coverError ? (
              <div className="flex flex-col items-center justify-center h-full bg-[var(--color-danger-bg)] p-2">
                <div className="flex flex-col items-center gap-2 text-[var(--color-danger)]">
                  <span className="text-2xl">!</span>
                  <span className="text-xs">Cover unavailable</span>
                  <p className="mt-1 text-[9px] text-[var(--color-danger)]">{coverError}</p>
                </div>
              </div>
            ) : coverLoading ? (
              <div className="flex items-center justify-center h-full bg-[var(--color-muted)]">
                <span className="text-[10px] text-[var(--color-muted-foreground)]">Loading cover…</span>
              </div>
            ) : null}
          </Link>
        </div>
      ) : (
        <DatasetPreview
          datasetId={dataset.id}
          previewAssets={dataset.preview_assets}
          previewStatus={dataset.preview_status}
          format={dataset.format}
          filePath={dataset.storage_path}
          ownerId={dataset.owner_id}
          className="mb-4"
          href={`/datasets/${dataset.id}`}
          linkLabel={`Open ${dataset.title}`}
        />
      )}

      {isOwner && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Cover image</span>
          <button
            type="button"
            disabled={changing}
            onClick={() => void coverInputRef.current?.click()}
            className={`min-h-[44px] min-w-[44px] text-xs underline underline-offset-1 hover:text-[var(--color-ink)] disabled:opacity-50 disabled:hover:no-underline ${changing ? "opacity-50" : ""}`}
          >
            {changing ? "Updating…" : dataset.cover_image_path ? "Change cover" : "Add cover"}
          </button>
          {dataset.cover_image_path && (
            <button
              type="button"
              disabled={changing}
              onClick={handleRemoveCover}
              className="min-h-[44px] min-w-[44px] text-xs text-[var(--color-danger)] underline underline-offset-1 hover:text-[#7F1D1D] disabled:opacity-50 disabled:hover:no-underline"
            >
              Remove cover
            </button>
          )}
          <input
            ref={coverInputRef}
            id={`cover-${dataset.id}`}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={handleCoverChange}
          />
          {editStatus && <p className="mt-1 text-xs text-[var(--color-ink)]">{editStatus}</p>}
        </div>
      )}

      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[var(--color-ink)] text-balance">
              <Link
                href={`/datasets/${dataset.id}`}
                className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
              >
                {dataset.title}
              </Link>
            </h3>
            <span className={`inline-flex items-center rounded border px-2 py-1 text-[10px] font-bold uppercase ${
              dataset.access_level === "open"
                ? "border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 text-[var(--color-pin)]"
                : "border-[var(--color-cream)]/40 bg-[var(--color-ink)]/10 text-[var(--color-mint)]"
            }`}>
              {dataset.access_level}
            </span>
          </div>
          <p className="mt-2 text-sm leading-5 text-[var(--color-ink)] text-pretty">{dataset.description}</p>
          {dataset.tags && dataset.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1" aria-label="Dataset tags">
              {dataset.tags.map((tag) => (
                <span key={tag} className="inline-flex items-center rounded-full border border-[var(--color-pin)]/20 bg-[var(--color-mint)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-pin)]">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-start gap-2">
          {accessAction}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-pin)]/20 pt-3">
        <button
          type="button"
          onClick={() => void handleBookmarkToggle()}
          disabled={bookmarkSaving || bookmarkLoading}
          aria-pressed={bookmarked}
          aria-label={`${bookmarked ? "Remove bookmark for" : "Save"} ${dataset.title}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill={bookmarked ? "currentColor" : "none"} className="h-4 w-4">
            <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          {bookmarkSaving ? "Saving…" : bookmarked ? "Saved" : "Save dataset"}
        </button>
        <button
          type="button"
          onClick={() => void copyCitation(buildDatasetCitation(dataset), "Citation")}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
        >
          Copy citation
        </button>
        <button
          type="button"
          onClick={() => void copyCitation(buildDatasetBibTeX(dataset), "BibTeX")}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
        >
          Copy BibTeX
        </button>
        {bookmarkMessage && (
          <p role={bookmarkMessage.startsWith("Could not") ? "alert" : "status"} className="w-full text-xs text-[var(--color-ink)]">
            {bookmarkMessage}
          </p>
        )}
        {citationMessage && (
          <p role={citationMessage.startsWith("Could not") ? "alert" : "status"} className="w-full text-xs text-[var(--color-ink)]">
            {citationMessage}
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-3 border-t border-[var(--color-pin)]/20 pt-3 text-xs">
        <style jsx>{`
          .meta-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
            gap: 0.75rem;
          }
          @media (min-width: 640px) {
            .meta-grid {
              grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
            }
          }
          @media (min-width: 1024px) {
            .meta-grid {
              grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            }
          }
        `}</style>
        <div className="meta-grid">
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Document type</span>
          <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.document_type}</span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Year</span>
          <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.year}</span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">County / location</span>
          <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.county}</span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Data format</span>
          <span className="mt-1 font-semibold font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.format}</span>
          <span className="mt-1 inline-flex rounded-full border border-[var(--color-pin)]/20 px-2 py-0.5 text-[10px] text-[var(--color-ink)]/70">
            {getDatasetFormatPreviewTier(dataset.format) === "previewable" ? "Previewable" : "Download-only"}
          </span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Uploader</span>
          {dataset.owner_organization_id ? (
            <Link
              href={`/org/${dataset.owner_organization_id}`}
              className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0 underline underline-offset-2 hover:text-[var(--color-pin)] transition-colors"
            >
              {dataset.owner_organization}
            </Link>
          ) : (
            <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.owner_organization}</span>
          )}
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Version</span>
          <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.version ?? "—"}</span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Publisher</span>
          <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.publisher ?? "—"}</span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">Licence</span>
          <span className="mt-1 font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.licence ?? "—"}</span>
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase text-[var(--color-pin)]">File</span>
          <span className="mt-1 truncate font-mono tabular-nums text-[var(--color-ink)] block sm:mt-0">{dataset.file_name}</span>
        </div>
      </div>
      </div>

      {/* Quality panel */}
      {dataset.quality && (
        <details className="mt-4 border border-[var(--color-pin)]/20 bg-[var(--color-surface)] rounded-lg">
          <summary className="p-3 text-xs font-semibold text-[var(--color-ink)] cursor-pointer flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 text-[var(--color-pin)]"><path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Quality & Provenance
          </summary>
          <div className="px-3 pb-3 border-t border-[var(--color-pin)]/20 text-xs text-[var(--color-ink)] space-y-2">
            <div><strong>Positional accuracy:</strong> {dataset.quality.positional_accuracy || "Not stated"}</div>
            <div><strong>Completeness:</strong> {dataset.quality.completeness || "Not stated"}</div>
            <div><strong>Collection method:</strong> {dataset.quality.collection_method || "Not stated"}</div>
            <div><strong>Source lineage:</strong> {dataset.quality.source_lineage || "Not stated"}</div>
            <div><strong>Collection date:</strong> {dataset.quality.collection_date || "Not stated"}</div>
          </div>
        </details>
      )}

      {/* Lineage history */}
      {dataset.lineage && dataset.lineage.length > 0 && (
        <details className="mt-2 border border-[var(--color-pin)]/20 bg-[var(--color-surface)] rounded-lg">
          <summary className="p-3 text-xs font-semibold text-[var(--color-ink)] cursor-pointer flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 text-[var(--color-pin)]"><path d="M13.827 12.172a4 4 0 010 5.656l-2.828 2.828a4 4 0 01-5.656 0M7 10H4a2 2 0 01-2-2V4a2 2 0 012-2h4M7 14H4a2 2 0 00-2 2v4a2 2 0 002 2h4M17 10h4a2 2 0 012 2v4a2 2 0 01-2 2h-4M17 14h4a2 2 0 002-2v-4a2 2 0 00-2-2h-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Lineage History
          </summary>
          <div className="px-3 pb-3 border-t border-[var(--color-pin)]/20 text-xs text-[var(--color-ink)] space-y-2">
            {dataset.lineage.map((entry, i) => (
              <div key={i} className="border-l-2 border-[var(--color-mint)]/30 pl-2">
                <div className="font-semibold">{entry.action}</div>
                <div className="text-[10px] text-[var(--color-pin)]">{new Date(entry.date).toLocaleString()}</div>
                {entry.version && <div>Version: {entry.version}</div>}
                {entry.method && <div>Method: {entry.method}</div>}
                {entry.rmse && <div>RMSE: {entry.rmse}m</div>}
                {entry.control_points && <div>Control points: {entry.control_points}</div>}
                {entry.source_crs && <div>Source CRS: {entry.source_crs}</div>}
                {entry.transform && <div>Transform: {entry.transform}</div>}
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Problem reporting */}
      <div className="mt-3 border-t border-[var(--color-pin)]/20 pt-3">
        <ReportProblemButton datasetId={dataset.id} currentCount={dataset.problem_reports_count ?? 0} />
      </div>

      {request && dataset.access_level === "restricted" && dataset.owner_id !== userId && (
        <p className="mt-3 text-sm text-[var(--color-ink)]">
          Your request is <strong className="capitalize">{request.status}</strong>
          {request.status === "approved" && ` · Format ${request.requested_format} is ${compatible ? "compatible" : "not an exact format match"} with this dataset (${dataset.format}).`}
        </p>
      )}

      {requestingDataset?.id === dataset.id && (
        <form onSubmit={onRequestAccess} className="mt-4 grid gap-3 border-t border-[var(--color-pin)]/20 pt-4 sm:grid-cols-2" id={`request-form-${dataset.id}`}>
          <p className="text-sm text-[var(--color-ink)] sm:col-span-2">Requesting access from <strong>{dataset.owner_organization}</strong> for <strong>{dataset.title}</strong> ({dataset.format}). The owner will review your organization, purpose, and any access conditions.</p>

          {/* Licence acceptance */}
          {dataset.licence && (
            <fieldset className="sm:col-span-2 space-y-2 border border-[var(--color-pin)]/20 p-4 rounded-lg" aria-describedby={`licence-desc-${dataset.id}`}>
              <legend className="text-xs font-semibold text-[var(--color-ink)]">Licence terms · must accept to proceed</legend>
              <p id={`licence-desc-${dataset.id}`} className="text-xs text-[var(--color-ink)]"><strong>{dataset.licence}</strong>{dataset.custom_licence_terms && ` · ${dataset.custom_licence_terms}`}</p>
              <label className="flex items-center gap-2 text-xs text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  required
                  onChange={(event) => onSetRequestForm({ ...requestForm, licenceAccepted: event.target.checked })}
                  className="h-4 w-4 rounded border-[var(--color-pin)]/30 text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  aria-describedby={`licence-desc-${dataset.id}`}
                />
                I have read and accept the licence terms above
              </label>
            </fieldset>
          )}

          <label htmlFor={`org-${dataset.id}`} className="text-xs font-semibold text-[var(--color-ink)]">
            Requesting organization
            <input
              id={`org-${dataset.id}`}
              required
              minLength={2}
              value={organization}
              onChange={(event) => onSetOrganization(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              placeholder="Your organization or institution"
            />
          </label>

          <div>
            <DatasetFormatPicker
              id={`format-${dataset.id}`}
              label="Format compatibility"
              required
              value={requestForm.format}
              onChange={(format) => onSetRequestForm({ ...requestForm, format })}
              placeholder="Choose a format"
            />
            <span className="mt-1 block font-normal text-xs text-[var(--color-ink)]">{requestForm.format === dataset.format ? "Compatible: exact format match." : `Not an exact match; dataset is ${dataset.format}.`}</span>
          </div>

          <label htmlFor={`purpose-${dataset.id}`} className="text-xs font-semibold text-[var(--color-ink)] sm:col-span-2">
            Intended use
            <textarea
              id={`purpose-${dataset.id}`}
              required
              minLength={5}
              value={requestForm.purpose}
              onChange={(event) => onSetRequestForm({ ...requestForm, purpose: event.target.value })}
              className="mt-1 min-h-20 w-full rounded-lg border border-[var(--color-pin)]/30 p-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              placeholder="Explain how you intend to use this dataset."
            />
          </label>

          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={dataset.licence ? (licenceAccepted ? false : true) : false}
              className={buttonPrimary}
            >
              Send access request
            </button>
            <button
              type="button"
              onClick={() => onSetRequestingDataset(null)}
              className={buttonGhost}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

function ReportProblemButton({ datasetId, currentCount }: { datasetId: string; currentCount: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reportType, setReportType] = useState<"wrong_location" | "corrupt_file" | "outdated_data" | "other">("wrong_location");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/datasets/report-problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetId, type: reportType, description: description.trim() }),
      });
      if (!response.ok) throw new Error("Failed to submit report");
      setSuccess(true);
      setIsOpen(false);
      setDescription("");
    } catch (err) {
      alert("Failed to submit report. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFlagged = currentCount >= 3;

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`min-h-[44px] min-w-[44px] flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
          isFlagged
            ? "border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 text-[var(--color-pin)]"
            : "border-[var(--color-pin)]/30 bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-ink)]/5"
        }`}
        aria-expanded={isOpen}
        aria-controls={`report-dialog-${datasetId}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5">
          <path d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Report problem
      </button>

      {isFlagged && (
        <span className="px-2 py-1 text-[9px] font-bold uppercase rounded bg-[var(--color-mint)]/10 text-[var(--color-pin)]">Under review</span>
      )}

      {isOpen && (
        <div id={`report-dialog-${datasetId}`} className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/30 p-4" onClick={() => setIsOpen(false)} role="dialog" aria-modal="true" aria-labelledby={`report-title-${datasetId}`}>
          <div className="bg-[var(--color-surface)] rounded-xl shadow-xl max-w-md w-full p-5" onClick={(e) => e.stopPropagation()}>
            <h3 id={`report-title-${datasetId}`} className="text-sm font-bold text-[var(--color-ink)] mb-3">Report a problem</h3>
            <form onSubmit={handleSubmit} className="space-y-3">
              <label htmlFor={`report-type-${datasetId}`} className="block text-xs font-semibold text-[var(--color-ink)]">
                Problem type
                <select
                  id={`report-type-${datasetId}`}
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as any)}
                  className="mt-1 w-full min-h-[44px] rounded-lg border border-[var(--color-pin)]/30 px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                >
                  <option value="wrong_location">Wrong location / misplaced data</option>
                  <option value="corrupt_file">Corrupt or unreadable file</option>
                  <option value="outdated_data">Outdated / superseded data</option>
                  <option value="other">Other issue</option>
                </select>
              </label>
              <label htmlFor={`report-desc-${datasetId}`} className="block text-xs font-semibold text-[var(--color-ink)]">
                Description
                <textarea
                  id={`report-desc-${datasetId}`}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  minLength={10}
                  className="mt-1 min-h-24 w-full rounded-lg border border-[var(--color-pin)]/30 px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
                  placeholder="Describe the problem in detail..."
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className={buttonGhost}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !description.trim()}
                  className={buttonPrimary}
                >
                  {isSubmitting ? "Submitting..." : "Submit report"}
                </button>
              </div>
            </form>
            {success && <p className="mt-3 text-center text-sm text-[var(--color-pin)]">Report submitted. Thank you!</p>}
          </div>
        </div>
      )}
    </div>
  );
}