import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import { isDemoMode } from "../../lib/demoMode";

interface Status {
  daily_limit: number;
  used: number;
  remaining: number;
}

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

// Shows how much of today's transfer limit is left. Turns amber when 30% or
// less remains, red once the limit is reached.
export function DailyLimitBar({ refreshKey }: { refreshKey?: unknown }) {
  const [s, setS] = useState<Status | null>(null);

  useEffect(() => {
    if (isDemoMode) return;
    supabase.rpc("my_daily_transfer_status").then(({ data }) => {
      if (data) setS(data as Status);
    });
  }, [refreshKey]);

  if (!s) return null;
  const pctLeft = s.daily_limit > 0 ? (s.remaining / s.daily_limit) * 100 : 0;
  const reached = s.remaining <= 0;
  const near = !reached && pctLeft <= 30;
  const color = reached ? "bg-red-500" : near ? "bg-amber-500" : "bg-accent";
  const box = reached ? "border-red-200 bg-red-50" : near ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white";
  const usedPct = Math.min(100, 100 - pctLeft);

  return (
    <div className={`rounded-xl border px-5 py-4 ${box}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900">Daily transfer limit</p>
        <p className="text-sm text-slate-600">
          {reached ? "Limit reached" : `${naira(s.remaining)} left of ${naira(s.daily_limit)}`}
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${usedPct}%` }} />
      </div>
      {(reached || near) && (
        <p className="mt-2 text-xs text-slate-600">
          {reached
            ? "You've reached today's limit. It resets at midnight."
            : "You're close to today's limit."}{" "}
          <Link to="/dashboard/profile" className="font-medium text-accent hover:underline">
            Raise your limit →
          </Link>
        </p>
      )}
    </div>
  );
}
