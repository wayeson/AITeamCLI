import fs from "fs-extra";
import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";
import { createRun } from "../src/core/runs/manager.js";

describe("run manager", () => {
  test("creates a run directory and initial state", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Ship the MVP", false);

    expect(await fs.pathExists(created.runPaths.runDir)).toBe(true);
    expect(await fs.pathExists(created.runPaths.runJsonPath)).toBe(true);
    expect(await fs.pathExists(created.runPaths.statePath)).toBe(true);
    expect(created.runState.workflowName).toBe("plan-implement-review");
  });
});
