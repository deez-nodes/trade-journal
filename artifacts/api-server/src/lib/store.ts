import { promises as fs } from "node:fs";
import path from "node:path";

export type Direction = "long" | "short";
export type Outcome = "win" | "loss" | "breakeven" | "open";

// Dollar value of a one-point move per contract, keyed by symbol root. Futures
// P&L is points × multiplier × contracts; equities/unknowns fall back to 1.
const CONTRACT_MULTIPLIER: Record<string, number> = { MES: 5, MNQ: 2, NQ: 20, ES: 50 };

export function contractMultiplier(symbol: string): number {
  const root = Object.keys(CONTRACT_MULTIPLIER).find((r) => symbol.startsWith(r));
  return root ? CONTRACT_MULTIPLIER[root] : 1;
}

export interface Trade {
  id: number;
  symbol: string;
  direction: Direction;
  entryDate: string;
  exitDate: string | null;
  entryPrice: number;
  exitPrice: number | null;
  quantity: number;
  stopLoss: number | null;
  takeProfit: number | null;
  pnl: number | null;
  pnlPercent: number | null;
  outcome: Outcome | null;
  setup: string | null;
  indicators: string | null;
  notes: string | null;
  tags: string | null;
  imageUrl: string | null;
  rating: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Strategy {
  id: number;
  name: string;
  description: string | null;
  execution: string[];
  invalidators: string[];
  indicators: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * A JSON-file-backed collection. The whole array is cached in memory and
 * rewritten on every mutation — fine for a single-process local journal. This
 * is the seam a real database would slot back into: swap this class for a
 * Drizzle-backed one and the routes don't change.
 */
class JsonCollection<T extends { id: number }> {
  private items: T[] = [];
  private loaded = false;

  constructor(private readonly file: string) {}

  private async load(): Promise<void> {
    if (this.loaded) return;
    try {
      this.items = JSON.parse(await fs.readFile(this.file, "utf8")) as T[];
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      this.items = [];
    }
    this.loaded = true;
  }

  private async persist(): Promise<void> {
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    await fs.writeFile(this.file, JSON.stringify(this.items, null, 2));
  }

  async all(): Promise<T[]> {
    await this.load();
    return this.items.slice();
  }

  async find(id: number): Promise<T | undefined> {
    await this.load();
    return this.items.find((item) => item.id === id);
  }

  async insert(build: (id: number) => T): Promise<T> {
    await this.load();
    const nextId = this.items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const item = build(nextId);
    this.items.push(item);
    await this.persist();
    return item;
  }

  async update(id: number, patch: (existing: T) => T): Promise<T | undefined> {
    await this.load();
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) return undefined;
    const updated = patch(this.items[index]);
    this.items[index] = updated;
    await this.persist();
    return updated;
  }

  async remove(id: number): Promise<T | undefined> {
    await this.load();
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) return undefined;
    const [removed] = this.items.splice(index, 1);
    await this.persist();
    return removed;
  }
}

const dataDir = process.env.DATA_DIR ?? path.resolve(process.cwd(), "data");

export const trades = new JsonCollection<Trade>(path.join(dataDir, "trades.json"));
export const strategies = new JsonCollection<Strategy>(path.join(dataDir, "strategies.json"));
