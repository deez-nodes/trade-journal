import { Router, type IRouter } from "express";
import {
  CreateStrategyBody,
  ListStrategiesResponse,
  ListStrategiesResponseItem,
  UpdateStrategyParams,
  UpdateStrategyBody,
  UpdateStrategyResponse,
  DeleteStrategyParams,
} from "@workspace/api-zod";
import { strategies } from "../lib/store";

const router: IRouter = Router();

router.get("/strategies", async (_req, res): Promise<void> => {
  const rows = (await strategies.all()).sort((a, b) => a.name.localeCompare(b.name));
  res.json(ListStrategiesResponse.parse(rows));
});

router.post("/strategies", async (req, res): Promise<void> => {
  const parsed = CreateStrategyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;
  const now = new Date().toISOString();

  const strategy = await strategies.insert((id) => ({
    id,
    name: data.name,
    description: data.description ?? null,
    execution: data.execution ?? [],
    invalidators: data.invalidators ?? [],
    indicators: data.indicators ?? [],
    createdAt: now,
    updatedAt: now,
  }));

  res.status(201).json(ListStrategiesResponseItem.parse(strategy));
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

  const updated = await strategies.update(params.data.id, (existing) => ({
    ...existing,
    ...(data.name !== undefined && { name: data.name }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.execution !== undefined && { execution: data.execution }),
    ...(data.invalidators !== undefined && { invalidators: data.invalidators }),
    ...(data.indicators !== undefined && { indicators: data.indicators }),
    updatedAt: new Date().toISOString(),
  }));

  if (!updated) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  res.json(UpdateStrategyResponse.parse(updated));
});

router.delete("/strategies/:id", async (req, res): Promise<void> => {
  const params = DeleteStrategyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const removed = await strategies.remove(params.data.id);
  if (!removed) {
    res.status(404).json({ error: "Strategy not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
