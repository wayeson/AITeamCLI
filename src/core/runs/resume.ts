import type { WorkspaceBundle } from "../../types/config.js";
import type { LoadedWorkflow } from "../../types/workflow.js";
import { createRunLogger } from "../logging/logger.js";
import { loadRunState } from "./store.js";
import { runWorkflow } from "./workflow-runner.js";

function findResumeStepId(
  runStateStepOrder: string[],
  steps: Record<string, { status: string }>
): string | undefined {
  for (const stepId of runStateStepOrder) {
    const stepState = steps[stepId];
    if (
      !stepState ||
      stepState.status === "pending" ||
      stepState.status === "failed" ||
      stepState.status === "awaiting_approval"
    ) {
      return stepId;
    }
  }
  return undefined;
}

function findNextStepId(stepOrder: string[], currentStepId?: string): string | undefined {
  if (!currentStepId) {
    return undefined;
  }
  const currentIndex = stepOrder.indexOf(currentStepId);
  if (currentIndex === -1) {
    return undefined;
  }
  return stepOrder[currentIndex + 1];
}

export async function resumeRun(
  bundle: WorkspaceBundle,
  workflow: LoadedWorkflow,
  runId: string,
  approvePending = false,
  approvalNote?: string
) {
  const { runPaths, state } = await loadRunState(bundle.paths, runId);
  const logger = await createRunLogger(runPaths.logFilePath, bundle.config.logLevel);
  const resumeFromStepId =
    approvePending && state.status === "awaiting_approval"
      ? state.approval.scope === "before_step"
        ? state.currentStepId ?? findResumeStepId(state.stepOrder, state.steps)
        : findNextStepId(state.stepOrder, state.currentStepId) ??
          findResumeStepId(state.stepOrder, state.steps)
      : state.currentStepId && state.status !== "completed"
      ? state.currentStepId
      : findResumeStepId(state.stepOrder, state.steps);

  return runWorkflow(
    {
      bundle,
      workflow,
      runState: state,
      runPaths,
      logger
    },
    {
      resumeFromStepId,
      approvePending,
      approvalNote
    }
  );
}
