// Supabase Edge Function: tier3-sync-xpress
// Deploy with: supabase functions deploy tier3-sync-xpress
//
// Runs every minute (pg_cron, see setup_tier3_sync.sql). For each Tier 3
// submission you approved in Supabase (status = 'approved', purpose = 'tier3')
// that hasn't been pushed yet, it calls Xpress Wallet
//   PUT /customer/{id}  { "tier": "TIER_3" }
// reads the customer back, and ONLY if Xpress Wallet reports Tier 3 does it
// set users.kyc_tier = 3. If they refuse, the row stays unsynced and is retried
// (the error is stored in xw_sync_error so you can see why).

import { createClient } from "npm:@supabase/supabase-js@2";
import { xwLogin, xwAuthHeaders, XW_BASE_URL } from "../_shared/xpresswallet-auth.ts";

const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const tierNumber = (t: unknown) => Number(String(t ?? "").match(/[123]/)?.[0] ?? 0);

Deno.serve(async () => {
  try {
    const { data: rows, error } = await service
      .from("tier3_verifications")
      .select("id, user_id")
      .eq("status", "approved")
      .eq("purpose", "tier3")
      .is("xw_synced_at", null)
      .limit(20);
    if (error) throw error;
    if (!rows?.length) return Response.json({ processed: 0 });

    const tokens = await xwLogin();
    const results: unknown[] = [];

    for (const r of rows) {
      try {
        const { data: acct } = await service
          .from("xpresswallet_accounts")
          .select("xw_customer_id")
          .eq("user_id", r.user_id)
          .maybeSingle();
        if (!acct?.xw_customer_id) {
          await service.from("tier3_verifications").update({ xw_sync_error: "No Xpress Wallet customer yet" }).eq("id", r.id);
          continue;
        }
        const url = `${XW_BASE_URL}/customer/${acct.xw_customer_id}`;
        const put = await fetch(url, {
          method: "PUT",
          headers: { ...xwAuthHeaders(tokens), "Content-Type": "application/json" },
          body: JSON.stringify({ tier: "TIER_3" }),
        });
        const putJson = await put.json().catch(() => ({}));
        console.log("tier3-sync-xpress: PUT", r.id, JSON.stringify({ http: put.status, body: putJson }));

        const after = await fetch(url, { headers: xwAuthHeaders(tokens) });
        const afterJson = await after.json().catch(() => ({}));
        const tier = tierNumber(afterJson?.customer?.tier);

        if (tier >= 3) {
          await service.from("users").update({ kyc_tier: 3 }).eq("id", r.user_id);
          await service
            .from("tier3_verifications")
            .update({ xw_synced_at: new Date().toISOString(), xw_sync_error: null })
            .eq("id", r.id);
          results.push({ id: r.id, ok: true });
        } else {
          const msg = String(putJson?.message ?? `Xpress Wallet tier is ${tier}`).slice(0, 200);
          await service.from("tier3_verifications").update({ xw_sync_error: msg }).eq("id", r.id);
          results.push({ id: r.id, ok: false, error: msg });
        }
      } catch (e) {
        await service.from("tier3_verifications").update({ xw_sync_error: (e as Error).message.slice(0, 200) }).eq("id", r.id);
      }
    }
    return Response.json({ processed: rows.length, results });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
});
