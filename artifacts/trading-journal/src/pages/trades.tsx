import { useState } from "react";
import { useListTrades, useDeleteTrade, getListTradesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { ArrowDownRight, ArrowUpRight, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const outcomeBadge = (outcome?: string | null) => {
  if (!outcome || outcome === "open") return <Badge className="bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 font-mono text-xs">OPEN</Badge>;
  if (outcome === "win") return <Badge className="bg-green-500/20 text-green-400 border border-green-500/30 font-mono text-xs">WIN</Badge>;
  if (outcome === "loss") return <Badge className="bg-red-500/20 text-red-400 border border-red-500/30 font-mono text-xs">LOSS</Badge>;
  return <Badge className="bg-muted text-muted-foreground font-mono text-xs">B/E</Badge>;
};

const fmt = (n?: number | null) => n != null ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n) : "-";

export default function Trades() {
  const [search, setSearch] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState<string>("all");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const params = {
    ...(outcomeFilter !== "all" ? { outcome: outcomeFilter as any } : {}),
    limit: 100,
  };

  const { data: trades, isLoading } = useListTrades(params, {
    query: { queryKey: getListTradesQueryKey(params) }
  });

  const { mutate: deleteTrade } = useDeleteTrade({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() });
      }
    }
  });

  const filtered = trades?.filter(t =>
    search === "" || t.symbol.toLowerCase().includes(search.toLowerCase()) ||
    (t.setup && t.setup.toLowerCase().includes(search.toLowerCase())) ||
    (t.tags && t.tags.toLowerCase().includes(search.toLowerCase()))
  ) ?? [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-mono">TRADE LEDGER</h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">
            {trades ? `${filtered.length} / ${trades.length} RECORDS` : "LOADING..."}
          </p>
        </div>
        <Link href="/trades/new">
          <Button className="gap-2 font-mono bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" /> LOG_TRADE
          </Button>
        </Link>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="SEARCH_SYMBOL / SETUP / TAGS..."
            className="pl-9 font-mono bg-card border-border"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={outcomeFilter} onValueChange={setOutcomeFilter}>
          <SelectTrigger className="w-40 font-mono bg-card border-border">
            <SelectValue placeholder="FILTER" />
          </SelectTrigger>
          <SelectContent className="font-mono bg-card border-border">
            <SelectItem value="all">ALL_OUTCOMES</SelectItem>
            <SelectItem value="win">WIN</SelectItem>
            <SelectItem value="loss">LOSS</SelectItem>
            <SelectItem value="open">OPEN</SelectItem>
            <SelectItem value="breakeven">BREAKEVEN</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border border-border rounded-md overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-card border-b border-border">
            <tr>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Dir</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Symbol</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Entry</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Exit</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">P&amp;L</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">%</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Status</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Setup</th>
              <th className="text-left px-4 py-3 font-mono text-xs text-muted-foreground uppercase tracking-wider">Rating</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td colSpan={10} className="px-4 py-3"><Skeleton className="h-5 w-full" /></td>
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-12 text-center text-muted-foreground font-mono text-sm">
                  NO_TRADES_FOUND — <Link href="/trades/new" className="text-primary hover:underline">LOG YOUR FIRST TRADE</Link>
                </td>
              </tr>
            ) : (
              filtered.map((trade) => (
                <tr
                  key={trade.id}
                  className="border-b border-border/30 hover:bg-card/60 transition-colors cursor-pointer group"
                  onClick={() => navigate(`/trades/${trade.id}`)}
                >
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center justify-center h-7 w-7 rounded-sm ${trade.direction === 'long' ? 'bg-primary/20 text-primary' : 'bg-destructive/20 text-destructive'}`}>
                      {trade.direction === 'long'
                        ? <ArrowUpRight className="h-4 w-4" />
                        : <ArrowDownRight className="h-4 w-4" />}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-base">{trade.symbol}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground text-xs">{trade.entryDate}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground text-xs">{trade.exitDate ?? <span className="text-yellow-400">ACTIVE</span>}</td>
                  <td className={`px-4 py-3 font-mono font-bold ${trade.pnl == null ? 'text-muted-foreground' : trade.pnl > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {fmt(trade.pnl)}
                  </td>
                  <td className={`px-4 py-3 font-mono text-sm ${trade.pnlPercent == null ? 'text-muted-foreground' : trade.pnlPercent > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {trade.pnlPercent != null ? `${trade.pnlPercent.toFixed(2)}%` : "-"}
                  </td>
                  <td className="px-4 py-3">{outcomeBadge(trade.outcome)}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground font-mono">{trade.setup ?? "-"}</td>
                  <td className="px-4 py-3 font-mono text-xs text-primary">
                    {trade.rating ? "★".repeat(trade.rating) : "-"}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Delete ${trade.symbol} trade?`)) {
                          deleteTrade({ id: trade.id });
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
