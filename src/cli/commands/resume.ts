import { Command } from "commander";
import { loadWorkspaceBundle, loadWorkspaceState } from "../../core/config/loader.js";
import { loadRunState, listRunIds } from "../../core/runs/store.js";
import { resumeRun } from "../../core/runs/resume.js";
import { loadWorkflowFile } from "../../core/workflows/loader.js";
import { AITeamError } from "../../utils/errors.js";
import { addExamples } from "../help.js";
import { success } from "../output.js";

async function resolveRunId(explicitRunId?: string): Promise<string> {
  if (explicitRunId) {
    return explicitRunId;
  }

  const bundle = await loadWorkspaceBundle();
  const workspaceState = await loadWorkspaceState(bundle.paths);
  if (workspaceState?.lastRunId) {
    return workspaceState.lastRunId;
  }
  const runIds = await listRunIds(bundle.paths);
  const first = runIds[0];
  if (!first) {
    throw new AITeamError("run_not_found", "No runs available to resume");
  }
  return first;
}

export function registerResumeCommand(program: Command): void {
  const command = program
    .command("resume")
    .description("Resume the last incomplete, interrupted, failed, or approval-paused run")
    .argument("[runId]", "Run id")
    .option("--approve", "Approve a run that is waiting on approval", false)
    .option("--note <text>", "Optional approval note to persist when used with --approve")
    .action(async (runId: string | undefined, options: { approve?: boolean; note?: string }) => {
      const bundle = await loadWorkspaceBundle();
      const resolvedRunId = await resolveRunId(runId);
      const loadedRun = await loadRunState(bundle.paths, resolvedRunId);
      const workflow = await loadWorkflowFile(bundle.paths, loadedRun.state.workflowFile);
      const state = await resumeRun(
        bundle,
        workflow,
        resolvedRunId,
        Boolean(options.approve),
        options.note
      );
      success(`Run ${state.runId}`);
    });
  addExamples(command, [
    "aiteam resume",
    "aiteam resume <runId>",
    "aiteam resume <runId> --approve --note \"Reviewed the patch plan\""
  ]);
}
