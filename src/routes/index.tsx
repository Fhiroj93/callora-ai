import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, CheckCircle2, Clock, Loader2, PhoneCall, RefreshCw, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchCallLogs } from "@/lib/calllogs.functions";
import { NAV } from "@/components/AppShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview — OmniDimension Console" },
      { name: "description", content: "Analytics and quick access to calls, campaigns, agents and voices." },
      { property: "og:title", content: "Overview — OmniDimension Console" },
      { property: "og:description", content: "Voice AI analytics dashboard for your OmniDimension account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Overview,
});

type Log = Record<string, unknown>;
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const secs = (r: Log) => {
  const n = Number(r["call_duration_in_seconds"]);
  if (Number.isFinite(n)) return n;
  const m = /(\d+):(\d+)/.exec(String(r["call_duration"] ?? ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
const dayOf = (r: Log) => { const d = new Date(String(r["time_of_call"] ?? "")); return isNaN(+d) ? null : d.toISOString().slice(0, 10); };

function Kpi({ icon: Icon, label, value, sub }: { icon: typeof PhoneCall; label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between text-sm text-muted-foreground">{label}<span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" /></span></div>
      <div className="mt-3 text-3xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function Overview() {
  const get = useServerFn(fetchCallLogs);
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = () => {
    setLogs(null); setErr(null);
    get({ data: { pageno: "1", pagesize: "150" } }).then((r) => {
      const b = JSON.parse(r.body) as Record<string, unknown>;
      if (!r.ok) { setErr(String(b["error"] ?? b["message"] ?? "Could not load analytics.")); setLogs([]); return; }
      const list = [b["call_log_data"], b["data"], b["call_logs"], b["results"]].find(Array.isArray) as Log[] | undefined;
      setLogs(list ?? []); const t = Number(b["total_records"]); setTotal(Number.isFinite(t) ? t : null);
    }).catch(() => { setErr("Could not reach the server."); setLogs([]); });
  };
  useEffect(load, [get]);

  const s = useMemo(() => {
    const L = logs ?? [];
    const by = (f: (r: Log) => string) => { const m = new Map<string, number>(); L.forEach((r) => m.set(f(r), (m.get(f(r)) ?? 0) + 1)); return [...m].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value); };
    const status = by((r) => String(r["call_status"] ?? "unknown"));
    const agents = by((r) => String(r["bot_name"] ?? "Unknown")).slice(0, 6);
    const days = new Map<string, number>();
    for (let i = 13; i >= 0; i--) days.set(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), 0);
    L.forEach((r) => { const d = dayOf(r); if (d && days.has(d)) days.set(d, (days.get(d) ?? 0) + 1); });
    const done = status.find((x) => x.name === "completed")?.value ?? 0;
    const dur = L.reduce((a, r) => a + secs(r), 0);
    return { status, agents, daily: [...days].map(([d, calls]) => ({ d: d.slice(5), calls })), done, rate: L.length ? Math.round((done / L.length) * 100) : 0, avg: L.length ? Math.round(dur / L.length) : 0, mins: Math.round(dur / 60) };
  }, [logs]);

  return (
    <div>
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <h1 className="text-lg font-semibold">Overview</h1>
        <Button variant="outline" size="sm" className="ml-auto gap-1" onClick={load} disabled={!logs}><RefreshCw className="size-3.5" />Refresh</Button>
      </header>
      <main className="space-y-6 p-4 sm:p-6">
        <section className="rounded-2xl border bg-gradient-to-br from-primary/15 via-card to-card p-6">
          <h2 className="text-2xl font-semibold tracking-tight">Your voice AI at a glance</h2>
          <p className="mt-1 text-sm text-muted-foreground">Analytics from your latest {logs?.length ?? "…"} calls. Jump into any tool below.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {NAV.slice(1).map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="group flex items-center gap-3 rounded-xl border bg-background/70 p-3 text-sm font-medium transition hover:border-primary hover:shadow-md">
                <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Icon className="size-4" /></span>{label}
                <ArrowRight className="ml-auto size-4 opacity-0 transition group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        </section>

        {err && <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{err}</div>}
        {!logs ? <div className="flex items-center gap-2 p-10 text-muted-foreground"><Loader2 className="size-4 animate-spin" />Loading analytics…</div> : (<>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi icon={PhoneCall} label="Total calls" value={String(total ?? logs.length)} sub="All time" />
            <Kpi icon={CheckCircle2} label="Completed" value={String(s.done)} sub={`${s.rate}% success rate`} />
            <Kpi icon={Clock} label="Avg duration" value={`${Math.floor(s.avg / 60)}m ${s.avg % 60}s`} sub="Per call" />
            <Kpi icon={TrendingUp} label="Talk time" value={`${s.mins} min`} sub="Across loaded calls" />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <div className="rounded-xl border bg-card p-5 xl:col-span-2">
              <h3 className="font-semibold">Calls per day</h3><p className="text-xs text-muted-foreground">Last 14 days</p>
              <div className="mt-4 h-64"><ResponsiveContainer><BarChart data={s.daily}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="d" fontSize={12} stroke="var(--muted-foreground)" /><YAxis allowDecimals={false} fontSize={12} stroke="var(--muted-foreground)" /><Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} /><Bar dataKey="calls" fill="var(--primary)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </div>
            <div className="rounded-xl border bg-card p-5">
              <h3 className="font-semibold">Call outcomes</h3>
              <div className="h-44"><ResponsiveContainer><PieChart><Pie data={s.status} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={2}>{s.status.map((_, i) => <Cell key={i} fill={COLORS[i % 5]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div>
              <ul className="mt-2 space-y-1 text-sm">{s.status.map((x, i) => <li key={x.name} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: COLORS[i % 5] }} />{x.name}<span className="ml-auto font-mono">{x.value}</span></li>)}</ul>
            </div>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-xl border bg-card p-5">
              <h3 className="font-semibold">Top agents</h3>
              <ul className="mt-4 space-y-3">{s.agents.map((a) => <li key={a.name} className="text-sm"><div className="flex justify-between"><span className="truncate">{a.name}</span><span className="font-mono">{a.value}</span></div><div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(a.value / (s.agents[0]?.value || 1)) * 100}%` }} /></div></li>)}</ul>
            </div>
            <div className="rounded-xl border bg-card p-5">
              <div className="flex items-center justify-between"><h3 className="font-semibold">Recent calls</h3><Link to="/call-logs" className="text-sm text-primary hover:underline">View all</Link></div>
              <ul className="mt-3 divide-y text-sm">{logs.slice(0, 6).map((r, i) => <li key={i} className="flex items-center gap-3 py-2"><span className="truncate">{String(r["bot_name"] ?? "—")}</span><span className="truncate font-mono text-xs text-muted-foreground">{String(r["to_number"] ?? r["phone_number"] ?? "")}</span><span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs">{String(r["call_status"] ?? "—")}</span></li>)}</ul>
            </div>
          </div>
        </>)}
      </main>
    </div>
  );
}
