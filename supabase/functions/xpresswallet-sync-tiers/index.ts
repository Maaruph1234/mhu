// Supabase Edge Function: xpresswallet-sync-tiers
// Deploy with: supabase functions deploy xpresswallet-sync-tiers
//
// Xpress Wallet is the source of truth for a customer's tier (it decides the
// limits). This copies each customer's real tier (GET /customer/{id}) into
// users.kyc_tier so MHU shows what Xpress Wallet shows -- fixes users who were
// upgraded on their dashboard/API but still show the old tier in our app.
// Runs on a schedule (see setup_tier_sync.sql) and can be called by hand.
// Body (optional): { userId?: string } to sync just one user.

import { createClient } from "npm:@supabase/supabase-js@2";
import { xwLogin, xwAuthHeaders, XW_BASE_URL } from "../_shared/xpresswallet-auth.ts";

const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const tierOf = (j: any): number => {
  const raw = j?.customer?.tier ?? j?.data?.customer?.tier ?? j?.data?.tier ?? j?.tier;
  return Number(String(raw ?? "").match(/[123]/)?.[0] ?? 0);
};

Deno.serve(async (req) => {
  try {
    const body = await req.json().catch(() => ({}));
    let q = service.from("xpresswallet_accounts").select("user_id, xw_customer_id");
    if (body?.userId) q = q.eq("user_id", body.userId);
    const { data: accounts, error } = await q.limit(500);
    if (error) throw error;
    if (!accounts?.length) return Response.json({ checked: 0, updated: 0 });

    const ids = accounts.map((a) => a.user_id);
    const { data: users } = await service.from("users").select("id, kyc_tier").in("id", ids);
    const current = new Map((users ?? []).map((u: any) => [u.id, Number(u.kyc_tier ?? 1)]));

    const tokens = await xwLogin();
    let updated = 0;
    const changes: unknown[] = [];

    for (const a of accounts) {
      if (!a.xw_customer_id) continue;
      try {
        const r = await fetch(`${XW_BASE_URL}/customer/${a.xw_customer_id}`, { headers: xwAuthHeaders(tokens) });
        const j = await r.json().catch(() => ({}));
        const xwTier = tierOf(j);
        if (!r.ok || xwTier < 1) continue;
        if (xwTier !== current.get(a.user_id)) {
          await service.from("users").update({ kyc_tier: xwTier }).eq("id", a.user_id);
          updated++;
          changes.push({ user: a.user_id, from: current.get(a.user_id), to: xwTier });
        }
      } catch (e) {
        console.log("xpresswallet-sync-tiers: customer failed", a.xw_customer_id, (e as Error).message);
      }
    }
    console.log("xpresswallet-sync-tiers:", JSON.stringify({ checked: accounts.length, updated, changes }));
    return Response.json({ checked: accounts.length, updated, changes });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
});
