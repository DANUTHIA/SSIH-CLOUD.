import Link from "next/link";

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
    <main className="bg-[#f3f6fa] text-[#0b1c30]">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#006194]">Legal</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Terms & Conditions</h1>
          <p className="mt-3 text-sm text-[#526174]">Last updated: 5 November 2026</p>
        </div>

        <div className="rounded-2xl border border-[#dbe3eb] bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)] sm:p-8">
          <p className="text-base leading-7 text-[#334155]">
            These Terms and Conditions govern your access to and use of the website, platform, dashboards, and services provided by Sovereign Spatial. By using the Services, you agree to comply with these Terms.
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
            <p>Email: legal@yourdomain.com</p>
            <p>Replace this with your official legal or support email before publication.</p>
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
