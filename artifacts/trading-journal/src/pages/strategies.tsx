import { useState } from "react";
import {
  useListStrategies,
  useCreateStrategy,
  useUpdateStrategy,
  useDeleteStrategy,
  getListStrategiesQueryKey,
} from "@workspace/api-client-react";
import type { Strategy } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Crosshair, Edit, Plus, ShieldAlert, Activity, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const SECTIONS = [
  { key: "execution", label: "EXECUTION_CRITERIA", icon: Crosshair },
  { key: "invalidators", label: "INVALIDATORS", icon: ShieldAlert },
  { key: "indicators", label: "INDICATORS", icon: Activity },
] as const;

type SectionKey = (typeof SECTIONS)[number]["key"];

function StrategyCard({
  strategy,
  onEdit,
  onDelete,
}: {
  strategy: Strategy;
  onEdit: () => void;
  onDelete: () => void;
}) {
  // Check-off state is per-session by design: it's a pre-trade discipline
  // ritual, reset on reload (same behavior as the original trade-slayer app)
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="p-5 bg-card border border-border rounded-md space-y-4 flex flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div className="min-w-0">
          <h2 className="font-mono font-bold text-base text-primary truncate">{strategy.name}</h2>
          {strategy.description && (
            <p className="text-xs text-muted-foreground mt-1">{strategy.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={onEdit}
          >
            <Edit className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {SECTIONS.map(({ key, label, icon: Icon }) => {
        const items = strategy[key];
        if (items.length === 0) return null;
        return (
          <div key={key} className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground uppercase tracking-wider">
              <Icon className="h-3.5 w-3.5 text-primary/60" />
              {label}
              <span className="ml-auto text-primary/60">
                {items.filter((_, i) => checked.has(`${key}:${i}`)).length}/{items.length}
              </span>
            </div>
            <div className="space-y-1.5">
              {items.map((item, i) => {
                const itemKey = `${key}:${i}`;
                const isChecked = checked.has(itemKey);
                return (
                  <label
                    key={itemKey}
                    className="flex items-start gap-2.5 p-2 bg-background rounded border border-border/50 cursor-pointer hover:border-primary/30 transition-colors"
                  >
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => toggle(itemKey)}
                      className="mt-0.5"
                    />
                    <span
                      className={`text-xs font-mono leading-relaxed ${
                        isChecked ? "text-muted-foreground line-through" : "text-foreground"
                      }`}
                    >
                      {item}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

type EditorState = {
  name: string;
  description: string;
  execution: string;
  invalidators: string;
  indicators: string;
};

const EMPTY_EDITOR: EditorState = {
  name: "",
  description: "",
  execution: "",
  invalidators: "",
  indicators: "",
};

function toLines(items: string[]): string {
  return items.join("\n");
}

function toItems(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function Strategies() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: strategies, isLoading } = useListStrategies();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editor, setEditor] = useState<EditorState>(EMPTY_EDITOR);
  const [isSaving, setIsSaving] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListStrategiesQueryKey() });

  const { mutateAsync: createStrategy } = useCreateStrategy({
    mutation: { onSuccess: invalidate },
  });
  const { mutateAsync: updateStrategy } = useUpdateStrategy({
    mutation: { onSuccess: invalidate },
  });
  const { mutate: deleteStrategy } = useDeleteStrategy({
    mutation: {
      onSuccess: invalidate,
      onError: (error) =>
        toast({
          title: "DELETE_FAILED",
          description: error instanceof Error ? error.message : "Request failed",
          variant: "destructive",
        }),
    },
  });

  const openCreate = () => {
    setEditingId(null);
    setEditor(EMPTY_EDITOR);
    setDialogOpen(true);
  };

  const openEdit = (strategy: Strategy) => {
    setEditingId(strategy.id);
    setEditor({
      name: strategy.name,
      description: strategy.description ?? "",
      execution: toLines(strategy.execution),
      invalidators: toLines(strategy.invalidators),
      indicators: toLines(strategy.indicators),
    });
    setDialogOpen(true);
  };

  const save = async () => {
    const payload = {
      name: editor.name.trim(),
      description: editor.description.trim() || null,
      execution: toItems(editor.execution),
      invalidators: toItems(editor.invalidators),
      indicators: toItems(editor.indicators),
    };
    setIsSaving(true);
    try {
      if (editingId != null) {
        await updateStrategy({ id: editingId, data: payload });
      } else {
        await createStrategy({ data: payload });
      }
      setDialogOpen(false);
    } catch (error) {
      // keep the dialog open so nothing typed is lost; the request can be retried
      toast({
        title: "SAVE_FAILED",
        description: error instanceof Error ? error.message : "Request failed",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-mono">STRATEGY PLAYBOOK</h1>
          <p className="text-muted-foreground text-sm font-mono mt-1">
            Run the checklist before every entry
          </p>
        </div>
        <Button
          onClick={openCreate}
          className="gap-2 font-mono bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" /> NEW_STRATEGY
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72 w-full" />)
        ) : strategies && strategies.length > 0 ? (
          strategies.map((strategy) => (
            <StrategyCard
              key={strategy.id}
              strategy={strategy}
              onEdit={() => openEdit(strategy)}
              onDelete={() => {
                if (confirm(`Delete strategy "${strategy.name}"?`)) {
                  deleteStrategy({ id: strategy.id });
                }
              }}
            />
          ))
        ) : (
          <div className="col-span-full text-center p-12 bg-card border border-border rounded-md text-muted-foreground font-mono text-sm">
            NO_STRATEGIES_DEFINED —{" "}
            <button onClick={openCreate} className="text-primary hover:underline">
              BUILD YOUR FIRST PLAYBOOK
            </button>
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-card border-border max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-mono tracking-tight">
              {editingId != null ? "EDIT_STRATEGY" : "NEW_STRATEGY"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Name
              </Label>
              <Input
                value={editor.name}
                onChange={(e) => setEditor({ ...editor, name: e.target.value })}
                placeholder="Bullish Breakout Day Trader"
                className="font-mono bg-background border-border"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                Description (optional)
              </Label>
              <Input
                value={editor.description}
                onChange={(e) => setEditor({ ...editor, description: e.target.value })}
                placeholder="When and why this setup works"
                className="font-mono bg-background border-border"
              />
            </div>

            {SECTIONS.map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <Label className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                  {label.replace(/_/g, " ")} — one per line
                </Label>
                <Textarea
                  value={editor[key as SectionKey]}
                  onChange={(e) => setEditor({ ...editor, [key]: e.target.value })}
                  placeholder={"Price breaks above 20-day MA with high volume\nRSI below 70"}
                  className="font-mono bg-background border-border min-h-20 text-xs"
                />
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              className="font-mono border-border"
              onClick={() => setDialogOpen(false)}
            >
              CANCEL
            </Button>
            <Button
              disabled={!editor.name.trim() || isSaving}
              onClick={save}
              className="font-mono bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isSaving ? "SAVING..." : editingId != null ? "UPDATE_STRATEGY" : "CREATE_STRATEGY"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
