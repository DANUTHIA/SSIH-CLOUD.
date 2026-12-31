"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import DatasetFormatPicker from "@/features/datasets/DatasetFormatPicker";
import { buildDatasetBibTeX, buildDatasetCitation } from "@/features/dashboard/datasetCitation";
import type { AccessRequest, DatasetDetail } from "./types";

type PayStage = "idle" | "entering" | "sending" | "awaitingPin" | "success" | "failed";

type DatasetAccessCardProps = {
  dataset: DatasetDetail;
  userId: string;
  userAccountCategory: string | null;
  organization: string;
  request: AccessRequest | undefined;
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
  const hasActiveSubscription = hasActiveSubscriptionProp;
  const [payStage, setPayStage] = useState<PayStage>("idle");
  const [payPhone, setPayPhone] = useState("");
  const [payError, setPayError] = useState("");
  const payPollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [citationMessage, setCitationMessage] = useState("");
  const [bookmarkSaving, setBookmarkSaving] = useState(false);

  const [requesting, setRequesting] = useState(false);
  const [organization, setOrganization] = useState(initialOrganization);
  const [requestFormat, setRequestFormat] = useState(dataset.format);
  const [purpose, setPurpose] = useState("");
  const [licenceAccepted, setLicenceAccepted] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  useEffect(() => {
    return () => {
      if (payPollTimer.current !== null) {
        clearTimeout(payPollTimer.current);
        payPollTimer.current = null;
      }
    };
  }, []);

  const canAccess =
    dataset.access_level === "open" ||
    request?.status === "approved" ||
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
    !hasActiveGrant;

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
          setGrantedLocally(true);
          return;
        }
        if (paymentId) {
          const { data: paymentData } = await supabase
            .from("payments")
            .select("status, mpesa_result_code, mpesa_result_desc, mpesa_checkout_request_id")
            .eq("id", paymentId)
            .eq("payer_id", userId)
            .maybeSingle();
          const payment = paymentData as { status: string; mpesa_result_code: string | null; mpesa_result_desc: string | null; mpesa_checkout_request_id: string | null } | undefined;
          if (payment) {
            if (payment.status === "completed") {
              if (grant && grant.pending_owner_approval === false) {
                stopPaymentPolling();
                setPayStage("success");
                setGrantedLocally(true);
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
              // Missed-callback recovery: query Daraja STK status via server,
              // verify amount/phone/dataset, then idempotently complete payment + grant.
              if (payment.status === "pending" && payment.mpesa_checkout_request_id) {
                const { data: { session } } = await supabase.auth.getSession();
                const statusResp = await fetch("/api/payments/stk-status", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
                  },
                  body: JSON.stringify({ checkoutRequestId: payment.mpesa_checkout_request_id }),
                });
                const statusBody = await statusResp.json().catch(() => ({}));
                if (statusResp.ok && statusBody.status === "completed") {
                  if (statusBody.pendingOwnerApproval) {
                    setStatusMessage("Payment confirmed — awaiting owner approval");
                  } else {
                    stopPaymentPolling();
                    setPayStage("success");
                    setGrantedLocally(true);
                    return;
                  }
                }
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
    setStatusMessage("Sending access request...");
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

        {!canAccess && request?.status !== "pending" && subscriptionRequired && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[var(--color-danger)]" role="alert">Subscription required</span>
            <span className="text-xs text-[var(--color-ink)]">
              Your organization needs an active subscription to access this dataset.
            </span>
          </div>
        )}

        {!canAccess && request?.status !== "pending" && !subscriptionRequired && payEligible && (
          <div className="flex flex-col gap-2">
            {payStage === "idle" && (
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
            {payStage === "entering" && (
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
                Sending…
              </span>
            )}
            {payStage === "awaitingPin" && (
              <span className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 text-xs font-semibold text-[var(--color-pin)]" aria-live="polite">
                Check your phone for PIN prompt
              </span>
            )}
            {payStage === "success" && (
              <button type="button" onClick={() => void handleAccess()} className={primaryButton}>
                Access / Download
              </button>
            )}
            {payStage === "failed" && (
              <div className="flex flex-col gap-2">
                <span className="text-xs text-[var(--color-danger)]" role="alert">
                  {payError || "Payment failed or was cancelled."}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPayError("");
                    setPayStage("entering");
                  }}
                  className={secondaryButton}
                >
                  Pay again
                </button>
              </div>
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
