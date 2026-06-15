import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, strategiesTable } from "@workspace/db";
import {
  CreateStrategyBody,
  ListStrategiesResponse,
  ListStrategiesResponseItem,
  UpdateStrategyParams,
  UpdateStrategyBody,
  UpdateStrategyResponse,
  DeleteStrategyParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function toStrategyResponse(row: typeof strategiesTable.$inferSelect) {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/strategies", async (_req, res): Promise<void> => {
  const rows = await db.select().from(strategiesTable).orderBy(strategiesTable.name);
  res.json(ListStrategiesResponse.parse(rows.map(toStrategyResponse)));
});

router.post("/strategies", async (req, res): Promise<void> => {
  const parsed = CreateStrategyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;
  const [strategy] = await db.insert(strategiesTable).values({
    name: data.name,
    description: data.description ?? null,
    execution: data.execution ?? [],
    invalidators: data.invalidators ?? [],
    indicators: data.indicators ?? [],
  }).returning();

  res.status(201).json(ListStrategiesResponseItem.parse(toStrategyResponse(strategy)));
});

router.patch("/strategies/:id", async (req, res): Promise<void> => {
  const params = UpdateStrategyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateStrategyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;

  const [existing] = await db.select().from(strategiesTable).where(eq(strategiesTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.execution !== undefined) updateData.execution = data.execution;
  if (data.invalidators !== undefined) updateData.invalidators = data.invalidators;
  if (data.indicators !== undefined) updateData.indicators = data.indicators;

  if (Object.keys(updateData).length === 0) {
    res.json(UpdateStrategyResponse.parse(toStrategyResponse(existing)));
    return;
  }

  const [updated] = await db
    .update(strategiesTable)
    .set(updateData)
    .where(eq(strategiesTable.id, params.data.id))
    .returning();

  res.json(UpdateStrategyResponse.parse(toStrategyResponse(updated)));
});

router.delete("/strategies/:id", async (req, res): Promise<void> => {
  const params = DeleteStrategyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [strategy] = await db
    .delete(strategiesTable)
    .where(eq(strategiesTable.id, params.data.id))
    .returning();

  if (!strategy) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
