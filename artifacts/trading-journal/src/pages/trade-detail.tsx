import { useParams, useLocation } from "wouter";
import { Link } from "wouter";
import { useGetTrade, useDeleteTrade, getGetTradeQueryKey, getListTradesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowDownRight, ArrowUpRight, Edit, Star, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const fmt = (n?: number | null) =>
  n != null ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(n) : "-";

const outcomeBadge = (outcome?: string | null) => {
  if (!outcome || outcome === "open") return <Badge className="bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 font-mono">OPEN</Badge>;
  if (outcome === "win") return <Badge className="bg-green-500/20 text-green-400 border border-green-500/30 font-mono">WIN</Badge>;
  if (outcome === "loss") return <Badge className="bg-red-500/20 text-red-400 border border-red-500/30 font-mono">LOSS</Badge>;
  return <Badge className="bg-muted text-muted-foreground font-mono">BREAKEVEN</Badge>;
};

function DataRow({ label, value, mono = true, className = "" }: { label: string; value: React.ReactNode; mono?: boolean; className?: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-border/30">
      <span className="text-xs font-mono text-muted-foreground uppercase tracking-wider">{label}</span>
      <span className={`text-sm font-semibold ${mono ? "font-mono" : ""} ${className}`}>{value}</span>
    </div>
  );
}

function TradingViewWidget({ symbol, date }: { symbol: string; date: string }) {
  const tvSymbol = symbol.replace("/", "").toUpperCase();
  const widgetUrl = `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSymbol)}&interval=D`;
  
  return (
    <div className="border border-border rounded-md overflow-hidden bg-[#0d1117]" style={{ height: 420 }}>
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-card">
        <span className="font-mono text-xs text-primary uppercase tracking-wider">CHART // {symbol} // {date}</span>
        <a
          href={widgetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-primary transition-colors"
        >
          <ExternalLink className="h-3 w-3" /> Open in TradingView
        </a>
      </div>
      <iframe
        key={`${tvSymbol}-${date}`}
        src={`https://www.tradingview.com/widgetsnippet/embed/?symbol=${encodeURIComponent(tvSymbol)}&interval=D&theme=dark&style=1&locale=en&toolbar_bg=%230d1117&enable_publishing=false&hide_top_toolbar=false&save_image=false&container_id=tv-${tvSymbol}`}
        style={{ width: "100%", height: "100%", border: "none" }}
        title={`${symbol} chart`}
        allowTransparency
      />
    </div>
  );
}

export default function TradeDetail() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id, 10);
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: trade, isLoading } = useGetTrade(id, {
    query: { enabled: !!id && !isNaN(id), queryKey: getGetTradeQueryKey(id) }
  });

  const { mutate: deleteTrade, isPending: isDeleting } = useDeleteTrade({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTradesQueryKey() });
        navigate("/trades");
      }
    }
  });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!trade) {
    return (
      <div className="max-w-5xl mx-auto text-center py-24">
        <p className="font-mono text-muted-foreground text-xl">TRADE_NOT_FOUND</p>
        <Link href="/trades">
          <Button className="mt-6 font-mono">BACK_TO_LEDGER</Button>
        </Link>
      </div>
    );
  }

  const tags = trade.tags ? trade.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
  const indicators = trade.indicators ? trade.indicators.split(",").map(i => i.trim()).filter(Boolean) : [];

  const rRatio = (trade.entryPrice && trade.stopLoss && trade.takeProfit)
    ? Math.abs((trade.takeProfit - trade.entryPrice) / (trade.entryPrice - trade.stopLoss))
    : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/trades">
            <Button variant="ghost" size="icon" className="h-8 w-8"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center h-12 w-12 rounded-sm font-bold ${trade.direction === 'long' ? 'bg-primary/20 text-primary' : 'bg-destructive/20 text-destructive'}`}>
              {trade.direction === 'long' ? <ArrowUpRight className="h-6 w-6" /> : <ArrowDownRight className="h-6 w-6" />}
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight font-mono">{trade.symbol}</h1>
              <div className="flex items-center gap-2 mt-1">
                {outcomeBadge(trade.outcome)}
                <span className="text-xs font-mono text-muted-foreground uppercase">{trade.direction} // {trade.entryDate}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/trades/${id}/edit`}>
            <Button variant="outline" size="sm" className="gap-2 font-mono border-border text-muted-foreground hover:text-foreground">
              <Edit className="h-3.5 w-3.5" /> EDIT
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            disabled={isDeleting}
            onClick={() => {
              if (confirm(`Delete ${trade.symbol} trade? This cannot be undone.`)) {
                deleteTrade({ id });
              }
            }}
            className="gap-2 font-mono border-border text-destructive hover:text-destructive hover:border-destructive/50"
          >
            <Trash2 className="h-3.5 w-3.5" /> DELETE
          </Button>
        </div>
      </div>

      {/* P&L Banner */}
      {trade.pnl != null && (
        <div className={`p-5 rounded-md border flex items-center justify-between ${trade.pnl >= 0 ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'}`}>
          <div>
            <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1">Realized P&L</div>
            <div className={`text-4xl font-bold font-mono ${trade.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {fmt(trade.pnl)}
            </div>
          </div>
          <div className="text-right">
            <div className={`text-2xl font-bold font-mono ${trade.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {trade.pnlPercent != null ? `${trade.pnlPercent.toFixed(2)}%` : ""}
            </div>
            {rRatio != null && (
              <div className="text-xs font-mono text-muted-foreground mt-1">R/R: {rRatio.toFixed(2)}</div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column: trade data */}
        <div className="space-y-4">
          <div className="p-5 bg-card border border-border rounded-md">
            <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-4 border-b border-border pb-2">Position Details</h2>
            <DataRow label="Entry Date" value={trade.entryDate} />
            <DataRow label="Exit Date" value={trade.exitDate ?? <span className="text-yellow-400">OPEN</span>} />
            <DataRow label="Entry Price" value={fmt(trade.entryPrice)} />
            <DataRow label="Exit Price" value={fmt(trade.exitPrice)} />
            <DataRow label="Quantity" value={trade.quantity?.toLocaleString()} />
            {trade.stopLoss != null && <DataRow label="Stop Loss" value={fmt(trade.stopLoss)} className="text-red-400" />}
            {trade.takeProfit != null && <DataRow label="Take Profit" value={fmt(trade.takeProfit)} className="text-green-400" />}
          </div>

          <div className="p-5 bg-card border border-border rounded-md">
            <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-4 border-b border-border pb-2">Analysis</h2>
            <DataRow label="Setup" value={trade.setup ?? "-"} />
            <DataRow label="Quality" value={
              trade.rating
                ? <span className="text-primary">{"★".repeat(trade.rating)}{"☆".repeat(5 - trade.rating)}</span>
                : "-"
            } />
            {indicators.length > 0 && (
              <div className="py-2 border-b border-border/30">
                <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">Indicators</div>
                <div className="flex flex-wrap gap-1">
                  {indicators.map((ind) => (
                    <Badge key={ind} variant="outline" className="font-mono text-xs border-primary/30 text-primary bg-primary/10">{ind}</Badge>
                  ))}
                </div>
              </div>
            )}
            {tags.length > 0 && (
              <div className="py-2">
                <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-2">Tags</div>
                <div className="flex flex-wrap gap-1">
                  {tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="font-mono text-xs border-border text-muted-foreground">{tag}</Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {trade.notes && (
            <div className="p-5 bg-card border border-border rounded-md">
              <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-3 border-b border-border pb-2">Trade Notes</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{trade.notes}</p>
            </div>
          )}
        </div>

        {/* Right column: chart */}
        <div className="lg:col-span-2 space-y-4">
          <TradingViewWidget symbol={trade.symbol} date={trade.entryDate} />

          <div className="p-4 bg-card border border-border rounded-md">
            <h2 className="font-mono text-xs text-primary uppercase tracking-wider mb-3 border-b border-border pb-2">Indicator Overlay Guide</h2>
            <p className="text-xs text-muted-foreground font-mono mb-3">
              Use the TradingView chart above to replay this trade. Toggle indicators using the toolbar.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {["RSI (14)", "MACD", "Bollinger Bands", "EMA 20", "SMA 50", "Volume", "VWAP", "ATR"].map((ind) => (
                <div key={ind} className="flex items-center gap-2 text-xs font-mono text-muted-foreground p-2 bg-background rounded border border-border/50">
                  <span className="h-2 w-2 rounded-full bg-primary/50 flex-shrink-0" />
                  {ind}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
