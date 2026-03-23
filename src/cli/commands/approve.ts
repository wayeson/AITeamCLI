import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { resumeRun } from "../../core/runs/resume.js";
import { loadRunState } from "../../core/runs/store.js";
import { loadWorkflowFile } from "../../core/workflows/loader.js";
import { AITeamError } from "../../utils/errors.js";
import { addExamples } from "../help.js";
import { success } from "../output.js";

export function registerApproveCommand(program: Command): void {
  const command = program
    .command("approve")
    .description("Approve a paused step and resume the run")
    .argument("<runId>", "Run id")
    .argument("<stepId>", "Step id awaiting approval")
    .option("--note <text>", "Optional approval note to persist with the run")
    .action(async (runId: string, stepId: string, options: { note?: string }) => {
      const bundle = await loadWorkspaceBundle();
      const loadedRun = await loadRunState(bundle.paths, runId);

      if (loadedRun.state.status !== "awaiting_approval" || !loadedRun.state.approval.required) {
        throw new AITeamError(
          "approval_not_pending",
          `Run ${runId} is not currently awaiting approval.`
        );
      }

      if (loadedRun.state.approval.stepId !== stepId) {
        throw new AITeamError(
          "approval_step_mismatch",
          `Run ${runId} is awaiting approval for step "${loadedRun.state.approval.stepId}", not "${stepId}".`
        );
      }

      const workflow = await loadWorkflowFile(bundle.paths, loadedRun.state.workflowFile);
      const state = await resumeRun(bundle, workflow, runId, true, options.note);
      success(`Approved ${stepId} and resumed run ${state.runId}`);
    });
  addExamples(command, [
    "aiteam approve <runId> implement",
    "aiteam approve <runId> review --note \"Human review completed\""
  ]);
}
