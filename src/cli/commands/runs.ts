import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { listRunSummaries } from "../../core/reporting/status-service.js";
import { addExamples } from "../help.js";
import { info, warn } from "../output.js";

export function registerRunsCommands(program: Command): void {
  const runs = program.command("runs").description("Inspect persisted workflow runs");
  addExamples(runs, ["aiteam runs list"]);

  const listCommand = runs
    .command("list")
    .description("List recent runs")
    .action(async () => {
      const bundle = await loadWorkspaceBundle();
      const runs = await listRunSummaries(bundle);
      if (runs.length === 0) {
        warn("No runs found");
        return;
      }

      for (const entry of runs) {
        info(
          [
            `${entry.runId}`,
            `  workflow: ${entry.state.workflowName}`,
            `  status: ${entry.state.status}`,
            `  created: ${entry.state.createdAt}`,
            `  last step: ${entry.state.lastCompletedStepId ?? entry.state.currentStepId ?? "(none)"}`
          ].join("\n")
        );
      }
    });
  addExamples(listCommand, ["aiteam runs list"]);
}
