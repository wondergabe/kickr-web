import { describe, expect, it } from "vitest";
import { describePasswordProblem, PASSWORD_RULES } from "./password";

describe("describePasswordProblem", () => {
  it("accepts a password meeting every rule", () => {
    expect(describePasswordProblem("Str0ng!pass")).toBeNull();
  });

  it("names a single missing requirement", () => {
    // Missing only a symbol.
    expect(describePasswordProblem("Str0ngpass")).toBe(
      "Your password needs a symbol.",
    );
  });

  it("names the length requirement when too short", () => {
    expect(describePasswordProblem("Aa1!")).toBe(
      "Your password needs at least 8 characters.",
    );
  });

  it("joins several missing requirements with commas and 'and'", () => {
    // "aaaaaaaa" — long enough, but no uppercase, number, or symbol.
    expect(describePasswordProblem("aaaaaaaa")).toBe(
      "Your password needs an uppercase letter, a number and a symbol.",
    );
  });

  it("each rule's test agrees with a compliant example", () => {
    for (const rule of PASSWORD_RULES) {
      expect(rule.test("Str0ng!pass")).toBe(true);
    }
  });
});
