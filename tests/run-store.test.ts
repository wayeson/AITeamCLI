import fs from "fs-extra";
import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";
import { createRun } from "../src/core/runs/manager.js";
import { loadRunState, saveRunState } from "../src/core/runs/store.js";

describe("run store", () => {
  test("marks stale running steps as interrupted on load", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Interrupted run", true);

    created.runState.status = "running";
    created.runState.currentStepId = "implement";
    created.runState.steps.implement.status = "running";
    created.runState.steps.implement.attempts.push({
      attempt: 1,
      status: "running",
      startedAt: new Date().toISOString(),
      promptPath: "prompts/implement.md",
      inputBundlePath: "inputs/implement.md",
      transcriptPath: "transcripts/implement.txt",
      stdoutPath: "logs/implement.stdout.log",
      stderrPath: "logs/implement.stderr.log",
      outputPath: "artifacts/implement.md",
      timedOut: false,
      killed: false,
      strategy: "stdin",
      shell: false,
      command: "codex",
      args: [],
      commandPreview: "codex [prompt via stdin]",
      changedFiles: [],
      approvalRequired: false
    });
    await saveRunState(created.runPaths, created.runState);

    const loaded = await loadRunState(bundle.paths, created.runState.runId);

    expect(loaded.state.status).toBe("interrupted");
    expect(loaded.state.steps.implement.status).toBe("failed");
    expect(loaded.state.steps.implement.attempts[0]?.status).toBe("failed");
    expect(loaded.state.steps.implement.lastError).toContain("interrupted");
  });

  test("throws a clear error for corrupt state json", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Corrupt state", true);

    await fs.writeFile(created.runPaths.statePath, "{not-json", "utf8");

    await expect(loadRunState(bundle.paths, created.runState.runId)).rejects.toThrow(
      /not valid JSON/i
    );
  });
});
