"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import type { PaymentSnapshot } from "@/features/dataset-detail/types";

export type PaymentRecoveryState =
  | "checking"
  | "idle"
  | "confirming"
  | "awaitingApproval"
  | "success"
  | "failed"
  | "needsReview";

type RecoveryResponse = {
  status?: string;
  pendingOwnerApproval?: boolean;
  resultDesc?: string | null;
  supportReference?: string;
  ownerDenied?: boolean;
  refundStatus?: string;
};

const INITIAL_RETRY_DELAY = 5000;
const MAX_RETRY_DELAY = 30000;

export function useDatasetPaymentRecovery(
  datasetId: string,
  userId: string,
  initialPayment?: PaymentSnapshot | null,
  onAccessRecovered?: () => void,
) {
  const [state, setState] = useState<PaymentRecoveryState>(initialPayment === undefined ? "checking" : "idle");
  const [message, setMessage] = useState("");
  const [supportReference, setSupportReference] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runId = useRef(0);
  const onAccessRecoveredRef = useRef(onAccessRecovered);
  const pollPaymentRef = useRef<(paymentId: string, retryDelay: number, currentRun: number) => Promise<void>>(async () => {});
  const checkLatestPaymentRef = useRef<() => Promise<void>>(async () => {});

  const stopTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const schedulePoll = useCallback((paymentId: string, delay: number, currentRun: number) => {
    stopTimer();
    timer.current = setTimeout(() => {
      void pollPaymentRef.current(paymentId, delay, currentRun);
    }, delay);
  }, [stopTimer]);

  const pollPayment = useCallback(async (paymentId: string, retryDelay: number, currentRun: number): Promise<void> => {
    if (currentRun !== runId.current) return;
    try {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data: { session } } = await supabase.auth.getSession();
      const response = await fetch("/api/payments/stk-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ paymentId }),
      });
      if (!response.ok) {
        throw new Error(`Payment status request returned ${response.status}.`);
      }

      const result = await response.json() as RecoveryResponse;
      if (currentRun !== runId.current) return;
      if (result.status === "refunded") {
        stopTimer();
        setState("needsReview");
        setSupportReference(`PAY-${paymentId.slice(-8).toUpperCase()}`);
        setMessage("A refund has been issued for this payment. Contact support if you still need help.");
        return;
      }
      if (result.status === "needs_review" && result.ownerDenied) {
        stopTimer();
        setState("needsReview");
        setSupportReference(result.supportReference ?? paymentId);
        setMessage(result.refundStatus === "approved"
          ? "The dataset owner denied access. Your refund is approved and awaiting payment."
          : result.refundStatus === "rejected"
            ? "The dataset owner denied access. The refund review was rejected. Contact support for assistance."
            : "The dataset owner denied access. Your completed payment is under refund review. Contact support before trying again.");
        return;
      }
      if (result.status === "completed") {
        stopTimer();
        if (result.pendingOwnerApproval) {
          setState("awaitingApproval");
          setMessage("Payment confirmed — awaiting owner approval.");
        } else {
          setState("success");
          setMessage("");
          onAccessRecoveredRef.current?.();
        }
        return;
      }
      if (result.status === "failed") {
        stopTimer();
        setState("failed");
        setMessage(result.resultDesc || "M-Pesa did not complete this payment. You can try again.");
        return;
      }
      if (result.status === "needs_review") {
        stopTimer();
        setState("needsReview");
        setSupportReference(result.supportReference ?? paymentId);
        setMessage(result.ownerDenied
          ? "The dataset owner denied access. Your completed payment is under refund review. Contact support before trying again."
          : "We could not confirm this payment. Contact support before trying again.");
        return;
      }

      setState("confirming");
      setMessage("Confirming payment with M-Pesa — retrying.");
      schedulePoll(paymentId, Math.min(Math.round(retryDelay * 1.5), MAX_RETRY_DELAY), currentRun);
    } catch (error) {
      if (currentRun !== runId.current) return;
      console.error("Payment recovery request failed:", error);
      setState("confirming");
      setMessage("Confirming payment with M-Pesa — retrying.");
      schedulePoll(paymentId, Math.min(Math.round(retryDelay * 1.5), MAX_RETRY_DELAY), currentRun);
    }
  }, [schedulePoll, stopTimer]);

  const beginRecovery = useCallback((paymentId: string) => {
    runId.current += 1;
    stopTimer();
    setState("confirming");
    setMessage("Confirming payment with M-Pesa.");
    setSupportReference("");
    void pollPayment(paymentId, INITIAL_RETRY_DELAY, runId.current);
  }, [pollPayment, stopTimer]);

  const applyPaymentSnapshot = useCallback((payment: PaymentSnapshot, currentRun: number) => {
    setSupportReference("");
    if (payment.status === "refunded" || payment.refund_status === "paid") {
      setState("needsReview");
      setSupportReference(`PAY-${payment.id.slice(-8).toUpperCase()}`);
      setMessage("A refund has been issued for this payment. Contact support if you still need help.");
    } else if (payment.refund_status === "review_pending" || payment.refund_status === "approved" || payment.refund_status === "rejected") {
      setState("needsReview");
      setSupportReference(`PAY-${payment.id.slice(-8).toUpperCase()}`);
      setMessage(payment.refund_status === "approved"
        ? "The dataset owner denied access. Your refund is approved and awaiting payment."
        : payment.refund_status === "rejected"
          ? "The dataset owner denied access. The refund review was rejected. Contact support for assistance."
          : "The dataset owner denied access. Your completed payment is under refund review. Contact support before trying again.");
    } else if (payment.status === "pending" || payment.status === "completed") {
      setState("confirming");
      setMessage("Confirming payment with M-Pesa.");
      void pollPayment(payment.id, INITIAL_RETRY_DELAY, currentRun);
    } else if (payment.status === "failed" || payment.status === "timeout") {
      setState("failed");
      setMessage(payment.mpesa_result_desc || "M-Pesa did not complete this payment. You can try again.");
    } else if (payment.status === "flagged") {
      setState("needsReview");
      setSupportReference(`PAY-${payment.id.slice(-8).toUpperCase()}`);
      const ownerDenied = payment.metadata?.owner_denied_refund_review === true;
      setMessage(ownerDenied
        ? "The dataset owner denied access. Your completed payment is under refund review. Contact support before trying again."
        : "We could not confirm this payment. Contact support before trying again.");
    } else {
      setState("idle");
      setMessage("");
    }
  }, [pollPayment]);

  const checkLatestPayment = useCallback(async () => {
    runId.current += 1;
    const currentRun = runId.current;
    stopTimer();
    if (!supabase || !userId || !datasetId) {
      setState("checking");
      return;
    }
    setState("checking");
    try {
      const { data: payment, error } = await supabase
        .from("payments")
        .select("id, status, amount_kes, mpesa_checkout_request_id, mpesa_receipt_number, mpesa_result_code, mpesa_result_desc, created_at, refund_status, metadata")
        .eq("dataset_id", datasetId)
        .eq("payer_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (currentRun !== runId.current) return;
      if (!payment) {
        setState("idle");
        setMessage("");
        return;
      }
      applyPaymentSnapshot(payment as PaymentSnapshot, currentRun);
    } catch (error) {
      if (currentRun !== runId.current) return;
      console.error("Could not load latest dataset payment:", error);
      setState("checking");
      setMessage("Checking for an existing payment — retrying.");
      stopTimer();
      timer.current = setTimeout(() => void checkLatestPaymentRef.current(), INITIAL_RETRY_DELAY);
    }
  }, [applyPaymentSnapshot, datasetId, stopTimer, userId]);

  const resetRecovery = useCallback(() => {
    runId.current += 1;
    stopTimer();
    setState("idle");
    setMessage("");
    setSupportReference("");
  }, [stopTimer]);

  useEffect(() => {
    onAccessRecoveredRef.current = onAccessRecovered;
    pollPaymentRef.current = pollPayment;
    checkLatestPaymentRef.current = checkLatestPayment;
  }, [checkLatestPayment, onAccessRecovered, pollPayment]);

  useEffect(() => {
    stopTimer();
    if (!userId || !datasetId) return;
    if (initialPayment !== undefined) {
      runId.current += 1;
      const currentRun = runId.current;
      if (initialPayment) applyPaymentSnapshot(initialPayment, currentRun);
      else {
        setState("idle");
        setMessage("");
      }
      return () => {
        if (runId.current === currentRun) runId.current += 1;
        stopTimer();
      };
    }
    void checkLatestPayment();
    return () => {
      runId.current += 1;
      stopTimer();
    };
  }, [applyPaymentSnapshot, checkLatestPayment, datasetId, initialPayment, stopTimer, userId]);

  useEffect(() => () => stopTimer(), [stopTimer]);

  const readyState = userId && datasetId ? state : "checking";
  return {
    state: readyState,
    message: userId && datasetId ? message : "Checking for an existing payment.",
    supportReference,
    beginRecovery,
    checkLatestPayment,
    resetRecovery,
  };
}
