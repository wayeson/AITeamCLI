import type { RunState, StepRunState } from "../../types/run.js";
import type { GitContext } from "../../types/git.js";
import type { WorkflowDefinition, WorkflowStepDefinition } from "../../types/workflow.js";

function createStepState(step: WorkflowStepDefinition): StepRunState {
  return {
    id: step.id,
    role: step.role,
    name: step.name ?? step.id,
    status: "pending",
    retriesUsed: 0,
    loopCount: 0,
    attempts: []
  };
}

export function createInitialRunState(options: {
  runId: string;
  workflowFile: string;
  workflow: WorkflowDefinition;
  projectRoot: string;
  dryRun: boolean;
  taskFile: string;
  git?: GitContext;
}): RunState {
  const steps = Object.fromEntries(
    options.workflow.steps.map((step) => [step.id, createStepState(step)])
  );

  return {
    version: 1,
    runId: options.runId,
    workflowName: options.workflow.name,
    workflowFile: options.workflowFile,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    projectRoot: options.projectRoot,
    dryRun: options.dryRun,
    taskFile: options.taskFile,
    currentStepIndex: undefined,
    approval: {
      required: false,
      approved: false
    },
    stepOrder: options.workflow.steps.map((step) => step.id),
    steps,
    loopCounts: {},
    pendingFeedbackByStep: {},
    metadata: {
      workflow: options.workflow,
      git: options.git
    }
  };
}
