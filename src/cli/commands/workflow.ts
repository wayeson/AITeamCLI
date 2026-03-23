import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { listWorkflowFiles, loadWorkflowByName, loadWorkflowFile } from "../../core/workflows/loader.js";
import { addExamples } from "../help.js";
import { info, warn } from "../output.js";

export function registerWorkflowCommands(program: Command): void {
  const workflow = program
    .command("workflows")
    .alias("workflow")
    .description("Inspect workflow definitions");
  addExamples(workflow, [
    "aiteam workflows list",
    "aiteam workflows show plan-implement-review"
  ]);

  const listCommand = workflow
    .command("list")
    .description("List available workflows")
    .action(async () => {
      const bundle = await loadWorkspaceBundle();
      const files = await listWorkflowFiles(bundle.paths);
      if (files.length === 0) {
        warn("No workflow files found");
        return;
      }

      for (const file of files) {
        const loaded = await loadWorkflowFile(bundle.paths, file);
        info(
          [
            `${loaded.definition.name}`,
            `  file: ${file}`,
            `  description: ${loaded.definition.description ?? "(none)"}`,
            `  steps: ${loaded.definition.steps.length}`
          ].join("\n")
        );
      }
    });
  addExamples(listCommand, ["aiteam workflows list"]);

  const showCommand = workflow
    .command("show")
    .description("Show the resolved details for one workflow")
    .argument("<name>", "Workflow name")
    .action(async (name: string) => {
      const bundle = await loadWorkspaceBundle();
      const loaded = await loadWorkflowByName(bundle.paths, name);

      info(
        [
          `${loaded.definition.name}`,
          `  file: ${loaded.filePath}`,
          `  description: ${loaded.definition.description ?? "(none)"}`,
          `  context files: ${loaded.definition.contextFiles.length > 0 ? loaded.definition.contextFiles.join(", ") : "(none)"}`,
          "  steps:"
        ].join("\n")
      );

      for (const step of loaded.definition.steps) {
        info(
          [
            `    - ${step.id}`,
            `      role: ${step.role}`,
            `      mode: ${step.mode}`,
            `      output: ${step.output}`,
            `      prompt: ${step.prompt ?? "(role default)"}`,
            `      approval: ${step.approvalRequired}`,
            `      retries: ${step.retries}`,
            `      inputs: ${step.input.length > 0 ? step.input.map((item) => item.step ?? item.file ?? "(unknown)").join(", ") : "(none)"}`
          ].join("\n")
        );
      }
    });
  addExamples(showCommand, ["aiteam workflows show audit-fix-verify"]);
}
