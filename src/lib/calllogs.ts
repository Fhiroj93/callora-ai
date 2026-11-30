export const LOGS_URL = "https://omnidim.io/api/v1/calls/logs";
export const CALL_STATUSES = ["completed", "busy", "failed", "no-answer"] as const;
export const PAGE_SIZES = [10, 30, 50, 100, 150] as const;
export const MAX_PAGESIZE = 150;
export const MAX_SUMMARY_DAYS = 31;

export type LogFilters = {
  agentid: string; call_status: string; bulk_call_id: string; date_from: string; date_to: string;
  to_number: string; from_number: string; call_direction: string; include_details: boolean; user_id: string; summary: boolean;
};
export const emptyFilters = (): LogFilters => ({
  agentid: "", call_status: "", bulk_call_id: "", date_from: "", date_to: "", to_number: "", from_number: "",
  call_direction: "", include_details: true, user_id: "", summary: false,
});

export type CallLog = Record<string, unknown> & { id?: number | string };

const isInt = (s: string) => /^\d+$/.test(s.trim());
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
export const daySpan = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000) + 1;

export function validateFilters(f: LogFilters): Record<string, string> {
  const e: Record<string, string> = {};
  for (const k of ["agentid", "bulk_call_id", "user_id"] as const) if (f[k].trim() && !isInt(f[k])) e[k] = "Must be a whole number.";
  for (const k of ["date_from", "date_to"] as const) if (f[k] && !isDate(f[k])) e[k] = "Use YYYY-MM-DD.";
  if (!e["date_from"] && !e["date_to"] && f.date_from && f.date_to && f.date_to < f.date_from) e["date_to"] = "Date to cannot be before date from.";
  if (f.summary) {
    if (!f.agentid.trim()) e["agentid"] ??= "Agent ID is required for the daily summary.";
    if (!f.date_from) e["date_from"] ??= "Date from is required for the daily summary.";
    if (!f.date_to) e["date_to"] ??= "Date to is required for the daily summary.";
    if (!e["date_from"] && !e["date_to"] && daySpan(f.date_from, f.date_to) > MAX_SUMMARY_DAYS) e["date_to"] = `Daily summary allows at most ${MAX_SUMMARY_DAYS} days.`;
  }
  return e;
}

/** Only selected fields are sent. Summary mode sends only agentid, dates, summary (+ user_id). */
export function buildQuery(f: LogFilters, pageno: number, pagesize: number): Record<string, string> {
  const q: Record<string, string> = {};
  const put = (k: string, v: string) => { if (v.trim()) q[k] = v.trim(); };
  if (f.summary) {
    put("agentid", f.agentid); put("date_from", f.date_from); put("date_to", f.date_to); put("user_id", f.user_id);
    q["summary"] = "day";
    return q;
  }
  q["pageno"] = String(Math.max(1, Math.floor(pageno)));
  q["pagesize"] = String(Math.min(MAX_PAGESIZE, Math.max(1, Math.floor(pagesize))));
  put("agentid", f.agentid); put("call_status", f.call_status); put("bulk_call_id", f.bulk_call_id);
  put("date_from", f.date_from); put("date_to", f.date_to); put("to_number", f.to_number); put("from_number", f.from_number);
  put("call_direction", f.call_direction); put("user_id", f.user_id);
  q["include_details"] = String(f.include_details);
  return q;
}

export const toQueryString = (q: Record<string, string>) => new URLSearchParams(q).toString();

export function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function toCsv(rows: CallLog[], cols: string[]): string {
  const esc = (v: unknown) => { const s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export function friendlyError(status: number, body: unknown): string {
  const b = (body ?? {}) as Record<string, unknown>;
  const msg = typeof b["message"] === "string" ? b["message"] : typeof b["error"] === "string" ? b["error"] : typeof b["detail"] === "string" ? b["detail"] : "";
  if (status === 400) return `The request was rejected: ${msg || "check your filters"}${/day|range/i.test(msg) ? " — try a shorter date range." : ""}`;
  if (status === 401 || status === 403) return "Authentication failed — the OmniDimension API key is invalid or lacks access.";
  if (status === 429) return "Too many requests — please wait a moment and retry.";
  if (status >= 200 && status < 300) return msg || "OmniDimension reported an error.";
  if (status === 0) return msg || "Could not reach OmniDimension.";
  return `OmniDimension returned an error (HTTP ${status})${msg ? `: ${msg}` : ""}.`;
}

/** Pull per-day rows from a summary response of unknown exact shape. */
export function summaryRows(body: unknown): { date: string; [k: string]: unknown }[] {
  const b = (body ?? {}) as Record<string, unknown>;
  const src = [b["summary"], b["data"], b["days"], b["call_log_data"], body].find((x) => Array.isArray(x) || (x && typeof x === "object" && !Array.isArray(x) && x !== body));
  if (Array.isArray(src)) return src.map((r) => { const o = (r ?? {}) as Record<string, unknown>; return { ...o, date: String(o["date"] ?? o["day"] ?? "—") }; });
  if (src && typeof src === "object") return Object.entries(src as Record<string, unknown>).map(([date, v]) => (typeof v === "object" && v ? { date, ...(v as object) } : { date, count: v }));
  return [];
}
