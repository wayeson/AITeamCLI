import type { WorkflowDefinition } from "./workflow.js";
import type { AdapterExecutionStrategy } from "./results.js";
import type { GitContext } from "./git.js";

export type RunStatus =
  | "pending"
  | "running"
  | "awaiting_approval"
  | "interrupted"
  | "completed"
  | "failed";

export type StepAttemptStatus =
  | "running"
  | "completed"
  | "failed"
  | "skipped"
  | "needs_changes";

export type StepOutcomeLabel = "completed" | "pass" | "needs_changes" | "warning" | "fail";

export interface RunApprovalState {
  required: boolean;
  approved: boolean;
  stepId?: string;
  reason?: string;
  scope?: "before_step" | "after_step";
  note?: string;
  artifactPath?: string;
  requestedAt?: string;
  approvedAt?: string;
}

export interface StepAttemptState {
  attempt: number;
  status: StepAttemptStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  promptPath: string;
  inputBundlePath: string;
  transcriptPath: string;
  stdoutPath: string;
  stderrPath: string;
  outputPath: string;
  timedOut: boolean;
  killed: boolean;
  strategy: AdapterExecutionStrategy;
  shell: boolean;
  command: string;
  args: string[];
  commandPreview: string;
  parsedStatus?: StepOutcomeLabel;
  summary?: string;
  changedFiles: string[];
  approvalRequired: boolean;
  exitCode?: number;
  error?: string;
}

export interface StepRunState {
  id: string;
  role: string;
  name: string;
  status: "pending" | "running" | "completed" | "failed" | "skipped" | "needs_changes" | "awaiting_approval";
  retriesUsed: number;
  loopCount: number;
  latestOutputPath?: string;
  latestSummary?: string;
  latestParsedStatus?: StepOutcomeLabel;
  attempts: StepAttemptState[];
  lastError?: string;
}

export interface RunState {
  version: number;
  runId: string;
  workflowName: string;
  workflowFile: string;
  createdAt: string;
  updatedAt: string;
  status: RunStatus;
  projectRoot: string;
  dryRun: boolean;
  taskFile: string;
  currentStepId?: string;
  currentStepIndex?: number;
  lastCompletedStepId?: string;
  approval: RunApprovalState;
  stepOrder: string[];
  steps: Record<string, StepRunState>;
  loopCounts: Record<string, number>;
  pendingFeedbackByStep: Record<string, string>;
  metadata: {
    workflow: WorkflowDefinition;
    git?: GitContext;
  };
}

export interface WorkspaceState {
  version: number;
  workspaceInitializedAt: string;
  lastRunId?: string;
}
