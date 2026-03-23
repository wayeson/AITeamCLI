import { Command } from "commander";
import { renderDryRunPreview } from "../../core/reporting/run-preview.js";
import { executeRunCommand } from "./run-shared.js";
import { addExamples } from "../help.js";
import { info, success } from "../output.js";

export function registerDryRunCommand(program: Command): void {
  const command = program
    .command("dry-run")
    .description("Preview a workflow run without executing role commands")
    .argument("[workflow]", "Workflow name")
    .option("--task <task>", "Task text")
    .option("--task-file <path>", "Read task text from a file")
    .option("--config <workflowFile>", "Workflow file path relative to .aiteam/workflows or absolute")
    .option("--output <format>", "Output format: text or json", "text")
    .action(async (
      workflow: string | undefined,
      options: { task?: string; taskFile?: string; config?: string; output?: string }
    ) => {
      const result = await executeRunCommand(workflow, {
        task: options.task,
        taskFile: options.taskFile,
        config: options.config,
        dryRun: true
      });

      if (options.output === "json") {
        info(
          JSON.stringify(
              {
                runId: result.runId,
                workflow: result.workflow,
                status: result.status,
                runDir: result.runDir,
                currentStepId: result.currentStepId,
                dryRun: true,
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

      success(`Dry run ${result.runId}`);
      info("");
      info(await renderDryRunPreview(result.bundle, {
        filePath: result.runState.workflowFile,
        definition: result.workflowDefinition
      }, result.runState));
    });
  addExamples(command, [
    "aiteam dry-run plan-implement-review --task \"Add a report command\"",
    "aiteam dry-run spec-design-build --task-file examples/tasks/add-feature.md --output json"
  ]);
}
