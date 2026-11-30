import { describe, it, expect } from "vitest";
import { buildBody, validate, emptyForm, exampleForm } from "./dispatch";

describe("dispatch body", () => {
  it("omits empty optional fields", () => {
    const f = { ...emptyForm(), agent_id: "5", to_number: "+15551234567" };
    expect(buildBody(f)).toEqual({ agent_id: 5, to_number: "+15551234567" });
  });
  it("joins languages with pipes", () => {
    const f = { ...exampleForm(), languages: ["Hindi", "English"] };
    expect(buildBody(f)["__languages"]).toBe("Hindi|English");
  });
  it("requires + on to_number", () => {
    expect(validate({ ...emptyForm(), agent_id: "1", to_number: "15551234567" })["to_number"]).toBeDefined();
  });
  it("rejects invalid email recipients", () => {
    const f = exampleForm();
    f.email = { ...f.email, enabled: true, target: "nope" };
    expect(validate(f)["email"]).toBeDefined();
  });
  it("rejects invalid webhook url", () => {
    const f = exampleForm();
    f.webhook = { ...f.webhook, enabled: true, target: "not a url" };
    expect(validate(f)["webhook"]).toBeDefined();
  });
});
