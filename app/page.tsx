"use client";

import { useEffect, useState, Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthHashBanner from "./auth-hash-banner";
import sectionStyles from "./landing-hero.module.css";

const heroStyles = sectionStyles;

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
    title: "Discover spatial data",
    description:
      "Explore records by place, theme, year, and source organization, with metadata that helps explain what each dataset contains.",
    href: "/map",
    link: "Explore the map",
  },
  {
    title: "Coordinate data access",
    description:
      "Give data stewards and requesters a clearer path to review, approve, and share information responsibly.",
    href: "/login",
    link: "See access routes",
  },
  {
    title: "Digitize map records",
    description:
      "Bring raster maps into a digital workflow and make important spatial knowledge easier to work with.",
    href: "/digitizer",
    link: "Open digitizing tools",
  },
];

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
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
    >
      <path
        d="M25 50 C30 35, 45 35, 50 50 C55 65, 70 65, 75 50"
        stroke="#0D3C25"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="30" cy="42" r="5" fill="#1E7A55" />
      <circle cx="50" cy="50" r="5" fill="#1E7A55" />
      <circle cx="70" cy="58" r="5" fill="#1E7A55" />
      <circle cx="40" cy="58" r="5" fill="#1E7A55" />
      <circle cx="60" cy="42" r="5" fill="#1E7A55" />
      <circle cx="50" cy="50" r="8" fill="none" stroke="#1E7A55" strokeWidth="2" />
    </svg>
  );
}

type NetworkPoint = { x: number; y: number };

const networkRows: NetworkPoint[][] = [
  [{ x: 242, y: 82 }, { x: 292, y: 72 }, { x: 342, y: 88 }, { x: 392, y: 91 }, { x: 442, y: 112 }, { x: 492, y: 135 }, { x: 536, y: 157 }],
  [{ x: 198, y: 123 }, { x: 246, y: 126 }, { x: 294, y: 120 }, { x: 342, y: 132 }, { x: 390, y: 141 }, { x: 438, y: 157 }, { x: 486, y: 177 }, { x: 530, y: 194 }],
  [{ x: 184, y: 171 }, { x: 230, y: 173 }, { x: 276, y: 168 }, { x: 322, y: 178 }, { x: 368, y: 184 }, { x: 414, y: 197 }, { x: 460, y: 211 }, { x: 506, y: 226 }, { x: 548, y: 238 }],
  [{ x: 196, y: 219 }, { x: 242, y: 220 }, { x: 288, y: 218 }, { x: 334, y: 226 }, { x: 380, y: 235 }, { x: 426, y: 244 }, { x: 472, y: 258 }, { x: 518, y: 271 }, { x: 552, y: 280 }],
  [{ x: 216, y: 266 }, { x: 262, y: 267 }, { x: 308, y: 270 }, { x: 354, y: 279 }, { x: 400, y: 285 }, { x: 446, y: 296 }, { x: 492, y: 307 }, { x: 534, y: 314 }],
  [{ x: 244, y: 311 }, { x: 290, y: 316 }, { x: 336, y: 320 }, { x: 382, y: 329 }, { x: 428, y: 337 }, { x: 474, y: 345 }, { x: 514, y: 350 }],
  [{ x: 286, y: 355 }, { x: 332, y: 364 }, { x: 378, y: 374 }, { x: 424, y: 379 }, { x: 468, y: 379 }, { x: 502, y: 374 }],
];

const networkNodes = networkRows.flat().map((point, index) => ({ ...point, index }));
const networkEdges = networkRows.flatMap((row, rowIndex) =>
  row.flatMap((point, pointIndex) => {
    const edges: [NetworkPoint, NetworkPoint][] = [];
    if (row[pointIndex + 1]) edges.push([point, row[pointIndex + 1]]);

    const nextRow = networkRows[rowIndex + 1];
    if (nextRow) {
      const nextIndex = Math.round((pointIndex / Math.max(row.length - 1, 1)) * (nextRow.length - 1));
      edges.push([point, nextRow[nextIndex]]);
      if (pointIndex % 2 === 0 && nextRow[nextIndex + 1]) {
        edges.push([point, nextRow[nextIndex + 1]]);
      }
    }

    return edges;
  }),
);

const networkCategories = ["Parastatals", "County Governments", "NGOs", "Universities"];

function NetworkMap() {
  const [selectedNode, setSelectedNode] = useState<(typeof networkNodes)[number] | null>(null);
  const [assembled, setAssembled] = useState(true);
  const [spotlight, setSpotlight] = useState({ x: 50, y: 50 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let scatterFrame = 0;
    let assemblyFrame = 0;
    scatterFrame = window.requestAnimationFrame(() => {
      setAssembled(false);
      assemblyFrame = window.requestAnimationFrame(() => setAssembled(true));
    });

    return () => {
      window.cancelAnimationFrame(scatterFrame);
      window.cancelAnimationFrame(assemblyFrame);
    };
  }, []);

  const selectNearestNode = (clientX: number, clientY: number, bounds: DOMRect) => {
    const x = ((clientX - bounds.left) / bounds.width) * 720;
    const y = ((clientY - bounds.top) / bounds.height) * 440;
    const nearest = networkNodes.reduce((closest, node) => {
      const distance = Math.hypot(node.x - x, node.y - y);
      return distance < closest.distance ? { node, distance } : closest;
    }, { node: networkNodes[0], distance: Number.POSITIVE_INFINITY });

    setSelectedNode(nearest.node);
    setSpotlight({ x: (nearest.node.x / 720) * 100, y: (nearest.node.y / 440) * 100 });
  };

  const spotlightStyle = {
    "--spot-x": `${spotlight.x}%`,
    "--spot-y": `${spotlight.y}%`,
  } as CSSProperties & { "--spot-x": string; "--spot-y": string };

  const moveSelection = (direction: number) => {
    const currentIndex = selectedNode?.index ?? 0;
    const nextIndex = (currentIndex + direction + networkNodes.length) % networkNodes.length;
    const nextNode = networkNodes[nextIndex];
    setSelectedNode(nextNode);
    setSpotlight({ x: (nextNode.x / 720) * 100, y: (nextNode.y / 440) * 100 });
  };

  return (
    <div className={heroStyles.mapPanel} style={spotlightStyle}>
      <div className={heroStyles.mapHeader}>
        <p>Kenya spatial network</p>
        <span>Hover or tap to inspect</span>
      </div>
      <div className={heroStyles.categoryKey} aria-label="Network categories">
        {networkCategories.map((category) => (
          <span key={category}><i aria-hidden="true" />{category}</span>
        ))}
      </div>
      <div className={heroStyles.mapCanvas}>
        <svg
          aria-hidden="true"
          className={`${heroStyles.networkDrawing} ${assembled ? heroStyles.networkAssembled : ""}`}
          viewBox="0 0 720 440"
          fill="none"
          preserveAspectRatio="none"
        >
          <path
            className={heroStyles.kenyaOutline}
            d="M215 66 267 61 309 76 352 72 398 86 441 104 483 118 522 140 550 165 560 194 548 222 565 249 550 278 545 313 522 344 496 372 461 390 433 413 400 406 372 385 345 362 320 341 297 318 274 293 249 273 228 249 208 224 188 204 173 177 180 151 190 125 202 98 215 66Z"
          />
          <g className={heroStyles.contours}>
            <path d="M176 145c61-42 121-47 182-12 44 25 80 34 137 24 25-4 49 1 74 16" />
            <path d="M175 178c55-30 109-35 161-7 54 28 101 43 159 32 29-5 54 1 76 18" />
            <path d="M192 216c49-21 94-22 143 1 50 23 98 42 150 31 30-7 57 1 76 20" />
            <path d="M212 254c45-12 86-9 129 12 48 24 91 40 139 33 31-5 56 5 76 21" />
            <path d="M247 292c39-4 73 4 111 22 40 19 77 30 116 25 24-3 47 4 63 18" />
            <path d="M281 328c31 2 58 10 87 24 30 15 59 23 90 19" />
          </g>
          <g className={heroStyles.networkLinks}>
            {networkEdges.map(([start, end], index) => (
              <line key={index} x1={start.x} y1={start.y} x2={end.x} y2={end.y} />
            ))}
          </g>
          <g className={heroStyles.networkDots}>
            {networkNodes.map((node) => {
              const scatterX = ((node.index * 17) % 62) - 31;
              const scatterY = ((node.index * 29) % 54) - 27;
              const nodeStyle = {
                transform: assembled ? "translate(0, 0)" : `translate(${scatterX}px, ${scatterY}px)`,
                transitionDelay: `${Math.min(node.index, 20) * 22}ms`,
              };

              return (
                <g className={heroStyles.networkDot} key={node.index} style={nodeStyle}>
                  <circle cx={node.x} cy={node.y} r="3.3" />
                </g>
              );
            })}
          </g>
          {selectedNode && (
            <g className={heroStyles.selectedPoint} aria-hidden="true">
              <circle cx={selectedNode.x} cy={selectedNode.y} r="10" />
              <circle cx={selectedNode.x} cy={selectedNode.y} r="3.5" />
            </g>
          )}
        </svg>
        <div className={heroStyles.spotlight} aria-hidden="true" />
        <button
          type="button"
          className={heroStyles.mapExplorer}
          aria-label="Inspect the schematic network. Use the arrow keys to move between nodes."
          aria-pressed={selectedNode !== null}
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.pointerType === "touch") {
              const x = ((event.clientX - bounds.left) / bounds.width) * 100;
              const y = ((event.clientY - bounds.top) / bounds.height) * 100;
              setSpotlight({ x, y });
            } else {
              selectNearestNode(event.clientX, event.clientY, bounds);
            }
          }}
          onClick={(event) => selectNearestNode(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowDown") {
              event.preventDefault();
              moveSelection(1);
            } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
              event.preventDefault();
              moveSelection(-1);
            }
          }}
        />
      </div>
      <div className={heroStyles.mapReadout} aria-live="polite" aria-atomic="true">
        <p>Schematic coordinates</p>
        <span>{selectedNode ? `X ${selectedNode.x} / Y ${selectedNode.y}` : "X — / Y —"}</span>
      </div>
      <p className={heroStyles.schematicCaption}>Schematic only — nodes do not mark verified locations.</p>
    </div>
  );
}

function HomeContent() {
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
      <main className={sectionStyles.landingMain}>
      <AuthHashBanner />
      <header className={sectionStyles.siteHeader}>
        <nav aria-label="Main navigation" className={heroStyles.navigation}>
          <Link href="/" className={heroStyles.brand} aria-label="Sovereign Spatial Intelligence Hub home">
            <C2Mark className={heroStyles.brandMark} />
            <span className={heroStyles.brandName}>Sovereign Spatial<span>Kenya National GIS Data Mesh</span></span>
          </Link>
          <div className={heroStyles.navLinks}>
            <Link href="#what-is-ssih">What is SSIH?</Link>
            <Link href="#how-it-works">How it works</Link>
            <Link href="#access">Access routes</Link>
          </div>
          <div className={heroStyles.navActions}>
            <Link href="/login" className={heroStyles.signIn}>Sign in</Link>
            <Link href="/signup" className={heroStyles.joinLink}>Join SSIH</Link>
          </div>
        </nav>
      </header>

      <section className={heroStyles.hero} aria-labelledby="landing-heading">
        <div className={heroStyles.heroInner}>
          <div className={heroStyles.heroGrid}>
            <div className={heroStyles.heroCopy}>
              <p className={heroStyles.eyebrow}>Kenya’s spatial data hub</p>
              <h1 id="landing-heading">The data exists.<br />It’s just scattered.</h1>
              <p className={heroStyles.lead}>
                SSIH brings Kenya’s spatial records into one shared workspace for public institutions and data users.
              </p>
              <div className={heroStyles.heroActions}>
                <Link href="/map" className={heroStyles.primaryAction}>Explore the map <ArrowIcon /></Link>
                <Link href="#how-it-works" className={heroStyles.secondaryAction}>How SSIH works</Link>
              </div>
              <div className={heroStyles.trustStrip}>
                <span className={heroStyles.trustCount}>18</span>
                <span>datasets in the shared catalogue</span>
              </div>
            </div>
            <NetworkMap />
          </div>
        </div>
      </section>

      <section id="what-is-ssih" className={sectionStyles.section}>
        <div className={sectionStyles.sectionWrap}>
          <div className={sectionStyles.editorialGrid}>
            <div>
              <h2 className={sectionStyles.sectionTitle}>A shared framework for spatial information</h2>
              <p className={sectionStyles.sectionBody}>
                SSIH brings a data-sharing application together with the common standards and workflows behind it. Clear metadata helps people understand a dataset; defined access and review steps help its source organization stay in control.
              </p>
              <Link href="#how-it-works" className={sectionStyles.sectionLink}>
                See how the framework works <span aria-hidden="true">→</span>
              </Link>
            </div>
            <ul className={sectionStyles.nodeList} aria-label="Framework foundations">
              <li>Shared metadata</li>
              <li>Clear permissions</li>
              <li>Review workflows</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="how-it-works" className={sectionStyles.section}>
        <div className={sectionStyles.sectionWrap}>
          <div className={sectionStyles.workflowIntro}>
            <h2 className={sectionStyles.sectionTitle}>Ways to work with spatial data</h2>
            <p className={sectionStyles.sectionBody}>
              SSIH makes it easier to find the right information, understand its context, and follow the right path to use it.
            </p>
          </div>
          <div className={sectionStyles.workflowList}>
            {capabilities.map((capability) => (
              <article className={sectionStyles.workflowItem} key={capability.title}>
                <h3>{capability.title}</h3>
                <p>{capability.description}</p>
                <Link href={capability.href}>{capability.link}<span aria-hidden="true"> →</span></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={sectionStyles.section}>
        <div className={sectionStyles.sectionWrap}>
          <div className={sectionStyles.stewardshipGrid}>
            <div>
              <h2 className={sectionStyles.sectionTitle}>Data sources, access and review</h2>
              <p className={sectionStyles.sectionBody}>
                Every dataset has context and a source. Access to sensitive information, publishing, and administration follows verification, assigned permissions, and review—not simply account creation.
              </p>
            </div>
            <ul className={sectionStyles.stewardshipList}>
              <li>Source attribution</li>
              <li>Role-aware access</li>
              <li>Review before publishing</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="access" className={sectionStyles.section}>
        <div className={sectionStyles.sectionWrap}>
          <div className={sectionStyles.accessGrid}>
            <div>
              <h2 className={sectionStyles.sectionTitle}>Access routes</h2>
              <p className={sectionStyles.sectionBody}>
                Account creation starts an access request. Publishing and administrative permissions are granted separately after verification and approval.
              </p>
            </div>
            <div className={sectionStyles.portalList}>
              {portalOptions.map((portal) => (
                <Link className={sectionStyles.portalLink} key={portal.id} href={portal.href}>
                  <span className={sectionStyles.portalLabel}>{portal.label}</span>
                  <span className={sectionStyles.portalTitle}>{portal.title}</span>
                  <span className={sectionStyles.portalDescription}>{portal.description}</span>
                  <span className={sectionStyles.portalAction}>Continue <span aria-hidden="true">→</span></span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={sectionStyles.section}>
        <div className={sectionStyles.sectionWrap}>
          <div className={sectionStyles.faqGrid}>
            <div>
              <h2 className={sectionStyles.sectionTitle}>Questions about SSIH</h2>
              <p className={sectionStyles.sectionBody}>Understand the platform before you get started.</p>
            </div>
            <div className={sectionStyles.faqList}>
              <article className={sectionStyles.faqItem}>
                <h3 className={sectionStyles.faqQuestion}>What does the SSIH framework do?</h3>
                <p className={sectionStyles.faqAnswer}>It brings shared metadata practices, access rules, and review steps together so participating organizations can describe, discover, and share spatial data with clearer context.</p>
              </article>
              <article className={sectionStyles.faqItem}>
                <h3 className={sectionStyles.faqQuestion}>Does signing up automatically let me publish data?</h3>
                <p className={sectionStyles.faqAnswer}>No. Registration and email verification do not grant publishing or administrator privileges. Those capabilities require appropriate verification, approval, and role assignment.</p>
              </article>
              <article className={sectionStyles.faqItem}>
                <h3 className={sectionStyles.faqQuestion}>Who is the data source and who controls access?</h3>
                <p className={sectionStyles.faqAnswer}>Dataset metadata identifies its authoritative source. Access depends on the dataset’s permissions and the user’s approved role; sensitive or restricted information is not made public simply by appearing in the catalogue.</p>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section className={sectionStyles.section}>
        <div className={sectionStyles.sectionWrap}>
          <div className={sectionStyles.closingInner}>
            <div className={sectionStyles.closingCopy}>
              <h2 className={sectionStyles.sectionTitle}>Start with the map or request an account</h2>
              <p className={sectionStyles.sectionBody}>Explore the map or request an account to find out how SSIH can support your work.</p>
            </div>
            <div className={sectionStyles.closingActions}>
              <Link className={sectionStyles.closingPrimary} href="/map">Open the map</Link>
              <Link className={sectionStyles.closingSecondary} href="/signup">Create an account</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-[var(--color-cream)] text-[var(--color-ink)] flex min-h-dvh items-center justify-center px-5">
      <div className="rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 text-sm font-medium text-[var(--color-ink)]/70 animate-pulse">
        Loading home…
      </div>
    </main>}>
      <HomeContent />
    </Suspense>
  );
}