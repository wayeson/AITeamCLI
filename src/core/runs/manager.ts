import type { Logger } from "pino";
import type { LoadedWorkflow } from "../../types/workflow.js";
import type { WorkspaceBundle } from "../../types/config.js";
import type { RunState, WorkspaceState } from "../../types/run.js";
import { createRunId } from "../../utils/ids.js";
import { writeTextFile } from "../../utils/fs.js";
import { createRunLogger } from "../logging/logger.js";
import { loadWorkspaceState, saveWorkspaceState } from "../config/loader.js";
import { captureGitContext } from "../git/context.js";
import { ensureRunDirectories, resolveRunPaths, type RunPaths } from "./artifacts.js";
import { createInitialRunState } from "./state.js";
import { saveRunState } from "./store.js";

export interface CreatedRun {
  runPaths: RunPaths;
  runState: RunState;
  logger: Logger;
}

export async function createRun(
  bundle: WorkspaceBundle,
  workflow: LoadedWorkflow,
  taskText: string,
  dryRun: boolean
): Promise<CreatedRun> {
  const runId = createRunId();
  const runPaths = resolveRunPaths(bundle.paths, runId);
  await ensureRunDirectories(runPaths);
  await writeTextFile(runPaths.taskPath, taskText.trim());
  const git = await captureGitContext(bundle.paths.projectRoot);

  const runState = createInitialRunState({
    runId,
    workflowFile: workflow.filePath,
    workflow: workflow.definition,
    projectRoot: bundle.paths.projectRoot,
    dryRun,
    taskFile: runPaths.taskPath,
    git
  });
  await saveRunState(runPaths, runState);

  const logger = await createRunLogger(runPaths.logFilePath, bundle.config.logLevel);
  logger.info({ runId, workflow: workflow.definition.name, dryRun }, "run created");

  const existingState = (await loadWorkspaceState(bundle.paths).catch(() => undefined)) as
    | WorkspaceState
    | undefined;
  const workspaceState: WorkspaceState = {
    version: 1,
    workspaceInitializedAt: existingState?.workspaceInitializedAt ?? new Date().toISOString(),
    lastRunId: runId
  };
  await saveWorkspaceState(bundle.paths, workspaceState);

  return {
    runPaths,
    runState,
    logger
  };
}
