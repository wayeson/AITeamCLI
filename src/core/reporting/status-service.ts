import path from "node:path";
import fs from "fs-extra";
import type { WorkspaceBundle } from "../../types/config.js";
import type { RunState, StepAttemptState, WorkspaceState } from "../../types/run.js";
import { loadWorkspaceState } from "../config/loader.js";
import { renderGitSummary } from "../git/context.js";
import { listRunIds, loadRunState } from "../runs/store.js";

function formatDuration(durationMs?: number): string {
  if (typeof durationMs !== "number") {
    return "(unknown)";
  }
  if (durationMs < 1000) {
    return `${durationMs}ms`;
  }
  return `${(durationMs / 1000).toFixed(1)}s`;
}

function findLastAttempt(state: RunState, stepId: string): StepAttemptState | undefined {
  return state.steps[stepId]?.attempts.at(-1);
}

function renderApprovalSummary(state: RunState): string[] {
  if (!state.approval.required) {
    return [];
  }

  return [
    "Approval:",
    `- step: ${state.approval.stepId ?? "(unknown)"}`,
    `- reason: ${state.approval.reason ?? "manual approval required"}`,
    state.approval.note ? `- note: ${state.approval.note}` : undefined
  ].filter((line): line is string => Boolean(line));
}

async function resolveRunId(bundle: WorkspaceBundle, runId?: string): Promise<string | undefined> {
  if (runId) {
    return runId;
  }

  const workspaceState = (await loadWorkspaceState(bundle.paths)) as WorkspaceState | undefined;
  if (workspaceState?.lastRunId) {
    return workspaceState.lastRunId;
  }

  const runIds = await listRunIds(bundle.paths);
  return runIds[0];
}

export async function loadRunForDisplay(
  bundle: WorkspaceBundle,
  runId?: string
): Promise<{ runId?: string; state?: RunState }> {
  const resolvedRunId = await resolveRunId(bundle, runId);
  if (!resolvedRunId) {
    return {};
  }

  const loaded = await loadRunState(bundle.paths, resolvedRunId);
  return {
    runId: resolvedRunId,
    state: loaded.state
  };
}

export async function listRunSummaries(
  bundle: WorkspaceBundle
): Promise<Array<{ runId: string; state: RunState }>> {
  const runIds = await listRunIds(bundle.paths);
  const summaries: Array<{ runId: string; state: RunState }> = [];

  for (const runId of runIds) {
    const loaded = await loadRunState(bundle.paths, runId);
    summaries.push({ runId, state: loaded.state });
  }

  return summaries;
}

export async function readTaskText(bundle: WorkspaceBundle, runId: string): Promise<string | undefined> {
  const taskPath = path.join(bundle.paths.runsDir, runId, "task.md");
  if (!(await fs.pathExists(taskPath))) {
    return undefined;
  }

  return (await fs.readFile(taskPath, "utf8")).trim();
}

export function renderStatus(state: RunState): string {
  const lines = [
    `Run: ${state.runId}`,
    `Workflow: ${state.workflowName}`,
    `Status: ${state.status}`,
    `Created: ${state.createdAt}`,
    `Updated: ${state.updatedAt}`,
    `Current step: ${state.currentStepId ?? "(none)"}`,
    `Git: ${state.metadata.git?.isRepo ? `${state.metadata.git.branch ?? "(detached)"} | dirty=${state.metadata.git.dirty}` : "unavailable"}`,
    ""
  ];

  lines.push("Steps:");
  for (const stepId of state.stepOrder) {
    const step = state.steps[stepId];
    const lastAttempt = findLastAttempt(state, stepId);
    lines.push(
      `- ${step.id}: ${step.status} | result=${step.latestParsedStatus ?? "(none)"} | attempts=${step.attempts.length} | retries=${step.retriesUsed} | duration=${formatDuration(lastAttempt?.durationMs)}`
    );
  }

  lines.push(...renderApprovalSummary(state));
  return lines.join("\n");
}

export function renderInspect(
  state: RunState,
  taskText?: string,
  options: { verbose?: boolean } = {}
): string {
  const sections = [
    `Run: ${state.runId}`,
    `Workflow: ${state.workflowName}`,
    `Status: ${state.status}`,
    `Created: ${state.createdAt}`,
    `Updated: ${state.updatedAt}`,
    `Current step: ${state.currentStepId ?? "(none)"}`,
    ""
  ];

  if (taskText) {
    sections.push("Task:");
    sections.push(taskText);
    sections.push("");
  }

  sections.push("Git:");
  sections.push(renderGitSummary(state.metadata.git));
  sections.push("");

  sections.push("Steps:");
  for (const stepId of state.stepOrder) {
    const step = state.steps[stepId];
    const lastAttempt = findLastAttempt(state, stepId);
    sections.push(`- ${step.id} (${step.role})`);
    sections.push(`  status: ${step.status}`);
    sections.push(`  result: ${step.latestParsedStatus ?? "(none)"}`);
    sections.push(`  attempts: ${step.attempts.length}`);
    sections.push(`  retries used: ${step.retriesUsed}`);
    sections.push(`  output: ${step.latestOutputPath ?? "(none)"}`);
    sections.push(`  duration: ${formatDuration(lastAttempt?.durationMs)}`);
    if (step.latestSummary) {
      sections.push(`  summary: ${step.latestSummary}`);
    }
    if (lastAttempt) {
      sections.push(`  strategy: ${lastAttempt.strategy}`);
      sections.push(`  command: ${lastAttempt.commandPreview}`);
      sections.push(`  timeout: ${lastAttempt.timedOut}`);
      sections.push(`  changed files: ${lastAttempt.changedFiles.length > 0 ? lastAttempt.changedFiles.join(", ") : "(none)"}`);
    }
    if (step.lastError) {
      sections.push(`  error: ${step.lastError}`);
    }

    if (options.verbose && lastAttempt) {
      sections.push(`  stdout log: ${lastAttempt.stdoutPath}`);
      sections.push(`  stderr log: ${lastAttempt.stderrPath}`);
      sections.push(`  transcript: ${lastAttempt.transcriptPath}`);
    }
  }

  const approval = renderApprovalSummary(state);
  if (approval.length > 0) {
    sections.push("");
    sections.push(...approval);
    if (state.approval.artifactPath) {
      sections.push(`Approval artifact: ${state.approval.artifactPath}`);
    }
  }

  return sections.join("\n");
}

export async function readLogFile(bundle: WorkspaceBundle, runId?: string): Promise<string | undefined> {
  const resolved = await loadRunForDisplay(bundle, runId);
  if (!resolved.runId) {
    return undefined;
  }

  const logFilePath = path.join(bundle.paths.runsDir, resolved.runId, "logs", "orchestrator.log");
  if (!(await fs.pathExists(logFilePath))) {
    return undefined;
  }

  return fs.readFile(logFilePath, "utf8");
}
