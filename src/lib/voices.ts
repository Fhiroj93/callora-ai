export const VOICES_URL = "https://omnidim.io/api/v1/voices";
export const ALLOWED_EXT = ["mp3", "wav", "webm"] as const;
export const ALLOWED_MIME = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave", "audio/webm", "video/webm"];
export const MIN_BYTES = 1024;
export const MAX_BYTES = 25 * 1024 * 1024;
export const GENDERS = ["female", "male"] as const;

export type Voice = {
  id?: string | number; name?: string; description?: string; language?: string; gender?: string; status?: string;
  provider_voice_id?: string; voice_id?: string; sample_url?: string; created_at?: string; ready_at?: string; error?: string; error_message?: string;
  [k: string]: unknown;
};
export type CloneForm = { name: string; filename: string; description: string; language: string; gender: string; consent: boolean; idempotencyKey: string };
export const emptyClone = (): CloneForm => ({ name: "", filename: "", description: "", language: "en", gender: "female", consent: false, idempotencyKey: "" });

export function validateFile(f: { name: string; size: number; type: string } | null): string | undefined {
  if (!f) return "Choose an audio file.";
  const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
  if (f.type && !f.type.startsWith("audio/") && f.type !== "video/webm") return "That file isn't audio.";
  if (!(ALLOWED_EXT as readonly string[]).includes(ext) && !ALLOWED_MIME.includes(f.type)) return "Only MP3, WAV or WebM files are supported.";
  if (f.size < MIN_BYTES) return "File is too small (minimum 1 KB).";
  if (f.size > MAX_BYTES) return "File is too large (maximum 25 MB).";
  return undefined;
}

export function validateClone(f: CloneForm, file: { name: string; size: number; type: string } | null): Record<string, string> {
  const e: Record<string, string> = {};
  const n = f.name.trim();
  if (!n) e["name"] = "Voice name is required.";
  else if (n.length > 100) e["name"] = "Name must be 100 characters or fewer.";
  const fe = validateFile(file); if (fe) e["file"] = fe;
  if (f.language.trim() && !/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(f.language.trim())) e["language"] = "Use a language code like en or hi.";
  if (!(GENDERS as readonly string[]).includes(f.gender)) e["gender"] = "Choose male or female.";
  if (!f.consent) e["consent"] = "You must confirm you have the right to clone this voice.";
  return e;
}

export const isBase64 = (s: string) => s.length > 0 && s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s);

export function buildCloneBody(f: CloneForm, clip: string, fileName: string): Record<string, unknown> {
  const b: Record<string, unknown> = { name: f.name.trim(), clip, filename: f.filename.trim() || fileName, language: f.language.trim() || "en", gender: f.gender, consent: true };
  if (f.description.trim()) b["description"] = f.description.trim();
  return b;
}

export const isFinal = (s: unknown) => s === "ready" || s === "failed";

export function voiceError(status: number, body: unknown): string {
  const b = (body ?? {}) as Record<string, unknown>;
  const msg = [b["message"], b["error"], b["detail"]].find((x) => typeof x === "string") as string | undefined;
  if (status === 400 || status === 422) return `The voice was rejected: ${msg ?? "check the name, audio and settings"}.`;
  if (status === 401) return "Authentication failed — the OmniDimension API key is invalid.";
  if (status === 403) return "Voice cloning isn't available on this account, or the API key lacks write access.";
  if (status === 404) return "That voice wasn't found.";
  if (status === 409) return "This idempotency key was already used with a different request. Use a new key.";
  if (status === 413) return "The audio file is too large for the server.";
  if (status === 429) return "Limit reached — at most 5 clones per hour, 20 per day and 200 stored voices.";
  if (status === 500 || status === 503) return "OmniDimension is having trouble right now. Please retry shortly.";
  if (status === 0) return msg ?? "Could not reach OmniDimension.";
  if (status >= 200 && status < 300) return msg ?? "OmniDimension reported an error.";
  return `OmniDimension returned an error (HTTP ${status}).`;
}

export const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));
export const fmtSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1024).toFixed(1)} KB`);

/** Pull a voice list out of an unknown-shape list response. */
export function voiceList(body: unknown): Voice[] {
  const b = (body ?? {}) as Record<string, unknown>;
  const l = [body, b["voices"], b["data"], b["results"], b["items"]].find(Array.isArray);
  return (l ?? []) as Voice[];
}
export const voiceOf = (body: unknown): Voice => { const b = (body ?? {}) as Record<string, unknown>; return ((b["voice"] ?? b["data"] ?? b) as Voice); };
