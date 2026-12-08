// Shared by vtpass-webhook and vtpass-reconcile-pending.
//
// Applies VTpass's FINAL state for a purchase to our own records, keyed by the
// request_id we sent them (stored as transactions.reference):
//   delivered           -> mark successful. (The customer was already charged
//                          when the purchase was placed as "pending". If we had
//                          wrongly recorded it "failed" but VTpass delivered,
//                          charge them now.)
//   failed / reversed   -> mark failed and REFUND the customer.
//   anything else       -> still in progress, change nothing.
//
// Idempotent: every status change is an optimistic "update ... where status =
// old" claim, and money moves only when that claim succeeds, so a duplicated
// webhook, or the webhook racing the re-check job, can never refund or charge
// twice.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { xwMove } from "./xpresswallet-ledger.ts";

const COLLECT_PURCHASES = (Deno.env.get("XPRESSWALLET_COLLECT_PURCHASES") ?? "") === "true";

const round2 = (n: number) => Math.round(n * 100) / 100;

export type SettleResult = "no matching transaction" | "still pending" | "marked successful" | "charged and marked successful" | "refunded" | "already settled";

export async function settleVtpassTransaction(
  service: SupabaseClient,
  requestId: string,
  innerStatus: string,
  code: string
): Promise<SettleResult> {
  const { data: txn } = await service
    .from("transactions")
    .select("id, user_id, amount, status, xw_collected")
    .eq("reference", requestId)
    .maybeSingle();
  if (!txn) return "no matching transaction";

  const s = String(innerStatus ?? "").toLowerCase();
  const outcome =
    s === "delivered"
      ? "delivered"
      : s === "failed" || s === "reversed" || code === "040" || code === "016"
      ? "failed"
      : "pending";
  if (outcome === "pending") return "still pending";

  const amount = Number(txn.amount ?? 0);

  // Claim a status change; true only if THIS call performed it.
  async function claim(from: string, to: string): Promise<boolean> {
    const { data } = await service
      .from("transactions")
      .update({ status: to })
      .eq("id", txn!.id)
      .eq("status", from)
      .select("id");
    return !!data?.length;
  }

  async function adjustBalance(delta: number) {
    const { data: row } = await service.from("users").select("wallet_balance").eq("id", txn!.user_id).single();
    const next = Math.max(0, round2(Number(row?.wallet_balance ?? 0) + delta));
    await service.from("users").update({ wallet_balance: next }).eq("id", txn!.user_id);
  }

  if (outcome === "delivered") {
    if (txn.status === "pending") {
      return (await claim("pending", "successful")) ? "marked successful" : "already settled";
    }
    if (txn.status === "failed") {
      // We recorded it failed (and didn't charge), but VTpass delivered it.
      if (await claim("failed", "successful")) {
        await adjustBalance(-amount);
        if (COLLECT_PURCHASES && !txn.xw_collected) {
          const taken = await xwMove(service, "debit", txn.user_id, amount, `PUR2-${requestId}`);
          if (taken.ok && !taken.skipped) {
            await service.from("transactions").update({ xw_collected: true }).eq("id", txn.id);
          } else if (!taken.ok) {
            console.error("vtpass-settle: could not collect late-delivered purchase, fix manually", requestId, taken.error);
          }
        }
        return "charged and marked successful";
      }
    }
    return "already settled";
  }

  // outcome === "failed": refund if the customer had been charged.
  if (txn.status === "pending" || txn.status === "successful") {
    if (await claim(txn.status, "failed")) {
      await adjustBalance(amount);
      // If the customer's REAL wallet was charged at purchase time, put that
      // money back too (otherwise only the app balance would be refunded).
      if (txn.xw_collected) {
        const back = await xwMove(service, "credit", txn.user_id, amount, `REF-${requestId}`);
        if (back.ok) {
          await service.from("transactions").update({ xw_collected: false }).eq("id", txn.id);
        } else {
          console.error("vtpass-settle: REAL-WALLET REFUND FAILED, fix manually", requestId, back.error);
        }
      }
      return "refunded";
    }
  }
  return "already settled";
}
