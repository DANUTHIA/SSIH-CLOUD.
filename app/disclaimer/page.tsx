import Link from "next/link";
import { Card, CardHeader, CardActions, Tag } from "../../components/ui";

export default function DisclaimerPage() {
  return (
    <main className="min-h-dvh bg-[var(--color-cream)] text-[var(--color-ink)]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <Card>
          <CardHeader
            title="Disclaimer"
            subtitle="Last updated: 30 December 2026"
            badge={<Tag variant="outlined">Legal</Tag>}
          />
          <p className="text-base leading-7 text-[var(--color-ink)]/70 text-pretty">
            This disclaimer governs your use of the Sovereign Spatial Intelligence Hub operated by Danuthia Associates Construction Group.
          </p>

          <div className="mt-8 space-y-7">
            <section id="disclaimer" className="scroll-mt-24">
              <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">Provider-supplied data</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">
                All datasets on the platform are supplied by their providers, not by us. We do not verify, endorse, or guarantee the accuracy, completeness, currency, or fitness for purpose of provider-supplied data.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">Verify before decisions</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">
                You must verify all data against authoritative sources before relying on it for engineering, construction, survey, legal, or regulatory decisions.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">No affiliation unless verified</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">
                The platform is not affiliated with any government body, agency, or institution unless expressly stated and verified on the platform.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">Provider upload rights</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">
                Providers own the rights to the data they upload and are solely responsible for its accuracy and lawfulness.
              </p>
            </section>
            <section>
              <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">Contact</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">
                Danuthia Associates Construction Group, operating the Sovereign Spatial Intelligence Hub — Email: markomars4142@gmail.com
              </p>
            </section>
          </div>

          <CardActions>
            <Link href="/" className="inline-flex h-11 items-center justify-center rounded-lg border border-[var(--color-accent)]/40 bg-[var(--color-cream)] px-4 text-xs font-semibold text-[var(--color-pin)] transition-colors duration-200 hover:bg-[var(--color-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]">
              Back to home
            </Link>
          </CardActions>
        </Card>
      </div>
    </main>
  );
}
