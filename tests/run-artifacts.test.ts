import { describe, expect, test } from "vitest";
import { resolveRunRelativePath } from "../src/core/runs/artifacts.js";

describe("run artifact paths", () => {
  test("rejects output paths that escape the run directory", () => {
    expect(() =>
      resolveRunRelativePath(
        {
          runDir: "/tmp/run",
          runJsonPath: "/tmp/run/run.json",
          statePath: "/tmp/run/state.json",
          taskPath: "/tmp/run/task.md",
          reportPath: "/tmp/run/report.md",
          approvalsDir: "/tmp/run/approvals",
          inputsDir: "/tmp/run/inputs",
          promptsDir: "/tmp/run/prompts",
          transcriptsDir: "/tmp/run/transcripts",
          logsDir: "/tmp/run/logs",
          artifactsDir: "/tmp/run/artifacts",
          logFilePath: "/tmp/run/logs/orchestrator.log"
        },
        "../escape.md"
      )
    ).toThrow(/escapes the run directory/i);
  });
});
