import path from "node:path";
import type { RunState } from "../../types/run.js";
import type { WorkspaceBundle } from "../../types/config.js";
import { renderGitSummary } from "../git/context.js";
import { writeTextFile } from "../../utils/fs.js";
import { loadRunForDisplay, readTaskText } from "./status-service.js";

function renderAttemptSummary(state: RunState): string[] {
  return state.stepOrder.map((stepId) => {
    const step = state.steps[stepId];
    const lastAttempt = step.attempts.at(-1);
    return [
      `## ${step.id}`,
      "",
      `- role: ${step.role}`,
      `- status: ${step.status}`,
      `- result: ${step.latestParsedStatus ?? "(none)"}`,
      `- attempts: ${step.attempts.length}`,
      step.latestSummary ? `- summary: ${step.latestSummary}` : undefined,
      `- latest_output: ${step.latestOutputPath ?? "(none)"}`,
      lastAttempt ? `- strategy: ${lastAttempt.strategy}` : undefined,
      lastAttempt ? `- command: ${lastAttempt.commandPreview}` : undefined,
      lastAttempt ? `- duration_ms: ${lastAttempt.durationMs ?? 0}` : undefined,
      `- last_exit_code: ${lastAttempt?.exitCode ?? "(none)"}`,
      lastAttempt?.timedOut ? `- timed_out: true` : undefined,
      lastAttempt && lastAttempt.changedFiles.length > 0
        ? `- changed_files: ${lastAttempt.changedFiles.join(", ")}`
        : undefined,
      step.lastError ? `- last_error: ${step.lastError}` : undefined,
      ""
    ]
      .filter((line): line is string => Boolean(line))
      .join("\n");
  });
}

function renderRecommendation(state: RunState): string {
  if (state.status === "completed") {
    return "Proceed with human review of the artifacts and repository changes.";
  }

  if (state.status === "awaiting_approval") {
    return `Review the approval request for step "${state.approval.stepId ?? "(unknown)"}" before continuing the run.`;
  }

  if (state.status === "interrupted") {
    return "Resume the run to rerun the interrupted step, or inspect the stored logs before retrying.";
  }

  return "Inspect the failing step logs and artifacts before retrying the workflow.";
}

function renderNextActions(state: RunState): string[] {
  if (state.status === "completed") {
    return [
      "- Review the generated artifacts.",
      "- Inspect repository changes before committing or shipping."
    ];
  }

  if (state.status === "awaiting_approval") {
    const step = state.approval.stepId ?? "(step)";
    return [
      `- Inspect the approval artifact for "${step}".`,
      `- Run \`aiteam approve ${state.runId} ${step}\` or \`aiteam resume ${state.runId} --approve\` after review.`
    ];
  }

  return [
    "- Inspect the last step logs and transcript.",
    "- Retry the run after fixing the configuration or prompt issue."
  ];
}

export async function generateReport(
  bundle: WorkspaceBundle,
  runId?: string
): Promise<{ runId?: string; report?: string; reportPath?: string }> {
  const resolved = await loadRunForDisplay(bundle, runId);
  if (!resolved.runId || !resolved.state) {
    return {};
  }
  const state = resolved.state;

  const task = (await readTaskText(bundle, resolved.runId)) ?? "(task file missing)";
  const report = [
    "# AITeam CLI Run Report",
    "",
    `- run_id: ${state.runId}`,
    `- workflow: ${state.workflowName}`,
    `- status: ${state.status}`,
    `- created_at: ${state.createdAt}`,
    `- updated_at: ${state.updatedAt}`,
    "",
    "## Task",
    "",
    task,
    "",
    "## Git",
    "",
    "```text",
    renderGitSummary(state.metadata.git),
    "```",
    "",
    "## Role Assignments",
    "",
    ...state.stepOrder.map((stepId) => {
      const step = state.steps[stepId];
      return `- ${step.id}: ${step.role}`;
    }),
    "",
    state.approval.required
      ? [
          "## Approval",
          "",
          `- step: ${state.approval.stepId ?? "(unknown)"}`,
          `- reason: ${state.approval.reason ?? "manual approval required"}`,
          state.approval.note ? `- note: ${state.approval.note}` : undefined,
          ""
        ]
          .filter((line): line is string => Boolean(line))
          .join("\n")
      : undefined,
    ...renderAttemptSummary(state),
    "## Recommendation",
    "",
    renderRecommendation(state),
    "",
    "## Next Actions",
    "",
    ...renderNextActions(state)
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");

  const reportPath = path.join(bundle.paths.runsDir, resolved.runId, "report.md");
  await writeTextFile(reportPath, report);

  return {
    runId: resolved.runId,
    report,
    reportPath
  };
}
