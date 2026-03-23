import { Command } from "commander";
import { AITeamError } from "../utils/errors.js";
import { addExamples } from "./help.js";
import { registerAdaptersCommands } from "./commands/adapters.js";
import { registerApproveCommand } from "./commands/approve.js";
import { registerDoctorCommand } from "./commands/doctor.js";
import { registerDryRunCommand } from "./commands/dry-run.js";
import { registerInitCommand } from "./commands/init.js";
import { registerInspectCommand } from "./commands/inspect.js";
import { registerLogsCommand } from "./commands/logs.js";
import { registerReportCommand } from "./commands/report.js";
import { registerResumeCommand } from "./commands/resume.js";
import { registerRolesCommands } from "./commands/roles.js";
import { registerRunCommand } from "./commands/run.js";
import { registerRunsCommands } from "./commands/runs.js";
import { registerStatusCommand } from "./commands/status.js";
import { registerValidateCommand } from "./commands/validate.js";
import { registerWorkflowCommands } from "./commands/workflow.js";

export async function runCli(argv: string[]): Promise<void> {
  const program = new Command();

  program
    .name("aiteam")
    .description("Shell-first role-based orchestration for AI CLI workflows")
    .version("0.1.0");
  program.showHelpAfterError();
  program.showSuggestionAfterError();
  addExamples(program, [
    "aiteam init",
    "aiteam roles set implementer --cmd codex --allow-write",
    "aiteam doctor",
    "aiteam dry-run plan-implement-review --task \"Fix the login bug\"",
    "aiteam inspect <runId>"
  ]);

  registerInitCommand(program);
  registerValidateCommand(program);
  registerDoctorCommand(program);
  registerAdaptersCommands(program);
  registerRolesCommands(program);
  registerWorkflowCommands(program);
  registerRunCommand(program);
  registerDryRunCommand(program);
  registerRunsCommands(program);
  registerInspectCommand(program);
  registerStatusCommand(program);
  registerLogsCommand(program);
  registerResumeCommand(program);
  registerApproveCommand(program);
  registerReportCommand(program);

  try {
    await program.parseAsync(argv);
  } catch (error) {
    if (error instanceof AITeamError) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
      return;
    }
    if (error instanceof Error) {
      process.stderr.write(`${error.message}\n`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }
}
