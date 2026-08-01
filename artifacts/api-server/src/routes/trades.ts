import { Router, type IRouter } from "express";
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
import { trades, contractMultiplier } from "../lib/store";
import { computePnl } from "../lib/trade-serializer";

const router: IRouter = Router();

router.get("/trades", async (req, res): Promise<void> => {
  const parsed = ListTradesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { symbol, outcome, limit = 50, offset = 0 } = parsed.data;

  const page = (await trades.all())
    .filter((trade) => (symbol ? trade.symbol === symbol : true))
    .filter((trade) => (outcome ? trade.outcome === outcome : true))
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
    .slice(offset, offset + limit);

  res.json(ListTradesResponse.parse(page));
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
    data.quantity,
    contractMultiplier(data.symbol)
  );
  const now = new Date().toISOString();

  const trade = await trades.insert((id) => ({
    id,
    symbol: data.symbol,
    direction: data.direction,
    entryDate: data.entryDate,
    exitDate: data.exitDate ?? null,
    entryPrice: data.entryPrice,
    exitPrice: data.exitPrice ?? null,
    quantity: data.quantity,
    stopLoss: data.stopLoss ?? null,
    takeProfit: data.takeProfit ?? null,
    pnl,
    pnlPercent,
    outcome,
    setup: data.setup ?? null,
    indicators: data.indicators ?? null,
    notes: data.notes ?? null,
    tags: data.tags ?? null,
    imageUrl: data.imageUrl ?? null,
    rating: data.rating ?? null,
    createdAt: now,
    updatedAt: now,
  }));

  res.status(201).json(GetTradeResponse.parse(trade));
});

router.get("/trades/:id", async (req, res): Promise<void> => {
  const params = GetTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const trade = await trades.find(params.data.id);
  if (!trade) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  res.json(GetTradeResponse.parse(trade));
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

  const updated = await trades.update(params.data.id, (existing) => {
    const symbol = data.symbol ?? existing.symbol;
    const direction = data.direction ?? existing.direction;
    const entryPrice = data.entryPrice ?? existing.entryPrice;
    const exitPrice = data.exitPrice !== undefined ? data.exitPrice : existing.exitPrice;
    const quantity = data.quantity ?? existing.quantity;
    const { pnl, pnlPercent, outcome } = computePnl(
      direction,
      entryPrice,
      exitPrice,
      quantity,
      contractMultiplier(symbol)
    );

    return {
      ...existing,
      ...(data.symbol !== undefined && { symbol: data.symbol }),
      ...(data.entryDate !== undefined && { entryDate: data.entryDate }),
      ...(data.exitDate !== undefined && { exitDate: data.exitDate }),
      ...(data.stopLoss !== undefined && { stopLoss: data.stopLoss }),
      ...(data.takeProfit !== undefined && { takeProfit: data.takeProfit }),
      ...(data.setup !== undefined && { setup: data.setup }),
      ...(data.indicators !== undefined && { indicators: data.indicators }),
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(data.tags !== undefined && { tags: data.tags }),
      ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
      ...(data.rating !== undefined && { rating: data.rating }),
      direction,
      entryPrice,
      exitPrice,
      quantity,
      pnl,
      pnlPercent,
      outcome,
      updatedAt: new Date().toISOString(),
    };
  });

  if (!updated) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  res.json(UpdateTradeResponse.parse(updated));
});

router.delete("/trades/:id", async (req, res): Promise<void> => {
  const params = DeleteTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const removed = await trades.remove(params.data.id);
  if (!removed) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
