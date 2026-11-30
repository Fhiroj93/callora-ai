import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Filter, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/dispatch/parts";
import { CallDetail, COLUMNS, DailySummary, LogsTable } from "@/components/call-logs/parts";
import { fetchCallLogs } from "@/lib/calllogs.functions";
import { buildQuery, CALL_STATUSES, emptyFilters, friendlyError, LOGS_URL, PAGE_SIZES, summaryRows, toCsv, toQueryString, validateFilters, type CallLog, type LogFilters } from "@/lib/calllogs";

export const Route = createFileRoute("/call-logs")({
  head: () => ({
    meta: [
      { title: "Call Logs — OmniDimension Console" },
      { name: "description", content: "Browse, filter and export OmniDimension call logs, transcripts, recordings and daily summaries." },
      { property: "og:title", content: "Call Logs — OmniDimension Console" },
      { property: "og:description", content: "Filter OmniDimension call logs and view daily call summaries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CallLogsPage,
});

const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";

function CallLogsPage() {
  const [form, setForm] = useState<LogFilters>(emptyFilters);
  const [applied, setApplied] = useState<LogFilters | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<CallLog[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [summary, setSummary] = useState<ReturnType<typeof summaryRows> | null>(null);
  const [lastQuery, setLastQuery] = useState("");
  const [selected, setSelected] = useState<CallLog | null>(null);
  const get = useServerFn(fetchCallLogs);
  const set = <K extends keyof LogFilters>(k: K, v: LogFilters[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function load(f: LogFilters, p: number, s: number) {
    const q = buildQuery(f, p, s);
    setLoading(true); setError(""); setLastQuery(toQueryString(q));
    try {
      const r = await get({ data: q });
      const body = JSON.parse(r.body) as unknown;
      if (!r.ok) { setError(friendlyError(r.httpStatus, body)); setRows([]); setSummary(null); return; }
      if (f.summary) { setSummary(summaryRows(body)); setRows([]); setTotal(null); }
      else {
        const b = body as Record<string, unknown>;
        const list = [b["call_log_data"], b["data"], b["call_logs"], b["results"], body].find(Array.isArray) as CallLog[] | undefined;
        setRows(list ?? []); setSummary(null);
        const t = Number(b["total_records"]); setTotal(Number.isFinite(t) ? t : null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally { setLoading(false); }
  }

  function apply(e?: React.FormEvent) {
    e?.preventDefault();
    const errs = validateFilters(form); setErrors(errs);
    if (Object.keys(errs).length) { toast.error("Please fix the highlighted filters."); return; }
    setApplied(form); setPage(1); void load(form, 1, size);
  }
  const go = (p: number, s = size) => { if (!applied) return; setPage(p); setSize(s); void load(applied, p, s); };
  const pages = total !== null ? Math.max(1, Math.ceil(total / size)) : null;

  function exportCsv() {
    const csv = toCsv(rows, COLUMNS.map((c) => c.key));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `call-logs-page-${page}.csv`; a.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6">
        <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />Dispatch</Link>
        <h1 className="text-lg font-semibold">Call logs</h1>
      </header>
      <main className="space-y-6 p-4 sm:p-6">
        <form onSubmit={apply} noValidate className="rounded-lg border bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-semibold"><Filter className="size-4" />Filters</h2>
            <label className="flex items-center gap-2 text-sm">Daily summary <Switch checked={form.summary} onCheckedChange={(v) => set("summary", v)} aria-label="Daily summary mode" /></label>
          </div>
          {form.summary && <p className="mt-2 text-xs text-muted-foreground">Daily summary needs Agent ID, Date from and Date to (max 31 days, up to 20,000 calls). Pagination and other filters are not applied.</p>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={`Agent ID${form.summary ? " *" : ""}`} htmlFor="agentid" error={errors["agentid"]}><Input id="agentid" inputMode="numeric" value={form.agentid} onChange={(e) => set("agentid", e.target.value)} /></Field>
            <Field label={`Date from${form.summary ? " *" : ""}`} htmlFor="date_from" error={errors["date_from"]} hint="Account timezone."><Input id="date_from" type="date" value={form.date_from} onChange={(e) => set("date_from", e.target.value)} /></Field>
            <Field label={`Date to${form.summary ? " *" : ""}`} htmlFor="date_to" error={errors["date_to"]} hint="Account timezone."><Input id="date_to" type="date" value={form.date_to} onChange={(e) => set("date_to", e.target.value)} /></Field>
            <Field label="Reseller user_id" htmlFor="user_id" error={errors["user_id"]}><Input id="user_id" inputMode="numeric" value={form.user_id} onChange={(e) => set("user_id", e.target.value)} /></Field>
            {!form.summary && <>
              <Field label="Call status" htmlFor="call_status"><select id="call_status" className={sel} value={form.call_status} onChange={(e) => set("call_status", e.target.value)}><option value="">Any</option>{CALL_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
              <Field label="Direction" htmlFor="call_direction"><select id="call_direction" className={sel} value={form.call_direction} onChange={(e) => set("call_direction", e.target.value)}><option value="">Any</option><option>inbound</option><option>outbound</option></select></Field>
              <Field label="Bulk-call campaign ID" htmlFor="bulk_call_id" error={errors["bulk_call_id"]}><Input id="bulk_call_id" inputMode="numeric" value={form.bulk_call_id} onChange={(e) => set("bulk_call_id", e.target.value)} /></Field>
              <Field label="Include details" htmlFor="include_details"><div className="flex h-9 items-center"><Switch id="include_details" checked={form.include_details} onCheckedChange={(v) => set("include_details", v)} /></div></Field>
              <Field label="To number" htmlFor="to_number"><Input id="to_number" value={form.to_number} onChange={(e) => set("to_number", e.target.value)} placeholder="+15551234567" /></Field>
              <Field label="From number" htmlFor="from_number"><Input id="from_number" value={form.from_number} onChange={(e) => set("from_number", e.target.value)} /></Field>
            </>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="submit" disabled={loading} className="gap-2">{loading ? <Loader2 className="size-4 animate-spin" /> : <Filter className="size-4" />}Apply</Button>
            <Button type="button" variant="ghost" className="gap-1" onClick={() => { setForm(emptyFilters()); setErrors({}); }}><RotateCcw className="size-4" />Reset filters</Button>
          </div>
          {lastQuery && <p className="mt-3 break-all font-mono text-xs text-muted-foreground">GET {LOGS_URL}?{lastQuery}</p>}
        </form>

        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm">
            <span>{error}</span>
            <Button variant="outline" size="sm" className="gap-1" onClick={() => applied && load(applied, page, size)}><RefreshCw className="size-4" />Retry</Button>
          </div>
        ) : !applied ? (
          <p className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">Set filters and press Apply to load call logs.</p>
        ) : applied.summary ? (
          loading ? <div className="h-64 animate-pulse rounded-lg border bg-muted" /> : <DailySummary rows={summary ?? []} />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">Total records: <b className="text-foreground">{total ?? "—"}</b></span>
              <Button variant="outline" size="sm" className="gap-1" disabled={!rows.length || loading} onClick={exportCsv}><Download className="size-4" />Export CSV</Button>
            </div>
            {!loading && rows.length === 0 ? <p className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">No calls match these filters.</p>
              : <LogsTable rows={rows} loading={loading} onSelect={setSelected} />}
            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <label className="flex items-center gap-2">Page size
                <select className="h-8 rounded-md border border-input bg-background px-2" value={size} onChange={(e) => go(1, Number(e.target.value))}>{PAGE_SIZES.map((s) => <option key={s}>{s}</option>)}</select>
              </label>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => go(page - 1)} aria-label="Previous page"><ChevronLeft className="size-4" /></Button>
                <span>Page {page}{pages ? ` of ${pages}` : ""}</span>
                <Button variant="outline" size="sm" disabled={loading || (pages !== null ? page >= pages : rows.length < size)} onClick={() => go(page + 1)} aria-label="Next page"><ChevronRight className="size-4" /></Button>
              </div>
            </nav>
          </div>
        )}
      </main>
      <CallDetail call={selected} detailsLoaded={applied?.include_details ?? true} onClose={() => setSelected(null)} />
    </div>
  );
}
