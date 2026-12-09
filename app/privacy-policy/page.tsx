import Link from "next/link";
import { Card, CardHeader, CardActions, Button, Tag } from "../../components/ui";

const sections = [
  {
    title: "1. Information We Collect",
    body:
      "We collect personal data you provide directly, such as your name, email address, phone number, organization details, and verification information when you register, sign in, request access, or upload documents. We also automatically collect technical data such as IP address, browser type, usage patterns, and device information for security, analytics, and service improvement.",
  },
  {
    title: "2. How We Use Information",
    body:
      "We use personal information to operate and maintain the platform, create and validate accounts, process access requests, authenticate users, review verification submissions, support institutional workflows, improve user experience, and comply with legal and regulatory requirements.",
  },
  {
    title: "3. Sharing and Disclosure",
    body:
      "We may share information with trusted service providers, institutional partners, and legal or regulatory authorities when necessary to provide the Services, protect safety and security, or comply with applicable law. We do not sell personal data for monetary benefit.",
  },
  {
    title: "4. Data Security",
    body:
      "We implement reasonable administrative, technical, and organizational safeguards designed to protect personal information against unauthorized access, alteration, disclosure, and loss. However, no electronic system is completely secure, and we cannot guarantee absolute security.",
  },
  {
    title: "5. Your Rights",
    body:
      "Depending on your jurisdiction, you may be entitled to request access to, correction of, deletion of, or restriction of processing of your personal information, and to withdraw consent where applicable. Please contact us using the details below to exercise these rights.",
  },
  {
    title: "6. Cookies and Tracking",
    body:
      "Our Services may use cookies and similar technologies to support site functionality, remember preferences, analyze usage patterns, and improve the user experience. You may control cookies through your browser settings.",
  },
  {
    title: "7. Changes to This Policy",
    body:
      "We may update this Privacy Policy from time to time. Any revised policy will be posted on this page with the updated date. Continued use of the Services after changes become effective constitutes acceptance of the revised policy.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-dvh bg-[#F7F4EC] text-[#0D3C25]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <Card>
          <CardHeader
            title="Privacy Policy"
            subtitle="Last updated: 5 November 2026"
            badge={<Tag variant="outlined">Legal</Tag>}
          />
          <p className="text-base leading-7 text-[#0D3C25]/70 text-pretty">
            This Privacy Policy explains how Sovereign Spatial collects, uses, stores, and protects personal information when you access or use our website, dashboards, applications, and related services (the "Services"). By using the Services, you agree to this policy.
          </p>

          <div className="mt-8 space-y-7">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-lg font-bold text-[#0D3C25] text-balance">{section.title}</h2>
                <p className="mt-2 text-sm leading-7 text-[#0D3C25]/70 text-pretty">{section.body}</p>
              </section>
            ))}
          </div>

          <Card className="mt-8 border-[#62F8B3]/30 bg-[#62F8B3]/5">
            <p className="font-semibold text-[#0D3C25]">Contact us</p>
            <p className="mt-2 text-sm text-[#0D3C25]/70">Sovereign Spatial</p>
            <p className="text-sm text-[#0D3C25]/70">Email: privacy@yourdomain.com</p>
            <p className="text-sm text-[#0D3C25]/50">Replace this with your official privacy contact address before publication.</p>
          </Card>

          <CardActions>
            <Link href="/" className="inline-flex h-10 items-center justify-center rounded-lg border border-[#62F8B3]/40 bg-[#F7F4EC] px-4 text-xs font-semibold text-[#1E7A55] transition-colors duration-200 hover:bg-[#62F8B3]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
              Back to home
            </Link>
          </CardActions>
        </Card>
      </div>
    </main>
  );
}