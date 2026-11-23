import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-[#dbe3eb] bg-[#f8fafc] text-[#526174]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#006194]">Sovereign Spatial</span>
          <span className="text-xs text-[#64748b]">© 2026 All rights reserved.</span>
        </div>

        <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          <Link href="/privacy-policy" className="transition-colors hover:text-[#006194]">
            Privacy Policy
          </Link>
          <Link href="/terms-and-conditions" className="transition-colors hover:text-[#006194]">
            Terms & Conditions
          </Link>
          <Link href="/login" className="transition-colors hover:text-[#006194]">
            Login
          </Link>
        </nav>
      </div>
    </footer>
  );
}
