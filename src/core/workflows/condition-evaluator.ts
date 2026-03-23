import type { RunState } from "../../types/run.js";
import type { WorkflowCondition } from "../../types/workflow.js";
import type { RunPaths } from "../runs/artifacts.js";

export async function evaluateCondition(
  condition: WorkflowCondition,
  runState: RunState,
  _runPaths: RunPaths
): Promise<boolean> {
  return runState.steps[condition.step]?.status === condition.status;
}
