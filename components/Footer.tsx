import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-cream)] text-[var(--color-ink)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-pin)]">Sovereign Spatial</span>
          <span className="text-xs text-[var(--color-ink)]/60">© 2026 All rights reserved.</span>
        </div>

        <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          <Link href="/terms-and-conditions" className="inline-flex items-center min-h-[44px] px-1 transition-colors hover:text-[var(--color-pin)]">
            Terms
          </Link>
          <Link href="/privacy-policy" className="inline-flex items-center min-h-[44px] px-1 transition-colors hover:text-[var(--color-pin)]">
            Privacy
          </Link>
          <Link href="/terms-and-conditions#disclaimer" className="inline-flex items-center min-h-[44px] px-1 transition-colors hover:text-[var(--color-pin)]">
            Disclaimer
          </Link>
        </nav>
      </div>
    </footer>
  );
}
