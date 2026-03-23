import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkspaceBundle } from "../src/core/config/loader.js";

describe("config loader", () => {
  test("loads the initialized workspace bundle", async () => {
    const { projectRoot } = await createTempWorkspace();
    const bundle = await loadWorkspaceBundle(projectRoot);

    expect(bundle.config.defaultWorkflow).toBe("plan-implement-review");
    expect(bundle.config.safety.maxReviewLoops).toBe(2);
    expect(bundle.roles["planner"].prompt).toBe("prompts/planner.md");
    expect(bundle.roles["planner"].adapter.command).toBe("claude");
  });
});
