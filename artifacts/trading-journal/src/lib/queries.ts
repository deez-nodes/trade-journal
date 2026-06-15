import type { QueryClient } from "@tanstack/react-query";
import {
  getListTradesQueryKey,
  getGetStatsSummaryQueryKey,
  getGetStatsBySymbolQueryKey,
  getGetEquityCurveQueryKey,
  getGetRecentTradesQueryKey,
} from "@workspace/api-client-react";

/**
 * Every trade mutation invalidates the ledger and all derived stats, so the
 * dashboard and analytics never show stale numbers regardless of staleTime.
 */
export function invalidateTradeData(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() });
  void queryClient.invalidateQueries({ queryKey: getGetStatsSummaryQueryKey() });
  void queryClient.invalidateQueries({ queryKey: getGetStatsBySymbolQueryKey() });
  void queryClient.invalidateQueries({ queryKey: getGetEquityCurveQueryKey() });
  void queryClient.invalidateQueries({ queryKey: getGetRecentTradesQueryKey() });
}
