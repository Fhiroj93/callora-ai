import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { JsonPanel } from "@/components/dispatch/parts";
import { show, type CallLog } from "@/lib/calllogs";
import { cn } from "@/lib/utils";

export const COLUMNS: { key: string; label: string; get?: (r: CallLog) => unknown }[] = [
  { key: "id", label: "ID" },
  { key: "bot_name", label: "Agent" },
  { key: "time_of_call", label: "Call time" },
  { key: "from_number", label: "From" },
  { key: "to_number", label: "To" },
  { key: "call_direction", label: "Direction" },
  { key: "call_status", label: "Status" },
  { key: "call_duration", label: "Duration", get: (r) => r["call_duration"] ?? r["call_duration_in_seconds"] },
  { key: "channel_type", label: "Channel" },
  { key: "sentiment_score", label: "Sentiment" },
  { key: "recording_url", label: "Recording", get: (r) => (r["recording_url"] ? "Available" : r["recording_url"] === undefined ? undefined : "None") },
  { key: "is_voicemail", label: "Voicemail" },
  { key: "amd_detected", label: "AMD" },
  { key: "hangup_source", label: "Hangup source" },
  { key: "hangup_reason", label: "Hangup reason" },
  { key: "is_simulation", label: "Simulation" },
  { key: "cqs_score", label: "CQS" },
];

export function StatusBadge({ s }: { s: unknown }) {
  const v = show(s);
  const tone = v === "completed" ? "bg-success text-primary-foreground" : v === "failed" ? "bg-destructive text-destructive-foreground" : v === "busy" || v === "no-answer" ? "bg-warning text-foreground" : "";
  return <Badge variant={tone ? "default" : "outline"} className={cn("font-mono text-xs", tone)}>{v}</Badge>;
}

export function LogsTable({ rows, loading, onSelect }: { rows: CallLog[]; loading: boolean; onSelect: (r: CallLog) => void }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[1400px] text-left text-xs">
        <thead className="border-b bg-muted text-muted-foreground">
          <tr>{COLUMNS.map((c) => <th key={c.key} scope="col" className="whitespace-nowrap px-3 py-2 font-medium">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {loading ? Array.from({ length: 6 }).map((_, i) => (
            <tr key={i} className="border-b">{COLUMNS.map((c) => <td key={c.key} className="px-3 py-2.5"><Skeleton className="h-4 w-full" /></td>)}</tr>
          )) : rows.map((r, i) => (
            <tr key={String(r.id ?? i)} tabIndex={0} aria-label={`Open call ${show(r.id)}`}
              onClick={() => onSelect(r)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(r); } }}
              className="cursor-pointer border-b outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
              {COLUMNS.map((c) => {
                const v = c.get ? c.get(r) : r[c.key];
                return <td key={c.key} className="max-w-[220px] truncate whitespace-nowrap px-3 py-2 font-mono">{c.key === "call_status" ? <StatusBadge s={v} /> : show(v)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ k, v }: { k: string; v: unknown }) {
  return <><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{show(v)}</dd></>;
}

export function CallDetail({ call, detailsLoaded, onClose }: { call: CallLog | null; detailsLoaded: boolean; onClose: () => void }) {
  const c = call ?? {};
  const transcript = typeof c["call_conversation"] === "string" ? (c["call_conversation"] as string) : "";
  const rec = typeof c["recording_url"] === "string" && c["recording_url"] ? (c["recording_url"] as string) : "";
  return (
    <Sheet open={!!call} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Call {show(c["id"])}</SheetTitle>
          <SheetDescription>{show(c["bot_name"])} · {show(c["time_of_call"])}</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-4 pb-6 text-sm">
          {!detailsLoaded && <p className="rounded-md border border-warning/50 bg-warning/10 p-2 text-xs">These results were loaded with include_details=false. Transcript, recording, variables and other detailed fields require loading the individual call-log detail endpoint.</p>}
          <div><StatusBadge s={c["call_status"]} /></div>
          {rec && <div><h3 className="mb-1 font-semibold">Recording</h3><audio controls src={rec} className="w-full" /></div>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-mono text-xs">
            <Row k="direction" v={c["call_direction"]} /><Row k="from / to" v={`${show(c["from_number"])} → ${show(c["to_number"])}`} />
            <Row k="duration" v={c["call_duration"]} /><Row k="seconds" v={c["call_duration_in_seconds"]} /><Row k="minutes" v={c["call_duration_in_minutes"]} />
            <Row k="channel" v={c["channel_type"]} /><Row k="sentiment" v={c["sentiment_score"]} /><Row k="cqs_score" v={c["cqs_score"]} />
            <Row k="hangup_source" v={c["hangup_source"]} /><Row k="hangup_reason" v={c["hangup_reason"]} />
            <Row k="is_voicemail" v={c["is_voicemail"]} /><Row k="amd_detected" v={c["amd_detected"]} /><Row k="is_simulation" v={c["is_simulation"]} />
            <Row k="model" v={c["model_name"]} /><Row k="asr / tts" v={`${show(c["asr_service"])} / ${show(c["tts_service"])}`} />
            <Row k="tokens (p/c/t)" v={`${show(c["prompt_tokens"])} / ${show(c["completion_tokens"])} / ${show(c["total_tokens"])}`} />
          </dl>
          {c["sentiment_analysis_details"] !== undefined && <div><h3 className="mb-1 font-semibold">Sentiment details</h3><p className="whitespace-pre-wrap text-muted-foreground">{show(c["sentiment_analysis_details"])}</p></div>}
          <div>
            <h3 className="mb-1 font-semibold">Transcript</h3>
            {transcript ? <div className="max-h-80 overflow-auto rounded-md border bg-muted p-3 text-xs leading-relaxed">
              {transcript.split(/<br\s*\/?>/i).map((l, i) => <p key={i}>{l || "\u00a0"}</p>)}
            </div> : <p className="text-muted-foreground">—</p>}
          </div>
          {(["extracted_variables", "interactions", "post_call_actions", "post_call_override"] as const).map((k) =>
            c[k] === undefined || c[k] === null ? <p key={k} className="font-mono text-xs"><span className="text-muted-foreground">{k}:</span> —</p> : <JsonPanel key={k} title={k} value={c[k]} defaultOpen={false} />)}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function DailySummary({ rows }: { rows: { date: string; [k: string]: unknown }[] }) {
  if (!rows.length) return <p className="rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground">No daily data returned for this range.</p>;
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r).filter((k) => k !== "date" && k !== "day"))));
  const numKey = keys.find((k) => /total|count|calls/i.test(k) && typeof rows[0]?.[k] === "number") ?? keys.find((k) => typeof rows[0]?.[k] === "number");
  return (
    <div className="space-y-4">
      {numKey && (
        <div className="h-64 rounded-lg border bg-card p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
              <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }} />
              <Bar dataKey={numKey} fill="var(--primary)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted text-muted-foreground"><tr><th scope="col" className="px-3 py-2">date</th>{keys.map((k) => <th key={k} scope="col" className="px-3 py-2">{k}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.date} className="border-b"><td className="px-3 py-2 font-mono">{r.date}</td>{keys.map((k) => <td key={k} className="px-3 py-2 font-mono">{show(r[k])}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
