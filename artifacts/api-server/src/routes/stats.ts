import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, tradesTable } from "@workspace/db";
import {
  GetStatsSummaryResponse,
  GetStatsBySymbolResponse,
  GetEquityCurveResponse,
  GetRecentTradesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toNum(v: unknown): number {
  if (v == null) return 0;
  const n = parseFloat(String(v));
  return isNaN(n) ? 0 : n;
}

router.get("/stats/summary", async (_req, res): Promise<void> => {
  const rows = await db.select().from(tradesTable);

  const closed = rows.filter((r) => r.outcome && r.outcome !== "open");
  const wins = closed.filter((r) => r.outcome === "win");
  const losses = closed.filter((r) => r.outcome === "loss");
  const open = rows.filter((r) => !r.outcome || r.outcome === "open");

  const totalPnl = closed.reduce((s, r) => s + toNum(r.pnl), 0);
  const avgPnl = closed.length > 0 ? totalPnl / closed.length : 0;
  const winPnls = wins.map((r) => toNum(r.pnl));
  const lossPnls = losses.map((r) => toNum(r.pnl));
  const avgWin = winPnls.length > 0 ? winPnls.reduce((a, b) => a + b, 0) / winPnls.length : 0;
  const avgLoss = lossPnls.length > 0 ? lossPnls.reduce((a, b) => a + b, 0) / lossPnls.length : 0;
  const grossWin = winPnls.reduce((a, b) => a + b, 0);
  const grossLoss = Math.abs(lossPnls.reduce((a, b) => a + b, 0));
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 999 : 0;
  const largestWin = winPnls.length > 0 ? Math.max(...winPnls) : 0;
  const largestLoss = lossPnls.length > 0 ? Math.min(...lossPnls) : 0;
  const ratings = rows.filter((r) => r.rating != null).map((r) => r.rating as number);
  const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  const summary = {
    totalTrades: rows.length,
    openTrades: open.length,
    winCount: wins.length,
    lossCount: losses.length,
    winRate: closed.length > 0 ? (wins.length / closed.length) * 100 : 0,
    totalPnl,
    avgPnl,
    avgWin,
    avgLoss,
    profitFactor,
    largestWin,
    largestLoss,
    avgRating,
  };

  res.json(GetStatsSummaryResponse.parse(summary));
});

router.get("/stats/by-symbol", async (_req, res): Promise<void> => {
  const rows = await db.select().from(tradesTable);

  const bySymbol: Record<string, { wins: number; count: number; pnls: number[] }> = {};
  for (const row of rows) {
    if (!bySymbol[row.symbol]) bySymbol[row.symbol] = { wins: 0, count: 0, pnls: [] };
    bySymbol[row.symbol].count++;
    if (row.outcome === "win") bySymbol[row.symbol].wins++;
    if (row.pnl != null) bySymbol[row.symbol].pnls.push(toNum(row.pnl));
  }

  const result = Object.entries(bySymbol).map(([symbol, stats]) => ({
    symbol,
    tradeCount: stats.count,
    winCount: stats.wins,
    winRate: stats.count > 0 ? (stats.wins / stats.count) * 100 : 0,
    totalPnl: stats.pnls.reduce((a, b) => a + b, 0),
    avgPnl: stats.pnls.length > 0 ? stats.pnls.reduce((a, b) => a + b, 0) / stats.pnls.length : 0,
  })).sort((a, b) => b.totalPnl - a.totalPnl);

  res.json(GetStatsBySymbolResponse.parse(result));
});

router.get("/stats/equity-curve", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(tradesTable)
    .where(sql`${tradesTable.outcome} != 'open' AND ${tradesTable.pnl} IS NOT NULL`)
    .orderBy(sql`${tradesTable.entryDate} ASC, ${tradesTable.id} ASC`);

  let cumPnl = 0;
  const curve = rows.map((r) => {
    cumPnl += toNum(r.pnl);
    return {
      date: r.entryDate,
      cumPnl: parseFloat(cumPnl.toFixed(4)),
      tradeId: r.id,
      symbol: r.symbol,
    };
  });

  res.json(GetEquityCurveResponse.parse(curve));
});

router.get("/stats/recent-trades", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(tradesTable)
    .orderBy(sql`${tradesTable.createdAt} DESC`)
    .limit(5);

  const mapped = rows.map((r) => ({
    ...r,
    entryPrice: parseFloat(r.entryPrice as string),
    exitPrice: r.exitPrice != null ? parseFloat(r.exitPrice as string) : null,
    quantity: parseFloat(r.quantity as string),
    stopLoss: r.stopLoss != null ? parseFloat(r.stopLoss as string) : null,
    takeProfit: r.takeProfit != null ? parseFloat(r.takeProfit as string) : null,
    pnl: r.pnl != null ? parseFloat(r.pnl as string) : null,
    pnlPercent: r.pnlPercent != null ? parseFloat(r.pnlPercent as string) : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  res.json(GetRecentTradesResponse.parse(mapped));
});

export default router;
