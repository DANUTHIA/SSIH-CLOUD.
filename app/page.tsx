"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthHashBanner from "./auth-hash-banner";

const portalOptions = [
  {
    id: "professional",
    title: "Professionals & organisations",
    description:
      "For public institutions, approved organisations, and licensed practitioners requesting workspace access.",
    label: "Institutional access",
    href: "/login?portal=professional",
  },
  {
    id: "student",
    title: "Students",
    description:
      "For academic exploration. Publishing and administrative privileges remain restricted to approved accounts.",
    label: "Academic access",
    href: "/login?portal=student",
  },
];

const capabilities = [
  {
    number: "01",
    title: "Discover spatial data",
    description:
      "Explore records by place, theme, year, and source organization, with metadata that helps explain what each dataset contains.",
    href: "/map",
    link: "Explore the map",
    illustration: "discover",
  },
  {
    number: "02",
    title: "Coordinate data access",
    description:
      "Give data stewards and requesters a clearer path to review, approve, and share information responsibly.",
    href: "/login",
    link: "See access routes",
    illustration: "connect",
  },
  {
    number: "03",
    title: "Digitize map records",
    description:
      "Bring raster maps into a digital workflow and make important spatial knowledge easier to work with.",
    href: "/digitizer",
    link: "Open digitizing tools",
    illustration: "digitize",
  },
];

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path d="M4.25 10h11.5m-4.5-4.5 4.5 4.5-4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function C2Mark({ className = "h-10 w-10" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      role="img"
      aria-label="SSIH logo"
    >
      <rect width="100" height="100" rx="20" fill="#0D3C25" />
      <path
        d="M25 50 C30 35, 45 35, 50 50 C55 65, 70 65, 75 50"
        stroke="#62F8B3"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="30" cy="42" r="5" fill="#62F8B3" />
      <circle cx="50" cy="50" r="5" fill="#62F8B3" />
      <circle cx="70" cy="58" r="5" fill="#62F8B3" />
      <circle cx="40" cy="58" r="5" fill="#62F8B3" />
      <circle cx="60" cy="42" r="5" fill="#62F8B3" />
      <circle cx="50" cy="50" r="8" fill="none" stroke="#62F8B3" strokeWidth="2" />
    </svg>
  );
}

function KenyaNodeMap({ className = "w-full h-[320px] sm:h-[400px]" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 400"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Animated Kenya node network map showing data contributors lighting up and connecting"
    >
      <rect width="600" height="400" fill="#0D3C25" />
      <path d="M50 280c60-40 120-30 180-70 40-30 50-70 110-85 55-15 85 10 140-5 40-10 60-50 145-45" stroke="#62F8B3" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="6 8" />
      <path d="M40 320c55-35 110-50 165-85 35-25 45-60 95-75 55-15 75 5 125-3 45-8 55-45 135-40" stroke="#62F8B3" strokeOpacity="0.2" strokeWidth="1" />
      <path d="M80 150c35 20 65 15 95 5 30-10 55-15 85 5 35 20 60 25 95 10" stroke="#62F8B3" strokeOpacity="0.25" strokeWidth="1.2" />
      <path d="M120 350c30-25 55-40 90-40 35 0 50 25 85 15 30-8 45-35 80-30 30 5 45 25 80 10" stroke="#62F8B3" strokeOpacity="0.25" strokeWidth="1.2" />
      <path d="M280 180 292 202 279 219 292 238 284 256 299 270 295 295 309 308" stroke="#1E7A55" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M280 180 292 202 279 219 292 238 284 256 299 270 295 295 309 308" stroke="#62F8B3" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="275" cy="175" r="7" fill="#1E7A55" stroke="#F7F4EC" strokeWidth="2" />
      <circle cx="300" cy="285" r="7" fill="#1E7A55" stroke="#F7F4EC" strokeWidth="2" />
      <circle cx="315" cy="370" r="7" fill="#1E7A55" stroke="#F7F4EC" strokeWidth="2" />
      <circle cx="400" cy="220" r="4" fill="#F7F4EC" stroke="#62F8B3" strokeWidth="1.5" />
      <circle cx="180" cy="230" r="4" fill="#F7F4EC" stroke="#62F8B3" strokeWidth="1.5" />
      <circle cx="400" cy="220" r="10" stroke="#62F8B3" strokeOpacity="0.5" />
      <circle cx="180" cy="230" r="10" stroke="#62F8B3" strokeOpacity="0.5" />
      <circle cx="120" cy="320" r="5" fill="#62F8B3" />
      <circle cx="200" cy="120" r="5" fill="#62F8B3" />
      <circle cx="350" cy="80" r="5" fill="#62F8B3" />
      <circle cx="480" cy="300" r="5" fill="#62F8B3" />
      <circle cx="520" cy="150" r="5" fill="#62F8B3" />
      <circle cx="380" cy="340" r="5" fill="#62F8B3" />
      <circle cx="80" cy="200" r="5" fill="#62F8B3" />
      <circle cx="550" cy="250" r="5" fill="#62F8B3" />
    </svg>
  );
}

function MapPreview() {
  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-[#62F8B3]/30 bg-[#0D3C25] shadow-[0_35px_90px_-40px_rgba(13,60,37,0.8)]">
      <KenyaNodeMap />
      <div className="absolute inset-0 bg-gradient-to-br from-transparent via-[#62F8B3]/5 to-[#0D3C25]/20" aria-hidden="true" />
      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-[#62F8B3]/40 bg-[#0D3C25]/90 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#62F8B3] shadow-sm backdrop-blur-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-[#62F8B3]" aria-hidden="true" />
        Kenya node network
      </div>
      <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
        <div className="rounded-xl border border-[#62F8B3]/30 bg-[#0D3C25]/90 px-4 py-3 text-[#F7F4EC] shadow-lg backdrop-blur-sm">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#62F8B3]/80">One shared framework</p>
          <p className="mt-1 text-sm font-semibold">Discover · Coordinate · Use</p>
        </div>
        <span className="hidden rounded-full border border-[#62F8B3]/30 bg-[#F7F4EC]/10 px-3 py-2 text-[10px] font-semibold text-[#62F8B3] backdrop-blur sm:inline-flex">
          Live contributor map
        </span>
      </div>
    </div>
  );
}

function CapabilityIllustration({ type }: { type: string }) {
  const baseStyles = "h-32 w-full";
  if (type === "discover") {
    return (
      <svg aria-hidden="true" viewBox="0 0 240 130" fill="none" className={baseStyles}>
        <rect x="22" y="12" width="196" height="106" rx="14" fill="#0D3C25" />
        <path d="m40 74 28-29 26 10 23-25 30 18 25-8 29 29-19 31H57L40 74Z" fill="#1E7A55" />
        <path d="m43 77 29-14 19 11 24-31 31 8 21-10 30 25" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M67 98c18-11 27-9 41-18 17-11 22-27 40-28 19-1 27 15 47 8" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" strokeDasharray="4 6" />
        <circle cx="67" cy="98" r="5" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="2" />
        <circle cx="148" cy="52" r="5" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="2" />
        <rect x="141" y="79" width="57" height="22" rx="7" fill="#F7F4EC" />
        <path d="M151 86h35M151 93h24" stroke="#1E7A55" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === "connect") {
    return (
      <svg aria-hidden="true" viewBox="0 0 240 130" fill="none" className={baseStyles}>
        <rect x="22" y="12" width="196" height="106" rx="14" fill="#0D3C25" />
        <path d="M73 63h94M82 42l29 21-29 23m76-44-29 21 29 23" stroke="#1E7A55" strokeWidth="2" strokeDasharray="4 5" />
        <circle cx="66" cy="63" r="22" fill="#F7F4EC" />
        <circle cx="174" cy="63" r="22" fill="#F7F4EC" />
        <circle cx="120" cy="63" r="25" fill="#1E7A55" />
        <path d="M111 62.5 117 68l12-13" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="66" cy="58" r="6" fill="#62F8B3" />
        <path d="M55 76c2-7 7-10 11-10s9 3 11 10" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" />
        <circle cx="174" cy="58" r="6" fill="#62F8B3" />
        <path d="M163 76c2-7 7-10 11-10s9 3 11 10" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" />
        <rect x="91" y="99" width="58" height="6" rx="3" fill="#1E7A55" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 240 130" fill="none" className={baseStyles}>
      <rect x="22" y="12" width="196" height="106" rx="14" fill="#0D3C25" />
      <rect x="53" y="25" width="120" height="78" rx="8" fill="#F7F4EC" />
      <path d="m69 78 21-27 18 10 18-21 25 15 10-4" stroke="#1E7A55" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m70 85 25-8 20 8 20-19 27 3" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="115" cy="85" r="5" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="2" />
      <path d="M185 55v40m-10-10 10 10 10-10" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62 36h43" stroke="#1E7A55" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function FrameworkIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 440 250" fill="none" className="w-full">
      <path d="M86 126h268M220 57v138" stroke="#1E7A55" strokeWidth="2" strokeDasharray="5 7" />
      <circle cx="220" cy="126" r="57" fill="#0D3C25" />
      <circle cx="220" cy="126" r="39" fill="#F7F4EC" />
      <path d="M201 126h38m-19-19v38" stroke="#62F8B3" strokeWidth="3" strokeLinecap="round" />
      <rect x="19" y="91" width="112" height="70" rx="13" fill="#F7F4EC" stroke="#1E7A55" />
      <path d="M42 113h31m-31 11h49m-49 11h39" stroke="#62F8B3" strokeWidth="4" strokeLinecap="round" />
      <circle cx="43" cy="101" r="4" fill="#62F8B3" />
      <rect x="309" y="91" width="112" height="70" rx="13" fill="#F7F4EC" stroke="#1E7A55" />
      <path d="M338 121h54m-45-11h36m-36 22h36" stroke="#62F8B3" strokeWidth="4" strokeLinecap="round" />
      <path d="M350 143h30" stroke="#62F8B3" strokeWidth="4" strokeLinecap="round" />
      <circle cx="220" cy="126" r="75" stroke="#62F8B3" strokeDasharray="4 8" />
      <circle cx="86" cy="126" r="7" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="3" />
      <circle cx="354" cy="126" r="7" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="3" />
      <circle cx="220" cy="57" r="6" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="3" />
      <circle cx="220" cy="195" r="6" fill="#62F8B3" stroke="#F7F4EC" strokeWidth="3" />
    </svg>
  );
}

export default function Home() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get("code");
    if (!code) return;
    const destination = new URL("/auth/callback", window.location.origin);
    destination.search = searchParams.toString();
    router.replace(destination.toString());
  }, [searchParams, router]);

  return (
    <main className="overflow-hidden bg-[#F7F4EC] text-[#0D3C25]">
      <AuthHashBanner />
      <header className="relative z-20 border-b border-[#1E7A55]/20 bg-[#0D3C25] text-[#F7F4EC]">
        <nav aria-label="Main navigation" className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="group flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
            <C2Mark className="h-10 w-10" />
            <span>
              <span className="block whitespace-nowrap text-xs font-bold uppercase tracking-wide sm:text-sm">Sovereign Spatial</span>
              <span className="mt-0.5 hidden text-xs text-[#62F8B3]/80 sm:block">Kenya National GIS Data Mesh</span>
            </span>
          </Link>
          <div className="hidden items-center gap-7 md:flex">
            <Link href="#what-is-ssih" className="text-xs font-medium text-[#F7F4EC]/70 transition-colors hover:text-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">What is SSIH?</Link>
            <Link href="#how-it-works" className="text-xs font-medium text-[#F7F4EC]/70 transition-colors hover:text-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">How it works</Link>
            <Link href="#access" className="text-xs font-medium text-[#F7F4EC]/70 transition-colors hover:text-[#F7F4EC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Access routes</Link>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold text-[#F7F4EC] transition-colors hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Sign in</Link>
            <Link href="/signup" className="whitespace-nowrap rounded-lg bg-[#62F8B3] px-4 py-2.5 text-xs font-bold text-[#0D3C25] transition-colors hover:bg-[#62F8B3]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Join SSIH</Link>
          </div>
        </nav>
      </header>

      <section className="relative isolate bg-[#0D3C25] text-[#F7F4EC]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-10 lg:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#62F8B3]/30 bg-[#62F8B3]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[#62F8B3]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#62F8B3]" aria-hidden="true" />
              Kenya's national spatial data infrastructure
            </p>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl text-balance">
              Better decisions start with <span className="text-[#62F8B3]">connected</span> spatial data.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#F7F4EC]/80 text-pretty sm:text-lg">
              The Sovereign Spatial Intelligence Hub helps Kenya's institutions and practitioners discover trusted spatial records, coordinate access, and bring map knowledge into a shared digital workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/map" className="group inline-flex h-12 items-center gap-2 rounded-lg bg-[#62F8B3] px-5 text-sm font-bold text-[#0D3C25] shadow-lg shadow-[#0D3C25]/20 transition hover:-translate-y-0.5 hover:bg-[#62F8B3]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                Explore the map <ArrowIcon />
              </Link>
              <Link href="#how-it-works" className="inline-flex h-12 items-center rounded-lg border border-[#62F8B3]/30 bg-[#F7F4EC]/5 px-5 text-sm font-semibold text-[#F7F4EC] transition hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                How SSIH works
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-[#62F8B3]/20 pt-5 text-xs text-[#F7F4EC]/70">
              <span className="flex items-center gap-2"><span className="font-mono text-[#62F8B3]">01</span> Discover records</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[#62F8B3]">02</span> Coordinate access</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[#62F8B3]">03</span> Use data responsibly</span>
            </div>
          </div>
          <MapPreview />
        </div>
        <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#62F8B3]/40 to-transparent" />
      </section>

      <section id="what-is-ssih" className="scroll-mt-8 bg-[#F7F4EC] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1fr_0.85fr] lg:gap-20">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">More than a map catalogue</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-[#0D3C25] sm:text-4xl text-balance">
              A shared framework for finding and responsibly using spatial information.
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#0D3C25]/70 text-pretty sm:text-lg">
              SSIH brings a data-sharing application together with the common standards and workflows behind it. Clear metadata helps people understand a dataset; defined access and review steps help its source organization stay in control.
            </p>
            <Link href="#how-it-works" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#1E7A55] hover:text-[#0D3C25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
              See the framework in action <ArrowIcon />
            </Link>
          </div>
          <div className="rounded-2xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-5 sm:p-8">
            <FrameworkIllustration />
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {["Shared metadata", "Clear permissions", "Review workflows"].map((item) => (
                <p key={item} className="rounded-lg bg-[#F7F4EC] border border-[#1E7A55]/20 px-2 py-2.5 text-[10px] font-semibold leading-4 text-[#0D3C25]/80 shadow-sm sm:text-xs">{item}</p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-8 bg-[#F7F4EC] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">A practical path from data to insight</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0D3C25] sm:text-4xl text-balance">One connected workflow.</h2>
            <p className="mt-4 text-base leading-6 text-[#0D3C25]/70 text-pretty sm:text-lg">SSIH makes it easier to find the right information, understand its context, and follow the right path to use it.</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {capabilities.map((capability, index) => (
              <article key={capability.number} className="group relative overflow-hidden rounded-2xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-5 shadow-[0_12px_35px_-28px_rgba(13,60,37,0.15)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(13,60,37,0.12)] sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#1E7A55]">{capability.number}</span>
                  {index < capabilities.length - 1 && <span aria-hidden="true" className="hidden text-[#62F8B3]/60 md:block">→</span>}
                </div>
                <div className="mt-2 overflow-hidden rounded-xl bg-[#0D3C25]/5">
                  <CapabilityIllustration type={capability.illustration} />
                </div>
                <h3 className="mt-5 text-lg font-bold text-[#0D3C25] text-balance">{capability.title}</h3>
                <p className="mt-2 min-h-[72px] text-sm leading-6 text-[#0D3C25]/70 text-pretty">{capability.description}</p>
                <Link href={capability.href} className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#1E7A55] transition group-hover:gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                  {capability.link} <ArrowIcon />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F7F4EC] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-8 overflow-hidden rounded-2xl bg-[#F7F4EC] border border-[#1E7A55]/20 p-6 sm:p-10 lg:grid-cols-[0.95fr_1.05fr] lg:p-12">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Built on trusted stewardship</p>
            <h2 className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-tight text-[#0D3C25] sm:text-4xl text-balance">Shared access. Clear responsibility.</h2>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#0D3C25]/70 text-pretty sm:text-lg">
              Every dataset has context and a source. Access to sensitive information, publishing, and administration follows verification, assigned permissions, and review—not simply account creation.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Source attribution", "Role-aware access", "Review before publishing"].map((item) => (
                <span key={item} className="rounded-full border border-[#1E7A55]/30 bg-[#F7F4EC] px-3 py-2 text-[10px] font-semibold text-[#0D3C25]/80 sm:text-xs">{item}</span>
              ))}
            </div>
          </div>
          <div className="relative flex min-h-56 items-center justify-center rounded-2xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-4">
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#1E7A55]/30 sm:h-52 sm:w-52" />
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#62F8B3]/40 sm:h-36 sm:w-36" />
            <div className="relative grid w-full max-w-sm grid-cols-3 items-center gap-2">
              <div className="rounded-xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-3 text-center shadow-sm">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#0D3C25]/5 text-[#1E7A55]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M5 6.5h14M5 12h10M5 17.5h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><circle cx="18" cy="17" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
                </span>
                <span className="mt-2 block text-[10px] font-bold text-[#0D3C25]/70 sm:text-[10px]">Metadata</span>
              </div>
              <div className="rounded-xl border border-[#1E7A55]/30 bg-[#F7F4EC] p-3 text-center shadow-md">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#62F8B3]/10 text-[#1E7A55]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6"><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10m-10.5 0h12v10h-12V10Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="12" cy="14.5" r="1" fill="currentColor" /><path d="M12 15.5v1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                </span>
                <span className="mt-2 block text-[10px] font-bold text-[#0D3C25]/70 sm:text-[10px]">Permission & review</span>
              </div>
              <div className="rounded-xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-3 text-center shadow-sm">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F4EC] text-[#62F8B3]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M4 19.5h16M6.5 16V9.5L12 5l5.5 4.5V16m-8 0v-4h5v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
                <span className="mt-2 block text-[10px] font-bold text-[#0D3C25]/70 sm:text-[10px]">Source agency</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="access" className="scroll-mt-8 bg-[#F7F4EC] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Start where you belong</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0D3C25] sm:text-4xl text-balance">Choose your access route.</h2>
            </div>
            <p className="max-w-md text-base leading-6 text-[#0D3C25]/70 text-pretty">Account creation starts an access request. Publishing and administrative permissions are granted separately after verification and approval.</p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {portalOptions.map((portal, index) => (
              <Link key={portal.id} href={portal.href} className="group flex flex-col justify-between gap-6 rounded-2xl border border-[#1E7A55]/20 bg-[#F7F4EC] p-6 shadow-[0_12px_35px_-30px_rgba(13,60,37,0.15)] transition hover:-translate-y-1 hover:border-[#62F8B3]/40 hover:shadow-[0_24px_45px_-30px_rgba(13,60,37,0.12)] sm:flex-row sm:items-center sm:p-8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                <div className="flex items-start gap-4">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${index === 0 ? "bg-[#62F8B3]/10 text-[#1E7A55]" : "bg-[#F7F4EC] text-[#62F8B3]"} border border-[#1E7A55]/20`}>
                    {index === 0 ? (
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6"><path d="M4 20h16M6 20V8l6-4 6 4v12m-8-8h4m-4 4h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    ) : (
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6"><path d="M12 4 4 8l8 4 8-4-8-4Zm-8 8 8 4 8-4M4 16l8 4 8-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    )}
                  </span>
                  <span>
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">{portal.label}</span>
                    <span className="mt-2 block text-xl font-bold text-[#0D3C25]">{portal.title}</span>
                    <span className="mt-2 block max-w-lg text-sm leading-6 text-[#0D3C25]/70">{portal.description}</span>
                  </span>
                </div>
                <span className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-[#0D3C25] px-4 text-xs font-bold text-[#F7F4EC] transition group-hover:bg-[#0D3C25]/90 sm:self-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                  Continue <ArrowIcon />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F7F4EC] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#1E7A55]">Good to know</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#0D3C25] text-balance">A few quick answers.</h2>
            <p className="mt-4 text-base leading-6 text-[#0D3C25]/70 text-pretty">Understand the platform before you get started.</p>
          </div>
          <div className="divide-y divide-[#1E7A55]/20 border-y border-[#1E7A55]/20">
            <details className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#0D3C25] marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                What does the SSIH framework do?
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#62F8B3]/10 text-lg font-normal text-[#1E7A55] transition group-open:rotate-45 @media (prefers-reduced-motion: reduce) { .group-open\\:rotate-45 { transform: none; } }">+</span>
              </summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-[#0D3C25]/70 text-pretty">It brings shared metadata practices, access rules, and review steps together so participating organizations can describe, discover, and share spatial data with clearer context.</p>
            </details>
            <details className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#0D3C25] marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                Does signing up automatically let me publish data?
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#62F8B3]/10 text-lg font-normal text-[#1E7A55] transition group-open:rotate-45 @media (prefers-reduced-motion: reduce) { .group-open\\:rotate-45 { transform: none; } }">+</span>
              </summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-[#0D3C25]/70 text-pretty">No. Registration and email verification do not grant publishing or administrator privileges. Those capabilities require appropriate verification, approval, and role assignment.</p>
            </details>
            <details className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#0D3C25] marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
                Who is the data source and who controls access?
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#62F8B3]/10 text-lg font-normal text-[#1E7A55] transition group-open:rotate-45 @media (prefers-reduced-motion: reduce) { .group-open\\:rotate-45 { transform: none; } }">+</span>
              </summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-[#0D3C25]/70 text-pretty">Dataset metadata identifies its authoritative source. Access depends on the dataset's permissions and the user's approved role; sensitive or restricted information is not made public simply by appearing in the catalogue.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 sm:pb-20 lg:px-10">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl bg-[#0D3C25] px-6 py-10 text-center text-[#F7F4EC] sm:px-10 sm:py-14">
          <div aria-hidden="true" className="absolute inset-0 opacity-10" style={{ backgroundImage: "url('/Gemini_Generated_Image_ymun4iymun4iymun.jfif')", backgroundPosition: "center 55%", backgroundSize: "cover" }} />
          <div aria-hidden="true" className="absolute inset-0 bg-[#0D3C25]/90" />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#62F8B3]/80">Start exploring</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl text-balance">Put spatial information to work.</h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-6 text-[#F7F4EC]/70 text-pretty">Explore the map or request an account to find out how SSIH can support your work.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/map" className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#62F8B3] px-5 text-xs font-bold text-[#0D3C25] transition hover:bg-[#62F8B3]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Explore the map <ArrowIcon /></Link>
              <Link href="/signup" className="inline-flex h-11 items-center rounded-lg border border-[#62F8B3]/30 bg-[#F7F4EC]/5 px-5 text-xs font-bold text-[#F7F4EC] transition hover:bg-[#F7F4EC]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">Create an account</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}