import type { QueryKey, UseMutationOptions, UseMutationResult, UseQueryOptions, UseQueryResult } from '@tanstack/react-query';
import type { AgentLog, AgentStatus, ControlAgentBody, CreateStrategyBody, CreateTradeBody, EquityPoint, ErrorResponse, HealthStatus, ListTradesParams, StatsSummary, Strategy, SymbolStats, Trade, UpdateStrategyBody, UpdateTradeBody } from './api.schemas';
import type { ErrorType, BodyType } from '../custom-fetch';
type AwaitedInput<T> = PromiseLike<T> | T;
type Awaited<O> = O extends AwaitedInput<infer T> ? T : never;
export declare const getHealthCheckUrl: () => string;
/**
 * @summary Health check
 */
export declare const healthCheck: (options?: RequestInit) => Promise<HealthStatus>;
export declare const getHealthCheckQueryKey: () => readonly ["/api/healthz"];
export declare const getHealthCheckQueryOptions: <TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData> & {
    queryKey: QueryKey;
};
export type HealthCheckQueryResult = NonNullable<Awaited<ReturnType<typeof healthCheck>>>;
export type HealthCheckQueryError = ErrorType<unknown>;
/**
 * @summary Health check
 */
export declare function useHealthCheck<TData = Awaited<ReturnType<typeof healthCheck>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof healthCheck>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getListTradesUrl: (params?: ListTradesParams) => string;
/**
 * @summary List all trades
 */
export declare const listTrades: (params?: ListTradesParams, options?: RequestInit) => Promise<Trade[]>;
export declare const getListTradesQueryKey: (params?: ListTradesParams) => readonly ["/api/trades", ...ListTradesParams[]];
export declare const getListTradesQueryOptions: <TData = Awaited<ReturnType<typeof listTrades>>, TError = ErrorType<unknown>>(params?: ListTradesParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listTrades>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listTrades>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListTradesQueryResult = NonNullable<Awaited<ReturnType<typeof listTrades>>>;
export type ListTradesQueryError = ErrorType<unknown>;
/**
 * @summary List all trades
 */
export declare function useListTrades<TData = Awaited<ReturnType<typeof listTrades>>, TError = ErrorType<unknown>>(params?: ListTradesParams, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listTrades>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getCreateTradeUrl: () => string;
/**
 * @summary Create a new trade
 */
export declare const createTrade: (createTradeBody: CreateTradeBody, options?: RequestInit) => Promise<Trade>;
export declare const getCreateTradeMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createTrade>>, TError, {
        data: BodyType<CreateTradeBody>;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createTrade>>, TError, {
    data: BodyType<CreateTradeBody>;
}, TContext>;
export type CreateTradeMutationResult = NonNullable<Awaited<ReturnType<typeof createTrade>>>;
export type CreateTradeMutationBody = BodyType<CreateTradeBody>;
export type CreateTradeMutationError = ErrorType<unknown>;
/**
* @summary Create a new trade
*/
export declare const useCreateTrade: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createTrade>>, TError, {
        data: BodyType<CreateTradeBody>;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof createTrade>>, TError, {
    data: BodyType<CreateTradeBody>;
}, TContext>;
export declare const getGetTradeUrl: (id: number) => string;
/**
 * @summary Get a trade by ID
 */
export declare const getTrade: (id: number, options?: RequestInit) => Promise<Trade>;
export declare const getGetTradeQueryKey: (id: number) => readonly [`/api/trades/${number}`];
export declare const getGetTradeQueryOptions: <TData = Awaited<ReturnType<typeof getTrade>>, TError = ErrorType<ErrorResponse>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getTrade>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getTrade>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetTradeQueryResult = NonNullable<Awaited<ReturnType<typeof getTrade>>>;
export type GetTradeQueryError = ErrorType<ErrorResponse>;
/**
 * @summary Get a trade by ID
 */
export declare function useGetTrade<TData = Awaited<ReturnType<typeof getTrade>>, TError = ErrorType<ErrorResponse>>(id: number, options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getTrade>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getUpdateTradeUrl: (id: number) => string;
/**
 * @summary Update a trade
 */
export declare const updateTrade: (id: number, updateTradeBody: UpdateTradeBody, options?: RequestInit) => Promise<Trade>;
export declare const getUpdateTradeMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateTrade>>, TError, {
        id: number;
        data: BodyType<UpdateTradeBody>;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof updateTrade>>, TError, {
    id: number;
    data: BodyType<UpdateTradeBody>;
}, TContext>;
export type UpdateTradeMutationResult = NonNullable<Awaited<ReturnType<typeof updateTrade>>>;
export type UpdateTradeMutationBody = BodyType<UpdateTradeBody>;
export type UpdateTradeMutationError = ErrorType<unknown>;
/**
* @summary Update a trade
*/
export declare const useUpdateTrade: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateTrade>>, TError, {
        id: number;
        data: BodyType<UpdateTradeBody>;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof updateTrade>>, TError, {
    id: number;
    data: BodyType<UpdateTradeBody>;
}, TContext>;
export declare const getDeleteTradeUrl: (id: number) => string;
/**
 * @summary Delete a trade
 */
export declare const deleteTrade: (id: number, options?: RequestInit) => Promise<void>;
export declare const getDeleteTradeMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteTrade>>, TError, {
        id: number;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof deleteTrade>>, TError, {
    id: number;
}, TContext>;
export type DeleteTradeMutationResult = NonNullable<Awaited<ReturnType<typeof deleteTrade>>>;
export type DeleteTradeMutationError = ErrorType<unknown>;
/**
* @summary Delete a trade
*/
export declare const useDeleteTrade: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteTrade>>, TError, {
        id: number;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof deleteTrade>>, TError, {
    id: number;
}, TContext>;
export declare const getListStrategiesUrl: () => string;
/**
 * @summary List all strategies
 */
export declare const listStrategies: (options?: RequestInit) => Promise<Strategy[]>;
export declare const getListStrategiesQueryKey: () => readonly ["/api/strategies"];
export declare const getListStrategiesQueryOptions: <TData = Awaited<ReturnType<typeof listStrategies>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listStrategies>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof listStrategies>>, TError, TData> & {
    queryKey: QueryKey;
};
export type ListStrategiesQueryResult = NonNullable<Awaited<ReturnType<typeof listStrategies>>>;
export type ListStrategiesQueryError = ErrorType<unknown>;
/**
 * @summary List all strategies
 */
export declare function useListStrategies<TData = Awaited<ReturnType<typeof listStrategies>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof listStrategies>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getCreateStrategyUrl: () => string;
/**
 * @summary Create a new strategy
 */
export declare const createStrategy: (createStrategyBody: CreateStrategyBody, options?: RequestInit) => Promise<Strategy>;
export declare const getCreateStrategyMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createStrategy>>, TError, {
        data: BodyType<CreateStrategyBody>;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof createStrategy>>, TError, {
    data: BodyType<CreateStrategyBody>;
}, TContext>;
export type CreateStrategyMutationResult = NonNullable<Awaited<ReturnType<typeof createStrategy>>>;
export type CreateStrategyMutationBody = BodyType<CreateStrategyBody>;
export type CreateStrategyMutationError = ErrorType<unknown>;
/**
* @summary Create a new strategy
*/
export declare const useCreateStrategy: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof createStrategy>>, TError, {
        data: BodyType<CreateStrategyBody>;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof createStrategy>>, TError, {
    data: BodyType<CreateStrategyBody>;
}, TContext>;
export declare const getUpdateStrategyUrl: (id: number) => string;
/**
 * @summary Update a strategy
 */
export declare const updateStrategy: (id: number, updateStrategyBody: UpdateStrategyBody, options?: RequestInit) => Promise<Strategy>;
export declare const getUpdateStrategyMutationOptions: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateStrategy>>, TError, {
        id: number;
        data: BodyType<UpdateStrategyBody>;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof updateStrategy>>, TError, {
    id: number;
    data: BodyType<UpdateStrategyBody>;
}, TContext>;
export type UpdateStrategyMutationResult = NonNullable<Awaited<ReturnType<typeof updateStrategy>>>;
export type UpdateStrategyMutationBody = BodyType<UpdateStrategyBody>;
export type UpdateStrategyMutationError = ErrorType<ErrorResponse>;
/**
* @summary Update a strategy
*/
export declare const useUpdateStrategy: <TError = ErrorType<ErrorResponse>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof updateStrategy>>, TError, {
        id: number;
        data: BodyType<UpdateStrategyBody>;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof updateStrategy>>, TError, {
    id: number;
    data: BodyType<UpdateStrategyBody>;
}, TContext>;
export declare const getDeleteStrategyUrl: (id: number) => string;
/**
 * @summary Delete a strategy
 */
export declare const deleteStrategy: (id: number, options?: RequestInit) => Promise<void>;
export declare const getDeleteStrategyMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteStrategy>>, TError, {
        id: number;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof deleteStrategy>>, TError, {
    id: number;
}, TContext>;
export type DeleteStrategyMutationResult = NonNullable<Awaited<ReturnType<typeof deleteStrategy>>>;
export type DeleteStrategyMutationError = ErrorType<unknown>;
/**
* @summary Delete a strategy
*/
export declare const useDeleteStrategy: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof deleteStrategy>>, TError, {
        id: number;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof deleteStrategy>>, TError, {
    id: number;
}, TContext>;
export declare const getGetStatsSummaryUrl: () => string;
/**
 * @summary Get overall performance summary
 */
export declare const getStatsSummary: (options?: RequestInit) => Promise<StatsSummary>;
export declare const getGetStatsSummaryQueryKey: () => readonly ["/api/stats/summary"];
export declare const getGetStatsSummaryQueryOptions: <TData = Awaited<ReturnType<typeof getStatsSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getStatsSummary>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getStatsSummary>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetStatsSummaryQueryResult = NonNullable<Awaited<ReturnType<typeof getStatsSummary>>>;
export type GetStatsSummaryQueryError = ErrorType<unknown>;
/**
 * @summary Get overall performance summary
 */
export declare function useGetStatsSummary<TData = Awaited<ReturnType<typeof getStatsSummary>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getStatsSummary>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetStatsBySymbolUrl: () => string;
/**
 * @summary Get performance grouped by symbol
 */
export declare const getStatsBySymbol: (options?: RequestInit) => Promise<SymbolStats[]>;
export declare const getGetStatsBySymbolQueryKey: () => readonly ["/api/stats/by-symbol"];
export declare const getGetStatsBySymbolQueryOptions: <TData = Awaited<ReturnType<typeof getStatsBySymbol>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getStatsBySymbol>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getStatsBySymbol>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetStatsBySymbolQueryResult = NonNullable<Awaited<ReturnType<typeof getStatsBySymbol>>>;
export type GetStatsBySymbolQueryError = ErrorType<unknown>;
/**
 * @summary Get performance grouped by symbol
 */
export declare function useGetStatsBySymbol<TData = Awaited<ReturnType<typeof getStatsBySymbol>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getStatsBySymbol>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetEquityCurveUrl: () => string;
/**
 * @summary Get equity curve data points
 */
export declare const getEquityCurve: (options?: RequestInit) => Promise<EquityPoint[]>;
export declare const getGetEquityCurveQueryKey: () => readonly ["/api/stats/equity-curve"];
export declare const getGetEquityCurveQueryOptions: <TData = Awaited<ReturnType<typeof getEquityCurve>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getEquityCurve>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getEquityCurve>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetEquityCurveQueryResult = NonNullable<Awaited<ReturnType<typeof getEquityCurve>>>;
export type GetEquityCurveQueryError = ErrorType<unknown>;
/**
 * @summary Get equity curve data points
 */
export declare function useGetEquityCurve<TData = Awaited<ReturnType<typeof getEquityCurve>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getEquityCurve>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetRecentTradesUrl: () => string;
/**
 * @summary Get most recent 5 trades
 */
export declare const getRecentTrades: (options?: RequestInit) => Promise<Trade[]>;
export declare const getGetRecentTradesQueryKey: () => readonly ["/api/stats/recent-trades"];
export declare const getGetRecentTradesQueryOptions: <TData = Awaited<ReturnType<typeof getRecentTrades>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getRecentTrades>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getRecentTrades>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetRecentTradesQueryResult = NonNullable<Awaited<ReturnType<typeof getRecentTrades>>>;
export type GetRecentTradesQueryError = ErrorType<unknown>;
/**
 * @summary Get most recent 5 trades
 */
export declare function useGetRecentTrades<TData = Awaited<ReturnType<typeof getRecentTrades>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getRecentTrades>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getGetAgentStatusUrl: () => string;
/**
 * @summary Get live trading agent status
 */
export declare const getAgentStatus: (options?: RequestInit) => Promise<AgentStatus>;
export declare const getGetAgentStatusQueryKey: () => readonly ["/api/agent/status"];
export declare const getGetAgentStatusQueryOptions: <TData = Awaited<ReturnType<typeof getAgentStatus>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAgentStatus>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAgentStatus>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetAgentStatusQueryResult = NonNullable<Awaited<ReturnType<typeof getAgentStatus>>>;
export type GetAgentStatusQueryError = ErrorType<unknown>;
/**
 * @summary Get live trading agent status
 */
export declare function useGetAgentStatus<TData = Awaited<ReturnType<typeof getAgentStatus>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAgentStatus>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getControlAgentUrl: () => string;
/**
 * @summary Start, pause, or stop the live trading agent
 */
export declare const controlAgent: (controlAgentBody: ControlAgentBody, options?: RequestInit) => Promise<AgentStatus>;
export declare const getControlAgentMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof controlAgent>>, TError, {
        data: BodyType<ControlAgentBody>;
    }, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof controlAgent>>, TError, {
    data: BodyType<ControlAgentBody>;
}, TContext>;
export type ControlAgentMutationResult = NonNullable<Awaited<ReturnType<typeof controlAgent>>>;
export type ControlAgentMutationBody = BodyType<ControlAgentBody>;
export type ControlAgentMutationError = ErrorType<unknown>;
/**
* @summary Start, pause, or stop the live trading agent
*/
export declare const useControlAgent: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof controlAgent>>, TError, {
        data: BodyType<ControlAgentBody>;
    }, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof controlAgent>>, TError, {
    data: BodyType<ControlAgentBody>;
}, TContext>;
export declare const getGetAgentLogsUrl: () => string;
/**
 * @summary Get live trading agent logs
 */
export declare const getAgentLogs: (options?: RequestInit) => Promise<AgentLog[]>;
export declare const getGetAgentLogsQueryKey: () => readonly ["/api/agent/logs"];
export declare const getGetAgentLogsQueryOptions: <TData = Awaited<ReturnType<typeof getAgentLogs>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAgentLogs>>, TError, TData>;
}) => UseQueryOptions<Awaited<ReturnType<typeof getAgentLogs>>, TError, TData> & {
    queryKey: QueryKey;
};
export type GetAgentLogsQueryResult = NonNullable<Awaited<ReturnType<typeof getAgentLogs>>>;
export type GetAgentLogsQueryError = ErrorType<unknown>;
/**
 * @summary Get live trading agent logs
 */
export declare function useGetAgentLogs<TData = Awaited<ReturnType<typeof getAgentLogs>>, TError = ErrorType<unknown>>(options?: {
    query?: UseQueryOptions<Awaited<ReturnType<typeof getAgentLogs>>, TError, TData>;
}): UseQueryResult<TData, TError> & {
    queryKey: QueryKey;
};
export declare const getResetAgentStatsUrl: () => string;
/**
 * @summary Reset live trading agent stats
 */
export declare const resetAgentStats: (options?: RequestInit) => Promise<AgentStatus>;
export declare const getResetAgentStatsMutationOptions: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof resetAgentStats>>, TError, void, TContext>;
}) => UseMutationOptions<Awaited<ReturnType<typeof resetAgentStats>>, TError, void, TContext>;
export type ResetAgentStatsMutationResult = NonNullable<Awaited<ReturnType<typeof resetAgentStats>>>;
export type ResetAgentStatsMutationError = ErrorType<unknown>;
/**
* @summary Reset live trading agent stats
*/
export declare const useResetAgentStats: <TError = ErrorType<unknown>, TContext = unknown>(options?: {
    mutation?: UseMutationOptions<Awaited<ReturnType<typeof resetAgentStats>>, TError, void, TContext>;
}) => UseMutationResult<Awaited<ReturnType<typeof resetAgentStats>>, TError, void, TContext>;
export {};
//# sourceMappingURL=api.d.ts.map