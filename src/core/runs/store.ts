import fs from "fs-extra";
import path from "node:path";
import type { WorkspacePaths } from "../../types/config.js";
import type { RunState } from "../../types/run.js";
import { AITeamError } from "../../utils/errors.js";
import { readTextIfExists, writeJsonFile } from "../../utils/fs.js";
import type { RunPaths } from "./artifacts.js";
import { resolveRunPaths } from "./artifacts.js";
import { RunStateSchema } from "./schema.js";

function createRunManifest(runPaths: RunPaths, state: RunState) {
  return {
    version: 1,
    runId: state.runId,
    workflowName: state.workflowName,
    workflowFile: state.workflowFile,
    status: state.status,
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
    dryRun: state.dryRun,
    taskFile: path.relative(runPaths.runDir, state.taskFile),
    currentStepId: state.currentStepId,
    currentStepIndex: state.currentStepIndex,
    lastCompletedStepId: state.lastCompletedStepId,
    git: state.metadata.git
      ? {
          branch: state.metadata.git.branch,
          head: state.metadata.git.head,
          dirty: state.metadata.git.dirty
        }
      : undefined
  };
}

export async function saveRunState(runPaths: RunPaths, state: RunState): Promise<void> {
  state.updatedAt = new Date().toISOString();
  await writeJsonFile(runPaths.statePath, state);
  await writeJsonFile(runPaths.runJsonPath, createRunManifest(runPaths, state));
}

function recoverInterruptedState(state: RunState): RunState {
  const runningStepId =
    state.currentStepId ??
    Object.values(state.steps).find((step) => step.status === "running")?.id;
  if (!runningStepId) {
    return state;
  }

  const recovered = structuredClone(state);
  const step = recovered.steps[runningStepId];
  if (!step) {
    recovered.status = "interrupted";
    return recovered;
  }

  const now = new Date().toISOString();
  recovered.status = "interrupted";
  step.status = "failed";
  step.lastError = step.lastError ?? "Execution was interrupted before the step finished. Resume reruns this step.";

  const lastAttempt = step.attempts.at(-1);
  if (lastAttempt && lastAttempt.status === "running") {
    lastAttempt.status = "failed";
    lastAttempt.finishedAt = lastAttempt.finishedAt ?? now;
    lastAttempt.error = lastAttempt.error ?? "Execution was interrupted before the step finished.";
  }

  return recovered;
}

export async function loadRunState(paths: WorkspacePaths, runId: string): Promise<{
  runPaths: RunPaths;
  state: RunState;
}> {
  const runPaths = resolveRunPaths(paths, runId);
  const raw = await readTextIfExists(runPaths.statePath);
  if (!raw) {
    throw new AITeamError("run_not_found", `Run "${runId}" does not exist at ${runPaths.runDir}`);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (error) {
    throw new AITeamError(
      "run_state_corrupt",
      `Run state at ${runPaths.statePath} is not valid JSON: ${(error as Error).message}. Restore the file or remove the run directory if it is unrecoverable.`
    );
  }

  const parsedState = RunStateSchema.safeParse(parsedJson);
  if (!parsedState.success) {
    throw new AITeamError(
      "run_state_invalid",
      `Run state at ${runPaths.statePath} is invalid: ${parsedState.error.issues
        .map((issue) => `${issue.path.join(".") || "<root>"} ${issue.message}`)
        .join("; ")}`
    );
  }

  let state = parsedState.data as RunState;
  if (
    state.status === "running" ||
    Object.values(state.steps).some((step) => step.status === "running")
  ) {
    state = recoverInterruptedState(state);
    await saveRunState(runPaths, state);
  }

  return { runPaths, state };
}

export async function listRunIds(paths: WorkspacePaths): Promise<string[]> {
  const exists = await fs.pathExists(paths.runsDir);
  if (!exists) {
    return [];
  }
  const entries = await fs.readdir(paths.runsDir);
  const directories: string[] = [];
  for (const entry of entries) {
    const full = path.join(paths.runsDir, entry);
    if ((await fs.stat(full)).isDirectory()) {
      directories.push(entry);
    }
  }
  return directories.sort().reverse();
}
