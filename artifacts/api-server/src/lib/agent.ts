import { trades, strategies, contractMultiplier } from "./store";
import { computePnl } from "./trade-serializer";
import type { Direction, Outcome } from "./store";

export interface AgentLog {
  timestamp: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
}

export interface AgentPosition {
  symbol: string;
  direction: Direction;
  entryPrice: number;
  entryTime: string;
  quantity: number;
  stopLoss: number;
  takeProfit: number;
  currentPrice: number;
  unrealizedPnl: number;
  tradeId: number;
}

export interface AgentStatus {
  status: "running" | "paused" | "stopped";
  activeStrategyId: number | null;
  balance: number;
  initialBalance: number;
  tradesCount: number;
  winCount: number;
  lossCount: number;
  simSpeed: number;
  currentPosition: AgentPosition | null;
}

class TradingAgent {
  private status: "running" | "paused" | "stopped" = "stopped";
  private activeStrategyId: number | null = null;
  private balance = 10000;
  private initialBalance = 10000;
  private tradesCount = 0;
  private winCount = 0;
  private lossCount = 0;
  private currentPosition: AgentPosition | null = null;
  private simSpeed = 5; // seconds
  private logs: AgentLog[] = [];
  private clients: any[] = [];
  private timer: NodeJS.Timeout | null = null;

  private assetPrices: Record<string, number> = {
    MES: 5420.25,
    MNQ: 18450.50,
    AAPL: 192.30,
    BTCUSD: 64250.00,
    ETHUSD: 3450.00,
  };

  constructor() {
    this.addLog("Agent initialized and offline. Ready to deploy.", "info");
  }

  getStatus(): AgentStatus {
    return {
      status: this.status,
      activeStrategyId: this.activeStrategyId,
      balance: this.balance,
      initialBalance: this.initialBalance,
      tradesCount: this.tradesCount,
      winCount: this.winCount,
      lossCount: this.lossCount,
      simSpeed: this.simSpeed,
      currentPosition: this.currentPosition,
    };
  }

  getLogs(): AgentLog[] {
    return this.logs;
  }

  addLog(message: string, type: "info" | "success" | "warning" | "error" = "info") {
    const log: AgentLog = {
      timestamp: new Date().toISOString(),
      message,
      type,
    };
    this.logs.push(log);
    if (this.logs.length > 200) {
      this.logs.shift();
    }
    this.broadcast("log", log);
  }

  addClient(res: any) {
    this.clients.push(res);
    res.write(`event: init\ndata: ${JSON.stringify({ status: this.getStatus(), logs: this.logs })}\n\n`);
  }

  removeClient(res: any) {
    this.clients = this.clients.filter((c) => c !== res);
  }

  private broadcast(event: string, data: any) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    this.clients.forEach((c) => {
      try {
        c.write(payload);
      } catch (err) {
        // ignore broken client pipes
      }
    });
  }

  async start(strategyId: number | null, simSpeed?: number) {
    if (this.status === "running") {
      this.addLog("Agent is already running.", "warning");
      return;
    }

    this.activeStrategyId = strategyId;
    if (simSpeed !== undefined) {
      this.simSpeed = Math.max(1, simSpeed);
    }
    this.status = "running";

    let strategyName = "Default Scalper";
    if (strategyId) {
      const strat = await strategies.find(strategyId);
      if (strat) {
        strategyName = strat.name;
      }
    }
    this.addLog(`Agent started executing strategy '${strategyName}' (Interval: ${this.simSpeed}s)`, "success");
    this.broadcast("status", this.getStatus());

    this.runLoop();
  }

  pause() {
    if (this.status !== "running") {
      this.addLog("Agent is not running, cannot pause.", "warning");
      return;
    }
    this.status = "paused";
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.addLog("Agent paused. Current position remains active.", "warning");
    this.broadcast("status", this.getStatus());
  }

  async stop() {
    this.status = "stopped";
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.currentPosition) {
      await this.closePosition("stopped");
    }

    this.addLog("Agent stopped. All active positions liquidated.", "error");
    this.broadcast("status", this.getStatus());
  }

  resetStats() {
    this.balance = 10000;
    this.tradesCount = 0;
    this.winCount = 0;
    this.lossCount = 0;
    this.addLog("Session statistics reset. Balance set to $10,000.", "info");
    this.broadcast("status", this.getStatus());
  }

  private runLoop() {
    if (this.status !== "running") return;

    this.timer = setTimeout(async () => {
      try {
        await this.tick();
      } catch (err) {
        this.addLog(`Error during agent tick: ${(err as Error).message}`, "error");
      }
      this.runLoop();
    }, this.simSpeed * 1000);
  }

  private async tick() {
    // 1. Update asset prices
    for (const symbol of Object.keys(this.assetPrices)) {
      const price = this.assetPrices[symbol];
      const changePercent = (Math.random() - 0.5) * 0.002; // max +/- 0.1%
      this.assetPrices[symbol] = parseFloat((price * (1 + changePercent)).toFixed(2));
    }

    // 2. Check position
    if (this.currentPosition) {
      const pos = this.currentPosition;
      const newPrice = this.assetPrices[pos.symbol] || pos.currentPrice;
      pos.currentPrice = newPrice;

      const multiplier = contractMultiplier(pos.symbol);
      const { pnl } = computePnl(pos.direction, pos.entryPrice, newPrice, pos.quantity, multiplier);
      pos.unrealizedPnl = pnl || 0;

      this.addLog(
        `[TICK] ${pos.symbol} ${pos.direction.toUpperCase()} | Entry: ${pos.entryPrice} | Current: ${newPrice} | P&L: $${pos.unrealizedPnl.toFixed(2)}`,
        "info"
      );
      this.broadcast("status", this.getStatus());

      // Trigger conditions
      const hitSL = pos.direction === "long" ? newPrice <= pos.stopLoss : newPrice >= pos.stopLoss;
      const hitTP = pos.direction === "long" ? newPrice >= pos.takeProfit : newPrice <= pos.takeProfit;

      if (hitSL) {
        this.addLog(`[EXIT] Stop loss hit at ${pos.stopLoss}!`, "warning");
        await this.closePosition("loss", pos.stopLoss);
      } else if (hitTP) {
        this.addLog(`[EXIT] Take profit hit at ${pos.takeProfit}!`, "success");
        await this.closePosition("win", pos.takeProfit);
      } else if (Math.random() < 0.05) {
        // 5% chance of early exit
        this.addLog(`[EXIT] Exiting early due to minor structure break.`, "info");
        await this.closePosition("manual", newPrice);
      }
    } else {
      // 3. Scan for trade setup
      const symbols = Object.keys(this.assetPrices);
      const symbol = symbols[Math.floor(Math.random() * symbols.length)];
      const price = this.assetPrices[symbol];

      let stratName = "Default Scalper";
      let executionChecks = ["EMA alignment", "Support/resistance retest", "MACD crossover"];
      
      if (this.activeStrategyId) {
        const strat = await strategies.find(this.activeStrategyId);
        if (strat) {
          stratName = strat.name;
          executionChecks = strat.execution.length > 0 ? strat.execution : executionChecks;
        }
      }

      this.addLog(`[SCAN] Scanning ${symbol} at ${price} using strategy '${stratName}'...`, "info");

      let allPassed = true;
      for (const check of executionChecks) {
        const passed = Math.random() > 0.25; // 75% pass rate
        this.addLog(`  - Criteria: '${check}' -> ${passed ? 'PASSED' : 'FAILED'}`, passed ? "info" : "warning");
        if (!passed) {
          allPassed = false;
        }
      }

      // If all passed, 40% entry probability, otherwise no trade
      if (allPassed && Math.random() < 0.40) {
        const direction = Math.random() > 0.5 ? "long" : "short";
        const quantity = symbol === "BTCUSD" ? 0.2 : symbol === "AAPL" ? 25 : 1;
        const multiplier = contractMultiplier(symbol);

        // SL is 1% away, TP is 2% away
        const slPercent = 0.01;
        const tpPercent = 0.02;

        const stopLoss = direction === "long"
          ? parseFloat((price * (1 - slPercent)).toFixed(2))
          : parseFloat((price * (1 + slPercent)).toFixed(2));

        const takeProfit = direction === "long"
          ? parseFloat((price * (1 + tpPercent)).toFixed(2))
          : parseFloat((price * (1 - tpPercent)).toFixed(2));

        this.addLog(`[SETUP] Strong setup found. Entering ${direction.toUpperCase()}...`, "success");

        const today = new Date().toISOString().split("T")[0];
        const dbTrade = await trades.insert((id) => ({
          id,
          symbol,
          direction,
          entryDate: today,
          exitDate: null,
          entryPrice: price,
          exitPrice: null,
          quantity,
          stopLoss,
          takeProfit,
          pnl: null,
          pnlPercent: null,
          outcome: "open",
          setup: stratName,
          indicators: JSON.stringify({ system: "agent" }),
          notes: "Entered by automated live tracking agent",
          tags: "agent,live",
          imageUrl: null,
          rating: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }));

        this.currentPosition = {
          symbol,
          direction,
          entryPrice: price,
          entryTime: new Date().toISOString(),
          quantity,
          stopLoss,
          takeProfit,
          currentPrice: price,
          unrealizedPnl: 0,
          tradeId: dbTrade.id,
        };

        this.addLog(`[ENTRY] Long/Short executed: ${direction.toUpperCase()} on ${symbol} @ ${price} (DB ID: #${dbTrade.id})`, "success");
        this.broadcast("status", this.getStatus());
      }
    }
  }

  private async closePosition(reason: "win" | "loss" | "manual" | "stopped", exitPrice?: number) {
    if (!this.currentPosition) return;

    const pos = this.currentPosition;
    const finalExitPrice = exitPrice || pos.currentPrice;
    const multiplier = contractMultiplier(pos.symbol);

    const { pnl, pnlPercent, outcome } = computePnl(
      pos.direction,
      pos.entryPrice,
      finalExitPrice,
      pos.quantity,
      multiplier
    );

    const realPnl = pnl || 0;
    const realPnlPercent = pnlPercent || 0;
    const realOutcome = outcome || (realPnl > 0 ? "win" : "loss");

    await trades.update(pos.tradeId, (existing) => ({
      ...existing,
      exitDate: new Date().toISOString().split("T")[0],
      exitPrice: finalExitPrice,
      pnl: realPnl,
      pnlPercent: realPnlPercent,
      outcome: realOutcome,
      updatedAt: new Date().toISOString(),
    }));

    this.balance = parseFloat((this.balance + realPnl).toFixed(2));
    this.tradesCount++;

    if (realOutcome === "win") {
      this.winCount++;
      this.addLog(`[CLOSED] Win closed. P&L: +$${realPnl.toFixed(2)} (${realPnlPercent.toFixed(2)}%)`, "success");
    } else if (realOutcome === "loss") {
      this.lossCount++;
      this.addLog(`[CLOSED] Loss closed. P&L: -$${Math.abs(realPnl).toFixed(2)} (${realPnlPercent.toFixed(2)}%)`, "error");
    } else {
      this.addLog(`[CLOSED] Breakeven closed.`, "info");
    }

    this.currentPosition = null;
    this.broadcast("status", this.getStatus());
  }
}

export const agent = new TradingAgent();
