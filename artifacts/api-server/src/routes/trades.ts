import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, tradesTable } from "@workspace/db";
import {
  ListTradesQueryParams,
  CreateTradeBody,
  GetTradeParams,
  GetTradeResponse,
  UpdateTradeParams,
  UpdateTradeBody,
  UpdateTradeResponse,
  DeleteTradeParams,
  ListTradesResponse,
} from "@workspace/api-zod";
import { computePnl, toTradeResponse } from "../lib/trade-serializer";

const router: IRouter = Router();

router.get("/trades", async (req, res): Promise<void> => {
  const parsed = ListTradesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { symbol, outcome, limit = 50, offset = 0 } = parsed.data;

  let query = db.select().from(tradesTable).$dynamic();

  const conditions = [];
  if (symbol) conditions.push(eq(tradesTable.symbol, symbol));
  if (outcome) conditions.push(eq(tradesTable.outcome, outcome));
  if (conditions.length > 0) query = query.where(and(...conditions));

  const trades = await query
    .orderBy(sql`${tradesTable.entryDate} DESC`)
    .limit(limit)
    .offset(offset);

  res.json(ListTradesResponse.parse(trades.map(toTradeResponse)));
});

router.post("/trades", async (req, res): Promise<void> => {
  const parsed = CreateTradeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;
  const { pnl, pnlPercent, outcome } = computePnl(
    data.direction,
    data.entryPrice,
    data.exitPrice,
    data.quantity
  );

  const [trade] = await db.insert(tradesTable).values({
    ...data,
    entryPrice: String(data.entryPrice),
    exitPrice: data.exitPrice != null ? String(data.exitPrice) : null,
    quantity: String(data.quantity),
    stopLoss: data.stopLoss != null ? String(data.stopLoss) : null,
    takeProfit: data.takeProfit != null ? String(data.takeProfit) : null,
    pnl: pnl != null ? String(pnl) : null,
    pnlPercent: pnlPercent != null ? String(pnlPercent) : null,
    outcome,
  }).returning();

  res.status(201).json(GetTradeResponse.parse(toTradeResponse(trade)));
});

router.get("/trades/:id", async (req, res): Promise<void> => {
  const params = GetTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [trade] = await db.select().from(tradesTable).where(eq(tradesTable.id, params.data.id));
  if (!trade) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  res.json(GetTradeResponse.parse(toTradeResponse(trade)));
});

router.patch("/trades/:id", async (req, res): Promise<void> => {
  const params = UpdateTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTradeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;

  const [existing] = await db.select().from(tradesTable).where(eq(tradesTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  const direction = data.direction ?? existing.direction;
  const entryPrice = data.entryPrice ?? parseFloat(existing.entryPrice as string);
  const exitPrice = data.exitPrice !== undefined ? data.exitPrice : (existing.exitPrice != null ? parseFloat(existing.exitPrice as string) : null);
  const quantity = data.quantity ?? parseFloat(existing.quantity as string);

  const { pnl, pnlPercent, outcome } = computePnl(direction, entryPrice, exitPrice, quantity);

  const updateData: Record<string, unknown> = {};
  if (data.symbol !== undefined) updateData.symbol = data.symbol;
  if (data.direction !== undefined) updateData.direction = data.direction;
  if (data.entryDate !== undefined) updateData.entryDate = data.entryDate;
  if (data.exitDate !== undefined) updateData.exitDate = data.exitDate;
  if (data.entryPrice !== undefined) updateData.entryPrice = String(data.entryPrice);
  if (data.exitPrice !== undefined) updateData.exitPrice = data.exitPrice != null ? String(data.exitPrice) : null;
  if (data.quantity !== undefined) updateData.quantity = String(data.quantity);
  if (data.stopLoss !== undefined) updateData.stopLoss = data.stopLoss != null ? String(data.stopLoss) : null;
  if (data.takeProfit !== undefined) updateData.takeProfit = data.takeProfit != null ? String(data.takeProfit) : null;
  if (data.setup !== undefined) updateData.setup = data.setup;
  if (data.indicators !== undefined) updateData.indicators = data.indicators;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.tags !== undefined) updateData.tags = data.tags;
  if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;
  if (data.rating !== undefined) updateData.rating = data.rating;
  updateData.pnl = pnl != null ? String(pnl) : null;
  updateData.pnlPercent = pnlPercent != null ? String(pnlPercent) : null;
  updateData.outcome = outcome;

  const [updated] = await db
    .update(tradesTable)
    .set(updateData)
    .where(eq(tradesTable.id, params.data.id))
    .returning();

  res.json(UpdateTradeResponse.parse(toTradeResponse(updated)));
});

router.delete("/trades/:id", async (req, res): Promise<void> => {
  const params = DeleteTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [trade] = await db
    .delete(tradesTable)
    .where(eq(tradesTable.id, params.data.id))
    .returning();

  if (!trade) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
