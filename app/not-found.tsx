"use client";

import Link from "next/link";
import { Card, Button, EmptyState, SkeletonText } from "@/components/ui";
import { useEffect, useState } from "react";

export default function NotFound() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--color-cream)] text-[var(--color-ink)] p-8">
        <SkeletonText lines={3} className="max-w-sm" />
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--color-cream)] text-[var(--color-ink)] p-8">
      <Card className="w-full max-w-md text-center">
        <div className="mb-6 flex items-center justify-center w-16 h-16 rounded-full bg-[var(--color-muted)]/50 text-[var(--color-ink)]/40">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Page not found</p>
        <h2 className="text-lg sm:text-xl font-bold text-[var(--color-ink)] mb-3">404 — The page you're looking for doesn't exist</h2>

        <p className="text-sm sm:text-base text-[var(--color-ink)]/70 max-w-md mx-auto mb-6">
          This page may have been moved, removed, or never existed. Check the URL or return to the dashboard.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md mx-auto" role="group" aria-label="Actions">
          <Button variant="primary" size="md" asChild href="/dashboard" className="w-full sm:w-auto">
            Go to dashboard
          </Button>
          <Button variant="outline" size="md" asChild href="/" className="w-full sm:w-auto">
            Back to home
          </Button>
        </div>
      </Card>
    </main>
  );
}
