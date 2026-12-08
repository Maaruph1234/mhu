import { Link } from "react-router-dom";

const effective = "7 December 2026";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-6 py-14 text-slate-700">
        <Link to="/" className="text-sm font-medium text-accent hover:underline">
          ← mhuglobal.com
        </Link>
        <h1 className="mt-6 text-3xl font-bold text-slate-900">Privacy Policy</h1>
        <p className="mt-1 text-sm text-slate-500">
          How MHU collects, uses, stores, shares and protects personal information.
        </p>

        <table className="mt-6 w-full border border-slate-200 text-sm">
          <tbody>
            <Row k="Company" v="MHU GLOBAL INVESTMENT LTD" />
            <Row k="Application" v="MHU App" />
            <Row k="Effective date" v={effective} />
            <Row k="Website" v="www.mhuglobal.com" />
            <Row
              k="Privacy / support"
              v={
                <a className="text-accent hover:underline" href="mailto:support@mhuglobal.com">
                  support@mhuglobal.com
                </a>
              }
            />
            <Row k="Operating region" v="Nigeria only" />
          </tbody>
        </table>

        <H>1. Introduction</H>
        <p>
          MHU GLOBAL INVESTMENT LTD (&quot;MHU&quot;, &quot;we&quot;, &quot;our&quot; or &quot;us&quot;) respects the privacy
          of every customer who uses MHU App. This Privacy Policy explains how we collect, use, process, store, protect and
          share personal information when customers access or use our mobile application, website and related services.
        </p>
        <p className="mt-3">
          We aim to handle personal information in accordance with the Constitution of the Federal Republic of Nigeria 1999
          (as amended), particularly Section 37; the Nigeria Data Protection Act 2023; and other applicable Nigerian laws,
          regulations and regulatory requirements.
        </p>
        <p className="mt-3">
          By registering for or using MHU App, you acknowledge that you have been given access to this Privacy Policy. Where
          consent is the appropriate legal basis, we will request it separately and in a manner that meets applicable legal
          requirements.
        </p>

        <H>2. Information We Collect</H>
        <p>We may collect the following categories of information, depending on the services you use:</p>

        <SH>A. Personal identification information</SH>
        <UL
          items={[
            "Full legal name.",
            "Mobile telephone number.",
            "Email address.",
            "Residential address.",
            "National Identification Number (NIN), where required.",
            "Bank Verification Number (BVN), where required.",
            "Photograph or selfie for identity verification.",
          ]}
        />

        <SH>B. Financial information</SH>
        <UL
          items={[
            "Bank account details and related account identifiers.",
            "Virtual account and wallet information.",
            "Transaction records, transfer history and payment details.",
            "Transaction references, receipts, account balances and related financial activity.",
          ]}
        />

        <SH>C. Technical and device information</SH>
        <UL
          items={[
            "Device type, operating system and application version.",
            "IP address and technical identifiers.",
            "Login history and access records.",
            "Security, fraud-monitoring and application diagnostic information.",
          ]}
        />

        <SH>D. Logistics information</SH>
        <UL
          items={[
            "Pickup and delivery addresses.",
            "Recipient name and telephone number.",
            "Delivery instructions and delivery history.",
            "Location information where necessary for a specific delivery service and permitted by law.",
          ]}
        />

        <H>3. Why We Collect Personal Information</H>
        <p>We may process information for the following purposes:</p>
        <UL
          items={[
            "Creating, verifying and managing customer accounts.",
            "Completing KYC and identity verification requirements.",
            "Processing wallet-to-wallet and bank transfers.",
            "Providing airtime, data, electricity and cable television payments.",
            "Creating and managing virtual accounts.",
            "Processing, coordinating and tracking logistics and delivery orders.",
            "Preventing fraud, identity theft, unauthorised transactions and misuse.",
            "Meeting legal, regulatory, accounting and recordkeeping obligations.",
            "Providing customer support, investigating complaints and resolving disputes.",
            "Maintaining, securing and improving the application and its services.",
          ]}
        />

        <H>4. Legal Basis for Processing</H>
        <p>
          MHU will process personal information only where a lawful basis applies under the Nigeria Data Protection Act 2023.
          Depending on the activity, this may include performance of a contract, compliance with a legal obligation, the
          customer&apos;s consent, protection of vital interests, or legitimate interests pursued in a manner permitted by
          law.
        </p>
        <p className="mt-3">
          Where processing relies on consent, you may withdraw that consent. Withdrawal does not affect the lawfulness of
          processing carried out before the withdrawal. Some services may not be available if information essential to
          providing them cannot lawfully be processed.
        </p>

        <H>5. Identity Verification and KYC</H>
        <p>
          MHU may request NIN, BVN, photographs, selfies and other identification information to verify identity, prevent
          fraudulent account creation, meet applicable KYC and anti-money-laundering requirements, protect transactions and
          satisfy requirements imposed by authorised financial partners or regulators.
        </p>
        <p className="mt-3">
          Access to identity information will be restricted to authorised personnel and service providers who need it for
          legitimate purposes. MHU will not use identity information for unrelated purposes without an appropriate lawful
          basis.
        </p>

        <H>6. Sharing of Personal Information</H>
        <p>
          MHU does not sell customers&apos; personal information. We may share information where reasonably necessary for the
          relevant purpose with:
        </p>
        <UL
          items={[
            "Licensed banks and financial institutions.",
            "Payment gateways, payment processors and virtual-account or wallet providers.",
            "Identity verification and KYC service providers.",
            "Airtime, data, electricity and cable service providers.",
            "Logistics partners and delivery personnel, limited to information needed to complete a delivery.",
            "Technology hosting, security, analytics and support providers.",
            "Regulators, courts, law enforcement agencies and government authorities where legally required or permitted.",
          ]}
        />
        <p className="mt-3">
          We seek to share only information reasonably necessary for the relevant purpose and to put appropriate contractual
          and security safeguards in place with service providers.
        </p>

        <H>7. Data Storage and Security</H>
        <p>
          MHU will implement appropriate technical and organisational measures to protect personal information against
          unauthorised access, disclosure, loss, destruction, alteration and unlawful processing. Measures may include access
          controls, authentication, encryption where appropriate, monitoring, backups and confidentiality obligations.
        </p>
        <p className="mt-3">
          No electronic system or internet transmission can be guaranteed to be completely secure. MHU will nevertheless take
          reasonable and legally required steps to protect customer information.
        </p>

        <H>8. Data Retention</H>
        <p>
          MHU retains personal information only for as long as reasonably necessary for the purposes for which it was
          collected, including account administration, transaction processing, legal and regulatory compliance, dispute
          resolution, fraud prevention and recordkeeping.
        </p>
        <p className="mt-3">
          When information is no longer required, MHU will securely delete, anonymise or otherwise dispose of it, subject to
          applicable legal retention requirements. Closing an account does not automatically require deletion of records that
          must be retained by law or are otherwise lawfully required.
        </p>

        <H>9. Customer Rights</H>
        <p>
          Subject to the conditions and exceptions in applicable law, customers may have rights to:
        </p>
        <UL
          items={[
            "Request access to their personal information.",
            "Request correction of inaccurate or incomplete information.",
            "Request deletion where legally applicable.",
            "Withdraw consent where processing relies on consent.",
            "Object to certain processing activities.",
            "Request restriction of processing in applicable circumstances.",
            "Request data portability where applicable.",
            "Object to certain automated decisions where the law provides that right.",
            "Lodge a complaint with the Nigeria Data Protection Commission (NDPC).",
          ]}
        />
        <p className="mt-3">
          Requests may be sent to{" "}
          <a className="text-accent hover:underline" href="mailto:support@mhuglobal.com">support@mhuglobal.com</a>. MHU may
          request reasonable information to verify the identity of the requester. Some requests may be restricted where
          processing or retention is required or permitted by law.
        </p>
        <p className="mt-3">
          You can also close your account from the app (Profile → Delete account), or see{" "}
          <Link to="/delete-account" className="text-accent hover:underline">how to request account closure</Link>.
        </p>

        <H>10. Children&apos;s Privacy</H>
        <p>
          MHU&apos;s financial account services are intended for individuals who meet applicable legal age and eligibility
          requirements. We do not knowingly permit independent financial account registration by children where such
          registration is not legally permitted. Where parental or guardian authorisation is required by law, appropriate
          procedures must be followed.
        </p>

        <H>11. Cookies and Application Technologies</H>
        <p>
          Our website or application may use cookies, analytics tools and similar technologies to support security,
          performance and user experience. Where consent is legally required, we will request it before using the relevant
          technology. Customers may control certain cookie preferences through their browser or device settings.
        </p>

        <H>12. International Data Transfers</H>
        <p>
          MHU operates its services in Nigeria. However, some technology or payment service providers may process information
          using infrastructure located outside Nigeria. Where personal information is transferred outside Nigeria, MHU will
          ensure that the transfer satisfies the applicable requirements of the Nigeria Data Protection Act 2023, including
          applicable safeguards and conditions.
        </p>

        <H>13. Personal Data Breaches</H>
        <p>
          If a personal data breach occurs, MHU will investigate and take appropriate steps to contain, assess and mitigate
          its effects. Where legally required, MHU will notify the NDPC within the applicable statutory timeframe and inform
          affected customers without undue delay where the breach is likely to result in a high risk to their rights and
          freedoms.
        </p>

        <H>14. Third-Party Services</H>
        <p>
          Certain services available through MHU App are supported by external financial institutions, payment providers,
          telecommunications operators, utility providers and logistics partners. Those providers may have their own privacy
          notices and contractual responsibilities. Customers should review relevant third-party notices where appropriate.
        </p>

        <H>15. Changes to This Privacy Policy</H>
        <p>
          MHU may update this Privacy Policy to reflect changes in law, services, technology or business operations. Material
          changes will be communicated through the application, website, email or other appropriate channels. The latest
          version will be published on our official website.
        </p>

        <H>16. Contact Us</H>
        <p>
          MHU GLOBAL INVESTMENT LTD<br />
          Privacy and Data Protection Enquiries<br />
          Email:{" "}
          <a className="text-accent hover:underline" href="mailto:support@mhuglobal.com">support@mhuglobal.com</a>
          <br />
          Website: www.mhuglobal.com
        </p>

        <p className="mt-10 text-center text-xs uppercase tracking-wider text-slate-400">End of Privacy Policy</p>
      </div>
    </div>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">{children}</h2>;
}

function SH({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-1 mt-4 font-semibold text-slate-800">{children}</h3>;
}

function UL({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-6">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <tr className="border-b border-slate-200 last:border-0">
      <td className="w-40 bg-slate-50 px-3 py-2 font-medium text-slate-600">{k}</td>
      <td className="px-3 py-2">{v}</td>
    </tr>
  );
}
