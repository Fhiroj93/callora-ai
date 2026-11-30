import { describe, it, expect } from "vitest";
import { buildAgentBody, emptyAgent, exampleAgent, validateAgent } from "./agents";

describe("agent builder", () => {
  it("builds the basic request and omits unconfigured sections", () => {
    const f = { ...exampleAgent(), welcome_message: "Hello! How can I help you today?", vars: [] };
    expect(buildAgentBody(f)).toEqual({
      name: "Customer Support Agent", welcome_message: "Hello! How can I help you today?",
      context_breakdown: [{ title: "Purpose", body: "This agent helps customers with product inquiries and support issues.", is_enabled: true }],
      call_type: "Incoming", timezone: "Asia/Kolkata",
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
