import path from "node:path";
import fs from "fs-extra";
import type { LoadedWorkflow, WorkflowDefinition } from "../../types/workflow.js";
import type { WorkspacePaths } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";
import { readYamlFile } from "../../utils/yaml.js";
import { WorkflowSchema } from "./schema.js";
import { validateWorkflowDefinition } from "./validation.js";

export async function loadWorkflowFile(
  paths: WorkspacePaths,
  workflowFile: string
): Promise<LoadedWorkflow> {
  let filePath = workflowFile;
  if (!path.isAbsolute(workflowFile)) {
    const workspaceRelative = path.resolve(paths.aiTeamDir, workflowFile);
    const workflowsRelative = path.resolve(paths.workflowsDir, workflowFile);
    if (await fs.pathExists(workspaceRelative)) {
      filePath = workspaceRelative;
    } else {
      filePath = workflowsRelative;
    }
  }
  const raw = await readYamlFile<unknown>(filePath);
  const parsed = WorkflowSchema.safeParse(raw);

  if (!parsed.success) {
    throw new AITeamError(
      "workflow_validation_failed",
      `Invalid workflow at ${filePath}: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "<root>"} ${issue.message}`)
        .join("; ")}`
    );
  }

  validateWorkflowDefinition(parsed.data as WorkflowDefinition, filePath);

  return {
    filePath,
    definition: parsed.data as WorkflowDefinition
  };
}

export async function loadWorkflowByName(
  paths: WorkspacePaths,
  workflowName: string
): Promise<LoadedWorkflow> {
  const files = await listWorkflowFiles(paths);
  for (const file of files) {
    const loaded = await loadWorkflowFile(paths, file);
    if (loaded.definition.name === workflowName || path.parse(file).name === workflowName) {
      return loaded;
    }
  }

  throw new AITeamError(
    "workflow_not_found",
    `Workflow "${workflowName}" was not found in ${paths.workflowsDir}`
  );
}

export async function listWorkflowFiles(paths: WorkspacePaths): Promise<string[]> {
  const exists = await fs.pathExists(paths.workflowsDir);
  if (!exists) {
    return [];
  }

  const entries = await fs.readdir(paths.workflowsDir);
  return entries
    .filter((entry) => entry.endsWith(".yaml") || entry.endsWith(".yml"))
    .sort();
}
