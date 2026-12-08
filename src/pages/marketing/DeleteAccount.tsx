import { Link } from "react-router-dom";

export default function DeleteAccount() {
  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-3xl px-6 py-14 text-slate-700">
        <Link to="/" className="text-sm font-medium text-accent hover:underline">
          ← mhuglobal.com
        </Link>
        <h1 className="mt-6 text-3xl font-bold text-slate-900">Delete your MHU account</h1>

        <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">In the app (fastest)</h2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Open the MHU app and go to <b>Profile</b>.</li>
          <li>Tap <b>Delete account</b>.</li>
          <li>Enter your password to confirm.</li>
        </ol>
        <p className="mt-3">Your wallet balance must be ₦0 and you must have no pending transactions.</p>

        <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">Can&apos;t use the app?</h2>
        <p>
          Email <a className="text-accent hover:underline" href="mailto:support@mhuglobal.com">support@mhuglobal.com</a>{" "}
          from the email address on your account with the subject &quot;Delete my account&quot;. We will confirm it&apos;s you and
          process the request.
        </p>

        <h2 className="mb-2 mt-8 text-lg font-semibold text-slate-900">What happens</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li><b>Deactivated:</b> your account is marked inactive and you can no longer sign in or use the wallet.</li>
          <li><b>Kept (securely, not used for anything else):</b> your verification (KYC) details and documents and your transaction records. As a financial service we must retain them, and may be required to provide them to regulators or law enforcement.</li>
        </ul>
        <p className="mt-6 text-sm text-slate-500">
          See our <Link to="/privacy" className="text-accent hover:underline">Privacy Policy</Link> for more.
        </p>
      </div>
    </div>
  );
}
