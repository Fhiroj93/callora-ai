import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const DISPATCH_URL = "https://omnidim.io/api/v1/calls/dispatch";

const bodySchema = z.object({
  agent_id: z.number().int().positive(),
  to_number: z.string().regex(/^\+[1-9]\d{6,14}$/),
}).passthrough();

export const dispatchCall = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => bodySchema.parse(d))
  .handler(async ({ data }) => {
    const key = process.env["OMNIDIM_API_KEY"];
    if (!key) return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "OMNIDIM_API_KEY is not configured on the server." }) };
    try {
      const res = await fetch(DISPATCH_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const text = await res.text();
      let body = text;
      try { JSON.parse(text); } catch { body = JSON.stringify({ raw: text.slice(0, 4000) }); }
      let apiError = false;
      try { const j = JSON.parse(body) as Record<string, unknown>; apiError = String(j["status"] ?? "").toLowerCase() === "error" || j["success"] === false; } catch { /* not JSON */ }
      return { ok: res.ok && !apiError, httpStatus: res.status, body };
    } catch (e) {
      console.error("OmniDimension dispatch failed", e instanceof Error ? e.message : e);
      return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "Could not reach OmniDimension." }) };
    }
  });

export const keyStatus = createServerFn({ method: "GET" }).handler(async () => ({
  configured: Boolean(process.env["OMNIDIM_API_KEY"]),
}));
