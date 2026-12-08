// Moves REAL money in/out of a customer's Xpress Wallet sub-wallet on behalf of
// the merchant (us), and keeps the balance-sync baseline consistent.
//
//   debit  = POST /wallet/debit  -> takes the amount out of the customer's
//            wallet and into OUR merchant wallet (this is how a purchase is
//            actually paid for / the company is paid).
//   credit = POST /wallet/credit -> puts money from OUR merchant wallet back
//            into the customer's wallet (refunds, bonuses).
// Endpoints/bodies are from Xpress Wallet's Postman collection ("Debit
// Wallet" / "Credit Wallet": { amount, reference, customerId }), not their docs
// site, so every response is logged -- check the logs on first use.
//
// Why the lock: xpresswallet-sync-balance credits any INCREASE in a wallet's
// real balance as a new deposit. Without care it would count a refund (credit)
// as a deposit, or mis-handle a debit. So each move sets a short-lived lock on
// the account (xw_lock_until); the sync skips locked accounts, and we adjust
// xw_last_balance ourselves before releasing it.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { xwLogin, xwAuthHeaders, XW_BASE_URL } from "./xpresswallet-auth.ts";

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Atomically takes the account lock (true if we got it). */
export async function acquireLock(service: SupabaseClient, userId: string, seconds = 45): Promise<boolean> {
  for (let i = 0; i < 4; i++) {
    const now = new Date();
    const { data, error } = await service
      .from("xpresswallet_accounts")
      .update({ xw_lock_until: new Date(now.getTime() + seconds * 1000).toISOString() })
      .eq("user_id", userId)
      .or(`xw_lock_until.is.null,xw_lock_until.lt.${now.toISOString()}`)
      .select("user_id");
    // A database error here (e.g. the xw_lock_until column doesn't exist
    // because setup_collect_purchases.sql wasn't run) is NOT "busy" -- surface it.
    if (error) throw new Error(`lock failed: ${error.message}`);
    if (data?.length) return true;
    await sleep(400);
  }
  return false;
}

export async function releaseLock(service: SupabaseClient, userId: string) {
  await service.from("xpresswallet_accounts").update({ xw_lock_until: null }).eq("user_id", userId);
}

export interface XwMoveResult {
  ok: boolean;
  /** true when this user has no Xpress Wallet account, so nothing was moved */
  skipped?: boolean;
  /** any fee Xpress Wallet reports on the call (logged; see header comment) */
  fee: number;
  error?: string;
}

export async function xwMove(
  service: SupabaseClient,
  kind: "debit" | "credit",
  userId: string,
  amount: number,
  reference: string
): Promise<XwMoveResult> {
  const { data: acc } = await service
    .from("xpresswallet_accounts")
    .select("xw_customer_id, xw_last_balance")
    .eq("user_id", userId)
    .maybeSingle();
  if (!acc?.xw_customer_id) return { ok: true, skipped: true, fee: 0 };

  try {
    if (!(await acquireLock(service, userId))) {
      return { ok: false, fee: 0, error: "Account is busy, please try again in a moment" };
    }
  } catch (e) {
    console.error("xpresswallet-ledger:", (e as Error).message);
    return { ok: false, fee: 0, error: (e as Error).message };
  }
  try {
    const tokens = await xwLogin();
    const res = await fetch(`${XW_BASE_URL}/wallet/${kind}`, {
      method: "POST",
      headers: xwAuthHeaders(tokens, { withPrivateKey: true }),
      body: JSON.stringify({ amount: round2(amount), reference, customerId: acc.xw_customer_id }),
    });
    const j = await res.json().catch(() => ({}));
    console.log(`xpresswallet-ledger: ${kind}`, JSON.stringify({ userId, amount, reference, http: res.status, body: j }));
    if (!res.ok || !j?.status) {
      return { ok: false, fee: 0, error: String(j?.message ?? `HTTP ${res.status}`).slice(0, 140) };
    }

    // Move the sync baseline by the amount so the sync never treats our own
    // movement as a deposit. (If Xpress Wallet also takes a fee, the real
    // balance ends slightly lower than the baseline; the sync then just
    // re-bases downwards on its next run -- it never credits a decrease.)
    const { data: cur } = await service
      .from("xpresswallet_accounts")
      .select("xw_last_balance")
      .eq("user_id", userId)
      .single();
    const last = num(cur?.xw_last_balance);
    await service
      .from("xpresswallet_accounts")
      .update({ xw_last_balance: round2(last + (kind === "credit" ? amount : -amount)) })
      .eq("user_id", userId);

    return { ok: true, fee: num(j?.data?.transaction_fee) };
  } catch (e) {
    return { ok: false, fee: 0, error: (e as Error).message };
  } finally {
    await releaseLock(service, userId);
  }
}
