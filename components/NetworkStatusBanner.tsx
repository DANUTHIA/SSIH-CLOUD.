"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";

export default function NetworkStatusBanner() {
  const { addToast } = useToast();
  const [isOffline, setIsOffline] = useState(false);
  const wasOfflineRef = useRef(false);
  const addToastRef = useRef(addToast);

  useEffect(() => {
    addToastRef.current = addToast;
  }, [addToast]);

  useEffect(() => {
    const goOffline = () => {
      wasOfflineRef.current = true;
      setIsOffline(true);
    };

    const goOnline = () => {
      setIsOffline(false);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        addToastRef.current({
          title: "Back online",
          description: "Your connection has been restored.",
          variant: "success",
        });
      }
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      goOffline();
    }

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="network-status-banner"
      className="fixed inset-x-0 top-0 z-[var(--z-toast)] flex items-center justify-center gap-2 border-b border-[var(--color-warning)]/60 bg-[var(--color-warning-bg)] px-4 py-2 text-sm font-semibold text-[var(--color-ink)]"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4 text-[var(--color-warning)]"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M2 2l20 20" strokeLinecap="round" />
        <path d="M8.5 16.5a5 5 0 0 1 7 0" strokeLinecap="round" />
        <path d="M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-4-2.6" strokeLinecap="round" />
        <path d="M2 8.8a15 15 0 0 1 5-3.2M22 8.8a15 15 0 0 0-9.6-4" strokeLinecap="round" />
        <circle cx="12" cy="20" r="0.5" fill="currentColor" />
      </svg>
      <p>You are offline. Some features may be unavailable until the connection returns.</p>
    </div>
  );
}