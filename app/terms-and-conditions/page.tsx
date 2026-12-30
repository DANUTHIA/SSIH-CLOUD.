import Link from "next/link";
import { Card, CardHeader, CardActions, Tag } from "../../components/ui";

type LegalSection = {
  title: string;
  body: string;
  id?: string;
};

const sections: LegalSection[] = [
  {
    title: "1. Acceptance of Terms",
    body:
      "By accessing or using the Services, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions. If you do not agree, you must not use the Services.",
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
      "All platform content, software, branding, maps, designs, and documentation associated with the Services remain the property of Danuthia Associates Construction Group or its licensors unless otherwise stated. Data uploaded by providers remains the property of those providers as set out in section 6. You may not reuse or republish platform content without authorization.",
  },
  {
    title: "6. User Content and Upload Rights",
    body:
      "If you submit content or files, you represent that you have the lawful right to do so and that the content does not violate any third-party rights or applicable law. Providers own the rights to the data they upload; by uploading, you grant us a limited, non-exclusive licence to host, process, and display that content solely to operate the Services. We may review or remove content that is unlawful, unsafe, or inconsistent with these Terms.",
  },
  {
    title: "7. Limitation of Liability",
    body:
      "To the maximum extent permitted by applicable law, we shall not be liable for indirect, incidental, special, consequential, or punitive damages arising out of or related to your use of the Services. We do not guarantee uninterrupted or error-free service.",
  },
  {
    title: "8. Governing Law",
    body:
      "These Terms are governed by the laws of the jurisdiction in which Danuthia Associates Construction Group operates. Any dispute relating to the Services shall be resolved under the applicable laws and courts of that jurisdiction.",
  },
  {
    title: "9. Refund Policy",
    body:
      "Purchases paid through M-Pesa may be refunded within 7 days of the date of payment. A refund is available where a dataset is withdrawn by its provider within 7 days of your purchase, or where the purchased data materially does not match its published description. When a refund is issued, the associated access grant is revoked immediately and you must stop using and delete the downloaded data. Refund requests after 7 days will not be accepted.",
  },
  {
    title: "10. Lawful Basis for Data Processing",
    body:
      "We process personal data only where we have a lawful basis: to perform the contract you enter with us when you use the Services, to comply with legal obligations, to protect vital interests, on the basis of our legitimate interests in operating and securing the platform, or with your consent where required. Further detail is in our Privacy Policy.",
  },
  {
    title: "11. Data Retention",
    body:
      "We retain personal data only for as long as necessary to provide the Services, meet legal and accounting obligations, resolve disputes, and enforce these Terms. When data is no longer needed for those purposes, it is securely deleted or anonymised.",
  },
  {
    title: "12. Your Rights",
    body:
      "Subject to applicable law, you have the right to request access to your personal data, correction of inaccurate data, deletion of your data, and portability of data you provided to us in a structured, commonly used format. To exercise any of these rights, contact us using the details below.",
  },
  {
    title: "13. Cross-Border Data Transfer",
    body:
      "The platform is hosted on Supabase infrastructure in the European Union, and we use Google sign-in for authentication and Google Fonts for typography. When you use the Services, your data may be processed in the European Union by Supabase and by Google for these purposes. We take reasonable steps to ensure appropriate safeguards are in place for such transfers under applicable data protection law.",
  },
  {
    title: "14. Breach Notification",
    body:
      "If we become aware of a personal data breach affecting your personal data, we will assess its scope and, where required by applicable law, notify you and the competent supervisory authority without undue delay. Where notification is not required by law, we will still inform affected users where the breach is likely to result in a high risk to their rights.",
  },
  {
    title: "15. Children",
    body:
      "The Services are not directed at children under 18, and we do not knowingly collect personal data from children under 18. If we learn that we have collected personal data from a child under 18, we will delete it. If you believe a child has provided us personal data, contact us so we can remove it.",
  },
  {
    id: "disclaimer",
    title: "16. Disclaimer",
    body:
      "All datasets on the platform are supplied by their providers, not by us. We do not verify, endorse, or guarantee the accuracy, completeness, currency, or fitness for purpose of provider-supplied data. You must verify all data against authoritative sources before relying on it for engineering, construction, survey, legal, or regulatory decisions. The platform is not affiliated with any government body, agency, or institution unless expressly stated and verified on the platform. Providers own the rights to the data they upload and are solely responsible for its accuracy and lawfulness.",
  },
  {
    title: "17. AI Features",
    body:
      "When AI features are launched, they propose suggested outputs (for example, AI-assisted georeferencing or draft text). You confirm or reject each proposed action before it is applied. We do not train on restricted provider data without written authorization from the provider or the data owner.",
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-dvh bg-[var(--color-cream)] text-[var(--color-ink)]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <Card>
          <CardHeader
            title="Terms & Conditions"
            subtitle="Last updated: 30 December 2026"
            badge={<Tag variant="outlined">Legal</Tag>}
          />
          <p className="text-base leading-7 text-[var(--color-ink)]/70 text-pretty">
            These Terms and Conditions govern your access to and use of the website, platform, dashboards, and services provided by Danuthia Associates Construction Group, operating the Sovereign Spatial Intelligence Hub (the Services). By using the Services, you agree to comply with these Terms.
          </p>

          <div className="mt-8 space-y-7">
            {sections.map((section) => (
              <section key={section.title} id={section.id} className="scroll-mt-24">
                <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance">{section.title}</h2>
                <p className="mt-2 text-sm leading-7 text-[var(--color-ink)]/70 text-pretty">{section.body}</p>
              </section>
            ))}
          </div>

          <Card className="mt-8 border-[var(--color-accent)]/30 bg-[var(--color-accent)]/5">
            <p className="font-semibold text-[var(--color-ink)]">Contact us</p>
            <p className="mt-2 text-sm text-[var(--color-ink)]/70">Danuthia Associates Construction Group, operating the Sovereign Spatial Intelligence Hub</p>
            <p className="text-sm text-[var(--color-ink)]/70">Email: markomars4142@gmail.com</p>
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
