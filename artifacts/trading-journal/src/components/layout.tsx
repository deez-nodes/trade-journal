import { Link, useLocation } from "wouter";
import {
  BarChart3,
  Bot,
  LayoutDashboard,
  List,
  ListChecks,
  Plus,
  TerminalSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", icon: LayoutDashboard, label: "Command Center" },
    { href: "/trades", icon: List, label: "Ledger" },
    { href: "/strategies", icon: ListChecks, label: "Playbook" },
    { href: "/stats", icon: BarChart3, label: "Analytics" },
    { href: "/agent", icon: Bot, label: "Agent Tracker" },
  ];

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-6 border-b border-border flex items-center gap-3">
          <div className="h-8 w-8 bg-primary text-primary-foreground flex items-center justify-center rounded-sm font-mono font-bold text-lg">
            CY
          </div>
          <div>
            <h1 className="font-bold tracking-tight uppercase text-sm text-primary">Cyber Journal</h1>
            <p className="text-xs text-muted-foreground font-mono">v1.0.0 // ONLINE</p>
          </div>
        </div>

        <div className="flex-1 py-6 px-4 space-y-6 overflow-y-auto">
          <div className="space-y-1">
            <p className="px-2 text-xs font-mono font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Navigation
            </p>
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <div
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    location === item.href
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </div>
              </Link>
            ))}
          </div>

          <div className="space-y-2 pt-4 border-t border-border/50">
            <Link href="/trades/new">
              <Button className="w-full justify-start gap-2 bg-primary/10 text-primary border border-primary/30 hover:bg-primary hover:text-primary-foreground">
                <Plus className="h-4 w-4" />
                <span>New Trade</span>
              </Button>
            </Link>
          </div>
        </div>

        <div className="p-4 border-t border-border mt-auto">
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <TerminalSquare className="h-4 w-4" />
            <span>SYS_READY</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-8 font-sans">
          {children}
        </div>
      </main>
    </div>
  );
}
