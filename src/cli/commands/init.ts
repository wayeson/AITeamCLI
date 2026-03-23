import { Command } from "commander";
import { initializeWorkspace } from "../../core/workspace/initializer.js";
import { addExamples } from "../help.js";
import { info, success } from "../output.js";

export function registerInitCommand(program: Command): void {
  const command = program
    .command("init")
    .description("Initialize or refresh a .aiteam workspace in the current project")
    .option("--force", "Overwrite starter files when they already exist", false)
    .action(async (options: { force?: boolean }) => {
      const paths = await initializeWorkspace({ force: options.force });
      success(`Workspace ready at ${paths.aiTeamDir}`);
      info("");
      info("Next steps:");
      info("  1. Point roles at installed AI CLIs or wrapper scripts in .aiteam/roles.yaml");
      info("  2. Run: aiteam validate");
      info("  3. Run: aiteam doctor");
      info("  4. Try: aiteam dry-run plan-implement-review --task \"Describe your task here\"");
    });
  addExamples(command, [
    "aiteam init",
    "aiteam init --force"
  ]);
}
