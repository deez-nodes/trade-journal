import type { Direction, Outcome } from "./store";

export function computePnl(
  direction: Direction,
  entryPrice: number,
  exitPrice: number | null | undefined,
  quantity: number,
  multiplier = 1
): { pnl: number | null; pnlPercent: number | null; outcome: Outcome | null } {
  if (exitPrice == null) {
    return { pnl: null, pnlPercent: null, outcome: "open" };
  }
  const sign = direction === "long" ? 1 : -1;
  // Dollar P&L scales by the contract multiplier; percent return does not.
  const pnl = sign * (exitPrice - entryPrice) * quantity * multiplier;
  const pnlPercent = sign * ((exitPrice - entryPrice) / entryPrice) * 100;
  const outcome: Outcome = pnl > 0 ? "win" : pnl < 0 ? "loss" : "breakeven";
  return { pnl, pnlPercent, outcome };
}
