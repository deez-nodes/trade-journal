import { useGetStatsSummary, useGetEquityCurve, useGetRecentTrades, useGetStatsBySymbol } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, ArrowDownRight, ArrowUpRight, Target, TrendingUp, Trophy } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetStatsSummary();
  const { data: recentTrades, isLoading: isLoadingTrades } = useGetRecentTrades();
  const { data: symbolStats, isLoading: isLoadingSymbols } = useGetStatsBySymbol();

  const formatMoney = (val?: number) => {
    if (val === undefined) return "$0.00";
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
  };

  const formatPercent = (val?: number) => {
    if (val === undefined) return "0.0%";
    return `${val.toFixed(1)}%`;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-mono">COMMAND CENTER</h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">SYS_STATUS: Tracking active</p>
        </div>
      </div>

      {/* Top Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard 
          title="Net P&L" 
          value={summary ? formatMoney(summary.totalPnl) : undefined} 
          icon={Activity}
          loading={isLoadingSummary}
          valueColor={summary && summary.totalPnl >= 0 ? "text-win" : "text-loss"}
        />
        <StatCard 
          title="Win Rate" 
          value={summary ? formatPercent(summary.winRate) : undefined} 
          icon={Target}
          loading={isLoadingSummary}
        />
        <StatCard 
          title="Profit Factor" 
          value={summary ? summary.profitFactor.toFixed(2) : undefined} 
          icon={TrendingUp}
          loading={isLoadingSummary}
        />
        <StatCard 
          title="Total Trades" 
          value={summary?.totalTrades.toString()} 
          icon={Trophy}
          loading={isLoadingSummary}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Trades */}
        <div className="col-span-1 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-lg font-bold font-mono text-primary uppercase tracking-wider">Recent Activity</h2>
            <Link href="/trades" className="text-xs text-muted-foreground hover:text-primary transition-colors font-mono">
              [VIEW_ALL]
            </Link>
          </div>
          
          <div className="space-y-3">
            {isLoadingTrades ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
            ) : recentTrades && recentTrades.length > 0 ? (
              recentTrades.map((trade) => (
                <Link key={trade.id} href={`/trades/${trade.id}`}>
                  <div className="flex items-center justify-between p-4 bg-card border border-border rounded-md hover:border-primary/50 transition-colors cursor-pointer group">
                    <div className="flex items-center gap-4">
                      <div className={`flex items-center justify-center h-10 w-10 rounded-sm font-bold ${trade.direction === 'long' ? 'bg-primary/20 text-primary' : 'bg-destructive/20 text-destructive'}`}>
                        {trade.direction === 'long' ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                      </div>
                      <div>
                        <div className="font-mono font-bold text-lg">{trade.symbol}</div>
                        <div className="text-xs text-muted-foreground">{new Date(trade.entryDate).toLocaleDateString()}</div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <div className={`font-mono font-bold ${trade.pnl && trade.pnl > 0 ? 'text-win' : trade.pnl && trade.pnl < 0 ? 'text-loss' : 'text-muted-foreground'}`}>
                          {trade.pnl ? formatMoney(trade.pnl) : '-'}
                        </div>
                        <div className="text-xs text-muted-foreground uppercase">{trade.outcome || 'open'}</div>
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="text-center p-8 bg-card border border-border rounded-md text-muted-foreground font-mono text-sm">
                NO_ACTIVITY_FOUND
              </div>
            )}
          </div>
        </div>

        {/* Symbol Performance */}
        <div className="col-span-1 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-lg font-bold font-mono text-primary uppercase tracking-wider">Top Instruments</h2>
          </div>
          
          <div className="space-y-3">
            {isLoadingSymbols ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
            ) : symbolStats && symbolStats.length > 0 ? (
              symbolStats.slice(0, 5).map((stat) => (
                <div key={stat.symbol} className="p-3 bg-card border border-border rounded-md flex items-center justify-between">
                  <div>
                    <div className="font-mono font-bold">{stat.symbol}</div>
                    <div className="text-xs text-muted-foreground">{stat.tradeCount} trades • {formatPercent(stat.winRate)} WR</div>
                  </div>
                  <div className={`font-mono font-bold text-sm ${stat.totalPnl >= 0 ? 'text-win' : 'text-loss'}`}>
                    {formatMoney(stat.totalPnl)}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center p-8 bg-card border border-border rounded-md text-muted-foreground font-mono text-sm">
                NO_DATA_AVAILABLE
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, loading, valueColor = "text-foreground" }: { title: string, value?: string, icon: any, loading: boolean, valueColor?: string }) {
  return (
    <Card className="bg-card border-border shadow-none">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-mono font-medium text-muted-foreground uppercase tracking-wider">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-primary opacity-50" />
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className={`text-2xl font-bold font-mono ${valueColor}`}>{value || "-"}</div>
        )}
      </CardContent>
    </Card>
  );
}
