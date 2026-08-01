import { format, parseISO } from "date-fns";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function formatMoney(value?: number | null): string {
  return value != null ? usd.format(value) : "-";
}

export function formatPercent(value?: number | null, digits = 1): string {
  return value != null ? `${value.toFixed(digits)}%` : "-";
}

/**
 * Format a date-only ISO string (YYYY-MM-DD) for display. parseISO treats
 * date-only strings as local time, unlike `new Date()` which parses them as
 * UTC midnight and shifts the displayed day in western timezones.
 */
export function formatDate(isoDate?: string | null): string {
  if (!isoDate) return "-";
  try {
    return format(parseISO(isoDate), "MMM d, yyyy");
  } catch {
    return isoDate;
  }
}

/** Today as YYYY-MM-DD in the user's local timezone (not UTC). */
export function todayLocalISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/**
 * Tailwind text color for a PnL value: green for gains, red for losses,
 * muted for breakeven and open positions.
 */
export function pnlColorClass(pnl?: number | null): string {
  if (pnl == null || pnl === 0) return "text-muted-foreground";
  return pnl > 0 ? "text-win" : "text-loss";
}

// Mirrors INFINITE_PROFIT_FACTOR in api-server/src/routes/stats.ts — keep in sync.
const INFINITE_PROFIT_FACTOR = 999;

/** The API reports profit factor as 999 when there are no losing trades. */
export function formatProfitFactor(value?: number | null): string {
  if (value == null) return "-";
  return value >= INFINITE_PROFIT_FACTOR ? "∞" : value.toFixed(2);
}
