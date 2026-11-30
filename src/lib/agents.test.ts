import { describe, it, expect } from "vitest";
import { buildAgentBody, emptyAgent, exampleAgent, validateAgent } from "./agents";

describe("agent builder", () => {
  it("call type must be exactly Incoming or Outgoing", () => {
    expect(validateAgent({ ...exampleAgent(), call_type: "incoming" })["call_type"]).toBeDefined();
  });
  it("preserves false booleans", () => {
    expect(buildAgentBody({ ...exampleAgent(), allow_interruptions: false })["is_interruption_allowed"]).toBe(false);
  });
  it("rejects models not offered to the organization", () => {
    const p = { llm: ["gemini-2.5-flash"], stt: [], tts: [] };
    expect(validateAgent({ ...exampleAgent(), modelOn: true, model: "gpt-9" }, p)["model"]).toBeDefined();
    expect(validateAgent({ ...exampleAgent(), modelOn: true, model: "gemini-2.5-flash" }, p)["model"]).toBeUndefined();
  });
  it("transfer uses API field names", () => {
    const b = buildAgentBody({ ...exampleAgent(), transferOn: true, transfers: [{ number: "+15551234567", type: "static", backup_numbers: "", condition: "asks for human", message: "Connecting" }] });
    expect(b["transfer"]).toEqual({ enabled: true, transfer_options: [{ number: "+15551234567", type: "static", transfer_condition: "asks for human", transfer_message: "Connecting" }] });
  });
  it("ringing uses initial_ringing_sound_enabled", () => {
    expect(buildAgentBody({ ...exampleAgent(), ringing: true })["initial_ringing_sound_enabled"]).toBe(true);
  });
  it("builds the basic request and omits unconfigured sections", () => {
    const f = { ...exampleAgent(), welcome_message: "Hello! How can I help you today?", vars: [] };
    expect(buildAgentBody(f)).toEqual({
      name: "Customer Support Agent", welcome_message: "Hello! How can I help you today?",
      context_breakdown: [{ title: "Purpose", body: "This agent helps customers with product inquiries and support issues.", is_enabled: true }],
      call_type: "Incoming", timezone: "Asia/Kolkata",
      is_welcome_message_dynamic: false, is_welcome_message_interruption: false, is_interruption_allowed: true,
    });
  });
  it("requires name and section title/body", () => {
    const e = validateAgent(emptyAgent());
    expect(e["name"]).toBeDefined(); expect(e["sections"]).toBeDefined();
  });
  it("voice needs provider and voice id together", () => {
    expect(validateAgent({ ...exampleAgent(), voiceOn: true, voice_provider: "cartesia" })["voice"]).toBeDefined();
  });
  it("temperature limited to 0-1", () => {
    expect(validateAgent({ ...exampleAgent(), modelOn: true, model: "x", temperature: "1.2" })["temperature"]).toBeDefined();
  });
  it("rejects unsupported languages", () => {
    expect(validateAgent({ ...exampleAgent(), languages: ["Klingon"] })["languages"]).toBeDefined();
    expect(validateAgent({ ...exampleAgent(), languages: ["Hindi"] })["languages"]).toBeUndefined();
  });
  it("disabled post-call actions are omitted", () => {
    expect(buildAgentBody(exampleAgent())["post_call_actions"]).toBeUndefined();
  });
  it("background track shape", () => {
    expect(buildAgentBody({ ...exampleAgent(), bgOn: true })["background_track"]).toEqual({ enabled: true, name: "office", volume: 0.2, tts_volume_reduction: 0.1 });
  });
  it("voicemail shape", () => {
    expect(buildAgentBody({ ...exampleAgent(), vmOn: true, vm_message: "Call back" })["voicemail"]).toEqual({ enabled: true, message: "Call back" });
  });
});
