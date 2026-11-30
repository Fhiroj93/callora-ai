export const BULK_CREATE_URL = "https://omnidim.io/api/v1/calls/bulk_call/create";
export const OPERATORS = ["equals", "not_equals", "contains", "greater_than", "less_than"] as const;
export const STRATEGIES = ["fixed_count", "cpr_threshold", "both"] as const;
export const RETRY_SCHEDULES = ["immediately", "next_day", "scheduled_time"] as const;
export const UNANSWERED_MODES = ["off", "no_reply", "no_reply_or_short", "model"] as const;
export const MAX_BATCH = 1000;

export type Contact = Record<string, string> & { phone_number: string };
export type Condition = { column: string; operator: string; value: string };
export type RotationNum = { phone_number_id: string; sequence: string };
export type RetryStep = { days: string; hours: string };

export type CampaignForm = {
  name: string; phone_number_id: string; bot_id: string; concurrent_call_limit: string;
  save_as_draft: boolean; is_dynamic: boolean;
  columns: string[]; contacts: Contact[];
  conditions: Condition[];
  rotationOn: boolean; rotation: RotationNum[]; strategy: string; calls_per_number: string;
  health_threshold: string; fallback: string;
  is_scheduled: boolean; scheduled_datetime: string; timezone: string;
  retryOn: boolean; auto_retry_schedule: string; retry_limit: string; retry_schedule_days: string; retry_schedule_hours: string;
  retry_steps: RetryStep[]; unanswered_mode: string; retry_unanswered_max_seconds: string;
};

export const emptyCampaign = (): CampaignForm => ({
  name: "", phone_number_id: "", bot_id: "", concurrent_call_limit: "3", save_as_draft: false, is_dynamic: false,
  columns: ["phone_number", "customer_name"], contacts: [{ phone_number: "", customer_name: "" }],
  conditions: [], rotationOn: false, rotation: [], strategy: "fixed_count", calls_per_number: "50", health_threshold: "", fallback: "pause",
  is_scheduled: false, scheduled_datetime: "", timezone: "UTC",
  retryOn: false, auto_retry_schedule: "next_day", retry_limit: "2", retry_schedule_days: "", retry_schedule_hours: "",
  retry_steps: [], unanswered_mode: "off", retry_unanswered_max_seconds: "10",
});

export const PHONE_RE = /^\+[1-9]\d{6,14}$/;
const isInt = (s: string) => /^\d+$/.test(s.trim());

/** Parse pasted CSV/TSV; first line is header and must include phone_number. */
export function parseContacts(text: string): { columns: string[]; contacts: Contact[]; error?: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { columns: [], contacts: [], error: "Nothing to import." };
  const sep = lines[0]!.includes("\t") ? "\t" : ",";
  const split = (l: string) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
  const header = split(lines[0]!);
  if (!header.includes("phone_number")) return { columns: [], contacts: [], error: "The first line must be a header including phone_number." };
  const contacts = lines.slice(1).map((l) => { const cells = split(l); return Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""])) as Contact; });
  return { columns: header, contacts };
}

function cmp(a: string, op: string, b: string): boolean {
  const na = Number(a), nb = Number(b), num = a.trim() !== "" && b.trim() !== "" && !Number.isNaN(na) && !Number.isNaN(nb);
  switch (op) {
    case "equals": return a === b;
    case "not_equals": return a !== b;
    case "contains": return a.toLowerCase().includes(b.toLowerCase());
    case "greater_than": return num ? na > nb : a > b;
    case "less_than": return num ? na < nb : a < b;
    default: return false;
  }
}
/** All conditions must pass. */
export const matches = (c: Contact, conds: Condition[]) => conds.every((k) => cmp(String(c[k.column] ?? ""), k.operator, k.value));

export function validateCampaign(f: CampaignForm, now = new Date()): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.name.trim()) e["name"] = "Campaign name is required.";
  if (!f.phone_number_id.trim()) e["phone_number_id"] = "Phone number ID is required.";
  else if (!isInt(f.phone_number_id)) e["phone_number_id"] = "Must be a whole number.";
  if (f.bot_id.trim() && !isInt(f.bot_id)) e["bot_id"] = "Must be a whole number.";
  if (f.concurrent_call_limit.trim() && (!isInt(f.concurrent_call_limit) || Number(f.concurrent_call_limit) < 1)) e["concurrent_call_limit"] = "Must be 1 or more.";
  const contacts = activeContacts(f);
  if (!f.is_dynamic && !f.save_as_draft && contacts.length === 0) e["contacts"] = "Add at least one contact (or use draft / dynamic mode).";
  const bad = contacts.findIndex((c) => !PHONE_RE.test(c.phone_number.trim()));
  if (bad >= 0) e["contacts"] = `Contact ${bad + 1}: phone_number must be like +15551234567.`;
  if (contacts.length > MAX_BATCH) e["contacts"] = `At most ${MAX_BATCH} contacts per batch.`;
  if (f.conditions.some((c) => !c.column.trim())) e["conditions"] = "Every condition needs a column.";
  if (f.rotationOn) {
    if (!f.rotation.length) e["rotation"] = "Add at least one rotation number.";
    else if (f.rotation.some((r) => !isInt(r.phone_number_id) || !isInt(r.sequence))) e["rotation"] = "Rotation IDs and sequences must be whole numbers.";
    else if (new Set(f.rotation.map((r) => r.phone_number_id.trim())).size !== f.rotation.length) e["rotation"] = "Duplicate rotation numbers.";
    if (f.strategy !== "cpr_threshold" && (!isInt(f.calls_per_number) || Number(f.calls_per_number) < 1)) e["calls_per_number"] = "Must be 1 or more.";
    if (f.strategy !== "fixed_count" && f.health_threshold.trim() === "") e["health_threshold"] = "Required for this strategy.";
  }
  if (f.is_scheduled) {
    if (!f.scheduled_datetime) e["scheduled_datetime"] = "Pick a date and time.";
    else if (zonedToUtc(f.scheduled_datetime, f.timezone).getTime() <= now.getTime()) e["scheduled_datetime"] = "Must be in the future for the selected timezone.";
  }
  if (f.retryOn) {
    const n = Number(f.retry_limit);
    if (!isInt(f.retry_limit) || n < 1 || n > 10) e["retry_limit"] = "Retry limit must be 1–10.";
    if (f.unanswered_mode === "no_reply_or_short") {
      const s = Number(f.retry_unanswered_max_seconds);
      if (!isInt(f.retry_unanswered_max_seconds) || s < 1 || s > 120) e["retry_unanswered_max_seconds"] = "Must be 1–120 seconds.";
    }
  }
  return e;
}

export const activeContacts = (f: CampaignForm) => (f.is_dynamic ? [] : f.contacts.filter((c) => Object.values(c).some((v) => v.trim())));

/** Interpret "YYYY-MM-DDTHH:mm" as wall time in tz; return the UTC instant. */
export function zonedToUtc(local: string, tz: string): Date {
  const asUtc = new Date(local + (local.length === 16 ? ":00" : "") + "Z");
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(asUtc);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const tzAsUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return new Date(asUtc.getTime() - (tzAsUtc - asUtc.getTime()));
}

export function buildCampaignBody(f: CampaignForm): Record<string, unknown> {
  const b: Record<string, unknown> = { name: f.name.trim(), phone_number_id: f.phone_number_id.trim() };
  if (f.bot_id.trim()) b["bot_id"] = Number(f.bot_id);
  if (f.is_dynamic) b["is_dynamic"] = true;
  else {
    const contacts = activeContacts(f).map((c) => Object.fromEntries(Object.entries(c).filter(([k, v]) => k === "phone_number" || v.trim()).map(([k, v]) => [k, v.trim()])));
    if (contacts.length) b["contact_list"] = contacts;
  }
  if (f.concurrent_call_limit.trim()) b["concurrent_call_limit"] = Number(f.concurrent_call_limit);
  if (f.save_as_draft) b["save_as_draft"] = true;
  if (f.conditions.length) b["call_conditions"] = f.conditions.map((c) => ({ column: c.column.trim(), operator: c.operator, value: String(c.value) }));
  if (f.rotationOn && f.rotation.length) {
    const r: Record<string, unknown> = {
      numbers: f.rotation.map((n) => ({ phone_number_id: Number(n.phone_number_id), sequence: Number(n.sequence) })),
      strategy: f.strategy,
    };
    if (f.strategy !== "cpr_threshold") r["calls_per_number"] = Number(f.calls_per_number);
    if (f.strategy !== "fixed_count") { r["health_threshold"] = Number(f.health_threshold); r["fallback"] = f.fallback; }
    b["rotation"] = r;
  }
  if (f.is_scheduled) { b["is_scheduled"] = true; b["scheduled_datetime"] = f.scheduled_datetime.length === 16 ? f.scheduled_datetime + ":00" : f.scheduled_datetime; b["timezone"] = f.timezone; }
  if (f.retryOn) {
    const r: Record<string, unknown> = { auto_retry: true, auto_retry_schedule: f.auto_retry_schedule, retry_limit: Number(f.retry_limit) };
    if (f.retry_schedule_days.trim()) r["retry_schedule_days"] = Number(f.retry_schedule_days);
    if (f.retry_schedule_hours.trim()) r["retry_schedule_hours"] = Number(f.retry_schedule_hours);
    const steps = f.retry_steps.filter((s) => s.days.trim() || s.hours.trim());
    if (steps.length) r["retry_steps"] = steps.map((s) => ({ ...(s.days.trim() ? { days: Number(s.days) } : {}), ...(s.hours.trim() ? { hours: Number(s.hours) } : {}) }));
    if (f.unanswered_mode !== "off") {
      r["retry_unanswered_mode"] = f.unanswered_mode;
      if (f.unanswered_mode === "no_reply_or_short") r["retry_unanswered_max_seconds"] = Number(f.retry_unanswered_max_seconds);
    }
    b["retry_config"] = r;
  }
  return b;
}

export function exampleCampaign(): CampaignForm {
  return {
    ...emptyCampaign(), name: "Customer follow-ups", phone_number_id: "177",
    columns: ["phone_number", "customer_name", "plan"],
    contacts: [{ phone_number: "+15551234567", customer_name: "John Doe", plan: "pro" }, { phone_number: "+15557654321", customer_name: "Jane Roe", plan: "free" }],
    conditions: [{ column: "plan", operator: "equals", value: "pro" }],
  };
}
