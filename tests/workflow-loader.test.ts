import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkflowByName } from "../src/core/workflows/loader.js";

describe("workflow loader", () => {
  test("loads a starter workflow definition", async () => {
    const { bundle } = await createTempWorkspace();
    const workflow = await loadWorkflowByName(bundle.paths, "plan-implement-review");

    expect(workflow.definition.steps).toHaveLength(4);
    expect(workflow.definition.steps[2]?.reviewLoop?.targetStep).toBe("implement");
  });
});
