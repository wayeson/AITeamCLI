import { z } from "zod";
import { WorkflowSchema } from "../workflows/schema.js";

const StepAttemptStatusSchema = z.enum(["running", "completed", "failed", "skipped", "needs_changes"]);
const StepRunStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
  "needs_changes",
  "awaiting_approval"
]);

const GitContextSchema = z.object({
  isRepo: z.boolean(),
  branch: z.string().optional(),
  head: z.string().optional(),
  latestCommit: z.string().optional(),
  dirty: z.boolean(),
  changedFiles: z.array(z.string()),
  stagedFileCount: z.number().int().min(0),
  unstagedFileCount: z.number().int().min(0),
  diffStat: z.string().optional(),
  stagedDiffStat: z.string().optional()
});

export const StepAttemptStateSchema = z.object({
  attempt: z.number().int().min(1),
  status: StepAttemptStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string().optional(),
  durationMs: z.number().int().min(0).optional(),
  promptPath: z.string().min(1),
  inputBundlePath: z.string().min(1),
  transcriptPath: z.string().min(1),
  stdoutPath: z.string().min(1),
  stderrPath: z.string().min(1),
  outputPath: z.string().min(1),
  timedOut: z.boolean(),
  killed: z.boolean(),
  strategy: z.enum(["stdin", "args", "file", "command_template"]),
  shell: z.boolean(),
  command: z.string().min(1),
  args: z.array(z.string()),
  commandPreview: z.string().min(1),
  parsedStatus: z.enum(["completed", "pass", "needs_changes", "warning", "fail"]).optional(),
  summary: z.string().optional(),
  changedFiles: z.array(z.string()),
  approvalRequired: z.boolean(),
  exitCode: z.number().int().optional(),
  error: z.string().optional()
});

export const StepRunStateSchema = z.object({
  id: z.string().min(1),
  role: z.string().min(1),
  name: z.string().min(1),
  status: StepRunStatusSchema,
  retriesUsed: z.number().int().min(0),
  loopCount: z.number().int().min(0),
  latestOutputPath: z.string().optional(),
  latestSummary: z.string().optional(),
  latestParsedStatus: z.enum(["completed", "pass", "needs_changes", "warning", "fail"]).optional(),
  attempts: z.array(StepAttemptStateSchema),
  lastError: z.string().optional()
});

export const RunApprovalStateSchema = z.object({
  required: z.boolean(),
  approved: z.boolean(),
  stepId: z.string().optional(),
  reason: z.string().optional(),
  scope: z.enum(["before_step", "after_step"]).optional(),
  note: z.string().optional(),
  artifactPath: z.string().optional(),
  requestedAt: z.string().optional(),
  approvedAt: z.string().optional()
});

export const RunStateSchema = z.object({
  version: z.number().int().min(1),
  runId: z.string().min(1),
  workflowName: z.string().min(1),
  workflowFile: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  status: z.enum(["pending", "running", "awaiting_approval", "interrupted", "completed", "failed"]),
  projectRoot: z.string().min(1),
  dryRun: z.boolean(),
  taskFile: z.string().min(1),
  currentStepId: z.string().optional(),
  currentStepIndex: z.number().int().min(0).optional(),
  lastCompletedStepId: z.string().optional(),
  approval: RunApprovalStateSchema,
  stepOrder: z.array(z.string().min(1)),
  steps: z.record(StepRunStateSchema),
  loopCounts: z.record(z.number().int().min(0)),
  pendingFeedbackByStep: z.record(z.string()),
  metadata: z.object({
    workflow: WorkflowSchema,
    git: GitContextSchema.optional()
  })
});

export const WorkspaceStateSchema = z.object({
  version: z.number().int().min(1),
  workspaceInitializedAt: z.string(),
  lastRunId: z.string().optional()
});
