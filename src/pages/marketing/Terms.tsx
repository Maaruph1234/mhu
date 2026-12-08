import { Link } from "react-router-dom";

const effective = "7 December 2026";

export default function Terms() {
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-6 py-14 text-slate-700">
        <Link to="/" className="text-sm font-medium text-accent hover:underline">
          ← mhuglobal.com
        </Link>
        <h1 className="mt-6 text-3xl font-bold text-slate-900">Terms and Conditions</h1>
        <p className="mt-1 text-sm text-slate-500">Rules governing registration and use of MHU App and its services.</p>

        <table className="mt-6 w-full border border-slate-200 text-sm">
          <tbody>
            <Row k="Company" v="MHU GLOBAL INVESTMENT LTD" />
            <Row k="Application" v="MHU App" />
            <Row k="Effective date" v={effective} />
            <Row k="Website" v="www.mhuglobal.com" />
            <Row
              k="Support"
              v={
                <a className="text-accent hover:underline" href="mailto:support@mhuglobal.com">
                  support@mhuglobal.com
                </a>
              }
            />
            <Row k="Operating region" v="Nigeria only" />
          </tbody>
        </table>

        <H>{"1. Acceptance of Terms"}</H>
        <p>{"These Terms and Conditions govern access to and use of MHU App. By downloading, registering, accessing or using the application, you agree to comply with these Terms, the Privacy Policy and applicable Nigerian laws. If you do not agree, you should discontinue using the application."}</p>
        <H>{"2. About MHU App"}</H>
        <p>{"MHU App is a digital platform operated by MHU GLOBAL INVESTMENT LTD, providing access to selected digital financial, payment and logistics services. Services may include MHU wallet services, MHU-to-MHU transfers, transfers to other Nigerian banks, airtime and data purchases, electricity and cable television payments, virtual account services, and logistics and delivery services."}</p>
        <p className="mt-3">{"Certain services may be provided through authorised third-party financial institutions, payment processors, technology providers and service partners. The availability of a service does not by itself mean that MHU is the licensed bank, deposit-taking institution or regulated payment provider responsible for that service. The role and responsibilities of the relevant licensed partner will apply where appropriate."}</p>
        <H>{"3. Eligibility and Registration"}</H>
        <p>{"To create and operate an account, customers must meet applicable legal age and eligibility requirements, provide accurate and genuine information, provide identification documents where required, complete applicable KYC verification, provide valid contact details and agree to these Terms."}</p>
        <p className="mt-3">{"MHU may decline an application or restrict an account where verification requirements are not satisfied or where permitted or required by law."}</p>
        <H>{"4. Customer Account Security"}</H>
        <p>{"Customers are responsible for maintaining the confidentiality of their account credentials. Customers must keep passwords and PINs confidential, never disclose OTPs, protect their mobile devices, report suspected unauthorised access promptly and avoid sharing account credentials with third parties."}</p>
        <p className="mt-3">{"MHU staff will not require customers to disclose their passwords, PINs or OTPs. Customers must report suspected fraud or unauthorised activity through official support channels immediately."}</p>
        <H>{"5. Wallet Services"}</H>
        <p>{"Where wallet services are available, customers may use their wallets for permitted transactions, subject to applicable limits, KYC requirements and financial-partner conditions. Wallet services may include receiving funds, sending funds, internal wallet transfers, funding or withdrawal facilities where supported, and payment for supported services."}</p>
        <p className="mt-3">{"Wallet balances, account limits and transaction capabilities may depend on customer verification levels and the requirements of the relevant financial partner. Customers must not use MHU App to receive or transfer funds obtained through unlawful activities."}</p>
        <H>{"6. Bank Transfers"}</H>
        <p>{"Customers may initiate transfers to supported Nigerian bank accounts. Before confirming a transfer, customers should verify the beneficiary name, destination bank, account number, amount and applicable charges."}</p>
        <p className="mt-3">{"Customers are responsible for ensuring that transfer instructions are accurate. A transfer to an incorrect beneficiary may not be automatically reversible. Recovery or reversal will be subject to applicable banking rules, partner procedures, beneficiary cooperation and the circumstances of the transaction."}</p>
        <H>{"7. Airtime, Data and Bill Payments"}</H>
        <p>{"MHU may facilitate purchases of airtime, data subscriptions, electricity tokens and cable television subscriptions. Customers must check the telephone number, network, plan, meter number or decoder account details before confirming payment."}</p>
        <p className="mt-3">{"A completed digital purchase may not be refundable where the service has already been delivered or consumed, except where a refund or reversal is required by law or applicable provider rules. Failed or incomplete transactions will be investigated under the applicable provider's procedures."}</p>
        <H>{"8. Virtual Accounts"}</H>
        <p>{"MHU may provide virtual account facilities through participating financial institutions or payment partners. Virtual-account availability, ownership, limits, funding and usage requirements may be governed by the relevant provider's terms and regulatory requirements. Customers must not use virtual accounts for fraudulent, illegal or unauthorised transactions."}</p>
        <H>{"9. Logistics and Delivery Services"}</H>
        <p>{"MHU may provide delivery and logistics services through its own operations or third-party delivery partners. Customers must provide accurate pickup and delivery details and ensure that items submitted for delivery are lawful and properly packaged."}</p>
        <p className="mt-3">{"MHU may decline prohibited, dangerous, illegal or restricted items. Delivery times are estimates unless expressly confirmed otherwise. MHU will investigate complaints relating to missing, damaged, delayed or incorrectly delivered items. Liability for loss or damage will be assessed in accordance with applicable law, the delivery arrangement and any validly disclosed limitation of liability."}</p>
        <H>{"10. Fees and Charges"}</H>
        <p>{"Applicable fees and transaction charges will be disclosed before customers authorise transactions, where practicable and required by law. Fees may include transfer charges, payment processing charges, service fees, third-party provider charges and applicable statutory taxes or levies."}</p>
        <p className="mt-3">{"Any commission or service revenue MHU receives from a provider is separate from customer-facing charges. Customers are entitled to clear disclosure of charges payable by them. MHU will not impose undisclosed charges contrary to applicable law."}</p>
        <H>{"11. Transaction Limits"}</H>
        <p>{"Transaction limits may depend on KYC verification level, applicable CBN requirements, financial-partner policies, account risk assessments, regulatory restrictions and service-specific limitations. MHU may update or restrict limits where required by law or an authorised financial partner."}</p>
        <H>{"12. Prohibited Activities"}</H>
        <p>{"Customers must not:"}</p>
        <ul className="mt-2 list-disc space-y-1 pl-6">
          <li>{"Use MHU App for fraud, money laundering, terrorist financing or other unlawful activity."}</li>
          <li>{"Provide false identity information or use another person's account without lawful authority."}</li>
          <li>{"Attempt to hack, disrupt or gain unauthorised access to the application or another customer's account."}</li>
          <li>{"Exploit application errors for financial gain."}</li>
          <li>{"Process unlawful transactions or interfere with MHU's systems and security controls."}</li>
        </ul>
        <p className="mt-3">{"MHU may investigate suspected violations and take protective action permitted or required by law."}</p>
        <H>{"13. Account Suspension and Termination"}</H>
        <p>{"MHU may temporarily restrict, suspend or terminate an account where fraud or suspicious activity is detected, the customer violates these Terms, required KYC documents are not provided, a competent authority or authorised financial partner directs a restriction, the account presents a security or regulatory risk, or continued operation would violate applicable law."}</p>
        <p className="mt-3">{"Where legally permitted, customers will be informed of the reason for significant restrictions. Customers may request account closure through official support channels, subject to pending transactions, legal requirements and outstanding obligations."}</p>
        <H>{"14. Service Availability"}</H>
        <p>{"MHU aims to provide reliable access to its services. Services may be unavailable due to scheduled maintenance, internet or telecommunications failure, banking network interruptions, third-party provider downtime, security incidents, government or regulatory restrictions, or events beyond reasonable operational control. MHU will take reasonable steps to restore affected services."}</p>
        <H>{"15. Customer Responsibilities"}</H>
        <p>{"Customers agree to provide truthful information, use the application lawfully, confirm transaction details before authorisation, maintain account security, report suspicious activity promptly, cooperate with lawful verification procedures and respect the rights of other customers and service providers."}</p>
        <H>{"16. Intellectual Property"}</H>
        <p>{"Rights relating to MHU's trademarks, logos, application design, branding, software and original content belong to MHU GLOBAL INVESTMENT LTD or its respective licensors. Customers must not reproduce, copy, distribute, modify or commercially exploit MHU intellectual property without written permission."}</p>
        <H>{"17. Limitation of Liability"}</H>
        <p>{"Nothing in these Terms excludes or limits liability that cannot legally be excluded or limited under Nigerian law. Subject to that requirement, MHU will not be responsible for losses arising solely from events beyond its reasonable control, incorrect information supplied by customers, or unauthorised access caused by a customer's disclosure of credentials."}</p>
        <p className="mt-3">{"This clause does not remove MHU's responsibility for its own negligence, unlawful conduct, contractual obligations or responsibilities imposed by applicable law."}</p>
        <H>{"18. Amendments"}</H>
        <p>{"MHU may revise these Terms to reflect changes in services, operations or applicable laws. Customers will be notified of material changes through appropriate channels. Continued use after the effective date of revised Terms will constitute acceptance only where legally permitted."}</p>
        <H>{"19. Governing Law and Disputes"}</H>
        <p>{"These Terms are governed by the laws of the Federal Republic of Nigeria. Disputes will be handled in accordance with applicable Nigerian dispute-resolution procedures and the jurisdiction of competent Nigerian courts."}</p>
        <H>{"20. Contact Information"}</H>
        <p>{"MHU GLOBAL INVESTMENT LTD Email: support@mhuglobal.com Website: www.mhuglobal.com"}</p>
      </div>
    </div>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">{children}</h2>;
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <tr className="border-b border-slate-200 last:border-0">
      <td className="w-40 bg-slate-50 px-3 py-2 font-medium text-slate-900">{k}</td>
      <td className="px-3 py-2">{v}</td>
    </tr>
  );
}
