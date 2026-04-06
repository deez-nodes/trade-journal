import { useGetStatsSummary, useGetStatsBySymbol, useGetEquityCurve } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const fmt = (n?: number | null, opts?: Intl.NumberFormatOptions) =>
  n != null ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', ...opts }).format(n) : "-";
const fmtPct = (n?: number | null) => n != null ? `${n.toFixed(1)}%` : "-";

function StatCard({ label, value, color = "" }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <Card className="bg-card border-border shadow-none">
      <CardHeader className="pb-1 pt-4 px-4">
        <CardTitle className="font-mono text-xs text-muted-foreground uppercase tracking-wider">{label}</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        <div className={`text-2xl font-bold font-mono ${color}`}>{value ?? "-"}</div>
      </CardContent>
    </Card>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const val = payload[0].value as number;
    return (
      <div className="bg-card border border-border rounded-md p-3 font-mono text-xs shadow-xl">
        <div className="text-muted-foreground">{label}</div>
        <div className={`font-bold text-sm mt-1 ${val >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)}
        </div>
        {payload[0].payload?.symbol && <div className="text-muted-foreground mt-1">{payload[0].payload.symbol}</div>}
      </div>
    );
  }
  return null;
};

export default function Stats() {
  const { data: summary, isLoading: isLoadingSummary } = useGetStatsSummary();
  const { data: bySymbol, isLoading: isLoadingSymbol } = useGetStatsBySymbol();
  const { data: curve, isLoading: isLoadingCurve } = useGetEquityCurve();

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight font-mono">ANALYTICS</h1>
        <p className="text-muted-foreground text-sm font-mono mt-1">Performance deep-dive</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {isLoadingSummary ? (
          Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)
        ) : (
          <>
            <StatCard label="Total P&L" value={fmt(summary?.totalPnl)} color={summary && summary.totalPnl >= 0 ? 'text-green-400' : 'text-red-400'} />
            <StatCard label="Win Rate" value={fmtPct(summary?.winRate)} color={summary && summary.winRate >= 50 ? 'text-green-400' : 'text-red-400'} />
            <StatCard label="Profit Factor" value={summary?.profitFactor.toFixed(2)} color={summary && summary.profitFactor >= 1.5 ? 'text-primary' : 'text-muted-foreground'} />
            <StatCard label="Total Trades" value={summary?.totalTrades} />
            <StatCard label="Avg Win" value={fmt(summary?.avgWin)} color="text-green-400" />
            <StatCard label="Avg Loss" value={fmt(summary?.avgLoss)} color="text-red-400" />
            <StatCard label="Largest Win" value={fmt(summary?.largestWin)} color="text-green-400" />
            <StatCard label="Largest Loss" value={fmt(summary?.largestLoss)} color="text-red-400" />
          </>
        )}
      </div>

      {/* Equity Curve */}
      <div className="p-6 bg-card border border-border rounded-md">
        <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-6 border-b border-border pb-2">Equity Curve</h2>
        {isLoadingCurve ? (
          <Skeleton className="h-52 w-full" />
        ) : curve && curve.length > 0 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={curve} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="pnlGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(172, 90%, 50%)" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="hsl(172, 90%, 50%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 10% 12%)" />
              <XAxis dataKey="date" tick={{ fontFamily: 'monospace', fontSize: 10, fill: 'hsl(240 5% 65%)' }} />
              <YAxis tick={{ fontFamily: 'monospace', fontSize: 10, fill: 'hsl(240 5% 65%)' }} tickFormatter={(v) => `$${v}`} />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={0} stroke="hsl(240 5% 65%)" strokeDasharray="4 4" />
              <Area
                type="monotone"
                dataKey="cumPnl"
                stroke="hsl(172, 90%, 50%)"
                strokeWidth={2}
                fill="url(#pnlGrad)"
                dot={{ fill: "hsl(172, 90%, 50%)", r: 3 }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-52 flex items-center justify-center text-muted-foreground font-mono text-sm">
            NO_CLOSED_TRADES_YET
          </div>
        )}
      </div>

      {/* By Symbol */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 bg-card border border-border rounded-md">
          <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-6 border-b border-border pb-2">P&L by Symbol</h2>
          {isLoadingSymbol ? (
            <Skeleton className="h-52 w-full" />
          ) : bySymbol && bySymbol.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={bySymbol} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 10% 12%)" />
                <XAxis dataKey="symbol" tick={{ fontFamily: 'monospace', fontSize: 10, fill: 'hsl(240 5% 65%)' }} />
                <YAxis tick={{ fontFamily: 'monospace', fontSize: 10, fill: 'hsl(240 5% 65%)' }} tickFormatter={(v) => `$${v}`} />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="totalPnl"
                  radius={[2, 2, 0, 0]}
                  fill="hsl(172, 90%, 50%)"
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-52 flex items-center justify-center text-muted-foreground font-mono text-sm">NO_DATA</div>
          )}
        </div>

        <div className="p-6 bg-card border border-border rounded-md">
          <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-4 border-b border-border pb-2">Symbol Breakdown</h2>
          {isLoadingSymbol ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full mb-2" />)
          ) : bySymbol && bySymbol.length > 0 ? (
            <div className="space-y-1">
              <div className="grid grid-cols-5 gap-2 py-2 border-b border-border">
                {["Symbol", "Trades", "Wins", "Win%", "P&L"].map((h) => (
                  <div key={h} className="font-mono text-xs text-muted-foreground uppercase tracking-wider">{h}</div>
                ))}
              </div>
              {bySymbol.map((row) => (
                <div key={row.symbol} className="grid grid-cols-5 gap-2 py-2 border-b border-border/30 hover:bg-accent/20 transition-colors rounded">
                  <div className="font-mono font-bold text-sm">{row.symbol}</div>
                  <div className="font-mono text-xs text-muted-foreground">{row.tradeCount}</div>
                  <div className="font-mono text-xs text-muted-foreground">{row.winCount}</div>
                  <div className={`font-mono text-xs ${row.winRate >= 50 ? 'text-green-400' : 'text-red-400'}`}>{fmtPct(row.winRate)}</div>
                  <div className={`font-mono text-xs font-bold ${row.totalPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {fmt(row.totalPnl, { maximumFractionDigits: 0 })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-52 flex items-center justify-center text-muted-foreground font-mono text-sm">NO_DATA</div>
          )}
        </div>
      </div>

      {/* Summary Box */}
      {summary && (
        <div className="p-6 bg-card border border-border rounded-md">
          <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-4 border-b border-border pb-2">Performance Report</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-4">
            <div>
              <div className="font-mono text-xs text-muted-foreground uppercase">Win / Loss</div>
              <div className="font-mono font-bold text-lg mt-1">{summary.winCount} W / {summary.lossCount} L</div>
            </div>
            <div>
              <div className="font-mono text-xs text-muted-foreground uppercase">Open Trades</div>
              <div className="font-mono font-bold text-lg mt-1 text-yellow-400">{summary.openTrades}</div>
            </div>
            <div>
              <div className="font-mono text-xs text-muted-foreground uppercase">Avg Trade P&L</div>
              <div className={`font-mono font-bold text-lg mt-1 ${summary.avgPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>{fmt(summary.avgPnl)}</div>
            </div>
            <div>
              <div className="font-mono text-xs text-muted-foreground uppercase">Avg Rating</div>
              <div className="font-mono font-bold text-lg mt-1 text-primary">
                {summary.avgRating > 0 ? `${summary.avgRating.toFixed(1)} / 5` : "-"}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
