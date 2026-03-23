import fs from "fs-extra";
import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";
import { createRun } from "../src/core/runs/manager.js";
import { saveRunState } from "../src/core/runs/store.js";
import { generateReport } from "../src/core/reporting/report-service.js";

describe("report service", () => {
  test("includes git metadata and approval details in markdown reports", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");
    const created = await createRun(bundle, workflow, "Generate a report", true);

    created.runState.status = "awaiting_approval";
    created.runState.currentStepId = "implement";
    created.runState.metadata.git = {
      isRepo: true,
      branch: "feature/hardening",
      head: "abc1234",
      dirty: true,
      changedFiles: ["src/index.ts"],
      stagedFileCount: 1,
      unstagedFileCount: 0,
      latestCommit: "abc1234 tighten reporting"
    };
    created.runState.approval = {
      required: true,
      approved: false,
      stepId: "implement",
      reason: "Dependency changes detected",
      scope: "after_step",
      note: "Human review pending"
    };
    await saveRunState(created.runPaths, created.runState);

    const result = await generateReport(bundle, created.runState.runId);
    const report = await fs.readFile(result.reportPath as string, "utf8");

    expect(report).toContain("feature/hardening");
    expect(report).toContain("Dependency changes detected");
    expect(report).toContain("Human review pending");
    expect(report).toContain("## Recommendation");
  });
});
