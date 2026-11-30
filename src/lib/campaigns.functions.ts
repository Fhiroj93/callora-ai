import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BULK_CREATE_URL } from "./campaigns";

const bodySchema = z.object({ name: z.string().min(1).max(200), phone_number_id: z.string().regex(/^\d+$/) }).passthrough();

export const createBulkCampaign = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => bodySchema.parse(d))
  .handler(async ({ data }) => {
    const key = process.env["OMNIDIM_API_KEY"];
    if (!key) return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "OMNIDIM_API_KEY is not configured on the server." }) };
    try {
      const res = await fetch(BULK_CREATE_URL, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const text = await res.text();
      let body = text;
      try { JSON.parse(text); } catch { body = JSON.stringify({ raw: text.slice(0, 4000) }); }
      let apiError = false;
      try { const j = JSON.parse(body) as Record<string, unknown>; apiError = String(j["status"] ?? "").toLowerCase() === "error" || j["success"] === false; } catch { /* not JSON */ }
      return { ok: res.ok && !apiError, httpStatus: res.status, body };
    } catch (e) {
      console.error("OmniDimension bulk create failed", e instanceof Error ? e.message : e);
      return { ok: false, httpStatus: 0, body: JSON.stringify({ error: "Could not reach OmniDimension." }) };
    }
  });
