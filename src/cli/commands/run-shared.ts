import fs from "fs-extra";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { createRun } from "../../core/runs/manager.js";
import { runWorkflow } from "../../core/runs/workflow-runner.js";
import { loadWorkflowByName, loadWorkflowFile } from "../../core/workflows/loader.js";
import { validateWorkflowAgainstWorkspace } from "../../core/workflows/validation.js";
import type { WorkspaceBundle } from "../../types/config.js";
import type { RunState } from "../../types/run.js";
import type { WorkflowDefinition } from "../../types/workflow.js";
import { AITeamError } from "../../utils/errors.js";

export interface RunCommandOptions {
  task?: string;
  taskFile?: string;
  config?: string;
  dryRun?: boolean;
  nonInteractive?: boolean;
}

async function resolveTaskText(options: RunCommandOptions): Promise<string> {
  if (options.task && options.taskFile) {
    throw new AITeamError("task_conflict", "Pass either --task or --task-file, not both.");
  }

  if (options.task?.trim()) {
    return options.task.trim();
  }

  if (options.taskFile) {
    if (!(await fs.pathExists(options.taskFile))) {
      throw new AITeamError("task_file_missing", `Task file not found: ${options.taskFile}`);
    }

    const task = (await fs.readFile(options.taskFile, "utf8")).trim();
    if (!task) {
      throw new AITeamError("task_missing", `Task file is empty: ${options.taskFile}`);
    }
    return task;
  }

  throw new AITeamError("task_missing", "A task is required. Pass --task or --task-file.");
}

export async function executeRunCommand(
  workflowName: string | undefined,
  options: RunCommandOptions
): Promise<{
  bundle: WorkspaceBundle;
  workflowDefinition: WorkflowDefinition;
  runId: string;
  status: string;
  workflow: string;
  runDir: string;
  currentStepId?: string;
  dryRun: boolean;
  runState: RunState;
}> {
  const taskText = await resolveTaskText(options);
  const bundle = await loadWorkspaceBundle();
  const resolvedWorkflowName = workflowName ?? bundle.config.defaultWorkflow;
  if (!options.config && !resolvedWorkflowName) {
    throw new AITeamError(
      "workflow_missing",
      "No workflow provided and no defaultWorkflow is configured."
    );
  }
  const workflow = options.config
    ? await loadWorkflowFile(bundle.paths, options.config)
    : await loadWorkflowByName(bundle.paths, resolvedWorkflowName as string);
  await validateWorkflowAgainstWorkspace(bundle, workflow);

  if (options.nonInteractive && workflow.definition.steps.some((step) => step.approvalRequired)) {
    throw new AITeamError(
      "approval_blocked",
      "This workflow contains approval gates. Re-run without --non-interactive or remove the gate."
    );
  }

  const created = await createRun(bundle, workflow, taskText, Boolean(options.dryRun));
  const state = await runWorkflow({
    bundle,
    workflow,
    runState: created.runState,
    runPaths: created.runPaths,
    logger: created.logger
  });

  if (options.nonInteractive && state.status === "awaiting_approval") {
    throw new AITeamError(
      "approval_blocked",
      `Run ${state.runId} paused for approval. Resume it interactively or use \`aiteam resume ${state.runId} --approve\`.`
    );
  }

  return {
    bundle,
    workflowDefinition: workflow.definition,
    runId: state.runId,
    status: state.status,
    workflow: state.workflowName,
    runDir: created.runPaths.runDir,
    currentStepId: state.currentStepId,
    dryRun: Boolean(options.dryRun),
    runState: state
  };
}
