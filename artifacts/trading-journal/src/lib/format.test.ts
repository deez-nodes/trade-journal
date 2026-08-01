import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatProfitFactor,
  pnlColorClass,
  todayLocalISO,
} from "./format";

describe("formatMoney", () => {
  it("formats positive and negative values as USD", () => {
    expect(formatMoney(1234.5)).toBe("$1,234.50");
    expect(formatMoney(-1234.5)).toBe("-$1,234.50");
  });

  it("returns a dash for null/undefined", () => {
    expect(formatMoney(null)).toBe("-");
    expect(formatMoney(undefined)).toBe("-");
  });
});

describe("formatPercent", () => {
  it("formats with the default and a custom digit count", () => {
    expect(formatPercent(12.345)).toBe("12.3%");
    expect(formatPercent(12.345, 2)).toBe("12.35%");
  });

  it("returns a dash for null/undefined", () => {
    expect(formatPercent(null)).toBe("-");
  });
});

describe("formatDate", () => {
  it("formats a date-only ISO string as a local calendar day", () => {
    // Regression guard: parseISO must not shift the day across timezones
    // the way `new Date("2026-07-24")` (UTC midnight) would.
    expect(formatDate("2026-07-24")).toBe("Jul 24, 2026");
  });

  it("returns a dash for null/undefined", () => {
    expect(formatDate(null)).toBe("-");
    expect(formatDate(undefined)).toBe("-");
  });

  it("falls back to the raw string for unparseable input", () => {
    expect(formatDate("not-a-date")).toBe("not-a-date");
  });
});

describe("todayLocalISO", () => {
  it("returns today in YYYY-MM-DD form", () => {
    expect(todayLocalISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("pnlColorClass", () => {
  it("colors gains and losses, and mutes breakeven/open", () => {
    expect(pnlColorClass(100)).toBe("text-win");
    expect(pnlColorClass(-100)).toBe("text-loss");
    expect(pnlColorClass(0)).toBe("text-muted-foreground");
    expect(pnlColorClass(null)).toBe("text-muted-foreground");
  });
});

describe("formatProfitFactor", () => {
  it("renders the infinite sentinel as the infinity symbol", () => {
    expect(formatProfitFactor(999)).toBe("∞");
    expect(formatProfitFactor(1000)).toBe("∞");
  });

  it("renders finite values to two decimals", () => {
    expect(formatProfitFactor(1.5)).toBe("1.50");
  });

  it("returns a dash for null/undefined", () => {
    expect(formatProfitFactor(null)).toBe("-");
  });
});
