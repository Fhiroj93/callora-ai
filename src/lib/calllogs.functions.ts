import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { LOGS_URL } from "./calllogs";

const qSchema = z.record(z.string(), z.string().max(200));

export const fetchCallLogs = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => qSchema.parse(d))
  .handler(async ({ data }) => {
    const key = process.env["OMNIDIM_API_KEY"];
    if (!key) return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "OMNIDIM_API_KEY is not configured on the server." }) };
    try {
      const res = await fetch(`${LOGS_URL}?${new URLSearchParams(data).toString()}`, { headers: { Authorization: `Bearer ${key}` } });
      const text = await res.text();
      let body = text;
      try { JSON.parse(text); } catch { body = JSON.stringify({ raw: text.slice(0, 4000) }); }
      let apiError = false;
      try { const j = JSON.parse(body) as Record<string, unknown>; apiError = String(j["status"] ?? "").toLowerCase() === "error" || j["success"] === false; } catch { /* not JSON */ }
      return { ok: res.ok && !apiError, httpStatus: res.status, body };
    } catch (e) {
      console.error("OmniDimension logs failed", e instanceof Error ? e.message : e);
      return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "Could not reach OmniDimension." }) };
    }
  });
