// Supabase Edge Function: vtpass-reconcile-pending
// Deploy with: supabase functions deploy vtpass-reconcile-pending
//
// Safety net for vtpass-webhook: every few minutes (pg_cron, see
// setup_vtpass_reconcile.sql) it takes VTpass purchases still "pending" for
// more than 2 minutes and asks VTpass directly (POST /requery {request_id})
// what happened, then settles them the same way the webhook does -- marked
// successful, or the customer refunded -- via _shared/vtpass-settle.ts.
// Safe to run alongside the webhook: both go through the same idempotent
// claim logic, so nothing is ever refunded or charged twice.
//
// Secrets: VTPASS_API_KEY, VTPASS_SECRET_KEY, VTPASS_BASE_URL and the
// VTPASS_PROXY_* set already for vtpass-purchase (live calls need the
// whitelisted proxy IP).

import { createClient } from "npm:@supabase/supabase-js@2";
import { settleVtpassTransaction } from "../_shared/vtpass-settle.ts";

const VTPASS_BASE_URL = Deno.env.get("VTPASS_BASE_URL") ?? "https://sandbox.vtpass.com/api";
const VTPASS_API_KEY = Deno.env.get("VTPASS_API_KEY") ?? "";
const VTPASS_SECRET_KEY = Deno.env.get("VTPASS_SECRET_KEY") ?? "";

const VTPASS_PROXY_HOST = Deno.env.get("VTPASS_PROXY_HOST") ?? "";
const VTPASS_PROXY_PORT = Deno.env.get("VTPASS_PROXY_PORT") ?? "";
const VTPASS_PROXY_USERNAME = Deno.env.get("VTPASS_PROXY_USERNAME") ?? "";
const VTPASS_PROXY_PASSWORD = Deno.env.get("VTPASS_PROXY_PASSWORD") ?? "";
const proxyClient =
  VTPASS_PROXY_HOST && VTPASS_PROXY_PORT && VTPASS_PROXY_USERNAME && VTPASS_PROXY_PASSWORD
    ? Deno.createHttpClient({
        proxy: {
          url: `http://${VTPASS_PROXY_USERNAME}:${VTPASS_PROXY_PASSWORD}@${VTPASS_PROXY_HOST}:${VTPASS_PROXY_PORT}`,
        },
      })
    : undefined;

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// transactions.type values vtpass-purchase writes (service with "-" -> "_").
const VTPASS_TYPES = ["airtime", "data", "tv_subscription", "electricity", "exam_pin"];

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
}

Deno.serve(async () => {
  try {
    const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();

    const { data: pending, error } = await service
      .from("transactions")
      .select("reference")
      .eq("status", "pending")
      .in("type", VTPASS_TYPES)
      .lt("created_at", twoMinAgo)
      .gt("created_at", threeDaysAgo)
      .limit(50);
    if (error) return json({ error: error.message }, { status: 500 });
    if (!pending?.length) return json({ checked: 0 });

    const results: Record<string, string> = {};
    for (const row of pending) {
      const requestId = String(row.reference ?? "");
      if (!requestId) continue;
      try {
        const res = await fetch(`${VTPASS_BASE_URL}/requery`, {
          method: "POST",
          headers: {
            "api-key": VTPASS_API_KEY,
            "secret-key": VTPASS_SECRET_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ request_id: requestId }),
          client: proxyClient,
        });
        const j = await res.json();
        const status = String(j?.content?.transactions?.status ?? "");
        const code = String(j?.code ?? "");
        results[requestId] = await settleVtpassTransaction(service, requestId, status, code);
      } catch (e) {
        results[requestId] = `error: ${(e as Error).message}`;
      }
    }
    console.log("vtpass-reconcile-pending:", JSON.stringify(results));
    return json({ checked: pending.length, results });
  } catch (err) {
    console.error("vtpass-reconcile-pending error", (err as Error).message);
    return json({ error: (err as Error).message }, { status: 500 });
  }
});
