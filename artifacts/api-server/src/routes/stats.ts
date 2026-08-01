import { Router, type IRouter } from "express";
import {
  GetStatsSummaryResponse,
  GetStatsBySymbolResponse,
  GetEquityCurveResponse,
  GetRecentTradesResponse,
} from "@workspace/api-zod";
import { trades } from "../lib/store";

const router: IRouter = Router();

// Sentinel for "no losing trades" (undefined profit factor). Mirrored in
// trading-journal/src/lib/format.ts's formatProfitFactor — keep in sync.
const INFINITE_PROFIT_FACTOR = 999;

const num = (value: number | null): number => value ?? 0;

router.get("/stats/summary", async (_req, res): Promise<void> => {
  const rows = await trades.all();

  const closed = rows.filter((r) => r.outcome && r.outcome !== "open");
  const wins = closed.filter((r) => r.outcome === "win");
  const losses = closed.filter((r) => r.outcome === "loss");
  const open = rows.filter((r) => !r.outcome || r.outcome === "open");

  const totalPnl = closed.reduce((s, r) => s + num(r.pnl), 0);
  const avgPnl = closed.length > 0 ? totalPnl / closed.length : 0;
  const winPnls = wins.map((r) => num(r.pnl));
  const lossPnls = losses.map((r) => num(r.pnl));
  const avgWin = winPnls.length > 0 ? winPnls.reduce((a, b) => a + b, 0) / winPnls.length : 0;
  const avgLoss = lossPnls.length > 0 ? lossPnls.reduce((a, b) => a + b, 0) / lossPnls.length : 0;
  const grossWin = winPnls.reduce((a, b) => a + b, 0);
  const grossLoss = Math.abs(lossPnls.reduce((a, b) => a + b, 0));
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? INFINITE_PROFIT_FACTOR : 0;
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
  const rows = await trades.all();

  const bySymbol: Record<string, { wins: number; count: number; closed: number; pnls: number[] }> = {};
  for (const row of rows) {
    if (!bySymbol[row.symbol]) bySymbol[row.symbol] = { wins: 0, count: 0, closed: 0, pnls: [] };
    bySymbol[row.symbol].count++;
    if (row.outcome && row.outcome !== "open") bySymbol[row.symbol].closed++;
    if (row.outcome === "win") bySymbol[row.symbol].wins++;
    if (row.pnl != null) bySymbol[row.symbol].pnls.push(row.pnl);
  }

  const result = Object.entries(bySymbol).map(([symbol, stats]) => ({
    symbol,
    tradeCount: stats.count,
    winCount: stats.wins,
    // Win rate over closed trades only, consistent with /stats/summary
    winRate: stats.closed > 0 ? (stats.wins / stats.closed) * 100 : 0,
    totalPnl: stats.pnls.reduce((a, b) => a + b, 0),
    avgPnl: stats.pnls.length > 0 ? stats.pnls.reduce((a, b) => a + b, 0) / stats.pnls.length : 0,
  })).sort((a, b) => b.totalPnl - a.totalPnl);

  res.json(GetStatsBySymbolResponse.parse(result));
});

router.get("/stats/equity-curve", async (_req, res): Promise<void> => {
  // PnL is realized at exit, so the curve runs on exit date (entry date is the
  // fallback for legacy rows closed without one)
  const rows = (await trades.all())
    .filter((r) => r.outcome !== "open" && r.pnl != null)
    .sort((a, b) => {
      const ka = a.exitDate ?? a.entryDate;
      const kb = b.exitDate ?? b.entryDate;
      return ka !== kb ? ka.localeCompare(kb) : a.id - b.id;
    });

  let cumPnl = 0;
  const curve = rows.map((r) => {
    cumPnl += num(r.pnl);
    return {
      date: r.exitDate ?? r.entryDate,
      cumPnl: parseFloat(cumPnl.toFixed(4)),
      tradeId: r.id,
      symbol: r.symbol,
    };
  });

  res.json(GetEquityCurveResponse.parse(curve));
});

router.get("/stats/recent-trades", async (_req, res): Promise<void> => {
  const rows = (await trades.all())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  res.json(GetRecentTradesResponse.parse(rows));
});

export default router;
