// Supabase Edge Function: send-statement-email
// Deploy with: supabase functions deploy send-statement-email
//
// Emails an account statement PDF (generated on the device) to the signed-in
// user's OWN email address -- the recipient is taken from their login, never
// from the request, so this can't be used to send mail to anyone else.
// Body: { pdfBase64: string, filename: string, periodLabel: string }
// Uses the same RESEND_API_KEY / RESEND_FROM_EMAIL secrets as send-signup-otp.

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
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authClient = createClient(SUPABASE_URL, SERVICE_KEY, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const {
      data: { user },
    } = await authClient.auth.getUser();
    if (!user?.email) return json({ error: "Not authenticated" }, { status: 401 });

    const { pdfBase64, filename, periodLabel } = await req.json();
    if (typeof pdfBase64 !== "string" || pdfBase64.length < 100) {
      return json({ error: "Statement file missing" }, { status: 400 });
    }
    if (pdfBase64.length > 8_000_000) return json({ error: "Statement is too large to email" }, { status: 413 });
    if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) return json({ error: "Email isn't configured" }, { status: 500 });

    const safeName = String(filename ?? "MHU-Statement.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
    const period = String(periodLabel ?? "").slice(0, 40);

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: [user.email],
        subject: `Your MHU account statement${period ? ` - ${period}` : ""}`,
        html: `<p>Hello,</p><p>Your MHU account statement${period ? ` for <b>${period}</b>` : ""} is attached.</p><p>If you didn't request this, please change your password.</p><p>MHU Global Investment Ltd</p>`,
        attachments: [{ filename: safeName, content: pdfBase64 }],
      }),
    });
    if (!res.ok) {
      console.error("send-statement-email: Resend error", res.status, await res.text());
      return json({ error: "Could not send the email. Please try again." }, { status: 502 });
    }
    return json({ success: true, sentTo: user.email });
  } catch (err) {
    return json({ error: (err as Error).message }, { status: 500 });
  }
});
