import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { readLogFile } from "../../core/reporting/status-service.js";
import { addExamples } from "../help.js";
import { info, warn } from "../output.js";

export function registerLogsCommand(program: Command): void {
  const command = program
    .command("logs")
    .description("Show the orchestrator log for the current or specified run")
    .argument("[runId]", "Run id")
    .action(async (runId?: string) => {
      const bundle = await loadWorkspaceBundle();
      const logs = await readLogFile(bundle, runId);
      if (!logs) {
        warn("No logs found for that run");
        return;
      }
      info(logs);
    });
  addExamples(command, [
    "aiteam logs",
    "aiteam logs <runId>"
  ]);
}
