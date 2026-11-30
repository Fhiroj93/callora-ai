import { describe, it, expect } from "vitest";
import { buildQuery, emptyFilters, validateFilters } from "./calllogs";

describe("call logs query", () => {
  it("sends only selected fields with defaults", () => {
    expect(buildQuery(emptyFilters(), 1, 30)).toEqual({ pageno: "1", pagesize: "30", include_details: "true" });
  });
  it("caps pagesize at 150", () => {
    expect(buildQuery(emptyFilters(), 1, 500)["pagesize"]).toBe("150");
  });
  it("summary mode drops pagination and other filters", () => {
    const f = { ...emptyFilters(), summary: true, agentid: "5", date_from: "2026-10-01", date_to: "2026-10-07", call_status: "busy" };
    expect(buildQuery(f, 3, 30)).toEqual({ agentid: "5", date_from: "2026-10-01", date_to: "2026-10-07", summary: "day" });
  });
  it("rejects date_to before date_from", () => {
    expect(validateFilters({ ...emptyFilters(), date_from: "2026-10-07", date_to: "2026-10-01" })["date_to"]).toBeDefined();
  });
  it("summary requires agent and dates", () => {
    const e = validateFilters({ ...emptyFilters(), summary: true });
    expect(e["agentid"] && e["date_from"] && e["date_to"]).toBeTruthy();
  });
  it("summary limits range to 31 days", () => {
    const base = { ...emptyFilters(), summary: true, agentid: "1", date_from: "2026-10-01" };
    expect(validateFilters({ ...base, date_to: "2026-10-31" })["date_to"]).toBeUndefined();
    expect(validateFilters({ ...base, date_to: "2026-11-01" })["date_to"]).toBeDefined();
  });
});
