export const STATUSES = ["completed", "voicemail_detected", "failed", "no-answer", "busy", "canceled"] as const;
export const INCLUDES = ["summary", "extracted_variables", "fullConversation", "sentiment"] as const;

export type KV = { key: string; value: string };
export type ExtractVar = { key: string; prompt: string };
export type Action = {
  enabled: boolean;
  target: string; // recipients (comma separated) or url
  include: string[];
  extracted_variables: ExtractVar[];
  trigger_call_statuses: string[];
};
export type FormState = {
  agent_id: string;
  to_number: string;
  user_id: string;
  from_number_id: string;
  call_context: KV[];
  metadata: KV[];
  languages: string[];
  email: Action;
  webhook: Action;
};

export const emptyAction = (): Action => ({ enabled: false, target: "", include: [], extracted_variables: [], trigger_call_statuses: [] });
export const emptyForm = (): FormState => ({
  agent_id: "", to_number: "", user_id: "", from_number_id: "",
  call_context: [], metadata: [], languages: [], email: emptyAction(), webhook: emptyAction(),
});

const INT = /^\d+$/;
export const PHONE = /^\+[1-9]\d{6,14}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const parseLanguages = (s: string) => s.split("|").map((x) => x.trim()).filter(Boolean);
export const parseRecipients = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);

function isUrl(s: string) {
  try { const u = new URL(s); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; }
}

export function validate(f: FormState): Record<string, string> {
  const e: Record<string, string> = {};
  if (!INT.test(f.agent_id.trim())) e["agent_id"] = "Agent ID must be a whole number.";
  if (!PHONE.test(f.to_number.trim())) e["to_number"] = "Use international format with a leading +, e.g. +15551234567.";
  if (f.user_id.trim() && !INT.test(f.user_id.trim())) e["user_id"] = "User ID must be a whole number.";
  if (f.from_number_id.trim() && !INT.test(f.from_number_id.trim())) e["from_number_id"] = "From number ID must be a whole number.";
  if (f.email.enabled) {
    const r = parseRecipients(f.email.target);
    if (r.length === 0) e["email"] = "Add at least one recipient.";
    else if (r.some((x) => !EMAIL.test(x))) e["email"] = "One or more email addresses are invalid.";
  }
  if (f.webhook.enabled && !isUrl(f.webhook.target.trim())) e["webhook"] = "Enter a valid http(s) URL.";
  return e;
}

function kvObject(rows: KV[]) {
  const o: Record<string, string> = {};
  for (const r of rows) if (r.key.trim()) o[r.key.trim()] = r.value;
  return Object.keys(o).length ? o : undefined;
}

function actionBody(a: Action, kind: "email" | "webhook") {
  const out: Record<string, unknown> = { enabled: a.enabled };
  if (kind === "email") { const r = parseRecipients(a.target); if (r.length) out["recipients"] = r; }
  else if (a.target.trim()) out["url"] = a.target.trim();
  if (a.include.length) out["include"] = a.include;
  const ev = a.extracted_variables.filter((v) => v.key.trim()).map((v) => ({ key: v.key.trim(), prompt: v.prompt }));
  if (ev.length) out["extracted_variables"] = ev;
  if (a.trigger_call_statuses.length) out["trigger_call_statuses"] = a.trigger_call_statuses;
  return out;
}

export function buildBody(f: FormState): Record<string, unknown> {
  const b: Record<string, unknown> = {};
  if (f.agent_id.trim()) b["agent_id"] = INT.test(f.agent_id.trim()) ? Number(f.agent_id.trim()) : f.agent_id.trim();
  if (f.to_number.trim()) b["to_number"] = f.to_number.trim();
  if (f.user_id.trim()) b["user_id"] = Number(f.user_id.trim());
  if (f.from_number_id.trim()) b["from_number_id"] = Number(f.from_number_id.trim());
  const cc = kvObject(f.call_context);
  if (cc) b["call_context"] = cc;
  const md = kvObject(f.metadata);
  if (md) b["metadata"] = md;
  if (f.languages.length) b["__languages"] = f.languages.join("|");
  const pca: Record<string, unknown> = {};
  if (f.email.enabled || f.email.target.trim()) pca["email"] = actionBody(f.email, "email");
  if (f.webhook.enabled || f.webhook.target.trim()) pca["webhook"] = actionBody(f.webhook, "webhook");
  if (Object.keys(pca).length) b["__post_call_actions"] = pca;
  return b;
}

export const exampleForm = (): FormState => ({
  ...emptyForm(),
  agent_id: "158910",
  to_number: "+15551234567",
  from_number_id: "23",
  call_context: [
    { key: "user_name", value: "Jane Doe" },
    { key: "account_id", value: "A-2031" },
    { key: "last_order", value: "2026-04-15" },
  ],
  metadata: [
    { key: "crm_lead_id", value: "lead_9876" },
    { key: "source", value: "website_form" },
  ],
});
