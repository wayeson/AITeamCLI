import { Command } from "commander";
import { renderDryRunPreview } from "../../core/reporting/run-preview.js";
import { executeRunCommand } from "./run-shared.js";
import { addExamples } from "../help.js";
import { info, success } from "../output.js";

export function registerRunCommand(program: Command): void {
  const command = program
    .command("run")
    .description("Run a workflow against a task and persist a run folder")
    .argument("[workflow]", "Workflow name")
    .option("--task <task>", "Task text")
    .option("--task-file <path>", "Read task text from a file")
    .option("--config <workflowFile>", "Workflow file path relative to .aiteam/workflows or absolute")
    .option("--dry-run", "Plan the workflow without spawning adapters", false)
    .option("--non-interactive", "Fail fast when the run would require manual approval", false)
    .option("--output <format>", "Output format: text or json", "text")
    .action(
      async (
        workflow: string | undefined,
        options: {
          task?: string;
          taskFile?: string;
          config?: string;
          dryRun?: boolean;
          nonInteractive?: boolean;
          output?: string;
        }
      ) => {
        const emitJson = options.output === "json";
        const result = await executeRunCommand(workflow, {
          task: options.task,
          taskFile: options.taskFile,
          config: options.config,
          dryRun: Boolean(options.dryRun),
          nonInteractive: Boolean(options.nonInteractive)
        });

        if (emitJson) {
          info(
            JSON.stringify(
              {
                runId: result.runId,
                workflow: result.workflow,
                status: result.status,
                runDir: result.runDir,
                currentStepId: result.currentStepId,
                dryRun: result.dryRun,
                steps: result.runState.stepOrder.map((stepId) => {
                  const step = result.runState.steps[stepId];
                  const attempt = step.attempts.at(-1);
                  return {
                    id: step.id,
                    role: step.role,
                    status: step.status,
                    result: step.latestParsedStatus,
                    output: step.latestOutputPath,
                    commandPreview: attempt?.commandPreview,
                    strategy: attempt?.strategy
                  };
                })
              },
              null,
              2
            )
          );
          return;
        }

        success(`${result.dryRun ? "Dry run" : "Run"} ${result.runId}`);
        if (result.dryRun) {
          info("");
          info(await renderDryRunPreview(result.bundle, {
            filePath: result.runState.workflowFile,
            definition: result.workflowDefinition
          }, result.runState));
          return;
        }

        if (result.status === "awaiting_approval") {
          info("");
          info(`Approval required for step: ${result.runState.approval.stepId ?? "(unknown)"}`);
          info(`Reason: ${result.runState.approval.reason ?? "manual approval required"}`);
          info(`Continue with: aiteam approve ${result.runId} ${result.runState.approval.stepId ?? ""}`.trim());
        }
      }
    );
  addExamples(command, [
    "aiteam run plan-implement-review --task \"Fix the failing signup test\"",
    "aiteam run audit-fix-verify --task-file examples/tasks/audit-repo.md",
    "aiteam run plan-implement-review --task \"Refactor prompt assembly\" --dry-run --output json"
  ]);
}
