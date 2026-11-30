import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { VOICES_URL } from "./voices";

type Out = { ok: boolean; httpStatus: number; body: string };
const parseErr = (body: string) => { try { const j = JSON.parse(body) as Record<string, unknown>; return String(j["status"] ?? "").toLowerCase() === "error" || j["success"] === false; } catch { return false; } };

async function call(path: string, init: RequestInit, extra: Record<string, string> = {}): Promise<Out> {
  const key = process.env["OMNIDIM_API_KEY"];
  if (!key) return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "OMNIDIM_API_KEY is not configured on the server." }) };
  try {
    const res = await fetch(VOICES_URL + path, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...extra } });
    const text = await res.text();
    let body = text || "{}";
    try { JSON.parse(body); } catch { body = JSON.stringify({ raw: text.slice(0, 2000) }); }
    return { ok: res.ok && !parseErr(body), httpStatus: res.status, body };
  } catch (e) {
    console.error("OmniDimension voices failed", e instanceof Error ? e.message : e);
    return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "Could not reach OmniDimension." }) };
  }
}

const id = z.union([z.string().regex(/^[\w-]{1,80}$/), z.number().int()]).transform(String);

export const createVoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    body: z.object({ name: z.string().min(1).max(100), clip: z.string().min(100).regex(/^[A-Za-z0-9+/]+={0,2}$/), consent: z.literal(true) }).passthrough(),
    idempotencyKey: z.string().max(200).optional(),
  }).parse(d))
  .handler(({ data }) => call("", { method: "POST", body: JSON.stringify(data.body) }, data.idempotencyKey ? { "Idempotency-Key": data.idempotencyKey } : {}));

export const listVoices = createServerFn({ method: "POST" }).handler(() => call("", { method: "GET" }));

export const getVoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(({ data }) => call(`/${encodeURIComponent(data.id)}`, { method: "GET" }));

export const updateVoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id, name: z.string().min(1).max(100).optional(), description: z.string().max(500).optional(), gender: z.enum(["male", "female"]).optional() }).parse(d))
  .handler(({ data: { id: vid, ...patch } }) => call(`/${encodeURIComponent(vid)}`, { method: "PATCH", body: JSON.stringify(patch) }));

export const deleteVoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(({ data }) => call(`/${encodeURIComponent(data.id)}`, { method: "DELETE" }));

export const regenerateSample = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id }).parse(d))
  .handler(({ data }) => call(`/${encodeURIComponent(data.id)}/sample`, { method: "POST", body: "{}" }));

/** Fetch a protected sample server-side and return it as a data URL, so the key never reaches the browser. */
export const fetchSample = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ url: z.string().url() }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env["OMNIDIM_API_KEY"];
    const u = new URL(data.url);
    const isOmni = u.hostname === "omnidim.io" || u.hostname.endsWith(".omnidim.io");
    if (u.protocol !== "https:" || !isOmni || !key) return { ok: false, dataUrl: "" };
    try {
      const res = await fetch(u, { headers: { Authorization: `Bearer ${key}` } });
      if (!res.ok) return { ok: false, dataUrl: "" };
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.length > 10 * 1024 * 1024) return { ok: false, dataUrl: "" };
      let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const type = res.headers.get("content-type") ?? "audio/mpeg";
      return { ok: true, dataUrl: `data:${type.startsWith("audio/") ? type : "audio/mpeg"};base64,${btoa(bin)}` };
    } catch { return { ok: false, dataUrl: "" }; }
  });
