import { Helmet } from "react-helmet-async";
import { Link } from "react-router";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Shield, Mail, Globe, Lock, FileText, UserCheck, Cookie, Server, Scale, RefreshCw, Flag, Gavel } from "lucide-react";
import logoUrl from "@/assets/revven-v2-logo.svg";

/**
 * v2 restyle of src/pages/PrivacyPolicy.tsx (v1 route "/privacy").
 * v2 route: "/v2/privacy" (additive, mirrors v1 public placement).
 *
 * PUBLIC standalone page (v1 lives outside ProtectedRoute), so NOT wrapped in
 * V2Layout - it applies the `.v2-theme dark` scope + v2 fonts like the v2
 * public auth surfaces (V2ResetPassword / V2OAuthSuccess).
 *
 * Policy COPY is unchanged verbatim from v1 (content changes are out of scope).
 * Only typography / layout restyled to v2 semantic tokens - the v1 glass-card /
 * gradient-text / btn-glow decorations are replaced with v2 tokens, and cross
 * links point at verified /v2 targets where available.
 *
 * Cross-link note: the back-to-home + logo links point to "/v2" (the public
 * v2 landing, V2Landing in src/App.tsx). The protected app home lives at
 * "/v2/home".
 */

export default function V2Privacy() {
  const effectiveDate = "July 15, 2026";

  const sections = [
    {
      id: "introduction",
      icon: Shield,
      title: "1. Introduction",
      content: (
        <>
          <p>
            Revven ("we," "us," or "our") is committed to protecting your privacy and complying with applicable data protection laws, including the EU General Data Protection Regulation (GDPR), the UK GDPR, the California Consumer Privacy Act as amended by the California Privacy Rights Act (CCPA/CPRA), and other U.S. state privacy laws (including those of Virginia, Colorado, Connecticut, Utah, Texas, Oregon, and Montana). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our AI-powered creative platform and related services (collectively, the "Services").
          </p>
          <p>
            By accessing or using Revven, you agree to the terms of this Privacy Policy. If you do not agree, please do not use our Services.
          </p>
          <p className="text-sm italic text-muted-foreground">
            This page is maintained by Revven to answer common privacy questions about the Revven platform. It is not legal advice and does not constitute a certification or audit opinion.
          </p>
        </>
      ),
    },
    {
      id: "controller",
      icon: Flag,
      title: "2. Data Controller & EU/UK Representative",
      content: (
        <>
          <p>
            For the purposes of the GDPR and UK GDPR, Revven is the "data controller" of the personal data we process about you through the Services. For questions about our processing or to exercise your rights, contact us at{" "}
            <a href="mailto:privacy@revven.com" className="text-primary hover:underline">privacy@revven.com</a>.
          </p>
          <p>
            If you are located in the European Economic Area (EEA), the United Kingdom, or Switzerland, you may also lodge a complaint with your local supervisory authority. A list of EU authorities is available at{" "}
            <a href="https://edpb.europa.eu/about-edpb/board/members_en" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">edpb.europa.eu</a>.
          </p>
        </>
      ),
    },
    {
      id: "information-collected",
      icon: FileText,
      title: "3. Information We Collect",
      content: (
        <>
          <p>We collect information that you provide directly, information generated through your use of the Services, and information from third-party integrations.</p>
          <ul className="list-disc space-y-2 pl-6">
            <li><strong>Account Information:</strong> Name, email address, password, billing information, and profile details.</li>
            <li><strong>User Content:</strong> Prompts, uploaded images, documents, audio, generated outputs, and other content you create or upload while using our tools (e.g., image generation, video generation, ebook creation, chat).</li>
            <li><strong>Usage Data:</strong> Technical and usage information such as IP address, browser type, device information, pages visited, feature usage, and error logs.</li>
            <li><strong>Cookies and Similar Technologies:</strong> Strictly necessary, functional, analytics, and (where applicable) advertising cookies. See Section 11.</li>
          </ul>
          <p className="text-sm">
            We do not knowingly collect "special categories" of personal data (e.g., health, biometric, racial or ethnic origin) or "sensitive personal information" under U.S. state laws. Please do not upload such data unless strictly necessary and permitted by law.
          </p>
        </>
      ),
    },
    {
      id: "legal-basis",
      icon: Gavel,
      title: "4. Legal Bases for Processing (EEA/UK)",
      content: (
        <>
          <p>If you are located in the EEA or UK, we rely on the following legal bases under Article 6 GDPR:</p>
          <ul className="list-disc space-y-2 pl-6">
            <li><strong>Contract (Art. 6(1)(b)):</strong> To provide the Services you request and manage your account.</li>
            <li><strong>Legitimate interests (Art. 6(1)(f)):</strong> To secure, improve, and analyze our Services, prevent fraud and abuse, and communicate service updates.</li>
            <li><strong>Consent (Art. 6(1)(a)):</strong> For non-essential cookies, marketing emails, and any optional processing. You may withdraw consent at any time.</li>
            <li><strong>Legal obligation (Art. 6(1)(c)):</strong> To comply with tax, accounting, and other legal requirements.</li>
          </ul>
        </>
      ),
    },
    {
      id: "how-we-use",
      icon: RefreshCw,
      title: "5. How We Use Your Information",
      content: (
        <ul className="list-disc space-y-2 pl-6">
          <li>Provide, maintain, and improve the Revven platform and its features.</li>
          <li>Process transactions and manage subscriptions or credits.</li>
          <li>Generate AI outputs based on your prompts and uploaded materials.</li>
          <li>Communicate with you about your account, updates, and support requests.</li>
          <li>Monitor usage, detect fraud, abuse, or security incidents.</li>
          <li>Comply with legal obligations and enforce our Terms of Service.</li>
        </ul>
      ),
    },
    {
      id: "how-we-share",
      icon: Server,
      title: "6. How We Share Your Information",
      content: (
        <>
          <p>
            We do not sell your personal information for money. We also do not "share" personal information for cross-context behavioral advertising as those terms are defined under the CCPA/CPRA. We disclose information to:
          </p>
          <ul className="list-disc space-y-2 pl-6">
            <li><strong>Service Providers / Processors:</strong> Vendors who host, analyze, bill, and secure our Services (e.g., cloud infrastructure, payment processors, email delivery, error monitoring), bound by written data processing agreements.</li>
            <li><strong>AI Model Providers:</strong> We send prompts and content to third-party AI model providers to generate outputs. These providers process data under their own terms and, where applicable, as processors on our behalf.</li>
            <li><strong>Legal Authorities:</strong> When required by law, court order, or to protect our rights, users, or the public.</li>
            <li><strong>Business Transfers:</strong> In connection with a merger, acquisition, financing, or sale of assets, subject to standard confidentiality protections.</li>
          </ul>
          <p className="text-sm">
            We have not sold or shared personal information (as defined by the CCPA/CPRA) in the preceding 12 months, and we do not knowingly sell or share personal information of consumers under 16.
          </p>
        </>
      ),
    },
    {
      id: "data-retention",
      icon: Lock,
      title: "7. Data Retention",
      content: (
        <p>
          We retain your information for as long as your account is active or as needed to provide the Services, comply with legal obligations (e.g., tax, accounting), resolve disputes, and enforce our agreements. Generated content is retained to maintain project history unless you delete it or close your account. Backup copies may persist for a limited period before being overwritten in the ordinary course of operations.
        </p>
      ),
    },
    {
      id: "your-rights",
      icon: UserCheck,
      title: "8. Your Rights and Choices",
      content: (
        <>
          <p><strong>EEA / UK residents (GDPR / UK GDPR):</strong> You have the right to access, rectify, erase, restrict or object to processing, data portability, and to withdraw consent. You also have the right to lodge a complaint with a supervisory authority.</p>
          <p><strong>California residents (CCPA/CPRA):</strong> You have the right to know, access, delete, correct, and receive a portable copy of your personal information; to opt out of any "sale" or "sharing" of personal information (we do not engage in either); to limit use of sensitive personal information; and to be free from unlawful discrimination for exercising these rights.</p>
          <p><strong>Other U.S. states (VA, CO, CT, UT, TX, OR, MT, and others as they take effect):</strong> You have similar rights to access, correct, delete, obtain a portable copy of your data, and opt out of targeted advertising, sale, or certain profiling.</p>
          <p>
            To exercise any right, email{" "}
            <a href="mailto:privacy@revven.com" className="text-primary hover:underline">privacy@revven.com</a>{" "}
            from the address associated with your account, or use in-app account controls. We will verify your request and respond within the timeframes required by applicable law (generally 30 days under GDPR and 45 days under U.S. state laws, extendable as permitted). You may designate an authorized agent to submit a request on your behalf. If we deny your request, you may appeal by replying to our response.
          </p>
        </>
      ),
    },
    {
      id: "international",
      icon: Globe,
      title: "9. International Data Transfers",
      content: (
        <p>
          Revven and certain of our service providers are located in the United States. When we transfer personal data from the EEA, UK, or Switzerland to a country not deemed to provide an adequate level of protection, we rely on appropriate safeguards such as the European Commission's Standard Contractual Clauses (SCCs), the UK International Data Transfer Addendum, and, where applicable, the EU-U.S. Data Privacy Framework and its UK Extension and Swiss-U.S. Extension. You may request a copy of the relevant safeguards by contacting us.
        </p>
      ),
    },
    {
      id: "security",
      icon: Lock,
      title: "10. Security",
      content: (
        <p>
          We implement administrative, technical, and physical safeguards designed to protect your information, including encryption in transit (TLS), access controls, and role-based permissions on our backend. No internet-based service can guarantee complete security. If we become aware of a personal data breach affecting your information, we will notify you and the relevant authorities as required by applicable law (e.g., Art. 33–34 GDPR, U.S. state breach-notification statutes).
        </p>
      ),
    },
    {
      id: "cookies",
      icon: Cookie,
      title: "11. Cookies and Tracking Technologies",
      content: (
        <>
          <p>
            We use strictly necessary cookies to operate the Services (e.g., authentication, security) and, with your consent where required, functional and analytics cookies to understand how the Services are used. You can manage cookie preferences through your browser settings or, where offered, our in-app cookie controls.
          </p>
          <p>
            We honor Global Privacy Control (GPC) signals as a valid opt-out of "sale" and "sharing" under U.S. state laws where required.
          </p>
        </>
      ),
    },
    {
      id: "children",
      icon: UserCheck,
      title: "12. Children's Privacy",
      content: (
        <p>
          Revven is not directed to children. We do not knowingly collect personal information from children under 16 (or the minimum age required in your jurisdiction, including 13 under the U.S. Children's Online Privacy Protection Act, "COPPA"). If you believe a child has provided us personal information, please contact{" "}
          <a href="mailto:privacy@revven.com" className="text-primary hover:underline">privacy@revven.com</a>{" "}
          and we will delete it.
        </p>
      ),
    },
    {
      id: "automated",
      icon: Gavel,
      title: "13. AI-Generated Content & Automated Processing",
      content: (
        <p>
          Revven uses artificial intelligence to generate outputs from your prompts and uploaded content. These generations are produced on demand at your direction and are not used to make decisions that produce legal or similarly significant effects about you within the meaning of Article 22 GDPR. We do not use your account data for automated decision-making that would legally affect you without human involvement.
        </p>
      ),
    },
    {
      id: "do-not-track",
      icon: Shield,
      title: "14. \"Do Not Track\" and Opt-Out Signals",
      content: (
        <p>
          Because there is no consistent industry standard for "Do Not Track" browser signals, we do not currently respond to them. We do, however, respond to Global Privacy Control (GPC) signals where required by law as described in Section 11.
        </p>
      ),
    },
    {
      id: "changes",
      icon: RefreshCw,
      title: "15. Changes to This Policy",
      content: (
        <p>
          We may update this Privacy Policy from time to time. We will notify you of material changes by posting the updated policy on our website, updating the "Effective Date," and, where required by law, providing additional notice (e.g., email or in-app notice). Your continued use of the Services after changes take effect constitutes acceptance of the updated policy.
        </p>
      ),
    },
    {
      id: "contact",
      icon: Mail,
      title: "16. Contact Us",
      content: (
        <>
          <p>If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us at:</p>
          <div className="mt-4 space-y-2">
            <p>
              <strong>Privacy inquiries:</strong>{" "}
              <a href="mailto:privacy@revven.com" className="text-primary hover:underline">privacy@revven.com</a>
            </p>
            <p>
              <strong>Website:</strong>{" "}
              <a href="https://revven.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">https://revven.com</a>
            </p>
          </div>
        </>
      ),
    },
    {
      id: "legal-notice",
      icon: Scale,
      title: "Legal Notice",
      content: (
        <p className="text-sm italic text-muted-foreground">
          This Privacy Policy is provided for general informational purposes and does not constitute legal advice. Compliance obligations depend on your specific circumstances; please consult a qualified attorney for advice tailored to your situation. Revven's backend infrastructure and authentication services are provided by our cloud platform partner; we are responsible for how we configure and use those services, while our platform partner is responsible for the underlying platform security and availability.
        </p>
      ),
    },
  ];

  return (
    <div className="v2-theme dark min-h-screen bg-background text-foreground">
      <Helmet>
        <title>Privacy Policy | Revven</title>
        <meta name="description" content="Revven's Privacy Policy explains how we collect, use, and protect your information in compliance with GDPR, CCPA/CPRA, and other applicable U.S. and EU privacy laws." />
        <link rel="canonical" href="https://revven.com/privacy" />
        <meta property="og:title" content="Privacy Policy | Revven" />
        <meta property="og:description" content="Revven's Privacy Policy explains how we collect, use, and protect your information in compliance with GDPR, CCPA/CPRA, and other applicable U.S. and EU privacy laws." />
        <meta property="og:url" content="https://revven.com/privacy" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary" />
      </Helmet>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/50 backdrop-blur-xl">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link to="/v2" className="flex items-center gap-2" aria-label="Revven home">
            <img src={logoUrl} alt="Revven" className="h-8 w-auto" />
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/v2" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-12 lg:py-20">
        {/* Hero */}
        <div className="mx-auto mb-16 max-w-3xl text-center">
          <h1 className="mb-6 text-4xl font-bold text-foreground lg:text-5xl">
            Privacy Policy
          </h1>
          <p className="text-lg text-muted-foreground">
            Effective Date: {effectiveDate} | Last Updated: {effectiveDate}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Written to align with the EU/UK GDPR, CCPA/CPRA, and other applicable U.S. state privacy laws.
          </p>
        </div>

        {/* Policy Content */}
        <article className="mx-auto max-w-4xl space-y-8">
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 rounded-lg border border-border bg-card p-6 lg:p-8"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <section.icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex-1 space-y-4 leading-relaxed text-muted-foreground">
                  <h2 className="text-xl font-semibold text-foreground">
                    {section.title}
                  </h2>
                  {section.content}
                </div>
              </div>
            </section>
          ))}
        </article>

        {/* Contact CTA */}
        <section className="mx-auto mt-16 max-w-3xl text-center">
          <h2 className="mb-4 text-2xl font-bold text-foreground">Questions about your privacy?</h2>
          <p className="mb-6 text-muted-foreground">
            If you have any questions or concerns about this Privacy Policy, please reach out to us.
          </p>
          <Button asChild>
            <a href="mailto:privacy@revven.com">
              <Mail className="mr-2 h-4 w-4" />
              Contact Privacy Team
            </a>
          </Button>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-border py-8">
        <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row">
          <p>© 2026 Revven. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/v2/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
