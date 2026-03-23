import path from "node:path";
import type { Logger } from "pino";
import type { WorkspaceBundle } from "../../types/config.js";
import type { LoadedWorkflow, WorkflowStepDefinition } from "../../types/workflow.js";
import type { RunState, StepRunState } from "../../types/run.js";
import { writeJsonFile } from "../../utils/fs.js";
import { AITeamError } from "../../utils/errors.js";
import { evaluateCondition } from "../workflows/condition-evaluator.js";
import { parseReviewDecision, resolveMaxReviewLoops } from "../workflows/review-loop.js";
import type { RunPaths } from "./artifacts.js";
import { executeStep } from "./step-executor.js";
import { saveRunState } from "./store.js";

export interface RunnerContext {
  bundle: WorkspaceBundle;
  workflow: LoadedWorkflow;
  runState: RunState;
  runPaths: RunPaths;
  logger: Logger;
}

function findStepIndex(workflow: LoadedWorkflow, stepId: string): number {
  return workflow.definition.steps.findIndex((step) => step.id === stepId);
}

function nextExecutableIndex(
  workflow: LoadedWorkflow,
  runState: RunState,
  startIndex: number
): number | undefined {
  for (let index = startIndex; index < workflow.definition.steps.length; index += 1) {
    const step = workflow.definition.steps[index];
    const stepState = runState.steps[step.id];
    if (!stepState) {
      continue;
    }

    if (
      stepState.status === "pending" ||
      stepState.status === "failed" ||
      stepState.status === "awaiting_approval"
    ) {
      return index;
    }
  }

  return undefined;
}

function collectExecutionBatch(
  workflow: LoadedWorkflow,
  runState: RunState,
  startIndex: number
): WorkflowStepDefinition[] {
  const first = workflow.definition.steps[startIndex];
  if (!first || first.mode !== "parallel") {
    return first ? [first] : [];
  }

  const groupId = first.parallelGroup ?? first.id;
  const batch: WorkflowStepDefinition[] = [];
  for (let index = startIndex; index < workflow.definition.steps.length; index += 1) {
    const step = workflow.definition.steps[index];
    const stepState = runState.steps[step.id];
    if (
      step.mode !== "parallel" ||
      (step.parallelGroup ?? step.id) !== groupId ||
      !stepState
    ) {
      break;
    }

    if (
      stepState.status === "pending" ||
      stepState.status === "failed" ||
      stepState.status === "awaiting_approval"
    ) {
      batch.push(step);
    }
  }

  return batch;
}

function resetStepsForLoop(
  context: RunnerContext,
  targetIndex: number,
  reviewIndex: number
): void {
  for (let index = targetIndex; index <= reviewIndex; index += 1) {
    const step = context.workflow.definition.steps[index];
    const stepState = context.runState.steps[step.id];
    stepState.status = "pending";
    stepState.lastError = undefined;
  }
}

function inferStatusFromOutput(output: string): StepRunState["status"] {
  if (
    /AI_TEAM_DECISION:\s*NEEDS_CHANGES/i.test(output) ||
    /^NEEDS_CHANGES$/im.test(output) ||
    /Decision:\s*NEEDS_CHANGES/i.test(output)
  ) {
    return "needs_changes";
  }

  return "completed";
}

async function maybeSkipStep(
  context: RunnerContext,
  step: WorkflowStepDefinition
): Promise<boolean> {
  if (!step.when) {
    return false;
  }

  const shouldRun = await evaluateCondition(step.when, context.runState, context.runPaths);
  if (shouldRun) {
    return false;
  }

  const stepState = context.runState.steps[step.id];
  stepState.status = "skipped";
  context.runState.lastCompletedStepId = step.id;
  await saveRunState(context.runPaths, context.runState);
  context.logger.info({ stepId: step.id }, "step skipped by condition");
  return true;
}

async function markAwaitingApproval(
  context: RunnerContext,
  stepId: string,
  reason: string,
  scope: "before_step" | "after_step"
): Promise<void> {
  const requestedAt = new Date().toISOString();
  const stepIndex = findStepIndex(context.workflow, stepId);
  const stepState = context.runState.steps[stepId];
  const approvalArtifactPath = path.join(context.runPaths.approvalsDir, `${stepId}.json`);

  context.runState.status = "awaiting_approval";
  context.runState.currentStepId = stepId;
  context.runState.currentStepIndex = stepIndex === -1 ? undefined : stepIndex;
  context.runState.approval = {
    required: true,
    approved: false,
    stepId,
    reason,
    scope,
    artifactPath: approvalArtifactPath,
    requestedAt
  };
  stepState.status = "awaiting_approval";

  await writeJsonFile(approvalArtifactPath, {
    version: 1,
    runId: context.runState.runId,
    stepId,
    reason,
    scope,
    requestedAt,
    approved: false
  });
  await saveRunState(context.runPaths, context.runState);
}

function maxRetriesForStep(context: RunnerContext, step: WorkflowStepDefinition): number {
  return Math.max(step.retries, context.bundle.roles[step.role]?.maxRetries ?? 0);
}

function stepStartIndex(workflow: LoadedWorkflow, steps: WorkflowStepDefinition[]): number {
  if (steps.length === 0) {
    return 0;
  }
  return findStepIndex(workflow, steps[0].id);
}

export async function runWorkflow(context: RunnerContext, options?: {
  resumeFromStepId?: string;
  approvePending?: boolean;
  approvalNote?: string;
}): Promise<RunState> {
  let approvedPreStepId: string | undefined;
  let approvedAfterStepId: string | undefined;

  if (context.runState.status === "awaiting_approval") {
    if (!options?.approvePending) {
      throw new AITeamError(
        "approval_required",
        `Run ${context.runState.runId} is awaiting approval for step "${context.runState.approval.stepId}".`
      );
    }

    approvedPreStepId =
      context.runState.approval.scope === "before_step" ? context.runState.approval.stepId : undefined;
    approvedAfterStepId =
      context.runState.approval.scope === "after_step" ? context.runState.approval.stepId : undefined;

    context.runState.approval.approved = true;
    context.runState.approval.required = false;
    context.runState.approval.approvedAt = new Date().toISOString();
    context.runState.approval.note = options.approvalNote;
    context.runState.status = "running";

    if (context.runState.approval.artifactPath) {
      await writeJsonFile(context.runState.approval.artifactPath, {
        version: 1,
        runId: context.runState.runId,
        stepId: context.runState.approval.stepId,
        reason: context.runState.approval.reason,
        scope: context.runState.approval.scope,
        requestedAt: context.runState.approval.requestedAt,
        approved: true,
        approvedAt: context.runState.approval.approvedAt,
        note: options.approvalNote
      });
    }

    if (approvedAfterStepId) {
      const stepState = context.runState.steps[approvedAfterStepId];
      if (stepState?.status === "awaiting_approval") {
        stepState.status = "completed";
      }
    }
    if (approvedPreStepId) {
      const stepState = context.runState.steps[approvedPreStepId];
      if (stepState?.status === "awaiting_approval") {
        stepState.status = "pending";
      }
    }
  } else {
    context.runState.status = "running";
  }

  let stepIndex = options?.resumeFromStepId
    ? findStepIndex(context.workflow, options.resumeFromStepId)
    : nextExecutableIndex(context.workflow, context.runState, 0);

  if (stepIndex === -1) {
    throw new AITeamError(
      "resume_step_missing",
      `Step "${options?.resumeFromStepId}" does not exist in workflow ${context.workflow.definition.name}`
    );
  }

  while (stepIndex !== undefined) {
    const batch = collectExecutionBatch(context.workflow, context.runState, stepIndex);
    if (batch.length === 0) {
      stepIndex = nextExecutableIndex(context.workflow, context.runState, stepIndex + 1);
      continue;
    }

    const executable: WorkflowStepDefinition[] = [];
    for (const step of batch) {
      if (await maybeSkipStep(context, step)) {
        continue;
      }
      executable.push(step);
    }

    if (executable.length === 0) {
      stepIndex = nextExecutableIndex(
        context.workflow,
        context.runState,
        stepStartIndex(context.workflow, batch) + batch.length
      );
      continue;
    }

    for (const step of executable) {
      if (step.approvalRequired && step.id !== approvedPreStepId) {
        await markAwaitingApproval(
          context,
          step.id,
          `Approval required before step "${step.id}"`,
          "before_step"
        );
        return context.runState;
      }
    }
    approvedPreStepId = undefined;

    const batchStartIndex = stepStartIndex(context.workflow, executable);
    context.runState.currentStepId = executable[0].id;
    context.runState.currentStepIndex = batchStartIndex;
    for (const step of executable) {
      context.runState.steps[step.id].status = "running";
    }
    await saveRunState(context.runPaths, context.runState);

    const executions =
      executable.length === 1
        ? [
            await executeStep({
              bundle: context.bundle,
              workflow: context.workflow,
              runState: context.runState,
              runPaths: context.runPaths,
              step: executable[0],
              logger: context.logger,
              attempt: context.runState.steps[executable[0].id].attempts.length + 1,
              reviewFeedback: context.runState.pendingFeedbackByStep[executable[0].id]
            })
          ]
        : await Promise.all(
            executable.map((step) =>
              executeStep({
                bundle: context.bundle,
                workflow: context.workflow,
                runState: context.runState,
                runPaths: context.runPaths,
                step,
                logger: context.logger,
                attempt: context.runState.steps[step.id].attempts.length + 1,
                reviewFeedback: context.runState.pendingFeedbackByStep[step.id]
              })
            )
          );

    let nextIndexOverride: number | undefined;
    for (const [index, step] of executable.entries()) {
      const execution = executions[index];
      const stepState = context.runState.steps[step.id];
      const resolvedStepIndex = findStepIndex(context.workflow, step.id);

      stepState.attempts.push(execution.attemptState);
      stepState.latestOutputPath = execution.attemptState.outputPath;
      stepState.latestSummary = execution.attemptState.summary;
      stepState.latestParsedStatus = execution.attemptState.parsedStatus;

      if (execution.status === "failed") {
        stepState.status = "failed";
        stepState.retriesUsed += 1;
        stepState.lastError = execution.attemptState.error;
        await saveRunState(context.runPaths, context.runState);

        const maxRetries = maxRetriesForStep(context, step);
        if (executable.length === 1 && stepState.retriesUsed <= maxRetries) {
          stepState.status = "pending";
          context.logger.warn({ stepId: step.id, retriesUsed: stepState.retriesUsed }, "retrying step");
          await saveRunState(context.runPaths, context.runState);
          nextIndexOverride = resolvedStepIndex;
          break;
        }

        if (step.continueOnError) {
          context.logger.warn({ stepId: step.id }, "continuing after failed step");
          await saveRunState(context.runPaths, context.runState);
          continue;
        }

        context.runState.status = "failed";
        context.runState.currentStepId = step.id;
        context.runState.currentStepIndex = resolvedStepIndex === -1 ? undefined : resolvedStepIndex;
        await saveRunState(context.runPaths, context.runState);
        return context.runState;
      }

      delete context.runState.pendingFeedbackByStep[step.id];
      stepState.lastError = undefined;
      stepState.status =
        execution.attemptState.parsedStatus === "needs_changes"
          ? "needs_changes"
          : inferStatusFromOutput(execution.outputContent);
      context.runState.lastCompletedStepId = step.id;

      if (execution.policy.action === "deny") {
        stepState.status = "failed";
        stepState.lastError = execution.policy.reason;
        context.runState.status = "failed";
        await saveRunState(context.runPaths, context.runState);
        return context.runState;
      }

      if (execution.policy.action === "approval_required" && step.id !== approvedAfterStepId) {
        await markAwaitingApproval(
          context,
          step.id,
          execution.policy.reason ?? "Manual approval required for this step",
          "after_step"
        );
        return context.runState;
      }
      approvedAfterStepId = undefined;

      await saveRunState(context.runPaths, context.runState);

      if (step.reviewLoop) {
        const decision = parseReviewDecision(step.reviewLoop, execution.outputContent);
        if (decision === "NEEDS_CHANGES") {
          const currentLoops = context.runState.loopCounts[step.id] ?? 0;
          const maxLoops = resolveMaxReviewLoops(step.reviewLoop, context.bundle.policies);
          stepState.status = "needs_changes";
          await saveRunState(context.runPaths, context.runState);

          if (currentLoops >= maxLoops) {
            context.runState.status = "failed";
            stepState.status = "failed";
            stepState.lastError = `Review loop limit reached for step "${step.id}"`;
            await saveRunState(context.runPaths, context.runState);
            return context.runState;
          }

          context.runState.loopCounts[step.id] = currentLoops + 1;
          stepState.loopCount = context.runState.loopCounts[step.id];
          context.runState.pendingFeedbackByStep[step.reviewLoop.targetStep] = execution.outputContent;
          const targetIndex = findStepIndex(context.workflow, step.reviewLoop.targetStep);
          if (targetIndex === -1 || targetIndex >= resolvedStepIndex) {
            throw new AITeamError(
              "invalid_review_loop",
              `Review loop target "${step.reviewLoop.targetStep}" must point to an earlier step`
            );
          }

          resetStepsForLoop(context, targetIndex, resolvedStepIndex);
          context.runState.currentStepId = step.reviewLoop.targetStep;
          context.runState.currentStepIndex = targetIndex;
          await saveRunState(context.runPaths, context.runState);
          context.logger.info(
            {
              reviewStep: step.id,
              targetStep: step.reviewLoop.targetStep,
              loopCount: context.runState.loopCounts[step.id]
            },
            "review loop requested changes"
          );
          nextIndexOverride = targetIndex;
          break;
        }

        if (decision === "UNKNOWN") {
          context.logger.warn({ stepId: step.id }, "review output contained no explicit approval marker");
        }
      }
    }

    if (nextIndexOverride !== undefined) {
      stepIndex = nextIndexOverride;
      continue;
    }

    stepIndex = nextExecutableIndex(
      context.workflow,
      context.runState,
      batchStartIndex + batch.length
    );
  }

  context.runState.status = "completed";
  context.runState.currentStepId = undefined;
  context.runState.currentStepIndex = undefined;
  await saveRunState(context.runPaths, context.runState);
  return context.runState;
}
