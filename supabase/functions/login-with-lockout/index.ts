// Supabase Edge Function: login-with-lockout
// Deploy with: supabase functions deploy login-with-lockout
//
// Password sign-in with brute-force protection. Both apps call this instead of
// signInWithPassword directly. Rules (per email address):
//   - every 3 wrong passwords in a row locks sign-in: 15 minutes the first
//     time, 1 hour the second time, 24 hours from then on
//   - a correct password resets the counter
// On success it returns the Supabase session; the client then calls
// auth.setSession(...) with it. Wrong-credential and unknown-email responses are
// identical, so this can't be used to discover which emails have accounts.

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "Content-Type": "application/json", ...corsHeaders, ...(init.headers ?? {}) },
  });
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const MAX_ATTEMPTS = 3;
const lockMinutes = (level: number) => (level <= 1 ? 15 : level === 2 ? 60 : 24 * 60);
const waitText = (ms: number) => {
  const m = Math.ceil(ms / 60000);
  return m >= 60 ? `${Math.ceil(m / 60)} hour(s)` : `${m} minute(s)`;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { email: rawEmail, password } = await req.json();
    const email = String(rawEmail ?? "").trim().toLowerCase();
    if (!email || !password) return json({ error: "Enter your email and password." }, { status: 400 });

    const service = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: row } = await service.from("login_attempts").select("*").eq("email", email).maybeSingle();

    if (row?.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
      const left = new Date(row.locked_until).getTime() - Date.now();
      return json(
        {
          error: `Too many wrong attempts. Try again in ${waitText(left)}, or reset your password.`,
          locked: true,
          locked_until: row.locked_until,
        },
        { status: 429 }
      );
    }

    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json().catch(() => ({}));

    if (res.ok && body?.access_token) {
      if (row) await service.from("login_attempts").delete().eq("email", email);
      return json({ session: body });
    }

    const wrongCreds = body?.error_code === "invalid_credentials" || /invalid login credentials/i.test(String(body?.msg ?? body?.message ?? ""));
    if (!wrongCreds) {
      // e.g. email not confirmed -- pass through, don't count it as a guess.
      return json({ error: String(body?.msg ?? body?.message ?? "Could not sign in.") }, { status: 400 });
    }

    const count = (row?.failed_count ?? 0) + 1;
    let locked_until: string | null = null;
    let message = "Invalid email or password.";
    if (count % MAX_ATTEMPTS === 0) {
      const mins = lockMinutes(count / MAX_ATTEMPTS);
      locked_until = new Date(Date.now() + mins * 60000).toISOString();
      message = `Too many wrong attempts. Sign-in is locked for ${waitText(mins * 60000)}. You can reset your password instead.`;
    } else {
      const left = MAX_ATTEMPTS - (count % MAX_ATTEMPTS);
      message = `Invalid email or password. ${left} attempt${left === 1 ? "" : "s"} left before sign-in is locked.`;
    }
    await service
      .from("login_attempts")
      .upsert({ email, failed_count: count, locked_until, last_failed_at: new Date().toISOString() });
    return json({ error: message, locked: !!locked_until, locked_until }, { status: locked_until ? 429 : 401 });
  } catch (err) {
    return json({ error: (err as Error).message }, { status: 500 });
  }
});
