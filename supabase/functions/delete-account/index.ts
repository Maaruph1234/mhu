// Supabase Edge Function: delete-account
// Deploy with: supabase functions deploy delete-account
//
// Closes the signed-in user's account (Google Play requires in-app account
// deletion). Body: { password: string } -- re-entered to confirm it's really
// the owner.
//
// What it does:
//  - refuses while the wallet still holds money or a transaction is pending
//  - marks the account inactive (users.account_status / deactivated_at) and
//    bans the login for good
// What it deliberately does NOT do: delete ANY data -- KYC details, uploaded
// documents and transaction records are retained in case authorities require
// them (stated in the privacy policy).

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const service = createClient(SUPABASE_URL, SERVICE_KEY);
    const authClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const {
      data: { user },
    } = await authClient.auth.getUser();
    if (!user?.email) return json({ error: "Not authenticated" }, { status: 401 });

    const { password } = await req.json();
    if (!password) return json({ error: "Enter your password to confirm." }, { status: 400 });

    // Re-check the password.
    const check = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password }),
    });
    if (!check.ok) return json({ error: "That password is incorrect." }, { status: 401 });

    const { data: row } = await service.from("users").select("wallet_balance").eq("id", user.id).maybeSingle();
    const balance = Number(row?.wallet_balance ?? 0);
    if (balance >= 1) {
      return json(
        { error: `Your wallet still has ₦${balance.toLocaleString("en-NG")}. Spend or withdraw it first, then delete your account.` },
        { status: 400 }
      );
    }
    const { count: pending } = await service
      .from("transactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "pending");
    if ((pending ?? 0) > 0) {
      return json({ error: "You have a pending transaction. Wait for it to finish, then try again." }, { status: 400 });
    }

    // DEACTIVATE, don't erase: KYC data (name, email, phone, NIN, passport,
    // utility bill) and transactions are kept, marked inactive, so they can be
    // produced for regulators / law enforcement if legally required.
    const { error: upErr } = await service
      .from("users")
      .update({ account_status: "inactive", deactivated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (upErr) return json({ error: upErr.message }, { status: 500 });
    await service.from("xpresswallet_accounts").update({ status: "INACTIVE" }).eq("user_id", user.id);

    // Lock the login out (can't sign in or refresh); data stays untouched.
    const { error: authErr } = await service.auth.admin.updateUserById(user.id, {
      ban_duration: "876000h",
    });
    if (authErr) return json({ error: authErr.message }, { status: 500 });

    return json({ success: true });
  } catch (err) {
    return json({ error: (err as Error).message }, { status: 500 });
  }
});
