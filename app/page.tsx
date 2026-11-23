import Image from "next/image";
import Link from "next/link";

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

function MapPreview() {
  return (
    <div className="relative isolate overflow-hidden rounded-[1.6rem] border border-white/60 bg-[#dce9df] shadow-[0_35px_90px_-40px_rgba(4,20,35,0.8)]">
      <Image
        src="/Gemini_Generated_Image_ymun4iymun4iymun.jfif"
        alt="Illustrative map artwork representing Kenya's varied landscape"
        fill
        priority
        sizes="(max-width: 768px) 100vw, 48vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#d6ead8]/10 via-[#153b4d]/10 to-[#092139]/45" />
      <svg
        aria-hidden="true"
        viewBox="0 0 620 440"
        fill="none"
        className="relative h-[310px] w-full sm:h-[390px]"
        preserveAspectRatio="xMidYMid slice"
      >
        <path d="M-20 305c89-60 144-42 207-101 46-43 50-100 117-121 70-22 98 21 161-7 54-24 72-68 178-61" stroke="white" strokeOpacity=".62" strokeWidth="2" strokeDasharray="7 8" />
        <path d="M-15 351c89-60 144-42 207-101 46-43 50-100 117-121 70-22 98 21 161-7 54-24 72-68 178-61" stroke="white" strokeOpacity=".4" strokeWidth="1.2" />
        <path d="M35 126c47 28 82 24 122 1 43-25 75-20 109 10 34 31 63 30 101 10 42-22 75-17 115 10 27 18 55 18 99-2" stroke="#fff" strokeOpacity=".52" strokeWidth="1.5" />
        <path d="M68 398c47-37 84-54 116-54 48 0 67 34 112 19 39-12 54-50 103-45 47 5 68 37 116 11 31-17 54-41 99-45" stroke="#fff" strokeOpacity=".45" strokeWidth="1.5" />
        <path d="M167 113c-13 30-7 53 20 69 25 15 34 35 26 62-8 26-3 43 23 55 24 12 32 30 20 55" stroke="#fff" strokeOpacity=".58" strokeWidth="1.5" />
        <path d="M458 80c-28 33-37 62-24 87 12 23 7 42-16 60-25 19-30 41-15 68 12 20 11 41-8 64" stroke="#fff" strokeOpacity=".58" strokeWidth="1.5" />
        <path d="m306 119 16 28-17 21 17 26-12 28 21 20-8 29 18 19-7 32" stroke="#087ca0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m306 119 16 28-17 21 17 26-12 28 21 20-8 29 18 19-7 32" stroke="#d7f6ef" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="305" cy="118" r="8" fill="#087ca0" stroke="white" strokeWidth="3" />
        <circle cx="328" cy="241" r="8" fill="#087ca0" stroke="white" strokeWidth="3" />
        <circle cx="341" cy="321" r="8" fill="#087ca0" stroke="white" strokeWidth="3" />
        <circle cx="425" cy="167" r="5" fill="#f3b84b" stroke="white" strokeWidth="2" />
        <circle cx="198" cy="181" r="5" fill="#f3b84b" stroke="white" strokeWidth="2" />
        <circle cx="425" cy="167" r="13" stroke="white" strokeOpacity=".7" />
        <circle cx="198" cy="181" r="13" stroke="white" strokeOpacity=".7" />
      </svg>
      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/70 bg-white/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#155572] shadow-sm backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-[#1a9a82]" />
        Spatial data, connected
      </div>
      <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
        <div className="rounded-xl border border-white/60 bg-[#0b2538]/80 px-4 py-3 text-white shadow-lg backdrop-blur-md">
          <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#a6d9d2]">One shared framework</p>
          <p className="mt-1 text-sm font-semibold">Discover · Coordinate · Use</p>
        </div>
        <span className="hidden rounded-full border border-white/60 bg-white/85 px-3 py-2 text-[10px] font-semibold text-[#21445a] backdrop-blur sm:inline-flex">
          Illustrative map view
        </span>
      </div>
    </div>
  );
}

function CapabilityIllustration({ type }: { type: string }) {
  if (type === "discover") {
    return (
      <svg aria-hidden="true" viewBox="0 0 240 130" fill="none" className="h-32 w-full">
        <rect x="22" y="12" width="196" height="106" rx="14" fill="#E7F3F4" />
        <path d="m40 74 28-29 26 10 23-25 30 18 25-8 29 29-19 31H57L40 74Z" fill="#BBDCD0" />
        <path d="m43 77 29-14 19 11 24-31 31 8 21-10 30 25" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M67 98c18-11 27-9 41-18 17-11 22-27 40-28 19-1 27 15 47 8" stroke="#087ca0" strokeWidth="3" strokeLinecap="round" strokeDasharray="4 6" />
        <circle cx="67" cy="98" r="5" fill="#087ca0" stroke="white" strokeWidth="2" />
        <circle cx="148" cy="52" r="5" fill="#087ca0" stroke="white" strokeWidth="2" />
        <rect x="141" y="79" width="57" height="22" rx="7" fill="white" />
        <path d="M151 86h35M151 93h24" stroke="#8AA2AA" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === "connect") {
    return (
      <svg aria-hidden="true" viewBox="0 0 240 130" fill="none" className="h-32 w-full">
        <rect x="22" y="12" width="196" height="106" rx="14" fill="#EEF1FA" />
        <path d="M73 63h94M82 42l29 21-29 23m76-44-29 21 29 23" stroke="#8AA2BB" strokeWidth="2" strokeDasharray="4 5" />
        <circle cx="66" cy="63" r="22" fill="white" />
        <circle cx="174" cy="63" r="22" fill="white" />
        <circle cx="120" cy="63" r="25" fill="#D6EBE8" />
        <path d="M111 62.5 117 68l12-13" stroke="#087C75" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="66" cy="58" r="6" fill="#BED9EB" />
        <path d="M55 76c2-7 7-10 11-10s9 3 11 10" stroke="#4387A6" strokeWidth="3" strokeLinecap="round" />
        <circle cx="174" cy="58" r="6" fill="#F4D6A4" />
        <path d="M163 76c2-7 7-10 11-10s9 3 11 10" stroke="#B68235" strokeWidth="3" strokeLinecap="round" />
        <rect x="91" y="99" width="58" height="6" rx="3" fill="#C5D8DB" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 240 130" fill="none" className="h-32 w-full">
      <rect x="22" y="12" width="196" height="106" rx="14" fill="#F6F0E5" />
      <rect x="53" y="25" width="120" height="78" rx="8" fill="#fff" />
      <path d="m69 78 21-27 18 10 18-21 25 15 10-4" stroke="#B5C9B6" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m70 85 25-8 20 8 20-19 27 3" stroke="#087CA0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="115" cy="85" r="5" fill="#E8A447" stroke="white" strokeWidth="2" />
      <path d="M185 55v40m-10-10 10 10 10-10" stroke="#087C75" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62 36h43" stroke="#D7E2E0" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function FrameworkIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 440 250" fill="none" className="w-full">
      <path d="M86 126h268M220 57v138" stroke="#B8D5D4" strokeWidth="2" strokeDasharray="5 7" />
      <circle cx="220" cy="126" r="57" fill="#E4F3F0" />
      <circle cx="220" cy="126" r="39" fill="white" />
      <path d="M201 126h38m-19-19v38" stroke="#087C75" strokeWidth="3" strokeLinecap="round" />
      <rect x="19" y="91" width="112" height="70" rx="13" fill="white" stroke="#D9E7E4" />
      <path d="M42 113h31m-31 11h49m-49 11h39" stroke="#91ADB0" strokeWidth="4" strokeLinecap="round" />
      <circle cx="43" cy="101" r="4" fill="#E8A447" />
      <rect x="309" y="91" width="112" height="70" rx="13" fill="white" stroke="#D9E7E4" />
      <path d="M338 121h54m-45-11h36m-36 22h36" stroke="#91ADB0" strokeWidth="4" strokeLinecap="round" />
      <path d="M350 143h30" stroke="#087C75" strokeWidth="4" strokeLinecap="round" />
      <circle cx="220" cy="126" r="75" stroke="#A8D4CD" strokeDasharray="4 8" />
      <circle cx="86" cy="126" r="7" fill="#087CA0" stroke="white" strokeWidth="3" />
      <circle cx="354" cy="126" r="7" fill="#E8A447" stroke="white" strokeWidth="3" />
      <circle cx="220" cy="57" r="6" fill="#087C75" stroke="white" strokeWidth="3" />
      <circle cx="220" cy="195" r="6" fill="#087C75" stroke="white" strokeWidth="3" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="overflow-hidden bg-[#f7f9f8] text-[#122a39]">
      <header className="relative z-20 border-b border-white/10 bg-[#09283b] text-white">
        <nav aria-label="Main navigation" className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="group flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087ca0] text-xs font-bold tracking-wide shadow-lg shadow-black/10">KE</span>
            <span>
              <span className="block whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.1em] sm:text-xs sm:tracking-[0.14em]">Sovereign Spatial</span>
              <span className="mt-0.5 hidden text-[11px] text-[#b8cbd2] sm:block">Kenya National GIS Data Mesh</span>
            </span>
          </Link>
          <div className="hidden items-center gap-7 md:flex">
            <Link href="#what-is-ssih" className="text-xs font-medium text-[#d3e1e4] transition-colors hover:text-white">What is SSIH?</Link>
            <Link href="#how-it-works" className="text-xs font-medium text-[#d3e1e4] transition-colors hover:text-white">How it works</Link>
            <Link href="#access" className="text-xs font-medium text-[#d3e1e4] transition-colors hover:text-white">Access routes</Link>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 sm:px-3">Sign in</Link>
            <Link href="/signup" className="whitespace-nowrap rounded-lg bg-[#d9f0e9] px-3 py-2.5 text-[11px] font-bold text-[#124a50] transition-colors hover:bg-white sm:px-4 sm:text-xs">Join SSIH</Link>
          </div>
        </nav>
      </header>

      <section className="relative isolate bg-[#09283b] text-white">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-[0.08]" style={{ backgroundImage: "url('/Gemini_Generated_Image_ymun4iymun4iymun.jfif')", backgroundPosition: "center", backgroundSize: "cover" }} />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_76%_40%,rgba(17,106,119,0.38),transparent_38%),linear-gradient(115deg,#09283b_25%,rgba(9,40,59,.96)_58%,#104553)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-10 lg:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#75b9b1]/30 bg-[#0e5960]/30 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.17em] text-[#a4ddd2]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#70d2b2]" />
              Kenya’s national spatial data infrastructure
            </p>
            <h1 className="mt-6 max-w-2xl text-[2.65rem] font-semibold leading-[1.08] tracking-[-0.045em] sm:text-5xl lg:text-[3.6rem]">
              Better decisions start with <span className="text-[#93d9ce]">connected</span> spatial data.
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-7 text-[#c1d1d7] sm:text-base">
              The Sovereign Spatial Intelligence Hub helps Kenya’s institutions and practitioners discover trusted spatial records, coordinate access, and bring map knowledge into a shared digital workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/map" className="group inline-flex h-12 items-center gap-2 rounded-lg bg-[#d9f0e9] px-5 text-sm font-bold text-[#124a50] shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-white">
                Explore the map <ArrowIcon />
              </Link>
              <Link href="#how-it-works" className="inline-flex h-12 items-center rounded-lg border border-white/25 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10">
                How SSIH works
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/15 pt-5 text-xs text-[#c1d1d7]">
              <span className="flex items-center gap-2"><span className="font-mono text-[#86d6c9]">01</span> Discover records</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[#86d6c9]">02</span> Coordinate access</span>
              <span className="flex items-center gap-2"><span className="font-mono text-[#86d6c9]">03</span> Use data responsibly</span>
            </div>
          </div>
          <MapPreview />
        </div>
        <div aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#80c9be]/60 to-transparent" />
      </section>

      <section id="what-is-ssih" className="scroll-mt-8 bg-white px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1fr_0.85fr] lg:gap-20">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#087c83]">More than a map catalogue</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.035em] text-[#123042] sm:text-4xl">
              A shared framework for finding and responsibly using spatial information.
            </h2>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-[#5b6d74] sm:text-base">
              SSIH brings a data-sharing application together with the common standards and workflows behind it. Clear metadata helps people understand a dataset; defined access and review steps help its source organization stay in control.
            </p>
            <Link href="#how-it-works" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#08727e] hover:text-[#064e5b]">
              See the framework in action <ArrowIcon />
            </Link>
          </div>
          <div className="rounded-[1.5rem] border border-[#e1ece9] bg-[#f4f8f6] p-5 sm:p-8">
            <FrameworkIllustration />
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {["Shared metadata", "Clear permissions", "Review workflows"].map((item) => (
                <p key={item} className="rounded-lg bg-white px-2 py-2.5 text-[10px] font-semibold leading-4 text-[#49616a] shadow-sm sm:text-xs">{item}</p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-8 bg-[#f2f7f5] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#087c83]">A practical path from data to insight</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#123042] sm:text-4xl">One connected workflow.</h2>
            <p className="mt-4 text-sm leading-6 text-[#5b6d74] sm:text-base">SSIH makes it easier to find the right information, understand its context, and follow the right path to use it.</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {capabilities.map((capability, index) => (
              <article key={capability.number} className="group relative overflow-hidden rounded-2xl border border-[#e0eae7] bg-white p-5 shadow-[0_12px_35px_-28px_rgba(20,60,67,.4)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(20,60,67,.38)] sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#07818a]">{capability.number}</span>
                  {index < capabilities.length - 1 && <span aria-hidden="true" className="hidden text-[#93b8b8] md:block">↗</span>}
                </div>
                <div className="mt-2 overflow-hidden rounded-xl bg-[#f4f8f6]">
                  <CapabilityIllustration type={capability.illustration} />
                </div>
                <h3 className="mt-5 text-lg font-bold text-[#183746]">{capability.title}</h3>
                <p className="mt-2 min-h-[72px] text-sm leading-6 text-[#60737a]">{capability.description}</p>
                <Link href={capability.href} className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#08727e] transition group-hover:gap-3">
                  {capability.link} <ArrowIcon />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto grid max-w-7xl items-center gap-8 overflow-hidden rounded-[1.75rem] bg-[#eaf4f1] p-6 sm:p-10 lg:grid-cols-[0.95fr_1.05fr] lg:p-12">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#087c83]">Built on trusted stewardship</p>
            <h2 className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.035em] text-[#123042] sm:text-4xl">Shared access. Clear responsibility.</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[#526b71] sm:text-base">
              Every dataset has context and a source. Access to sensitive information, publishing, and administration follows verification, assigned permissions, and review—not simply account creation.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Source attribution", "Role-aware access", "Review before publishing"].map((item) => (
                <span key={item} className="rounded-full border border-[#c8dfd8] bg-white/75 px-3 py-2 text-[10px] font-semibold text-[#365e62] sm:text-xs">{item}</span>
              ))}
            </div>
          </div>
          <div className="relative flex min-h-56 items-center justify-center rounded-2xl border border-white/80 bg-gradient-to-br from-[#f7fbf9] to-[#dcece7] p-4">
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#b8d8d1] sm:h-52 sm:w-52" />
            <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#9bc9c1] sm:h-36 sm:w-36" />
            <div className="relative grid w-full max-w-sm grid-cols-3 items-center gap-2">
              <div className="rounded-xl border border-[#dce9e5] bg-white p-3 text-center shadow-sm">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#edf5f2] text-[#087c75]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M5 6.5h14M5 12h10M5 17.5h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><circle cx="18" cy="17" r="3" fill="white" stroke="currentColor" strokeWidth="1.8" /></svg>
                </span>
                <span className="mt-2 block text-[9px] font-bold text-[#4c656b] sm:text-[10px]">Metadata</span>
              </div>
              <div className="rounded-xl border border-[#c7e1da] bg-white p-3 text-center shadow-md">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#dff2ec] text-[#087c75]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6"><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10m-10.5 0h12v10h-12V10Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><circle cx="12" cy="14.5" r="1" fill="currentColor" /><path d="M12 15.5v1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                </span>
                <span className="mt-2 block text-[9px] font-bold text-[#365e62] sm:text-[10px]">Permission & review</span>
              </div>
              <div className="rounded-xl border border-[#dce9e5] bg-white p-3 text-center shadow-sm">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#fff4df] text-[#ad7625]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M4 19.5h16M6.5 16V9.5L12 5l5.5 4.5V16m-8 0v-4h5v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
                <span className="mt-2 block text-[9px] font-bold text-[#4c656b] sm:text-[10px]">Source agency</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="access" className="scroll-mt-8 bg-[#f7f9f8] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#087c83]">Start where you belong</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#123042] sm:text-4xl">Choose your access route.</h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-[#60737a]">Account creation starts an access request. Publishing and administrative permissions are granted separately after verification and approval.</p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {portalOptions.map((portal, index) => (
              <Link key={portal.id} href={portal.href} className="group flex flex-col justify-between gap-6 rounded-2xl border border-[#dfe9e6] bg-white p-6 shadow-[0_12px_35px_-30px_rgba(20,60,67,.45)] transition hover:-translate-y-1 hover:border-[#9ecdc5] hover:shadow-[0_24px_45px_-30px_rgba(20,60,67,.4)] sm:flex-row sm:items-center sm:p-8">
                <div className="flex items-start gap-4">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${index === 0 ? "bg-[#e2f1ed] text-[#087c75]" : "bg-[#fff1dc] text-[#a66a1e]"}`}>
                    {index === 0 ? (
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6"><path d="M4 20h16M6 20V8l6-4 6 4v12m-8-8h4m-4 4h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    ) : (
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-6 w-6"><path d="M12 4 4 8l8 4 8-4-8-4Zm-8 8 8 4 8-4M4 16l8 4 8-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    )}
                  </span>
                  <span>
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#087c83]">{portal.label}</span>
                    <span className="mt-2 block text-xl font-bold text-[#183746]">{portal.title}</span>
                    <span className="mt-2 block max-w-lg text-sm leading-6 text-[#64767b]">{portal.description}</span>
                  </span>
                </div>
                <span className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg bg-[#0b6d83] px-4 text-xs font-bold text-white transition group-hover:bg-[#084e63] sm:self-center">
                  Continue <ArrowIcon />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#087c83]">Good to know</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#123042]">A few quick answers.</h2>
            <p className="mt-4 text-sm leading-6 text-[#60737a]">Understand the platform before you get started.</p>
          </div>
          <div className="divide-y divide-[#e3ece9] border-y border-[#e3ece9]">
            <details className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#183746] marker:hidden">
                What does the SSIH framework do?
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eff6f3] text-lg font-normal text-[#087c75] transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-[#60737a]">It brings shared metadata practices, access rules, and review steps together so participating organizations can describe, discover, and share spatial data with clearer context.</p>
            </details>
            <details className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#183746] marker:hidden">
                Does signing up automatically let me publish data?
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eff6f3] text-lg font-normal text-[#087c75] transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-[#60737a]">No. Registration and email verification do not grant publishing or administrator privileges. Those capabilities require appropriate verification, approval, and role assignment.</p>
            </details>
            <details className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-[#183746] marker:hidden">
                Who is the data source and who controls access?
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eff6f3] text-lg font-normal text-[#087c75] transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-2xl pr-8 text-sm leading-6 text-[#60737a]">Dataset metadata identifies its authoritative source. Access depends on the dataset’s permissions and the user’s approved role; sensitive or restricted information is not made public simply by appearing in the catalogue.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 sm:pb-20 lg:px-10">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[1.75rem] bg-[#09283b] px-6 py-10 text-center text-white sm:px-10 sm:py-14">
          <div aria-hidden="true" className="absolute inset-0 opacity-20" style={{ backgroundImage: "url('/Gemini_Generated_Image_ymun4iymun4iymun.jfif')", backgroundPosition: "center 55%", backgroundSize: "cover" }} />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#09283b] via-[#0d3a4b]/90 to-[#0d4e54]/80" />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#9bd9cf]">Start exploring</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Put spatial information to work.</h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#c3d6d9]">Explore the map or request an account to find out how SSIH can support your work.</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/map" className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#d9f0e9] px-5 text-xs font-bold text-[#124a50] transition hover:bg-white">Explore the map <ArrowIcon /></Link>
              <Link href="/signup" className="inline-flex h-11 items-center rounded-lg border border-white/30 bg-white/5 px-5 text-xs font-bold text-white transition hover:bg-white/10">Create an account</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
