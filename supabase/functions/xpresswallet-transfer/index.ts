// Supabase Edge Function: xpresswallet-transfer
// Deploy with: supabase functions deploy xpresswallet-transfer
// Secrets required: XPRESSWALLET_BASE_URL, XPRESSWALLET_EMAIL,
//   XPRESSWALLET_PASSWORD, XPRESSWALLET_PRIVATE_KEY (see
//   _shared/xpresswallet-auth.ts for what each does)
//
// "Transfer to bank" -- sending money OUT of a user's real Xpress Wallet
// (Providus Bank) sub-account to an external Nigerian bank account.
// Endpoints/fields confirmed directly against developer.providusbank.com's
// live Xpress Wallet API docs, not guessed:
//   - GET  /transfer/banks
//     -> { banks: [{ code, name }] }
//   - GET  /transfer/account/details?sortCode=&accountNumber=
//     -> { account: { bankCode, accountName, accountNumber } }
//   - POST /transfer/bank/customer
//     { amount, sortCode, narration, accountNumber, accountName, customerId }
//     -> { message: "Transaction successfully completed.",
//          transfer: { reference, transactionReference, amount, charges, ... } }
//
// Unlike Korapay's payout (POST /transactions/disburse, which returns
// "processing" and resolves later via webhook), this endpoint's docs show
// it responding with "Transaction successfully completed." directly in the
// same call -- there's no documented single-transaction status-by-reference
// endpoint the way Korapay's payout history search worked either. So this
// function treats the transfer as SYNCHRONOUS: the wallet is only debited
// AFTER Xpress Wallet confirms success, and the transaction is recorded
// "successful" immediately rather than "pending" awaiting a webhook. If a
// real transfer ever does come back ambiguous, it's recorded "pending" and
// the wallet is NOT debited, erring toward "customer keeps their money"
// rather than risking a double-charge.
//
// CORS: called directly from the browser, same reasoning as the korapay-*
// functions it replaces.

import { createClient } from "npm:@supabase/supabase-js@2";
import { xwLogin, xwAuthHeaders, XW_BASE_URL } from "../_shared/xpresswallet-auth.ts";
import { xwMove } from "../_shared/xpresswallet-ledger.ts";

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

// Outward-transfer fee schedule from the signed Providus/Xpress Wallet SLA
// (Schedule 2, VAT exclusive): under ₦5,000 = ₦10, under ₦50,000 = ₦26,
// ₦50,000 and above = ₦50, plus 7.5% VAT, plus ₦50 stamp duty charged on
// the sender (assumed to apply from ₦10,000, the usual statutory threshold).
// Used only to ESTIMATE the fee for the balance pre-check and as a fallback
// -- the amount actually debited is taken from Xpress Wallet's own response
// whenever it reports charges/vat/stamp duty/total.
function estimateTransferFee(amount: number): number {
  const base = amount < 5000 ? 10 : amount < 50000 ? 26 : 50;
  const stamp = amount >= 10000 ? 50 : 0;
  return Math.round((base * 1.075 + stamp) * 100) / 100;
}

// MHU's own charge on every bank transfer (on top of Xpress Wallet's fee above).
// Goes to the MHU merchant wallet. Tiers:
//   ₦100 - ₦999 = ₦5 | ₦1,000 - ₦9,999 = ₦10 | ₦10,000 - ₦49,999 = ₦30 | ₦50,000+ = ₦50
function mhuTransferFee(amount: number): number {
  if (amount < 1000) return 5;
  if (amount < 10000) return 10;
  if (amount < 50000) return 30;
  return 50;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// Moving the MHU fee into the merchant wallet uses Xpress Wallet's wallet-debit
// endpoint, the same switch as purchases: only on once they've enabled it.
//   supabase secrets set XPRESSWALLET_COLLECT_PURCHASES=true
const COLLECT_FEES = (Deno.env.get("XPRESSWALLET_COLLECT_PURCHASES") ?? "") === "true";

function generateReference(): string {
  return `TRFBANK-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const anonClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await anonClient.auth.getUser();
    if (!user) {
      return json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await req.json();

    // Fee preview for the app/website (no money moves, no Xpress Wallet call).
    if (body.action === "quote") {
      const a = Number(body.amount ?? 0);
      if (!(a > 0)) return json({ error: "A valid amount is required" }, { status: 400 });
      const mhuFee = mhuTransferFee(a);
      const networkFee = estimateTransferFee(a);
      return json({
        mhuFee,
        networkFee,
        totalFee: round2(mhuFee + networkFee),
        totalDebit: round2(a + mhuFee + networkFee),
      });
    }

    const tokens = await xwLogin();

    if (body.action === "banks") {
      const res = await fetch(`${XW_BASE_URL}/transfer/banks`, { headers: xwAuthHeaders(tokens) });
      const banksJson = await res.json();
      if (!res.ok || !banksJson?.status) {
        return json({ error: banksJson?.message ?? "Could not load bank list" }, { status: 502 });
      }
      const banks = Array.isArray(banksJson.banks) ? banksJson.banks : [];
      return json({
        banks: banks.map((b: { name?: string; code?: string }) => ({ name: b.name ?? "Bank", code: b.code ?? "" })),
      });
    }

    if (body.action === "resolve") {
      const { bankCode, accountNumber } = body;
      if (!bankCode || !accountNumber) {
        return json({ error: "bankCode and accountNumber are required" }, { status: 400 });
      }
      const res = await fetch(
        `${XW_BASE_URL}/transfer/account/details?sortCode=${encodeURIComponent(bankCode)}&accountNumber=${encodeURIComponent(accountNumber)}`,
        { headers: xwAuthHeaders(tokens) }
      );
      const resolveJson = await res.json();
      if (!res.ok || !resolveJson?.status) {
        return json({ error: resolveJson?.message ?? "Could not resolve that account" }, { status: 502 });
      }
      return json({ accountName: resolveJson.account?.accountName ?? "" });
    }

    if (body.action === "status") {
      const reference = body.reference as string | undefined;
      if (!reference) {
        return json({ error: "reference is required" }, { status: 400 });
      }
      // No documented single-transaction status lookup on Xpress Wallet's
      // side -- the transfer is synchronous (see header comment), so
      // whatever status we recorded at initiation time is authoritative.
      const { data: txn } = await service
        .from("transactions")
        .select("status")
        .eq("user_id", user.id)
        .eq("reference", reference)
        .maybeSingle();
      return json({ status: txn?.status ?? "pending" });
    }

    // Default action: initiate a transfer.
    const { bankCode, accountNumber, accountName, narration } = body;
    const amount = Number(body.amount ?? 0);

    if (!bankCode || !accountNumber || !amount || amount <= 0) {
      return json({ error: "bankCode, accountNumber, and a valid amount are required" }, { status: 400 });
    }

    const { data: userRow } = await service
      .from("users")
      .select("wallet_balance, display_name")
      .eq("id", user.id)
      .single();
    // Xpress Wallet charges a fee on every outward transfer (SLA Schedule
    // 2) that comes out of the customer's wallet ON TOP of the amount, so
    // the balance must cover amount + fee, not just the amount.
    const estimatedFee = estimateTransferFee(amount);
    const mhuFee = mhuTransferFee(amount);
    if (!userRow || Number(userRow.wallet_balance ?? 0) < amount + estimatedFee + mhuFee) {
      return json(
        { error: `Insufficient wallet balance (transfer fees of about ₦${round2(estimatedFee + mhuFee)} apply)` },
        { status: 402 }
      );
    }

    // KYC tier enforcement -- same shared rule transfer_funds (wallet-to-
    // wallet) uses, see schema.sql's "KYC tier system" block. Checked
    // before calling Xpress Wallet's real API so a limit-exceeding request
    // never reaches them at all.
    const { error: limitError } = await service.rpc("check_daily_transfer_limit", {
      p_user_id: user.id,
      p_amount: amount,
    });
    if (limitError) {
      return json({ error: limitError.message }, { status: 400 });
    }

    const { data: xwAccount } = await service
      .from("xpresswallet_accounts")
      .select("xw_customer_id, account_number, bank_name")
      .eq("user_id", user.id)
      .maybeSingle();

    // Names for the receipt: recipient's bank (looked up by code) and the
    // sender's own funding account. Best-effort -- never blocks the transfer.
    let recipientBank: string = String(bankCode);
    try {
      const bl = await fetch(`${XW_BASE_URL}/transfer/banks`, { headers: xwAuthHeaders(tokens) });
      const blj = await bl.json();
      const hit = (Array.isArray(blj?.banks) ? blj.banks : []).find(
        (b: { code?: string; name?: string }) => String(b.code) === String(bankCode)
      );
      if (hit?.name) recipientBank = hit.name;
    } catch (_) { /* keep the code */ }
    const receiptDetails = {
      recipient_name: accountName || null,
      recipient_bank: recipientBank,
      recipient_account: String(accountNumber),
      sender_name: userRow?.display_name ?? null,
      sender_bank: xwAccount?.bank_name ?? "MHU Wallet",
      sender_account: xwAccount?.account_number ?? null,
    };
    if (!xwAccount?.xw_customer_id) {
      return json({ error: "Set up your Xpress Wallet funding account first (Fund Wallet)" }, { status: 400 });
    }

    // Logged so a failed "insufficient balance" response can actually be
    // diagnosed -- previously this function logged nothing at all, so a
    // real transfer failing even with a genuinely real wallet balance
    // (task #52) had no evidence trail to work from. In particular: Xpress
    // Wallet's own transfer response includes a `charges` field (see header
    // comment), meaning THEY may deduct a fee on top of `amount` -- our
    // local balance check above only verifies wallet_balance >= amount,
    // with no allowance for a transfer fee. If that's the real cause, this
    // log line (local balance vs amount requested) plus the raw response
    // (which will show `charges` on a successful transfer, or the exact
    // wording on a failure) will make it obvious on the next attempt.
    console.log(
      "xpresswallet-transfer: attempting transfer",
      JSON.stringify({
        userId: user.id,
        localWalletBalance: userRow.wallet_balance,
        amountRequested: amount,
        bankCode,
        accountNumber,
      })
    );

    const reference = generateReference();
    const res = await fetch(`${XW_BASE_URL}/transfer/bank/customer`, {
      method: "POST",
      headers: xwAuthHeaders(tokens, { withPrivateKey: true }),
      body: JSON.stringify({
        amount: Number(amount.toFixed(2)),
        sortCode: bankCode,
        narration: narration || "MHU Global bank transfer",
        accountNumber,
        accountName: accountName || userRow.display_name || "MHU User",
        customerId: xwAccount.xw_customer_id,
        metadata: { reference },
      }),
    });
    const transferJson = await res.json();

    console.log(
      "xpresswallet-transfer: raw Xpress Wallet response",
      JSON.stringify({ httpStatus: res.status, body: transferJson })
    );

    if (!res.ok || !transferJson?.status) {
      // The failure reason is saved on the transaction itself (not just in
      // function logs, which expire) -- a failed ₦7,000 payout on Nov 4 had
      // no recorded reason anywhere once its logs aged out.
      const failReason = String(transferJson?.message ?? `HTTP ${res.status}`).slice(0, 120);
      console.error("xpresswallet-transfer: payout failed", failReason);
      const baseTxn = {
        user_id: user.id,
        type: "bank_transfer_out",
        amount,
        status: "failed",
        reference,
        title: `Bank transfer to ${accountName || accountNumber}`,
        subtitle: `Account ${accountNumber} - ${failReason}`,
        details: receiptDetails,
      };
      await service.from("transactions").insert(baseTxn);
      return json({ error: transferJson?.message ?? "Bank transfer could not be initiated" }, { status: 502 });
    }

    // Confirmed successful -- debit now, not optimistically beforehand (see
    // header comment on why this differs from korapay-payout).
    // Debit what Xpress Wallet ACTUALLY took from the customer's wallet
    // (amount + charges + VAT + stamp duty), so our ledger stays in step
    // with their real balance instead of drifting by the fee on every
    // payout. Falls back to the SLA estimate if the response carries no fee
    // fields at all.
    const t = (transferJson.transfer ?? {}) as Record<string, unknown>;
    const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
    const hasFeeFields = ["charges", "vat", "stampDutyAmount", "totalAmount"].some((k) => t[k] !== undefined);
    const totalDebit = hasFeeFields
      ? num(t.totalAmount) > 0
        ? num(t.totalAmount)
        : amount + num(t.charges) + num(t.vat) + num(t.stampDutyAmount)
      : amount + estimatedFee;
    const bankFee = Math.max(0, Math.round((totalDebit - amount) * 100) / 100);
    // What the customer pays in total on top of the amount: Xpress Wallet's
    // fee plus MHU's own charge.
    const fee = round2(bankFee + mhuFee);

    await service
      .from("users")
      .update({ wallet_balance: Math.max(0, Number(userRow.wallet_balance ?? 0) - totalDebit - mhuFee) })
      .eq("id", user.id);

    const realReference = (t.reference as string | undefined) ?? reference;

    // Move MHU's charge into the merchant wallet (only once Xpress Wallet has
    // enabled wallet debit). The transfer already succeeded, so a failure here
    // never undoes it -- it's flagged so it can be swept later:
    //   select * from transactions where details->>'mhu_fee_collected' = 'false';
    let mhuFeeCollected = false;
    if (COLLECT_FEES) {
      const c = await xwMove(service, "debit", user.id, mhuFee, `FEE-${realReference}`);
      mhuFeeCollected = c.ok && !c.skipped;
      if (!c.ok) console.error("xpresswallet-transfer: could not collect MHU fee:", c.error);
    }

    await service.from("transactions").insert({
      user_id: user.id,
      type: "bank_transfer_out",
      amount,
      status: "successful",
      reference: realReference,
      title: `Bank transfer to ${accountName || accountNumber}`,
      subtitle: fee > 0 ? `Account ${accountNumber} - fee ₦${fee}` : `Account ${accountNumber}`,
      details: {
        ...receiptDetails,
        session_id: (t.sessionId ?? t.sessionID ?? t.session_id ?? null) as string | null,
        bank_fee: bankFee,
        mhu_fee: mhuFee,
        mhu_fee_collected: mhuFeeCollected,
      },
    });

    return json({
      success: true,
      reference: realReference,
      fee,
      message: fee > 0 ? `Transfer completed. Fee: ₦${fee}` : transferJson.message ?? "Bank transfer completed",
    });
  } catch (err) {
    return json({ error: (err as Error).message }, { status: 500 });
  }
});
