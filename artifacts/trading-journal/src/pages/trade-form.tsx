import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation, useParams } from "wouter";
import { useCreateTrade, useUpdateTrade, useGetTrade, useListStrategies, getGetTradeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Save } from "lucide-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { todayLocalISO } from "@/lib/format";
import { invalidateTradeData } from "@/lib/queries";
import { useToast } from "@/hooks/use-toast";

const tradeSchema = z.object({
  symbol: z.string().min(1, "Symbol required"),
  direction: z.enum(["long", "short"]),
  entryDate: z.string().min(1, "Entry date required"),
  exitDate: z.string().optional().nullable(),
  entryPrice: z.coerce.number().min(0.000001, "Entry price required"),
  exitPrice: z.coerce.number().optional().nullable(),
  quantity: z.coerce.number().min(0.000001, "Quantity required"),
  stopLoss: z.coerce.number().optional().nullable(),
  takeProfit: z.coerce.number().optional().nullable(),
  setup: z.string().optional().nullable(),
  indicators: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  tags: z.string().optional().nullable(),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
});

type TradeFormValues = z.infer<typeof tradeSchema>;

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">{label}</Label>
      {children}
    </div>
  );
}

export default function TradeForm() {
  const params = useParams<{ id?: string }>();
  const isEdit = !!params.id;
  const id = params.id ? parseInt(params.id, 10) : undefined;
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: existing, isLoading: isLoadingExisting } = useGetTrade(id!, {
    query: { enabled: isEdit && !!id, queryKey: getGetTradeQueryKey(id!) }
  });

  const { data: strategies } = useListStrategies();

  const { toast } = useToast();

  const { register, handleSubmit, setValue, watch, reset, formState: { errors, isSubmitting } } = useForm<TradeFormValues>({
    resolver: zodResolver(tradeSchema),
    defaultValues: {
      direction: "long",
      entryDate: todayLocalISO(),
    }
  });

  useEffect(() => {
    if (existing) {
      reset({
        symbol: existing.symbol,
        direction: existing.direction as "long" | "short",
        entryDate: existing.entryDate,
        exitDate: existing.exitDate ?? null,
        entryPrice: existing.entryPrice ?? undefined,
        exitPrice: existing.exitPrice ?? null,
        quantity: existing.quantity ?? undefined,
        stopLoss: existing.stopLoss ?? null,
        takeProfit: existing.takeProfit ?? null,
        setup: existing.setup ?? null,
        indicators: existing.indicators ?? null,
        notes: existing.notes ?? null,
        tags: existing.tags ?? null,
        rating: existing.rating ?? null,
      });
    }
  }, [existing, reset]);

  const { mutateAsync: createTrade } = useCreateTrade({
    mutation: {
      onSuccess: () => invalidateTradeData(queryClient),
    }
  });

  const { mutateAsync: updateTrade } = useUpdateTrade({
    mutation: {
      onSuccess: () => {
        invalidateTradeData(queryClient);
        if (id) queryClient.invalidateQueries({ queryKey: getGetTradeQueryKey(id) });
      }
    }
  });

  const onSubmit = async (data: TradeFormValues) => {
    const payload = {
      ...data,
      exitDate: data.exitDate || null,
      exitPrice: data.exitPrice || null,
      stopLoss: data.stopLoss || null,
      takeProfit: data.takeProfit || null,
      setup: data.setup || null,
      indicators: data.indicators || null,
      notes: data.notes || null,
      tags: data.tags || null,
      rating: data.rating || null,
    };

    try {
      if (isEdit && id) {
        await updateTrade({ id, data: payload });
        navigate(`/trades/${id}`);
      } else {
        const trade = await createTrade({ data: payload });
        navigate(`/trades/${trade.id}`);
      }
    } catch (error) {
      toast({
        title: "SAVE_FAILED",
        description: error instanceof Error ? error.message : "Request failed",
        variant: "destructive",
      });
    }
  };

  const direction = watch("direction");

  if (isEdit && isLoadingExisting) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link href={isEdit ? `/trades/${id}` : "/trades"}>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-mono">
            {isEdit ? "EDIT_TRADE" : "LOG_NEW_TRADE"}
          </h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">
            {isEdit ? `Modifying trade #${id}` : "Record a new position in the ledger"}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Core Trade Data */}
        <div className="p-6 bg-card border border-border rounded-md space-y-5">
          <h2 className="font-mono text-xs text-primary uppercase tracking-wider border-b border-border pb-2">Position Data</h2>
          
          <div className="grid grid-cols-2 gap-4">
            <FieldGroup label="Symbol">
              <Input
                {...register("symbol")}
                placeholder="AAPL, BTC/USD, SPY..."
                className="font-mono bg-background border-border uppercase"
                onChange={(e) => setValue("symbol", e.target.value.toUpperCase())}
              />
              {errors.symbol && <p className="text-destructive text-xs font-mono">{errors.symbol.message}</p>}
            </FieldGroup>

            <FieldGroup label="Direction">
              <Select value={direction} onValueChange={(v) => setValue("direction", v as "long" | "short")}>
                <SelectTrigger className="font-mono bg-background border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="font-mono bg-card border-border">
                  <SelectItem value="long">LONG (Buy)</SelectItem>
                  <SelectItem value="short">SHORT (Sell)</SelectItem>
                </SelectContent>
              </Select>
            </FieldGroup>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <FieldGroup label="Entry Date">
              <Input type="date" {...register("entryDate")} className="font-mono bg-background border-border" />
              {errors.entryDate && <p className="text-destructive text-xs font-mono">{errors.entryDate.message}</p>}
            </FieldGroup>
            <FieldGroup label="Exit Date (optional)">
              <Input type="date" {...register("exitDate")} className="font-mono bg-background border-border" />
            </FieldGroup>
            <FieldGroup label="Quantity">
              <Input type="number" step="any" {...register("quantity")} className="font-mono bg-background border-border" placeholder="100" />
              {errors.quantity && <p className="text-destructive text-xs font-mono">{errors.quantity.message}</p>}
            </FieldGroup>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FieldGroup label="Entry Price">
              <Input type="number" step="any" {...register("entryPrice")} className="font-mono bg-background border-border" placeholder="0.00" />
              {errors.entryPrice && <p className="text-destructive text-xs font-mono">{errors.entryPrice.message}</p>}
            </FieldGroup>
            <FieldGroup label="Exit Price (optional)">
              <Input type="number" step="any" {...register("exitPrice")} className="font-mono bg-background border-border" placeholder="0.00" />
            </FieldGroup>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FieldGroup label="Stop Loss">
              <Input type="number" step="any" {...register("stopLoss")} className="font-mono bg-background border-border" placeholder="0.00" />
            </FieldGroup>
            <FieldGroup label="Take Profit">
              <Input type="number" step="any" {...register("takeProfit")} className="font-mono bg-background border-border" placeholder="0.00" />
            </FieldGroup>
          </div>
        </div>

        {/* Strategy & Analysis */}
        <div className="p-6 bg-card border border-border rounded-md space-y-5">
          <h2 className="font-mono text-xs text-primary uppercase tracking-wider border-b border-border pb-2">Strategy & Analysis</h2>

          <div className="grid grid-cols-2 gap-4">
            <FieldGroup label="Setup / Strategy">
              <Input
                {...register("setup")}
                list="strategy-options"
                placeholder="Breakout, Pullback, or pick from playbook..."
                className="font-mono bg-background border-border"
              />
              <datalist id="strategy-options">
                {strategies?.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </FieldGroup>
            <FieldGroup label="Rating (1-5)">
              <Select
                value={watch("rating")?.toString() ?? "none"}
                onValueChange={(v) => setValue("rating", v === "none" ? null : parseInt(v))}
              >
                <SelectTrigger className="font-mono bg-background border-border">
                  <SelectValue placeholder="Rate this trade..." />
                </SelectTrigger>
                <SelectContent className="font-mono bg-card border-border">
                  <SelectItem value="none">No rating</SelectItem>
                  <SelectItem value="1">1 — Poor</SelectItem>
                  <SelectItem value="2">2 — Below Average</SelectItem>
                  <SelectItem value="3">3 — Average</SelectItem>
                  <SelectItem value="4">4 — Good</SelectItem>
                  <SelectItem value="5">5 — Excellent</SelectItem>
                </SelectContent>
              </Select>
            </FieldGroup>
          </div>

          <FieldGroup label="Indicators Used">
            <Input
              {...register("indicators")}
              placeholder="RSI, MACD, BB, EMA20, SMA50..."
              className="font-mono bg-background border-border"
            />
          </FieldGroup>

          <FieldGroup label="Tags">
            <Input
              {...register("tags")}
              placeholder="momentum, earnings, breakout, AI, crypto..."
              className="font-mono bg-background border-border"
            />
            <p className="text-muted-foreground text-xs font-mono">Comma-separated tags</p>
          </FieldGroup>

          <FieldGroup label="Notes & Thesis">
            <Textarea
              {...register("notes")}
              placeholder="What was your thesis? What worked? What didn't? Be honest with yourself..."
              className="font-mono bg-background border-border min-h-28 resize-none"
            />
          </FieldGroup>
        </div>

        <div className="flex gap-3 justify-end">
          <Link href={isEdit ? `/trades/${id}` : "/trades"}>
            <Button variant="outline" className="font-mono border-border">CANCEL</Button>
          </Link>
          <Button type="submit" disabled={isSubmitting} className="gap-2 font-mono bg-primary text-primary-foreground hover:bg-primary/90">
            <Save className="h-4 w-4" />
            {isSubmitting ? "SAVING..." : isEdit ? "UPDATE_TRADE" : "LOG_TRADE"}
          </Button>
        </div>
      </form>
    </div>
  );
}
