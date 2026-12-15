import Link from "next/link";
import { Card, CardHeader, CardActions, Tag } from "../../components/ui";

const sections = [
  {
    title: "1. Acceptance of Terms",
    body:
      "By accessing or using the Services, you acknowledge that you have read, understood, and agree to these Terms and Conditions. If you do not agree, you must not use the Services.",
  },
  {
    title: "2. Use of the Services",
    body:
      "The Services may include account registration, data access, document uploads, dashboards, geographic information viewing tools, and institutional workflows. We reserve the right to change, suspend, or discontinue any feature at any time.",
  },
  {
    title: "3. User Responsibilities",
    body:
      "You agree to provide accurate information, protect your account credentials, and use the Services only for lawful and authorized purposes. You are responsible for all activity associated with your account.",
  },
  {
    title: "4. Acceptable Conduct",
    body:
      "You must not use the Services to violate law, access data without authorization, upload harmful or unlawful content, or interfere with the functionality, integrity, or security of the platform.",
  },
  {
    title: "5. Intellectual Property",
    body:
      "All content, software, branding, maps, designs, and documentation associated with the Services remain the property of Sovereign Spatial or its licensors unless otherwise stated. You may not reuse or republish such content without authorization.",
  },
  {
    title: "6. User Content",
    body:
      "If you submit content or files, you represent that you have the lawful right to do so and that the content does not violate any third-party rights or applicable law. We may review or remove content that is unlawful, unsafe, or inconsistent with these Terms.",
  },
  {
    title: "7. Limitation of Liability",
    body:
      "To the maximum extent permitted by applicable law, we shall not be liable for indirect, incidental, special, consequential, or punitive damages arising out of or related to your use of the Services. We do not guarantee uninterrupted or error-free service.",
  },
  {
    title: "8. Governing Law",
    body:
      "These Terms are governed by the laws of the jurisdiction in which Sovereign Spatial operates. Any dispute relating to the Services shall be resolved under the applicable laws and courts of that jurisdiction.",
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-dvh bg-[var(--color-cream)] text-[var(--color-ink)]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <Card>
          <CardHeader
            title="Terms & Conditions"
            subtitle="Last updated: 5 November 2026"
            badge={<Tag variant="outlined">Legal</Tag>}
          />
          <p className="text-base leading-7 text-[var(--color-ink)]/70 text-pretty">
            These Terms and Conditions govern your access to and use of the website, platform, dashboards, and services provided by Sovereign Spatial. By using the Services, you agree to comply with these Terms.
          </p>

          <div className="mt-8 space-y-7">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">{section.title}</h2>
                <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">{section.body}</p>
              </section>
            ))}
          </div>

          <Card className="mt-8 border-[var(--color-accent)]/30 bg-[var(--color-accent)]/5">
            <p className="font-semibold text-[var(--color-ink)]">Contact us</p>
            <p className="mt-2 text-sm text-[var(--color-ink)]/70">Sovereign Spatial</p>
            <p className="text-sm text-[var(--color-ink)]/70">Email: legal@yourdomain.com</p>
            <p className="text-sm text-[var(--color-ink)]/50">Replace this with your official legal or support email before publication.</p>
          </Card>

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