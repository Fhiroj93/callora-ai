import { describe, it, expect } from "vitest";
import { buildCampaignBody, emptyCampaign, exampleCampaign, matches, parseContacts, validateCampaign, zonedToUtc } from "./campaigns";

describe("bulk campaigns", () => {
  it("builds the minimum body", () => {
    const f = { ...emptyCampaign(), name: "X", phone_number_id: "177", contacts: [{ phone_number: "+15551234567", customer_name: "John Doe" }] };
    expect(buildCampaignBody(f)).toEqual({ name: "X", phone_number_id: "177", contact_list: [{ phone_number: "+15551234567", customer_name: "John Doe" }], concurrent_call_limit: 1 });
  });
  it("requires name and phone number id", () => {
    const e = validateCampaign(emptyCampaign());
    expect(e["name"] && e["phone_number_id"]).toBeTruthy();
  });
  it("rejects malformed contact phone", () => {
    const f = { ...exampleCampaign(), contacts: [{ phone_number: "555" }] };
    expect(validateCampaign(f)["contacts"]).toBeDefined();
  });
  it("all conditions must pass", () => {
    const c = { phone_number: "+1", plan: "pro", seats: "12" };
    expect(matches(c, [{ column: "plan", operator: "equals", value: "pro" }, { column: "seats", operator: "greater_than", value: "10" }])).toBe(true);
    expect(matches(c, [{ column: "plan", operator: "equals", value: "pro" }, { column: "seats", operator: "less_than", value: "10" }])).toBe(false);
  });
  it("rejects duplicate rotation numbers", () => {
    const f = { ...exampleCampaign(), rotationOn: true, rotation: [{ phone_number_id: "177", sequence: "1" }, { phone_number_id: "177", sequence: "2" }] };
    expect(validateCampaign(f)["rotation"]).toBeDefined();
  });
  it("retry limit must be 1-10 and disabled retry is omitted", () => {
    expect(validateCampaign({ ...exampleCampaign(), retryOn: true, retry_limit: "0" })["retry_limit"]).toBeDefined();
    expect(validateCampaign({ ...exampleCampaign(), retryOn: true, retry_limit: "11" })["retry_limit"]).toBeDefined();
    expect(buildCampaignBody(exampleCampaign())["retry_config"]).toBeUndefined();
  });
  it("unanswered max seconds limited to 1-120", () => {
    const f = { ...exampleCampaign(), retryOn: true, unanswered_mode: "no_reply_or_short", retry_unanswered_max_seconds: "121" };
    expect(validateCampaign(f)["retry_unanswered_max_seconds"]).toBeDefined();
  });
  it("schedule must be in the future in the chosen timezone", () => {
    const now = new Date("2026-11-30T12:00:00Z");
    expect(zonedToUtc("2026-11-30T18:00", "Asia/Kolkata").toISOString()).toBe("2026-11-30T12:30:00.000Z");
    expect(validateCampaign({ ...exampleCampaign(), is_scheduled: true, scheduled_datetime: "2026-11-30T17:00", timezone: "Asia/Kolkata" }, now)["scheduled_datetime"]).toBeDefined();
  });
  it("dynamic campaign sends no contacts", () => {
    const b = buildCampaignBody({ ...exampleCampaign(), is_dynamic: true });
    expect(b["is_dynamic"]).toBe(true); expect(b["contact_list"]).toBeUndefined();
  });
  it("imports pasted CSV with header", () => {
    expect(parseContacts("phone_number,plan\n+15551234567,pro").contacts).toEqual([{ phone_number: "+15551234567", plan: "pro" }]);
  });
});
