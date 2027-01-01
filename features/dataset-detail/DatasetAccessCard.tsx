"use client";

import { useState } from "react";
import { supabase } from "@/app/lib/supabase";
import DatasetFormatPicker from "@/features/datasets/DatasetFormatPicker";
import { buildDatasetBibTeX, buildDatasetCitation } from "@/features/dashboard/datasetCitation";
import { useDatasetPaymentRecovery } from "@/features/payments/useDatasetPaymentRecovery";
import type { AccessRequest, DatasetDetail, PaymentSnapshot } from "./types";

type PayStage = "idle" | "entering" | "sending";

type DatasetAccessCardProps = {
  dataset: DatasetDetail;
  userId: string;
  userAccountCategory: string | null;
  organization: string;
  request: AccessRequest | undefined;
  payment: PaymentSnapshot | null | undefined;
  hasActiveGrant: boolean;
  hasActiveSubscription: boolean;
  bookmarked: boolean;
  bookmarkLoading: boolean;
  onBookmarkChange: (datasetId: string, bookmarked: boolean) => void;
  onRequestCreated: (request: AccessRequest) => void;
};

const primaryButton =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
const secondaryButton =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-xs font-semibold text-[var(--color-ink)] transition-colors duration-200 hover:bg-[var(--color-ink)]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none";
const fieldClass =
  "mt-1 min-h-[44px] w-full rounded-lg border border-[var(--color-pin)]/30 px-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20";

const KENYAN_PHONE_REGEX = /^254[71]\d{8}$/;

function normalizeKenyanPhone(phone: string): string {
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) cleaned = "254" + cleaned.slice(1);
  if (cleaned.startsWith("7") || cleaned.startsWith("1")) cleaned = "254" + cleaned;
  if (!cleaned.startsWith("254")) cleaned = "254" + cleaned;
  return cleaned;
}

export default function DatasetAccessCard({
  dataset,
  userId,
  userAccountCategory,
  organization: initialOrganization,
  request,
  payment,
  hasActiveGrant: hasActiveGrantProp,
  hasActiveSubscription: hasActiveSubscriptionProp,
  bookmarked,
  bookmarkLoading,
  onBookmarkChange,
  onRequestCreated,
}: DatasetAccessCardProps) {
  const isOwner = dataset.owner_id === userId;
  const isStudentOrResearcher = userAccountCategory === "student" || userAccountCategory === "researcher";

  const [grantedLocally, setGrantedLocally] = useState(false);
  const hasActiveGrant = grantedLocally || hasActiveGrantProp;
  const [payStage, setPayStage] = useState<PayStage>("idle");
  const [payPhone, setPayPhone] = useState("");
  const [payError, setPayError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [subscriptionCovered, setSubscriptionCovered] = useState(false);
  const [subscriptionPendingApproval, setSubscriptionPendingApproval] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [citationMessage, setCitationMessage] = useState("");
  const [bookmarkSaving, setBookmarkSaving] = useState(false);

  const [requesting, setRequesting] = useState(false);
  const [organization, setOrganization] = useState(initialOrganization);
  const [requestFormat, setRequestFormat] = useState(dataset.format);
  const [purpose, setPurpose] = useState("");
  const [licenceAccepted, setLicenceAccepted] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const paymentRecovery = useDatasetPaymentRecovery(dataset.id, userId, payment, () => setGrantedLocally(true));
  const hasActiveSubscription = hasActiveSubscriptionProp || subscriptionCovered;

  const handleSubscriptionCheckout = async () => {
    if (!supabase || !userId || userAccountCategory !== "organization") {
      setPayError("An active Organization/NGO account is required to subscribe.");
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
      const response = await fetch("/api/payments/subscription", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ datasetId: dataset.id, phoneNumber: phone }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409 && typeof body.paymentId === "string") {
          setPayStage("idle");
          paymentRecovery.beginRecovery(body.paymentId);
          return;
        }
        if (response.status >= 500) {
          setPayStage("idle");
          void paymentRecovery.checkLatestPayment();
          return;
        }
        setPayStage("entering");
        setPayError(typeof body.error === "string" ? body.error : "Subscription checkout failed.");
        return;
      }

      setPayStage("idle");
      if (body.covered === true) {
        if (body.pendingOwnerApproval) {
          setSubscriptionPendingApproval(true);
          setStatusMessage("Your organization subscription covers this dataset. It is awaiting owner approval.");
        } else {
          setGrantedLocally(true);
          setSubscriptionCovered(true);
          await handleAccess();
        }
        return;
      }
      if (typeof body.paymentId === "string") paymentRecovery.beginRecovery(body.paymentId);
      else void paymentRecovery.checkLatestPayment();
    } catch (error) {
      console.error("Subscription checkout request failed:", error);
      setPayStage("idle");
      void paymentRecovery.checkLatestPayment();
    }
  };

  const canAccess =
    dataset.access_level === "open" ||
    isOwner ||
    hasActiveGrant ||
    hasActiveSubscription;

  const payEligible =
    dataset.access_level === "restricted" &&
    !isOwner &&
    dataset.pricing_model === "fixed" &&
    Boolean(dataset.fixed_price_kes) &&
    !hasActiveGrant &&
    !hasActiveSubscription &&
    (!request || request.status === "denied");

  const subscriptionRequired =
    dataset.access_level === "restricted" &&
    !isOwner &&
    dataset.pricing_model === "subscription" &&
    !hasActiveSubscription &&
    !hasActiveGrant &&
    !subscriptionPendingApproval;

  const pricingLabel = (() => {
    if (dataset.access_level === "open") return "Open access";
    if (dataset.pricing_model === "fixed" && dataset.fixed_price_kes) {
      return `KSh ${dataset.fixed_price_kes.toLocaleString()}`;
    }
    if (dataset.pricing_model === "subscription") {
      return dataset.subscription_tier ? `Subscription · ${dataset.subscription_tier}` : "Subscription";
    }
    return "Restricted access";
  })();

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
        if (response.status === 409 && typeof body.paymentId === "string") {
          setPayStage("idle");
          paymentRecovery.beginRecovery(body.paymentId);
          return;
        }
        if (response.status >= 500) {
          setPayStage("idle");
          void paymentRecovery.checkLatestPayment();
          return;
        }
        setPayStage("entering");
        setPayError(typeof body.error === "string" ? body.error : "STK push failed. Please try again.");
        return;
      }
      setPayStage("idle");
      if (typeof body.paymentId === "string") paymentRecovery.beginRecovery(body.paymentId);
      else void paymentRecovery.checkLatestPayment();
    } catch {
      setPayStage("idle");
      void paymentRecovery.checkLatestPayment();
    }
  };

  const handleAccess = async () => {
    if (!supabase) return;
    setStatusMessage(`Preparing ${dataset.file_name}...`);
    const { data: { session } } = await supabase.auth.getSession();
    const response = await fetch(`/api/datasets/${dataset.id}/download`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
    });
    if (!response.ok) {
      const message = await response.text().catch(() => `Could not access ${dataset.file_name}.`);
      setStatusMessage(message);
      return;
    }
    const { downloadUrl } = await response.json();
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
    setStatusMessage(`Opened ${dataset.file_name}. Download link valid for 1 hour.`);
  };

  const handleRequestAccess = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !userId) return;
    setSubmittingRequest(true);
    setStatusMessage(dataset.approval_mode === "automatic"
      ? "Preparing automatic free access..."
      : "Sending access request...");
    if (dataset.pricing_model === "free" && dataset.approval_mode === "automatic") {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const response = await fetch(`/api/datasets/${dataset.id}/free-access`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
          },
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Could not create free access.");
        setGrantedLocally(true);
        setStatusMessage("Free access granted.");
        setRequesting(false);
        setSubmittingRequest(false);
        await handleAccess();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not create free access.";
        setStatusMessage(message);
        setSubmittingRequest(false);
      }
      return;
    }

    const { data, error } = await supabase
      .from("dataset_access_requests")
      .insert({
        dataset_id: dataset.id,
        requester_id: userId,
        requester_organization: organization.trim(),
        requested_format: requestFormat,
        intended_use: purpose.trim(),
      })
      .select("id, dataset_id, status, requested_format")
      .single();
    setSubmittingRequest(false);
    if (error) {
      setStatusMessage(`Request failed: ${error.message}`);
      return;
    }
    onRequestCreated(data as AccessRequest);
    setStatusMessage(`Access request sent to ${dataset.owner_organization}.`);
    setRequesting(false);
    setPurpose("");
    setLicenceAccepted(false);
  };

  const handleBookmarkToggle = async () => {
    if (!supabase || !userId) {
      setBookmarkMessage("Sign in to save datasets.");
      return;
    }
    const nextBookmarked = !bookmarked;
    setBookmarkSaving(true);
    setBookmarkMessage("");
    try {
      const result = nextBookmarked
        ? await supabase.from("dataset_bookmarks").insert({ user_id: userId, dataset_id: dataset.id })
        : await supabase.from("dataset_bookmarks").delete().eq("user_id", userId).eq("dataset_id", dataset.id);
      if (result.error) throw new Error(result.error.message);
      onBookmarkChange(dataset.id, nextBookmarked);
      setBookmarkMessage(nextBookmarked ? "Dataset saved." : "Bookmark removed.");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unknown error.";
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
      setCitationMessage(`Could not copy ${label.toLowerCase()}: ${message}`);
    }
  };

  const shareDataset = async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: dataset.title, url });
        return;
      } catch {
        // fall through to clipboard copy
      }
    }
    await copyCitation(url, "Link");
  };

  const openRequestForm = () => {
    setRequestFormat(dataset.format);
    setPurpose("");
    setLicenceAccepted(false);
    setRequesting(true);
  };

  const licenceRequired = Boolean(dataset.licence);

  return (
    <div className="rounded-2xl border border-[var(--color-ink)]/15 bg-[var(--color-surface)] p-5 shadow-[0_18px_40px_-28px_rgba(13,60,37,0.45)]">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--color-pin)]">Access</span>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${
            dataset.access_level === "open"
              ? "border-[var(--color-mint)]/50 bg-[var(--color-mint)]/15 text-[var(--color-pin)]"
              : "border-[var(--color-ink)]/25 bg-[var(--color-ink)]/5 text-[var(--color-ink)]"
          }`}
        >
          {dataset.access_level}
        </span>
      </div>

      <p
        className="mt-3 text-2xl font-semibold text-[var(--color-ink)]"
        style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
      >
        {pricingLabel}
      </p>

      <div className="mt-4">
        {canAccess && (
          <div className="flex flex-col gap-2">
            {hasActiveSubscription && (
              <span className="text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
                Included with subscription
              </span>
            )}
            <button type="button" onClick={() => void handleAccess()} className={primaryButton}>
              Access / Download
            </button>
          </div>
        )}

        {!canAccess && request?.status === "pending" && (
          <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
            Request pending
          </span>
        )}

        {subscriptionPendingApproval && (
          <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" role="status">
            Your subscription covers this dataset; owner approval is pending.
          </span>
        )}

        {!canAccess && request?.status !== "pending" && subscriptionRequired && (
          <div className="flex flex-col gap-2">
            {(paymentRecovery.state === "checking" || paymentRecovery.state === "confirming") && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
                {paymentRecovery.state === "checking" ? "Checking for an existing payment…" : "Confirming subscription payment"}
              </span>
            )}
            {paymentRecovery.state === "awaitingApproval" && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" role="status">
                {paymentRecovery.message}
              </span>
            )}
            {paymentRecovery.state === "needsReview" && (
              <div className="space-y-1 text-xs text-[var(--color-danger)]" role="alert">
                <p>{paymentRecovery.message}</p>
                <p>Support reference: {paymentRecovery.supportReference}</p>
              </div>
            )}
            {paymentRecovery.state === "failed" && (
              <>
                <span className="text-xs text-[var(--color-danger)]" role="alert">{paymentRecovery.message}</span>
                <button type="button" onClick={() => { paymentRecovery.resetRecovery(); setPayStage("entering"); setPayError(""); }} className={secondaryButton}>
                  Try subscription payment again
                </button>
              </>
            )}
            {userAccountCategory !== "organization" && (
              <span className="text-xs text-[var(--color-ink)]">
                Only active Organization/NGO accounts can subscribe to datasets.
              </span>
            )}
            {paymentRecovery.state === "idle" && userAccountCategory === "organization" && payStage === "idle" && (
              <button type="button" onClick={() => { setPayPhone(""); setPayError(""); setPayStage("entering"); }} className={primaryButton}>
                Subscribe / Renew / Upgrade
              </button>
            )}
            {paymentRecovery.state === "idle" && userAccountCategory === "organization" && payStage === "entering" && (
              <>
                <label htmlFor={`subscription-phone-${dataset.id}`} className="text-xs font-semibold text-[var(--color-ink)]">
                  Organization M-Pesa phone number
                </label>
                <input
                  id={`subscription-phone-${dataset.id}`}
                  type="tel"
                  value={payPhone}
                  onChange={(event) => setPayPhone(event.target.value)}
                  placeholder="2547XXXXXXXX"
                  maxLength={13}
                  className={fieldClass}
                />
                <button
                  type="button"
                  disabled={!KENYAN_PHONE_REGEX.test(normalizeKenyanPhone(payPhone))}
                  onClick={() => void handleSubscriptionCheckout()}
                  className={primaryButton}
                >
                  Pay subscription with M-Pesa
                </button>
                {payError && <p className="text-xs text-[var(--color-danger)]" role="alert">{payError}</p>}
              </>
            )}
            {payStage === "sending" && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
                Starting subscription checkout…
              </span>
            )}
          </div>
        )}

        {!canAccess && request?.status !== "pending" && !subscriptionRequired && payEligible && (
          <div className="flex flex-col gap-2">
            {(paymentRecovery.state === "checking" || paymentRecovery.state === "confirming") && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
                {paymentRecovery.state === "checking" ? "Checking for an existing payment…" : "Confirming payment"}
              </span>
            )}
            {paymentRecovery.state === "awaitingApproval" && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" role="status">
                {paymentRecovery.message}
              </span>
            )}
            {paymentRecovery.state === "needsReview" && (
              <div className="space-y-1 text-xs text-[var(--color-danger)]" role="alert">
                <p>{paymentRecovery.message}</p>
                <p>Support reference: {paymentRecovery.supportReference}</p>
              </div>
            )}
            {paymentRecovery.state === "failed" && (
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[var(--color-danger)]" role="alert">{paymentRecovery.message}</span>
                <button
                  type="button"
                  onClick={() => {
                    paymentRecovery.resetRecovery();
                    setPayError("");
                    setPayStage("entering");
                  }}
                  className={secondaryButton}
                >
                  Pay again
                </button>
              </div>
            )}
            {paymentRecovery.state === "idle" && payStage === "idle" && (
              <button
                type="button"
                onClick={() => {
                  setPayPhone("");
                  setPayError("");
                  setPayStage("entering");
                }}
                className={primaryButton}
              >
                Pay with M-Pesa
              </button>
            )}
            {paymentRecovery.state === "idle" && payStage === "entering" && (
              <div className="flex flex-col gap-2">
                <label htmlFor={`mpesa-phone-${dataset.id}`} className="text-xs font-semibold text-[var(--color-ink)]">
                  M-Pesa phone number
                </label>
                <input
                  id={`mpesa-phone-${dataset.id}`}
                  type="tel"
                  value={payPhone}
                  onChange={(event) => setPayPhone(event.target.value)}
                  placeholder="2547XXXXXXXX"
                  maxLength={13}
                  className={fieldClass}
                />
                <button
                  type="button"
                  disabled={!KENYAN_PHONE_REGEX.test(normalizeKenyanPhone(payPhone))}
                  onClick={() => void handlePay()}
                  className={primaryButton}
                >
                  Pay with M-Pesa
                </button>
                {payError && <p className="text-xs text-[var(--color-danger)]" role="alert">{payError}</p>}
              </div>
            )}
            {payStage === "sending" && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
                Sending payment request…
              </span>
            )}
          </div>
        )}

        {!canAccess && request?.status !== "pending" && !subscriptionRequired && !payEligible && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={openRequestForm}
              className={primaryButton}
            >
              {request?.status === "denied" ? "Request again" : "Request access"}
            </button>
            {isStudentOrResearcher && dataset.access_level === "restricted" && (
              <a
                href={`/messages?thread=provider-${dataset.owner_id}&dataset=${dataset.id}`}
                className={secondaryButton}
              >
                Ask the provider
              </a>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--color-pin)]/20 pt-4">
        <button
          type="button"
          onClick={() => void handleBookmarkToggle()}
          disabled={bookmarkSaving || bookmarkLoading}
          aria-pressed={bookmarked}
          className={secondaryButton}
        >
          {bookmarkSaving ? "Saving…" : bookmarked ? "Saved" : "Save dataset"}
        </button>
        <button type="button" onClick={() => void copyCitation(buildDatasetCitation(dataset), "Citation")} className={secondaryButton}>
          Copy citation
        </button>
        <button type="button" onClick={() => void copyCitation(buildDatasetBibTeX(dataset), "BibTeX")} className={secondaryButton}>
          Copy BibTeX
        </button>
        <button type="button" onClick={() => void shareDataset()} className={secondaryButton}>
          Share
        </button>
      </div>

      {(bookmarkMessage || citationMessage || statusMessage) && (
        <div className="mt-3 space-y-1 text-xs text-[var(--color-ink)]" aria-live="polite">
          {statusMessage && <p>{statusMessage}</p>}
          {bookmarkMessage && <p>{bookmarkMessage}</p>}
          {citationMessage && <p>{citationMessage}</p>}
        </div>
      )}

      {requesting && (
        <form onSubmit={handleRequestAccess} className="mt-4 grid gap-3 border-t border-[var(--color-pin)]/20 pt-4">
          <p className="text-xs text-[var(--color-ink)]">
            Requesting access from <strong>{dataset.owner_organization}</strong> for <strong>{dataset.title}</strong> ({dataset.format}).
          </p>
          {dataset.licence && (
            <fieldset className="space-y-2 rounded-lg border border-[var(--color-pin)]/20 p-3">
              <legend className="text-xs font-semibold text-[var(--color-ink)]">Licence terms · must accept to proceed</legend>
              <p className="text-xs text-[var(--color-ink)]">
                <strong>{dataset.licence}</strong>
                {dataset.custom_licence_terms && ` · ${dataset.custom_licence_terms}`}
              </p>
              <label className="flex items-center gap-2 text-xs text-[var(--color-ink)]">
                <input
                  type="checkbox"
                  required
                  checked={licenceAccepted}
                  onChange={(event) => setLicenceAccepted(event.target.checked)}
                  className="h-4 w-4 rounded border-[var(--color-pin)]/30"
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
              onChange={(event) => setOrganization(event.target.value)}
              className={fieldClass}
              placeholder="Your organization or institution"
            />
          </label>
          <DatasetFormatPicker
            id={`format-${dataset.id}`}
            label="Format compatibility"
            required
            value={requestFormat}
            onChange={setRequestFormat}
            placeholder="Choose a format"
          />
          <label htmlFor={`purpose-${dataset.id}`} className="text-xs font-semibold text-[var(--color-ink)]">
            Intended use
            <textarea
              id={`purpose-${dataset.id}`}
              required
              minLength={5}
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
              className="mt-1 min-h-20 w-full rounded-lg border border-[var(--color-pin)]/30 p-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/50 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              placeholder="Explain how you intend to use this dataset."
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submittingRequest || (licenceRequired && !licenceAccepted)}
              className={primaryButton}
            >
              {submittingRequest ? "Sending…" : "Send access request"}
            </button>
            <button type="button" onClick={() => setRequesting(false)} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
