import type { EvalContext, FaceValue } from "./types";

/**
 * The data document handed to JSONLogic. Drizzle returns `numeric` columns as
 * strings, so every OHLCV field is coerced here and nowhere else.
 */
export function requirementData(value: FaceValue, ctx: EvalContext): Record<string, unknown> {
  const last = ctx.window.length > 0 ? ctx.window[ctx.window.length - 1] : undefined;
  return {
    value,
    symbol: ctx.symbol,
    timeframe: ctx.timeframe,
    barTs: ctx.barTs.toISOString(),
    open: last ? Number(last.open) : null,
    high: last ? Number(last.high) : null,
    low: last ? Number(last.low) : null,
    close: last ? Number(last.close) : null,
    volume: last ? Number(last.volume) : null,
  };
}
