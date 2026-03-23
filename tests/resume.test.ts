import path from "node:path";
import fs from "fs-extra";
import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";
import { createRun } from "../src/core/runs/manager.js";
import { saveRunState } from "../src/core/runs/store.js";
import { resumeRun } from "../src/core/runs/resume.js";

describe("resume flow", () => {
  test("resumes from the step after approval when approvePending is set", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Resume approval test", true);

    created.runState.status = "awaiting_approval";
    created.runState.currentStepId = "plan";
    created.runState.steps.plan.status = "completed";
    created.runState.steps.plan.latestOutputPath = "artifacts/plan.md";
    await fs.ensureDir(path.dirname(path.join(created.runPaths.runDir, "artifacts", "plan.md")));
    await fs.writeFile(path.join(created.runPaths.runDir, "artifacts", "plan.md"), "# Plan\n", "utf8");
    created.runState.approval = {
      required: true,
      approved: false,
      stepId: "plan",
      reason: "manual approval",
      scope: "after_step"
    };
    await saveRunState(created.runPaths, created.runState);

    const resumed = await resumeRun(bundle, workflow, created.runState.runId, true);
    expect(resumed.steps.plan.attempts).toHaveLength(0);
    expect(resumed.steps.implement.attempts).toHaveLength(1);
  });

  test("persists approval notes when resuming a paused run", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Resume approval note test", true);

    created.runState.status = "awaiting_approval";
    created.runState.currentStepId = "implement";
    created.runState.approval = {
      required: true,
      approved: false,
      stepId: "implement",
      reason: "manual approval",
      scope: "before_step",
      artifactPath: path.join(created.runPaths.approvalsDir, "implement.json"),
      requestedAt: new Date().toISOString()
    };
    created.runState.steps.implement.status = "awaiting_approval";
    await fs.ensureDir(created.runPaths.approvalsDir);
    await fs.writeJson(created.runState.approval.artifactPath, {
      version: 1,
      runId: created.runState.runId,
      stepId: "implement",
      reason: "manual approval",
      scope: "before_step",
      requestedAt: created.runState.approval.requestedAt,
      approved: false
    });
    await saveRunState(created.runPaths, created.runState);

    const resumed = await resumeRun(
      bundle,
      workflow,
      created.runState.runId,
      true,
      "Reviewed dependency changes"
    );
    const approvalArtifact = await fs.readJson(created.runState.approval.artifactPath);

    expect(resumed.approval.note).toBe("Reviewed dependency changes");
    expect(approvalArtifact.note).toBe("Reviewed dependency changes");
    expect(approvalArtifact.approved).toBe(true);
  });
});
