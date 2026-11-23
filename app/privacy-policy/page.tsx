import Link from "next/link";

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
    <main className="bg-[#f3f6fa] text-[#0b1c30]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#006194]">Legal</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
          <p className="mt-3 text-sm text-[#526174]">Last updated: 5 November 2026</p>
        </div>

        <div className="rounded-2xl border border-[#dbe3eb] bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)] sm:p-8">
          <p className="text-base leading-7 text-[#334155]">
            This Privacy Policy explains how Sovereign Spatial collects, uses, stores, and protects personal information when you access or use our website, dashboards, applications, and related services (the “Services”). By using the Services, you agree to this policy.
          </p>

          <div className="mt-8 space-y-7">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-lg font-bold text-[#0f172a]">{section.title}</h2>
                <p className="mt-2 text-sm leading-7 text-[#334155]">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-[#dbe3eb] bg-[#f8fbff] p-4 text-sm leading-7 text-[#334155]">
            <p className="font-semibold text-[#0f172a]">Contact us</p>
            <p className="mt-2">Sovereign Spatial</p>
            <p>Email: privacy@yourdomain.com</p>
            <p>Replace this with your official privacy contact address before publication.</p>
          </div>

          <div className="mt-8">
            <Link href="/" className="inline-flex h-11 items-center justify-center rounded bg-[#006194] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#00527c]">
              Back to home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
