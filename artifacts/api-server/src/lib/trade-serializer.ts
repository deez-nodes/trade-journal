import type { tradesTable } from "@workspace/db";

/**
 * Numeric columns come back from Postgres as strings; convert them to numbers
 * and timestamps to ISO strings so rows satisfy the API's Trade schema.
 */
export function toTradeResponse(row: typeof tradesTable.$inferSelect) {
  return {
    ...row,
    entryPrice: parseFloat(row.entryPrice as string),
    exitPrice: row.exitPrice != null ? parseFloat(row.exitPrice as string) : null,
    quantity: parseFloat(row.quantity as string),
    stopLoss: row.stopLoss != null ? parseFloat(row.stopLoss as string) : null,
    takeProfit: row.takeProfit != null ? parseFloat(row.takeProfit as string) : null,
    pnl: row.pnl != null ? parseFloat(row.pnl as string) : null,
    pnlPercent: row.pnlPercent != null ? parseFloat(row.pnlPercent as string) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function computePnl(
  direction: string,
  entryPrice: number,
  exitPrice: number | null | undefined,
  quantity: number
): { pnl: number | null; pnlPercent: number | null; outcome: string | null } {
  if (exitPrice == null) {
    return { pnl: null, pnlPercent: null, outcome: "open" };
  }
  let pnl: number;
  if (direction === "long") {
    pnl = (exitPrice - entryPrice) * quantity;
  } else {
    pnl = (entryPrice - exitPrice) * quantity;
  }
  const pnlPercent = direction === "long"
    ? ((exitPrice - entryPrice) / entryPrice) * 100
    : ((entryPrice - exitPrice) / entryPrice) * 100;

  let outcome: string;
  if (pnl > 0) outcome = "win";
  else if (pnl < 0) outcome = "loss";
  else outcome = "breakeven";

  return { pnl, pnlPercent, outcome };
}
