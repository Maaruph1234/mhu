// Supabase Edge Function: xpresswallet-upgrade-tier
// Deploy with: supabase functions deploy xpresswallet-upgrade-tier
//
// Upgrades the signed-in user's existing Xpress Wallet customer to Tier 2
// using the NIN verified at signup. Based on Xpress Wallet's Postman
// collection (PUT /customer/{id} accepts `tier`; POST /wallet accepts `nin`).
// That is NOT in their docs site, so the result is read back from the API
// (GET /customer/{id}) and only then written to users.kyc_tier -- we never
// assume the upgrade worked. Everything is logged to see what they do.
//
// Optional body: { tier: "TIER_2" } (default). TIER_3 needs a utility bill
// per the SLA and isn't requested here.

import { createClient } from "npm:@supabase/supabase-js@2";
import { xwLogin, xwAuthHeaders, XW_BASE_URL } from "../_shared/xpresswallet-auth.ts";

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
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const tierNumber = (t: unknown) => Number(String(t ?? "").match(/[123]/)?.[0] ?? 0);
// Xpress Wallet's GET /customer response nests the tier a few ways; accept all.
const customerTier = (j: any) => j?.customer?.tier ?? j?.data?.customer?.tier ?? j?.data?.tier ?? j?.tier;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const anonClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
    } = await anonClient.auth.getUser();
    if (!user) return json({ error: "Not authenticated" }, { status: 401 });

    const { data: xwAccount } = await service
      .from("xpresswallet_accounts")
      .select("xw_customer_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!xwAccount?.xw_customer_id) {
      return json({ error: "Set up your funding account first (Fund Wallet)" }, { status: 400 });
    }

    // Body: { nin?: string, passportPath?: string }. The NIN is what the user
    // typed now (else the one verified at signup); the passport photo was
    // uploaded by the client to the private tier3-documents bucket first.
    const body = await req.json().catch(() => ({}));
    const { data: row } = await service.from("users").select("verified_nin").eq("id", user.id).maybeSingle();
    const typedNin = String(body?.nin ?? "").replace(/\D/g, "");
    const nin = typedNin || String(row?.verified_nin ?? "").replace(/\D/g, "");
    if (nin.length !== 11) {
      return json({ error: "Enter your 11-digit NIN to upgrade." }, { status: 400 });
    }

    const passportPath = typeof body?.passportPath === "string" ? body.passportPath : "";
    let submissionId: string | null = null;
    if (passportPath) {
      if (!passportPath.startsWith(`${user.id}/`)) {
        return json({ error: "That passport file doesn't belong to you" }, { status: 403 });
      }
      const { data: ins, error: insErr } = await service
        .from("tier3_verifications")
        .insert({ user_id: user.id, document_type: "passport", document_url: passportPath, status: "pending", purpose: "tier2" })
        .select("id")
        .single();
      if (insErr) return json({ error: insErr.message }, { status: 500 });
      submissionId = ins.id;
    } else {
      const { data: prev } = await service
        .from("tier3_verifications")
        .select("id")
        .eq("user_id", user.id)
        .eq("purpose", "tier2")
        .order("submitted_at", { ascending: false })
        .limit(1);
      if (!prev?.length) {
        return json({ error: "Upload a passport photograph to upgrade to Tier 2." }, { status: 400 });
      }
      submissionId = prev[0].id;
    }

    const tokens = await xwLogin();
    const url = `${XW_BASE_URL}/customer/${xwAccount.xw_customer_id}`;

    const before = await fetch(url, { headers: xwAuthHeaders(tokens) });
    const beforeJson = await before.json().catch(() => ({}));
    const currentTier = tierNumber(customerTier(beforeJson));
    if (currentTier >= 2) {
      await service.from("users").update({ kyc_tier: currentTier }).eq("id", user.id);
      return json({ success: true, tier: currentTier, message: `You're already on Tier ${currentTier}.` });
    }

    // Xpress Wallet's documented call: PUT /customer/{id} with just { tier }.
    // Try exactly that first; if the tier doesn't change, retry once with the
    // NIN included in case their side wants it.
    let put!: Response;
    let putJson: any = {};
    let newTier = 0;
    for (const payload of [{ tier: "TIER_2" }, { tier: "TIER_2", nin }]) {
      put = await fetch(url, {
        method: "PUT",
        headers: { ...xwAuthHeaders(tokens), "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      putJson = await put.json().catch(() => ({}));
      console.log("xpresswallet-upgrade-tier: PUT", JSON.stringify({ sent: Object.keys(payload), http: put.status, body: putJson }));

      // Trust only what Xpress Wallet reports back now.
      const after = await fetch(url, { headers: xwAuthHeaders(tokens) });
      const afterJson = await after.json().catch(() => ({}));
      newTier = tierNumber(customerTier(afterJson));
      console.log("xpresswallet-upgrade-tier: tier after", newTier);
      if (newTier >= 2) break;
    }

    if (newTier >= 2) {
      await service.from("users").update({ kyc_tier: newTier, verified_nin: nin }).eq("id", user.id);
      if (submissionId) await service.from("tier3_verifications").update({ status: "approved" }).eq("id", submissionId);
      return json({ success: true, tier: newTier, message: `Upgraded to Tier ${newTier}.` });
    }

    // Xpress Wallet didn't upgrade automatically. We keep the NIN and passport
    // on file (pending) so our team can complete it with them; not an error.
    await service.from("users").update({ verified_nin: nin }).eq("id", user.id);
    console.log("xpresswallet-upgrade-tier: not upgraded automatically", JSON.stringify(putJson));
    return json({
      success: true,
      tier: 1,
      pending: true,
      message:
        putJson?.message && !put.ok
          ? `Your NIN and passport are saved. Xpress Wallet said: ${String(putJson.message).slice(0, 120)}. Our team will follow up.`
          : "Your NIN and passport have been received. Our team will complete your Tier 2 upgrade shortly.",
    });
  } catch (err) {
    return json({ error: (err as Error).message }, { status: 500 });
  }
});
