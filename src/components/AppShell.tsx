import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Activity, AudioLines, Bot, History, LayoutDashboard, Megaphone, Menu, PhoneOutgoing, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/dispatch", label: "Dispatch call", icon: PhoneOutgoing },
  { to: "/campaigns", label: "Bulk campaigns", icon: Megaphone },
  { to: "/agents", label: "Create agent", icon: Bot },
  { to: "/voices", label: "Voice cloning", icon: AudioLines },
  { to: "/call-logs", label: "Call logs", icon: History },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-background">
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-sidebar p-4 text-sidebar-foreground transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2 text-lg font-semibold text-sidebar-accent-foreground">
            <span className="grid size-8 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"><Activity className="size-4" /></span>
            OmniDimension
          </div>
          <button className="lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X className="size-5" /></button>
        </div>
        <p className="mt-6 px-3 text-xs uppercase tracking-wider text-sidebar-foreground/60">Workspace</p>
        <nav className="mt-2 space-y-1 text-sm">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} onClick={() => setOpen(false)} activeOptions={{ exact: to === "/" }}
              className="flex items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-sidebar-accent"
              activeProps={{ className: "bg-sidebar-accent font-medium text-sidebar-accent-foreground" }}>
              <Icon className="size-4" />{label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-lg border border-sidebar-border p-3 text-xs text-sidebar-foreground/70">Voice AI console · all requests use your secured server key.</div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-foreground/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <button className="fixed bottom-4 right-4 z-30 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="size-5" /></button>
        {children}
      </div>
    </div>
  );
}
