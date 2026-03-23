import path from "node:path";
import { describe, expect, test } from "vitest";
import { loadWorkspaceBundle } from "../src/core/config/loader.js";
import { loadWorkflowFile } from "../src/core/workflows/loader.js";
import { validateWorkflowAgainstWorkspace } from "../src/core/workflows/validation.js";
import { writeYamlFile } from "../src/utils/yaml.js";
import { createTempWorkspace } from "./helpers/temp-workspace.js";

describe("workflow validation", () => {
  test("rejects workflow output paths that escape the run directory", async () => {
    const { bundle } = await createTempWorkspace();
    const workflowPath = path.join(bundle.paths.workflowsDir, "invalid-output.yaml");
    await writeYamlFile(workflowPath, {
      version: 1,
      name: "invalid-output",
      contextFiles: [],
      steps: [
        {
          id: "plan",
          role: "planner",
          output: "../escape.md"
        }
      ]
    });

    await expect(loadWorkflowFile(bundle.paths, "invalid-output.yaml")).rejects.toThrow(/invalid output path/i);
  });

  test("rejects forward step references in input.step", async () => {
    const { bundle } = await createTempWorkspace();
    const workflowPath = path.join(bundle.paths.workflowsDir, "invalid-order.yaml");
    await writeYamlFile(workflowPath, {
      version: 1,
      name: "invalid-order",
      contextFiles: [],
      steps: [
        {
          id: "implement",
          role: "implementer",
          mode: "sequential",
          input: [{ step: "review" }],
          output: "implement.md"
        },
        {
          id: "review",
          role: "reviewer",
          mode: "sequential",
          output: "review.md"
        }
      ]
    });

    await expect(loadWorkflowFile(bundle.paths, "invalid-order.yaml")).rejects.toThrow(/non-prior step/i);
  });

  test("rejects workflows that reference unknown roles", async () => {
    const { projectRoot, bundle } = await createTempWorkspace();
    const workflowPath = path.join(bundle.paths.workflowsDir, "unknown-role.yaml");
    await writeYamlFile(workflowPath, {
      version: 1,
      name: "unknown-role",
      contextFiles: [],
      steps: [
        {
          id: "plan",
          role: "ghost",
          mode: "sequential",
          output: "plan.md"
        }
      ]
    });

    const reloadedBundle = await loadWorkspaceBundle(projectRoot);
    const workflow = await loadWorkflowFile(reloadedBundle.paths, "unknown-role.yaml");
    await expect(validateWorkflowAgainstWorkspace(reloadedBundle, workflow)).rejects.toThrow(
      /unknown role/i
    );
  });

  test("rejects write-capable roles in parallel mode", async () => {
    const { projectRoot, bundle } = await createTempWorkspace();
    const workflowPath = path.join(bundle.paths.workflowsDir, "parallel-write.yaml");
    await writeYamlFile(workflowPath, {
      version: 1,
      name: "parallel-write",
      contextFiles: [],
      steps: [
        {
          id: "build-a",
          role: "implementer",
          mode: "parallel",
          parallelGroup: "build",
          output: "build-a.md"
        }
      ]
    });

    const reloadedBundle = await loadWorkspaceBundle(projectRoot);
    const workflow = await loadWorkflowFile(reloadedBundle.paths, "parallel-write.yaml");
    await expect(validateWorkflowAgainstWorkspace(reloadedBundle, workflow)).rejects.toThrow(
      /parallel steps must be read-only/i
    );
  });

  test("rejects non-contiguous parallel groups", async () => {
    const { bundle } = await createTempWorkspace();
    const workflowPath = path.join(bundle.paths.workflowsDir, "parallel-gap.yaml");
    await writeYamlFile(workflowPath, {
      version: 1,
      name: "parallel-gap",
      contextFiles: [],
      steps: [
        {
          id: "review-a",
          role: "reviewer",
          mode: "parallel",
          parallelGroup: "reviews",
          output: "review-a.md"
        },
        {
          id: "finalize",
          role: "finalizer",
          mode: "sequential",
          output: "final.md"
        },
        {
          id: "review-b",
          role: "qa",
          mode: "parallel",
          parallelGroup: "reviews",
          output: "review-b.md"
        }
      ]
    });

    await expect(loadWorkflowFile(bundle.paths, "parallel-gap.yaml")).rejects.toThrow(
      /contiguous block/i
    );
  });

  test("rejects duplicate output artifact paths", async () => {
    const { bundle } = await createTempWorkspace();
    const workflowPath = path.join(bundle.paths.workflowsDir, "duplicate-output.yaml");
    await writeYamlFile(workflowPath, {
      version: 1,
      name: "duplicate-output",
      contextFiles: [],
      steps: [
        {
          id: "plan",
          role: "planner",
          mode: "sequential",
          output: "shared.md"
        },
        {
          id: "review",
          role: "reviewer",
          mode: "sequential",
          output: "shared.md"
        }
      ]
    });

    await expect(loadWorkflowFile(bundle.paths, "duplicate-output.yaml")).rejects.toThrow(
      /reuses output path/i
    );
  });
});
