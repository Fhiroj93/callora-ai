import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { AGENT_CREATE_URL } from "./agents";

export const createAgent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    body: z.object({ name: z.string().min(1).max(200), context_breakdown: z.array(z.object({ title: z.string().min(1), body: z.string().min(1) }).passthrough()).min(1) }).passthrough(),
    idempotencyKey: z.string().max(200).optional(),
  }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env["OMNIDIM_API_KEY"];
    if (!key) return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "OMNIDIM_API_KEY is not configured on the server." }) };
    try {
      const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
      if (data.idempotencyKey) headers["Idempotency-Key"] = data.idempotencyKey;
      const res = await fetch(AGENT_CREATE_URL, { method: "POST", headers, body: JSON.stringify(data.body) });
      const text = await res.text();
      let body = text || "{}";
      try { JSON.parse(body); } catch { body = JSON.stringify({ raw: text.slice(0, 4000) }); }
      let apiError = false;
      try { const j = JSON.parse(body) as Record<string, unknown>; apiError = String(j["status"] ?? "").toLowerCase() === "error" || j["success"] === false; } catch { /* not JSON */ }
      return { ok: res.ok && !apiError, httpStatus: res.status, body };
    } catch (e) {
      console.error("OmniDimension agent create failed", e instanceof Error ? e.message : e);
      return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "Could not reach OmniDimension. You can retry with the same idempotency key." }) };
    }
  });

/** Providers available to the organization (LLM, STT, TTS). */
export const listProviders = createServerFn({ method: "POST" }).handler(async () => {
  const key = process.env["OMNIDIM_API_KEY"];
  if (!key) return { ok: false, llms: "{}", stt: "{}", tts: "{}" };
  const get = async (p: string) => {
    try { const r = await fetch(`https://omnidim.io/api/v1/providers/${p}`, { headers: { Authorization: `Bearer ${key}` } }); return r.ok ? await r.text() : "{}"; }
    catch { return "{}"; }
  };
  const [llms, stt, tts] = await Promise.all([get("llms"), get("stt"), get("tts")]);
  return { ok: true, llms, stt, tts };
});
