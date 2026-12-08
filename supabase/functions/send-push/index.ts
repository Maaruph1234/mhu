// Supabase Edge Function: send-push
// Deploy with: supabase functions deploy send-push --no-verify-jwt
//
// Called by a database trigger (see setup_push_notifications.sql) every time a
// row is inserted into `notifications`. Looks up that user's phone tokens and
// sends the notification through Firebase Cloud Messaging (HTTP v1).
//
// Secrets (set from your Terminal, never paste them in chat):
//   supabase secrets set PUSH_WEBHOOK_SECRET=<long random string>
//   supabase secrets set FIREBASE_SERVICE_ACCOUNT="$(cat ~/path/service-account.json)"
//
// Body: { user_id, title, body }   Header: x-push-secret: <PUSH_WEBHOOK_SECRET>

import { createClient } from "npm:@supabase/supabase-js@2";

const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const b64url = (input: string | Uint8Array) => {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

function pemToBuffer(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

let cached: { token: string; exp: number } | null = null;

async function getAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;

  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToBuffer(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claim}`)));
  const jwt = `${header}.${claim}.${b64url(sig)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error(`FCM auth failed: ${JSON.stringify(j).slice(0, 200)}`);
  cached = { token: j.access_token, exp: now + (j.expires_in ?? 3600) };
  return cached.token;
}

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get("PUSH_WEBHOOK_SECRET");
    if (!secret || req.headers.get("x-push-secret") !== secret) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const saRaw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
    if (!saRaw) return Response.json({ error: "FIREBASE_SERVICE_ACCOUNT not set" }, { status: 500 });
    const sa = JSON.parse(saRaw);

    const { user_id, title, body } = await req.json();
    if (!user_id || !title) return Response.json({ error: "user_id and title required" }, { status: 400 });

    const { data: tokens } = await service.from("device_tokens").select("token").eq("user_id", user_id);
    if (!tokens?.length) return Response.json({ sent: 0 });

    const accessToken = await getAccessToken(sa);
    let sent = 0;
    for (const { token } of tokens) {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: String(title).slice(0, 100), body: String(body ?? "").slice(0, 200) },
            android: { priority: "HIGH" },
          },
        }),
      });
      if (r.ok) {
        sent++;
      } else {
        const err = await r.text();
        console.log("send-push: FCM error", r.status, err.slice(0, 200));
        // Token no longer valid (app uninstalled etc.) -> forget it.
        if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(err)) {
          await service.from("device_tokens").delete().eq("token", token);
        }
      }
    }
    return Response.json({ sent });
  } catch (err) {
    console.log("send-push: failed", (err as Error).message);
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }
});
