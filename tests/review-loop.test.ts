import path from "node:path";
import fs from "fs-extra";
import { describe, expect, test } from "vitest";
import { createTempWorkspace, fixturePath } from "./helpers/temp-workspace.js";
import { loadWorkspaceBundle } from "../src/core/config/loader.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";
import { createRun } from "../src/core/runs/manager.js";
import { runWorkflow } from "../src/core/runs/workflow-runner.js";
import { writeYamlFile } from "../src/utils/yaml.js";

describe("review loop", () => {
  test("reruns the target step when the reviewer requests changes", async () => {
    const { bundle, projectRoot } = await createTempWorkspace();

    await writeYamlFile(bundle.paths.rolesPath, {
      roles: {
        planner: {
          prompt: "prompts/planner.md",
          adapter: {
            type: "shell",
            command: "node",
            args: [fixturePath("mock-success.mjs")],
            env: {},
            promptTransport: "stdin"
          },
          permissions: {
            readOnly: true,
            allowWrite: false,
            allowShell: true
          },
          env: {},
          timeoutMs: 10000,
          cwdStrategy: "project",
          allowedPaths: [],
          deniedPaths: [],
          maxRetries: 0
        },
        implementer: {
          prompt: "prompts/implementer.md",
          adapter: {
            type: "shell",
            command: "node",
            args: [fixturePath("mock-success.mjs")],
            env: {},
            promptTransport: "stdin"
          },
          permissions: {
            readOnly: false,
            allowWrite: true,
            allowShell: true
          },
          env: {},
          timeoutMs: 10000,
          cwdStrategy: "project",
          allowedPaths: [],
          deniedPaths: [],
          maxRetries: 0
        },
        reviewer: {
          prompt: "prompts/reviewer.md",
          adapter: {
            type: "shell",
            command: "node",
            args: [fixturePath("mock-review-cycle.mjs")],
            env: {},
            promptTransport: "stdin"
          },
          permissions: {
            readOnly: true,
            allowWrite: false,
            allowShell: true
          },
          env: {},
          timeoutMs: 10000,
          cwdStrategy: "project",
          allowedPaths: [],
          deniedPaths: [],
          maxRetries: 0
        },
        finalizer: {
          prompt: "prompts/finalizer.md",
          adapter: {
            type: "shell",
            command: "node",
            args: [fixturePath("mock-success.mjs")],
            env: {},
            promptTransport: "stdin"
          },
          permissions: {
            readOnly: true,
            allowWrite: false,
            allowShell: true
          },
          env: {},
          timeoutMs: 10000,
          cwdStrategy: "project",
          allowedPaths: [],
          deniedPaths: [],
          maxRetries: 0
        }
      }
    });

    const reloadedBundle = await loadWorkspaceBundle(projectRoot);
    const workflow = await loadWorkflowByName(reloadedBundle.paths, "plan-implement-review");
    const created = await createRun(reloadedBundle, workflow, "Review loop test", false);
    const state = await runWorkflow({
      bundle: reloadedBundle,
      workflow,
      runState: created.runState,
      runPaths: created.runPaths,
      logger: created.logger
    });

    expect(state.status).toBe("completed");
    expect(state.steps.implement.attempts).toHaveLength(2);
    expect(state.steps.review.attempts).toHaveLength(2);
    expect(await fs.pathExists(path.join(projectRoot, ".aiteam", "review-cycle.txt"))).toBe(true);
  });
});
