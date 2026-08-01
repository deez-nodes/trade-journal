import { useState, useEffect, useRef, useMemo } from "react";
import {
  useListStrategies,
  useGetAgentStatus,
  useControlAgent,
  useResetAgentStats,
  useListTrades,
  type AgentStatus,
  type AgentLog,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Play,
  Pause,
  Square,
  Terminal,
  Activity,
  TrendingUp,
  Cpu,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  ResponsiveContainer,
} from "recharts";
import { formatMoney, formatPercent } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

export default function AgentTracker() {
  const { toast } = useToast();
  const [connected, setConnected] = useState(false);
  const [agentState, setAgentState] = useState<AgentStatus | null>(null);
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState<string>("default");
  const [simSpeed, setSimSpeed] = useState<number>(5);
  const [autoScroll, setAutoScroll] = useState(true);

  const consoleEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Queries and mutations
  const { data: strategies } = useListStrategies();
  const { data: initialStatus } = useGetAgentStatus();
  const { data: allTrades, refetch: refetchTrades } = useListTrades({ limit: 100 });
  const controlMutation = useControlAgent();
  const resetMutation = useResetAgentStats();

  // Filter trades placed by the agent to build the lifetime equity curve
  const agentTrades = useMemo(() => {
    return allTrades?.filter((t) => t.tags?.includes("agent")) || [];
  }, [allTrades]);

  // Construct chart data
  const chartData = useMemo(() => {
    if (agentTrades.length === 0) {
      return [{ name: "Start", balance: 10000 }];
    }
    // Sort chronologically (oldest first)
    const sorted = [...agentTrades].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let currentBalance = 10000;
    return [
      { name: "Start", balance: 10000 },
      ...sorted.map((trade, idx) => {
        currentBalance += trade.pnl || 0;
        return {
          name: `Trade ${idx + 1}`,
          balance: parseFloat(currentBalance.toFixed(2)),
          pnl: trade.pnl || 0,
          symbol: trade.symbol,
        };
      }),
    ];
  }, [agentTrades]);

  // Establish SSE Connection
  useEffect(() => {
    const baseUrl = import.meta.env.DEV ? "http://localhost:8080" : "";
    const es = new EventSource(`${baseUrl}/api/agent/stream`);
    eventSourceRef.current = es;

    setConnected(true);

    es.addEventListener("init", (event: MessageEvent) => {
      const data = JSON.parse(event.data);
      setAgentState(data.status);
      setLogs(data.logs);
      if (data.status.activeStrategyId) {
        setSelectedStrategy(data.status.activeStrategyId.toString());
      }
      setSimSpeed(data.status.simSpeed);
    });

    es.addEventListener("status", (event: MessageEvent) => {
      const status = JSON.parse(event.data);
      setAgentState(status);
      refetchTrades(); // Refresh trades when state change (e.g. trade entry/exit)
    });

    es.addEventListener("log", (event: MessageEvent) => {
      const log = JSON.parse(event.data);
      setLogs((prev) => [...prev, log].slice(-200)); // keep last 200 logs
    });

    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [refetchTrades]);

  // Handle scroll lock / auto-scroll
  useEffect(() => {
    if (autoScroll && consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, autoScroll]);

  // Initial load sync if SSE delay
  useEffect(() => {
    if (initialStatus && !agentState) {
      setAgentState(initialStatus);
      if (initialStatus.activeStrategyId) {
        setSelectedStrategy(initialStatus.activeStrategyId.toString());
      }
      setSimSpeed(initialStatus.simSpeed);
    }
  }, [initialStatus, agentState]);

  const handleControl = async (command: "start" | "pause" | "stop") => {
    try {
      const strategyIdStr = selectedStrategy === "default" ? null : selectedStrategy;
      const strategyId = strategyIdStr ? parseInt(strategyIdStr, 10) : null;

      await controlMutation.mutateAsync({
        data: {
          command,
          strategyId,
          simSpeed,
        },
      });

      toast({
        title: `Agent Command Sent`,
        description: `Agent requested to ${command.toUpperCase()}.`,
      });
      refetchTrades();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Command Failed",
        description: (err as Error).message,
      });
    }
  };

  const handleReset = async () => {
    try {
      await resetMutation.mutateAsync();
      setLogs([]);
      toast({
        title: "Session Reset",
        description: "Agent statistics and session logs cleared.",
      });
      refetchTrades();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Reset Failed",
        description: (err as Error).message,
      });
    }
  };

  // Helper colors for logs
  const getLogTypeClass = (type: string) => {
    switch (type) {
      case "success":
        return "text-[#00ff66]"; // Neon green
      case "warning":
        return "text-[#ffaa00]"; // Amber
      case "error":
        return "text-[#ff3333]"; // Neon red
      default:
        return "text-[#dddddd]"; // Cyber gray
    }
  };

  const currentStatus = agentState?.status || "stopped";
  const activePosition = agentState?.currentPosition || null;

  // Session P&L percentage calculation
  const sessionPnl = agentState ? agentState.balance - agentState.initialBalance : 0;
  const sessionPnlPercent = agentState ? (sessionPnl / agentState.initialBalance) * 100 : 0;

  // Win rate calculation
  const totalCompletedTrades = agentState ? agentState.winCount + agentState.lossCount : 0;
  const sessionWinRate = totalCompletedTrades > 0 ? (agentState!.winCount / totalCompletedTrades) * 100 : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Top Banner Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-mono flex items-center gap-3">
            <Cpu className="h-8 w-8 text-primary animate-pulse" />
            CYBER_AGENT CONTROL
          </h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">
            STATUS:{" "}
            <span
              className={
                currentStatus === "running"
                  ? "text-win font-bold"
                  : currentStatus === "paused"
                  ? "text-[#ffaa00] font-bold"
                  : "text-destructive font-bold"
              }
            >
              {currentStatus.toUpperCase()}
            </span>{" "}
            // TELEMETRY:{" "}
            <span className={connected ? "text-win font-bold" : "text-destructive font-bold animate-pulse"}>
              {connected ? "ONLINE" : "OFFLINE"}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={connected ? "outline" : "destructive"} className="font-mono text-xs py-1 px-3">
            {connected ? "STREAM_CONNECTED" : "STREAM_DISCONNECTED"}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="border-border hover:bg-destructive/20 hover:text-destructive font-mono text-xs"
          >
            <RefreshCw className="h-3 w-3 mr-2" />
            [RESET_STATS]
          </Button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
              Session Net Profit
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className={`text-2xl font-bold font-mono ${sessionPnl >= 0 ? "text-win" : "text-loss"}`}>
              {formatMoney(sessionPnl)}
              <span className="text-xs ml-1 font-normal">
                ({sessionPnl >= 0 ? "+" : ""}
                {sessionPnlPercent.toFixed(2)}%)
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
              Session Balance
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold font-mono">
              {agentState ? formatMoney(agentState.balance) : formatMoney(10000)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
              Win Rate (Session)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold font-mono">
              {formatPercent(sessionWinRate)}
              <span className="text-xs ml-2 text-muted-foreground font-normal">
                ({agentState?.winCount || 0}W - {agentState?.lossCount || 0}L)
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-none">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
              Total Live Trades
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold font-mono">{agentState?.tradesCount || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Panel grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Controls & Positions */}
        <div className="col-span-1 space-y-6">
          {/* Controls Card */}
          <Card className="bg-card border-border shadow-none">
            <CardHeader>
              <CardTitle className="font-mono text-sm uppercase text-primary tracking-widest flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 font-mono text-xs">
              {/* Strategy Selector */}
              <div className="space-y-2">
                <Label htmlFor="strategy-select" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Active Playbook Strategy
                </Label>
                <Select
                  value={selectedStrategy}
                  onValueChange={setSelectedStrategy}
                  disabled={currentStatus === "running"}
                >
                  <SelectTrigger id="strategy-select" className="bg-background border-border">
                    <SelectValue placeholder="Select strategy" />
                  </SelectTrigger>
                  <SelectContent className="bg-card border-border">
                    <SelectItem value="default">Default Scalper (Simulated)</SelectItem>
                    {strategies?.map((strat) => (
                      <SelectItem key={strat.id} value={strat.id.toString()}>
                        {strat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currentStatus === "running" && (
                  <p className="text-[10px] text-[#ffaa00]">
                    * Strategy locked while agent is active. Stop agent to change.
                  </p>
                )}
              </div>

              {/* Simulation Speed */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase tracking-wider text-muted-foreground">Scan Frequency</Label>
                  <span className="font-bold text-primary">{simSpeed}s</span>
                </div>
                <Slider
                  min={1}
                  max={30}
                  step={1}
                  value={[simSpeed]}
                  onValueChange={(val) => setSimSpeed(val[0])}
                  disabled={currentStatus === "running"}
                  className="py-2"
                />
                <span className="text-[10px] text-muted-foreground">Controls frequency of price scans and ticks</span>
              </div>

              {/* Start/Pause/Stop Buttons */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <Button
                  onClick={() => handleControl("start")}
                  disabled={currentStatus === "running" || !connected}
                  className="bg-win/20 hover:bg-win text-win hover:text-win-foreground border border-win/30"
                >
                  <Play className="h-4 w-4 mr-2" />
                  START
                </Button>
                <Button
                  onClick={() => handleControl("pause")}
                  disabled={currentStatus !== "running" || !connected}
                  className="bg-[#ffaa00]/10 hover:bg-[#ffaa00] text-[#ffaa00] hover:text-black border border-[#ffaa00]/30"
                >
                  <Pause className="h-4 w-4 mr-2" />
                  PAUSE
                </Button>
                <Button
                  onClick={() => handleControl("stop")}
                  disabled={currentStatus === "stopped" || !connected}
                  className="bg-destructive/20 hover:bg-destructive text-destructive hover:text-destructive-foreground border border-destructive/30"
                >
                  <Square className="h-4 w-4 mr-2" />
                  STOP
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Active Position Card */}
          <Card className="bg-card border-border shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="font-mono text-sm uppercase text-primary tracking-widest flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Active Position
              </CardTitle>
            </CardHeader>
            <CardContent className="font-mono text-xs">
              {activePosition ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-border/50 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold">{activePosition.symbol}</span>
                      <Badge className={activePosition.direction === "long" ? "bg-win/20 text-win" : "bg-loss/20 text-loss"}>
                        {activePosition.direction.toUpperCase()}
                      </Badge>
                    </div>
                    <div className={`text-lg font-bold flex items-center gap-1 ${activePosition.unrealizedPnl >= 0 ? "text-win" : "text-loss"}`}>
                      {activePosition.unrealizedPnl >= 0 ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4" />
                      )}
                      {formatMoney(activePosition.unrealizedPnl)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Qty:</span>
                      <span className="font-bold">{activePosition.quantity}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Entry Price:</span>
                      <span className="font-bold">{activePosition.entryPrice}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Current Price:</span>
                      <span className="font-bold animate-pulse text-primary">{activePosition.currentPrice}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Risk/Reward:</span>
                      <span className="font-bold">1:2</span>
                    </div>
                  </div>

                  <div className="space-y-1 pt-2 border-t border-border/50">
                    <div className="flex justify-between text-[#ff9999]">
                      <span>Stop Loss:</span>
                      <span>{activePosition.stopLoss}</span>
                    </div>
                    <div className="flex justify-between text-[#99ffaa]">
                      <span>Take Profit:</span>
                      <span>{activePosition.takeProfit}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground text-center space-y-2">
                  {currentStatus === "running" ? (
                    <>
                      <div className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                      </div>
                      <span className="text-xs tracking-wider">SCANNING MARKET FOR SETUP...</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-8 w-8 text-muted-foreground opacity-50" />
                      <span className="text-xs uppercase">Agent Offline / Standby</span>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Live Console Output */}
        <div className="col-span-1 lg:col-span-2 flex flex-col h-full min-h-[400px]">
          <Card className="bg-card border-border shadow-none flex flex-col flex-1 overflow-hidden">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-mono text-sm uppercase text-primary tracking-widest flex items-center gap-2">
                  <Terminal className="h-4 w-4" />
                  Terminal Console
                </CardTitle>
                <CardDescription className="font-mono text-[10px] text-muted-foreground mt-1">
                  SYS_STREAM: Live execution log feed
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px]">
                <Label htmlFor="auto-scroll-switch" className="text-muted-foreground cursor-pointer">
                  AUTO_SCROLL
                </Label>
                <Switch id="auto-scroll-switch" checked={autoScroll} onCheckedChange={setAutoScroll} />
              </div>
            </CardHeader>
            <CardContent className="p-4 flex-1 flex flex-col overflow-hidden">
              <ScrollArea className="bg-black/90 border border-border p-4 rounded-md font-mono text-[11px] leading-relaxed flex-1 h-[320px] overflow-y-auto">
                <div className="space-y-1.5">
                  {logs.length > 0 ? (
                    logs.map((log, index) => (
                      <div key={index} className="flex gap-2 items-start">
                        <span className="text-muted-foreground shrink-0 select-none">
                          [{new Date(log.timestamp).toLocaleTimeString()}]
                        </span>
                        <span className={getLogTypeClass(log.type)}>{log.message}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-muted-foreground text-center py-12">
                      SYSTEM STANDBY. CONNECTING FEED...
                    </div>
                  )}
                  <div ref={consoleEndRef} />
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Chart - Lifetime Performance */}
      <Card className="bg-card border-border shadow-none">
        <CardHeader>
          <CardTitle className="font-mono text-sm uppercase text-primary tracking-widest flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Agent Lifetime Performance (Equity Curve)
          </CardTitle>
          <CardDescription className="font-mono text-[10px]">
            Based on all completed trades marked with tag 'agent'
          </CardDescription>
        </CardHeader>
        <CardContent className="h-64 pb-6">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" stroke="#888888" fontSize={10} fontStyle="mono" tickLine={false} />
              <YAxis
                stroke="#888888"
                fontSize={10}
                fontStyle="mono"
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${v}`}
                domain={["dataMin - 100", "dataMax + 100"]}
              />
              <ChartTooltip
                content={({ active, payload }: any) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-card border border-border p-3 rounded-md font-mono text-xs shadow-xl space-y-1">
                        <div className="text-muted-foreground">{payload[0].name}: {data.name}</div>
                        <div className="font-bold text-sm">
                          Balance:{" "}
                          <span className={data.balance >= 10000 ? "text-win" : "text-loss"}>
                            {formatMoney(data.balance)}
                          </span>
                        </div>
                        {data.pnl !== undefined && (
                          <div className="text-xs">
                            PnL:{" "}
                            <span className={data.pnl >= 0 ? "text-win" : "text-loss"}>
                              {formatMoney(data.pnl)}
                            </span>{" "}
                            ({data.symbol})
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="balance"
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorBalance)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
