import { describe, expect, test } from "vitest";
import { matchesAnyPattern } from "../src/core/policies/path-guard.js";

describe("path guard", () => {
  test("matches glob-like allow and deny patterns", () => {
    expect(matchesAnyPattern("src/index.ts", ["src/**"])).toBe(true);
    expect(matchesAnyPattern("README.md", ["src/**"])).toBe(false);
    expect(matchesAnyPattern("package.json", ["package.json"])).toBe(true);
  });
});
