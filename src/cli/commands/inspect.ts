import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { loadRunForDisplay, readTaskText, renderInspect } from "../../core/reporting/status-service.js";
import { addExamples } from "../help.js";
import { info, warn } from "../output.js";

export function registerInspectCommand(program: Command): void {
  const command = program
    .command("inspect")
    .description("Inspect a run's steps, artifacts, approvals, and summaries")
    .argument("[runId]", "Run id")
    .option("--json", "Render JSON instead of formatted text", false)
    .option("--verbose", "Show extra paths and transcript details", false)
    .action(async (
      runId: string | undefined,
      options: { json?: boolean; verbose?: boolean }
    ) => {
      const bundle = await loadWorkspaceBundle();
      const resolved = await loadRunForDisplay(bundle, runId);
      if (!resolved.runId || !resolved.state) {
        warn("No runs found");
        return;
      }

      const taskText = await readTaskText(bundle, resolved.runId);
      if (options.json) {
        info(
          JSON.stringify(
            {
              runId: resolved.runId,
              task: taskText,
              state: resolved.state
            },
            null,
            2
          )
        );
        return;
      }

      info(renderInspect(resolved.state, taskText, { verbose: Boolean(options.verbose) }));
    });
  addExamples(command, [
    "aiteam inspect",
    "aiteam inspect <runId> --verbose",
    "aiteam inspect <runId> --json"
  ]);
}
