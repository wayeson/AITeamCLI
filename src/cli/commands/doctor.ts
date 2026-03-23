import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { runDoctor } from "../../core/doctor/doctor-service.js";
import { AITeamError } from "../../utils/errors.js";
import { addExamples } from "../help.js";
import { printStatus, printSummary } from "../output.js";

export function registerDoctorCommand(program: Command): void {
  const command = program
    .command("doctor")
    .description("Check workspace health, command availability, and trust warnings")
    .action(async () => {
      try {
        const bundle = await loadWorkspaceBundle();
        const issues = await runDoctor(bundle);
        const counts = {
          pass: 0,
          warn: 0,
          fail: 0
        };

        for (const issue of issues) {
          counts[issue.level] += 1;
          printStatus(issue.level, issue.message, issue.fix);
        }

        printSummary("Doctor summary", counts);
        if (counts.fail > 0) {
          process.exitCode = 1;
        }
      } catch (error) {
        const message =
          error instanceof AITeamError || error instanceof Error
            ? error.message
            : "Doctor failed";
        printStatus("fail", message);
        process.exitCode = 1;
      }
    });
  addExamples(command, [
    "aiteam doctor",
    "aiteam roles set reviewer --cmd gemini",
    "aiteam doctor"
  ]);
}
