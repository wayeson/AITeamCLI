import fs from "fs-extra";
import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";
import { createRun } from "../src/core/runs/manager.js";
import { runWorkflow } from "../src/core/runs/workflow-runner.js";

describe("dry run", () => {
  test("creates dry-run artifacts without spawning external CLIs", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Plan only", true);

    const state = await runWorkflow({
      bundle,
      workflow,
      runState: created.runState,
      runPaths: created.runPaths,
      logger: created.logger
    });

    expect(state.status).toBe("completed");
    expect(await fs.pathExists(created.runPaths.runJsonPath)).toBe(true);
    expect(await fs.pathExists(created.runPaths.statePath)).toBe(true);
    expect(await fs.pathExists(`${created.runPaths.artifactsDir}/plan.md`)).toBe(true);
  });
});
