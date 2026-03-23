import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { generateReport } from "../../core/reporting/report-service.js";
import { addExamples } from "../help.js";
import { info, warn } from "../output.js";

export function registerReportCommand(program: Command): void {
  const command = program
    .command("report")
    .description("Generate and save a concise markdown report for a run")
    .argument("[runId]", "Run id")
    .action(async (runId?: string) => {
      const bundle = await loadWorkspaceBundle();
      const result = await generateReport(bundle, runId);
      if (!result.report) {
        warn("No runs found");
        return;
      }
      info(result.report);
      if (result.reportPath) {
        info(`\nReport written to ${result.reportPath}`);
      }
    });
  addExamples(command, [
    "aiteam report",
    "aiteam report <runId>"
  ]);
}
