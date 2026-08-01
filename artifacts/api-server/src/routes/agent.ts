import { Router, type IRouter } from "express";
import {
  GetAgentStatusResponse,
  ControlAgentBody,
  GetAgentLogsResponse,
  ResetAgentStatsResponse,
} from "@workspace/api-zod";
import { agent } from "../lib/agent";

const router: IRouter = Router();

router.get("/agent/status", async (req, res): Promise<void> => {
  const status = agent.getStatus();
  res.json(GetAgentStatusResponse.parse(status));
});

router.post("/agent/control", async (req, res): Promise<void> => {
  const parsed = ControlAgentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { command, strategyId, simSpeed } = parsed.data;

  if (command === "start") {
    await agent.start(strategyId ?? null, simSpeed ?? undefined);
  } else if (command === "pause") {
    agent.pause();
  } else if (command === "stop") {
    await agent.stop();
  }

  const status = agent.getStatus();
  res.json(GetAgentStatusResponse.parse(status));
});

router.get("/agent/logs", async (req, res): Promise<void> => {
  const logs = agent.getLogs();
  res.json(GetAgentLogsResponse.parse(logs));
});

router.post("/agent/reset", async (req, res): Promise<void> => {
  agent.resetStats();
  const status = agent.getStatus();
  res.json(ResetAgentStatsResponse.parse(status));
});

router.get("/agent/stream", (req, res): void => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
  });

  agent.addClient(res);

  const heartbeat = setInterval(() => {
    res.write(":\n\n");
  }, 15000);

  req.on("close", () => {
    clearInterval(heartbeat);
    agent.removeClient(res);
  });
});

export default router;
