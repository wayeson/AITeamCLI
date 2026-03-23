import { describe, expect, test } from "vitest";
import { renderTemplate } from "../src/core/prompts/renderer.js";

describe("prompt renderer", () => {
  test("renders injected variables", () => {
    const rendered = renderTemplate("Task: {{task}}", { task: "Ship MVP" });
    expect(rendered).toBe("Task: Ship MVP");
  });

  test("throws on missing variables", () => {
    expect(() => renderTemplate("Task: {{task}} {{missing}}", { task: "Ship MVP" })).toThrow(
      /missing variables/i
    );
  });
});
