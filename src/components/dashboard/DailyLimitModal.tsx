import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";

/** True when a transfer failed because the daily transfer limit was exceeded. */
export const isDailyLimitError = (message: string) => /daily transfer limit/i.test(message);

export function DailyLimitModal({ onClose }: { onClose: () => void }) {
  const [tier, setTier] = useState(1);
  useEffect(() => {
    supabase.rpc("my_daily_transfer_status").then(({ data }) => {
      if (data?.tier) setTier(Number(data.tier));
    });
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-slate-900">OOPS!</h3>
        <p className="mt-2 text-sm text-slate-500">
          {tier >= 3
            ? "You've reached today's daily transaction limit. It resets at midnight."
            : `Exceeded the Tier ${tier} Daily Transaction Limit today. Upgrade your account tier to increase your daily limit.`}
        </p>
        {tier < 3 ? (
          <Link
            to="/dashboard/profile"
            onClick={onClose}
            className="mt-5 block w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white"
          >
            Update now
          </Link>
        ) : (
          <button onClick={onClose} className="mt-5 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white">
            OK
          </button>
        )}
      </div>
    </div>
  );
}
