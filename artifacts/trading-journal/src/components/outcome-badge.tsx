import { Badge } from "@/components/ui/badge";

export function OutcomeBadge({ outcome }: { outcome?: string | null }) {
  if (!outcome || outcome === "open") {
    return <Badge className="bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 font-mono text-xs">OPEN</Badge>;
  }
  if (outcome === "win") {
    return <Badge className="bg-win/20 text-win border border-win/30 font-mono text-xs">WIN</Badge>;
  }
  if (outcome === "loss") {
    return <Badge className="bg-loss/20 text-loss border border-loss/30 font-mono text-xs">LOSS</Badge>;
  }
  return <Badge className="bg-muted text-muted-foreground font-mono text-xs">B/E</Badge>;
}
