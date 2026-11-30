import { describe, it, expect } from "vitest";
import { buildCloneBody, emptyClone, isBase64, validateClone, validateFile, voiceError } from "./voices";

const mp3 = { name: "a.mp3", size: 5000, type: "audio/mpeg" };
describe("voice cloning rules", () => {
  it("requires name, file and consent", () => {
    const e = validateClone(emptyClone(), null);
    expect(e["name"] && e["file"] && e["consent"]).toBeTruthy();
  });
  it("name max 100 chars", () => {
    expect(validateClone({ ...emptyClone(), name: "x".repeat(101), consent: true }, mp3)["name"]).toBeDefined();
    expect(validateClone({ ...emptyClone(), name: "x".repeat(100), consent: true }, mp3)).toEqual({});
  });
  it("size between 1 KB and 25 MB", () => {
    expect(validateFile({ ...mp3, size: 1023 })).toBeDefined();
    expect(validateFile({ ...mp3, size: 25 * 1024 * 1024 + 1 })).toBeDefined();
    expect(validateFile({ ...mp3, size: 25 * 1024 * 1024 })).toBeUndefined();
  });
  it("only mp3/wav/webm audio", () => {
    expect(validateFile({ name: "a.ogg", size: 5000, type: "audio/ogg" })).toBeDefined();
    expect(validateFile({ name: "a.png", size: 5000, type: "image/png" })).toBeDefined();
    expect(validateFile({ name: "a.wav", size: 5000, type: "audio/wav" })).toBeUndefined();
  });
  it("defaults language en and gender female", () => {
    const b = buildCloneBody({ ...emptyClone(), name: "Front desk", language: "" }, "QUJD", "s.mp3");
    expect(b).toEqual({ name: "Front desk", clip: "QUJD", filename: "s.mp3", language: "en", gender: "female", consent: true });
  });
  it("detects invalid base64", () => { expect(isBase64("QUJD")).toBe(true); expect(isBase64("not base64!")).toBe(false); });
  it("maps 409 and 429", () => {
    expect(voiceError(409, {})).toMatch(/idempotency/i);
    expect(voiceError(429, {})).toMatch(/5 clones per hour/);
  });
});
