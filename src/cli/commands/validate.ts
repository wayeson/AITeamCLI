import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { validateWorkspaceBundle } from "../../core/doctor/workspace-validation.js";
import { AITeamError } from "../../utils/errors.js";
import { addExamples } from "../help.js";
import { printStatus, printSummary } from "../output.js";

export function registerValidateCommand(program: Command): void {
  const command = program
    .command("validate")
    .description("Validate config, roles, prompts, and workflow references without running commands")
    .option("--workflow <name>", "Validate a single workflow by name")
    .action(async (options: { workflow?: string }) => {
      try {
        const bundle = await loadWorkspaceBundle();
        const checks = await validateWorkspaceBundle(bundle, {
          includeEnvironment: false,
          workflowName: options.workflow
        });
        const counts = {
          pass: 0,
          warn: 0,
          fail: 0
        };

        for (const check of checks) {
          counts[check.level] += 1;
          printStatus(check.level, check.message, check.fix);
        }

        printSummary("Validation summary", counts);
        if (counts.fail > 0) {
          process.exitCode = 1;
        }
      } catch (error) {
        const message =
          error instanceof AITeamError || error instanceof Error
            ? error.message
            : "Validation failed";
        printStatus("fail", message);
        process.exitCode = 1;
      }
    });
  addExamples(command, [
    "aiteam validate",
    "aiteam validate --workflow plan-implement-review"
  ]);
}
