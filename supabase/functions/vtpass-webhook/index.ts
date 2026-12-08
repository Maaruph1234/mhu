// Supabase Edge Function: vtpass-webhook
// Deploy with: supabase functions deploy vtpass-webhook --no-verify-jwt
//
// VTpass calls this when a transaction reaches its FINAL state ("Transaction
// Update Webhook", vtpass.com/documentation/transaction-update-webhook-api):
//   { type: "transaction-update",
//     data: { code, content: { transactions: { status, ... } },
//             requestId, response_description, ... } }
// The real state is data.content.transactions.status: "delivered", "failed",
// or "reversed" (code "040", money returned to our VTpass wallet). We look the
// purchase up by requestId (= transactions.reference) and either mark it
// successful or refund the customer -- see _shared/vtpass-settle.ts.
//
// --no-verify-jwt: VTpass has no Supabase session. VTpass documents no
// signature scheme, so the shared secret in the URL is the only check:
//   supabase secrets set VTPASS_WEBHOOK_SECRET=<long random string>
//   Callback URL (VTpass dashboard -> Settings -> API):
//   https://<project-ref>.supabase.co/functions/v1/vtpass-webhook?secret=<same string>
// Unlike the Xpress Wallet webhook this FAILS CLOSED: with no secret set, it
// refuses every request, since this endpoint can move customers' money.
//
// VTpass expects a prompt {"response":"success"} acknowledgement.

import { createClient } from "npm:@supabase/supabase-js@2";
import { settleVtpassTransaction } from "../_shared/vtpass-settle.ts";

const WEBHOOK_SECRET = Deno.env.get("VTPASS_WEBHOOK_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const ack = () =>
  new Response(JSON.stringify({ response: "success" }), { headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  try {
    if (!WEBHOOK_SECRET) {
      console.error("vtpass-webhook: VTPASS_WEBHOOK_SECRET is not set; refusing all requests");
      return new Response(JSON.stringify({ error: "Webhook not configured" }), { status: 503 });
    }
    const url = new URL(req.url);
    if (url.searchParams.get("secret") !== WEBHOOK_SECRET) {
      console.error("vtpass-webhook: rejected, secret missing or wrong");
      return new Response(JSON.stringify({ error: "Invalid webhook secret" }), { status: 401 });
    }

    const payload = await req.json().catch(() => ({}));
    console.log("vtpass-webhook: received", JSON.stringify(payload));

    // Only transaction updates matter here (VTpass also has a separate
    // variation-codes webhook type); acknowledge everything else untouched.
    if (payload?.type !== "transaction-update") return ack();

    const data = payload.data ?? {};
    const requestId = String(data.requestId ?? data.content?.transactions?.requestId ?? "");
    const innerStatus = String(data.content?.transactions?.status ?? "");
    const code = String(data.code ?? "");
    if (!requestId) return ack();

    const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const result = await settleVtpassTransaction(service, requestId, innerStatus, code);
    console.log("vtpass-webhook: settled", JSON.stringify({ requestId, innerStatus, code, result }));

    return ack();
  } catch (err) {
    // Still acknowledge: an unprocessable payload won't succeed on retry.
    console.error("vtpass-webhook error", (err as Error).message);
    return ack();
  }
});
