import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { loadRunForDisplay, renderStatus } from "../../core/reporting/status-service.js";
import { addExamples } from "../help.js";
import { info, warn } from "../output.js";

export function registerStatusCommand(program: Command): void {
  const command = program
    .command("status")
    .description("Show a compact summary for the current or specified run")
    .argument("[runId]", "Run id")
    .action(async (runId?: string) => {
      const bundle = await loadWorkspaceBundle();
      const resolved = await loadRunForDisplay(bundle, runId);
      if (!resolved.state) {
        warn("No runs found");
        return;
      }
      info(renderStatus(resolved.state));
    });
  addExamples(command, [
    "aiteam status",
    "aiteam status <runId>"
  ]);
}
