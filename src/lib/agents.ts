export const AGENT_CREATE_URL = "https://omnidim.io/api/v1/agents/create";
export const BG_TRACKS = ["call_center", "filler", "office", "office_1", "restaurant"] as const;
export const KNOWN_LANGUAGES = ["English", "Hindi", "Telugu", "Tamil", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati", "Punjabi", "Odia", "Urdu", "Spanish", "French", "German", "Italian", "Portuguese", "Dutch", "Russian", "Arabic", "Japanese", "Korean", "Chinese", "Turkish", "Polish", "Indonesian", "Vietnamese", "Thai"];
export const POST_ACTIONS = ["email", "webhook", "omni_crm", "cloud_whatsapp", "workflow", "google_sheets", "slack", "salesforce", "hubspot", "zoho_bigin"] as const;
export const POST_ACTION_LABEL: Record<string, string> = { email: "Email", webhook: "Webhook", omni_crm: "Omni CRM", cloud_whatsapp: "Cloud WhatsApp", workflow: "Workflow", google_sheets: "Google Sheets", slack: "Slack", salesforce: "Salesforce", hubspot: "HubSpot", zoho_bigin: "Zoho Bigin" };

export type Section = { title: string; body: string; is_enabled: boolean };
export type KV = { key: string; value: string };
export type Transfer = { numbers: string; condition: string; message: string };
export type PostAction = { enabled: boolean; config: string };

export type AgentForm = {
  name: string; welcome_message: string; welcome_dynamic: boolean; welcome_interrupt: boolean; allow_interruptions: boolean;
  call_type: string; timezone: string; user_id: string;
  sections: Section[]; vars: KV[];
  voiceOn: boolean; voice_provider: string; voice_id: string; voice_speed: string;
  modelOn: boolean; model: string; temperature: string;
  sttOn: boolean; stt: { provider: string; model: string; language: string; silence_timeout_ms: string; noise_reduction: boolean; noise_mode: string; interruption_min_words: string; max_call_duration: string;
    first_ideal: string; first_ideal_dynamic: boolean; second_ideal: string; second_ideal_dynamic: boolean; numerals: boolean; punctuation: boolean; smart_format: boolean; diarize: boolean };
  languages: string[];
  webOn: boolean; web_provider: string;
  transferOn: boolean; transfers: Transfer[];
  endOn: boolean; end_condition: string; end_message: string; end_type: string; end_prompt: string;
  post: Record<string, PostAction>;
  bgOn: boolean; bg_name: string; bg_volume: string; bg_tts_reduction: string; ringing: boolean;
  vmOn: boolean; vm_message: string;
  idempotencyKey: string;
};

export const emptyAgent = (): AgentForm => ({
  name: "", welcome_message: "", welcome_dynamic: false, welcome_interrupt: false, allow_interruptions: true, call_type: "Incoming", timezone: "Asia/Kolkata", user_id: "",
  sections: [{ title: "Purpose", body: "", is_enabled: true }], vars: [],
  voiceOn: false, voice_provider: "", voice_id: "", voice_speed: "",
  modelOn: false, model: "", temperature: "0.7",
  sttOn: false, stt: { provider: "", model: "", language: "", silence_timeout_ms: "", noise_reduction: false, noise_mode: "standard", interruption_min_words: "", max_call_duration: "",
    first_ideal: "", first_ideal_dynamic: false, second_ideal: "", second_ideal_dynamic: false, numerals: false, punctuation: true, smart_format: true, diarize: false },
  languages: [], webOn: false, web_provider: "",
  transferOn: false, transfers: [], endOn: false, end_condition: "", end_message: "", end_type: "static", end_prompt: "",
  post: Object.fromEntries(POST_ACTIONS.map((k) => [k, { enabled: false, config: k === "email" ? '{\n  "recipients": []\n}' : k === "webhook" ? '{\n  "url": ""\n}' : "{\n}" }])),
  bgOn: false, bg_name: "office", bg_volume: "0.2", bg_tts_reduction: "0.1", ringing: false, vmOn: false, vm_message: "", idempotencyKey: "",
});

const num = (s: string) => Number(s);
const isNum = (s: string) => s.trim() !== "" && !Number.isNaN(Number(s));
const isInt = (s: string) => /^\d+$/.test(s.trim());
const in01 = (s: string) => isNum(s) && num(s) >= 0 && num(s) <= 1;
const isTz = (tz: string) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } };
const parseObj = (s: string): Record<string, unknown> | null => { try { const v = JSON.parse(s) as unknown; return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; } };

export function validateAgent(f: AgentForm): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.name.trim()) e["name"] = "Agent name is required.";
  if (f.timezone.trim() && !isTz(f.timezone.trim())) e["timezone"] = "Use an IANA timezone like Asia/Kolkata.";
  if (f.user_id.trim() && !isInt(f.user_id)) e["user_id"] = "Must be a whole number.";
  if (!f.sections.length) e["sections"] = "Add at least one prompt section.";
  else if (f.sections.some((s) => !s.title.trim() || !s.body.trim())) e["sections"] = "Every prompt section needs a title and body.";
  if (f.vars.some((v) => !/^[A-Za-z_]\w*$/.test(v.key.trim()))) e["vars"] = "Variable names use letters, numbers and _ only.";
  else if (new Set(f.vars.map((v) => v.key.trim())).size !== f.vars.length) e["vars"] = "Duplicate variable names.";
  if (f.voiceOn) {
    if (!f.voice_provider.trim() || !f.voice_id.trim()) e["voice"] = "Provider and voice ID are required together.";
    if (f.voice_speed.trim() && !isNum(f.voice_speed)) e["voice"] = "Speed must be a number.";
  }
  if (f.modelOn) {
    if (!f.model.trim()) e["model"] = "Enter a model name.";
    if (!in01(f.temperature)) e["temperature"] = "Temperature must be 0.0–1.0.";
  }
  if (f.sttOn) {
    if (!f.stt.provider.trim()) e["stt"] = "Choose a speech-to-text provider.";
    for (const k of ["silence_timeout_ms", "interruption_min_words", "max_call_duration"] as const) if (f.stt[k].trim() && !isInt(f.stt[k])) e["stt"] = "Timeouts, words and duration must be whole numbers.";
  }
  if (f.languages.length) {
    const bad = f.languages.filter((l) => !KNOWN_LANGUAGES.includes(l));
    if (bad.length === f.languages.length) e["languages"] = "None of the selected languages are recognized.";
    else if (bad.length) e["languages"] = `Unsupported: ${bad.join(", ")}.`;
  }
  if (f.webOn && !f.web_provider.trim()) e["web"] = "Choose a web search provider.";
  if (f.transferOn) {
    if (!f.transfers.length) e["transfers"] = "Add at least one transfer option.";
    else if (f.transfers.some((t) => !t.numbers.trim() || !t.condition.trim())) e["transfers"] = "Each transfer option needs number(s) and a condition.";
    else if (f.transfers.some((t) => t.numbers.split(",").some((n) => !/^\+[1-9]\d{6,14}$/.test(n.trim())))) e["transfers"] = "Transfer numbers must be like +15551234567.";
  }
  if (f.endOn) {
    if (!f.end_condition.trim()) e["end"] = "Describe when the call should end.";
    else if (f.end_type === "static" && !f.end_message.trim()) e["end"] = "Enter the closing message.";
    else if (f.end_type === "prompt" && !f.end_prompt.trim()) e["end"] = "Enter the message prompt.";
  }
  for (const k of POST_ACTIONS) if (f.post[k]?.enabled && !parseObj(f.post[k]!.config)) e[`post_${k}`] = "Must be a valid JSON object.";
  if (f.bgOn && (!in01(f.bg_volume) || !in01(f.bg_tts_reduction))) e["bg"] = "Volumes must be between 0 and 1.";
  if (f.vmOn && !f.vm_message.trim()) e["vm"] = "Enter the voicemail message.";
  return e;
}

/** Only configured sections are included. */
export function buildAgentBody(f: AgentForm): Record<string, unknown> {
  const b: Record<string, unknown> = {
    name: f.name.trim(),
    context_breakdown: f.sections.map((s) => ({ title: s.title.trim(), body: s.body.trim(), is_enabled: s.is_enabled })),
  };
  if (f.welcome_message.trim()) {
    b["welcome_message"] = f.welcome_message.trim();
    if (f.welcome_dynamic) b["is_welcome_message_dynamic"] = true;
    if (f.welcome_interrupt) b["allow_welcome_message_interruption"] = true;
  }
  if (!f.allow_interruptions) b["allow_interruptions"] = false;
  if (f.call_type) b["call_type"] = f.call_type;
  if (f.timezone.trim()) b["timezone"] = f.timezone.trim();
  if (f.user_id.trim()) b["user_id"] = Number(f.user_id);
  if (f.vars.length) b["dynamic_variables"] = Object.fromEntries(f.vars.map((v) => [v.key.trim(), v.value]));
  if (f.voiceOn) { const v: Record<string, unknown> = { provider: f.voice_provider.trim(), voice_id: f.voice_id.trim() }; if (f.voice_speed.trim()) v["speed"] = num(f.voice_speed); b["voice"] = v; }
  if (f.modelOn) b["model"] = { model: f.model.trim(), temperature: num(f.temperature) };
  if (f.sttOn) {
    const s = f.stt; const t: Record<string, unknown> = { provider: s.provider.trim() };
    if (s.model.trim()) t["model"] = s.model.trim();
    if (s.language.trim()) t["language"] = s.language.trim();
    if (s.silence_timeout_ms.trim()) t["silence_timeout_ms"] = num(s.silence_timeout_ms);
    if (s.noise_reduction) { t["noise_reduction_enabled"] = true; t["noise_reduction_mode"] = s.noise_mode; }
    if (s.interruption_min_words.trim()) t["interruption_min_words"] = num(s.interruption_min_words);
    if (s.max_call_duration.trim()) t["max_call_duration"] = num(s.max_call_duration);
    if (s.first_ideal.trim()) { t["first_ideal_message"] = s.first_ideal.trim(); t["first_ideal_message_dynamic"] = s.first_ideal_dynamic; }
    if (s.second_ideal.trim()) { t["second_ideal_message"] = s.second_ideal.trim(); t["second_ideal_message_dynamic"] = s.second_ideal_dynamic; }
    Object.assign(t, { numerals: s.numerals, punctuate: s.punctuation, smart_format: s.smart_format, diarize: s.diarize });
    b["transcriber"] = t;
  }
  if (f.languages.length) b["languages"] = f.languages;
  if (f.webOn) b["web_search"] = { enabled: true, provider: f.web_provider.trim() };
  if (f.transferOn && f.transfers.length) b["transfer_options"] = { enabled: true, transfer_options: f.transfers.map((t) => ({ transfer_numbers: t.numbers.split(",").map((n) => n.trim()), condition: t.condition.trim(), ...(t.message.trim() ? { message: t.message.trim() } : {}) })) };
  if (f.endOn) b["end_call"] = { enabled: true, condition: f.end_condition.trim(), message_type: f.end_type, ...(f.end_type === "static" ? { message: f.end_message.trim() } : { message_prompt: f.end_prompt.trim() }) };
  const post: Record<string, unknown> = {};
  for (const k of POST_ACTIONS) { const a = f.post[k]; if (a?.enabled) post[k] = { enabled: true, ...(parseObj(a.config) ?? {}) }; }
  if (Object.keys(post).length) b["post_call_actions"] = post;
  if (f.bgOn) b["background_track"] = { enabled: true, name: f.bg_name, volume: num(f.bg_volume), tts_volume_reduction: num(f.bg_tts_reduction) };
  if (f.ringing) b["initial_ringing_sound"] = true;
  if (f.vmOn) b["voicemail"] = { enabled: true, message: f.vm_message.trim() };
  return b;
}

export const exampleAgent = (): AgentForm => ({
  ...emptyAgent(), name: "Customer Support Agent", welcome_message: "Hello {{customer_name}}! How can I help you today?",
  sections: [{ title: "Purpose", body: "This agent helps customers with product inquiries and support issues.", is_enabled: true }],
  vars: [{ key: "customer_name", value: "Jane Doe" }],
});
