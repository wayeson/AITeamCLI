import path from "node:path";
import fs from "fs-extra";
import type { RoleDefinition, WorkspaceBundle } from "../../types/config.js";
import type { LoadedWorkflow, WorkflowCondition, WorkflowDefinition } from "../../types/workflow.js";
import { AITeamError } from "../../utils/errors.js";

function isSafeRelativeOutputPath(value: string): boolean {
  if (path.isAbsolute(value)) {
    return false;
  }

  const normalized = path.normalize(value);
  return normalized !== "." && normalized !== "" && normalized !== ".." && !normalized.startsWith(`..${path.sep}`);
}

function assertPriorStepReference(
  workflow: WorkflowDefinition,
  currentStepId: string,
  currentIndex: number,
  referencedStepId: string,
  stepIndexById: Map<string, number>,
  label: string,
  filePath: string
): void {
  const referencedIndex = stepIndexById.get(referencedStepId);
  if (referencedIndex === undefined) {
    throw new AITeamError(
      "workflow_reference_missing",
      `Workflow "${workflow.name}" step "${currentStepId}" references unknown step "${referencedStepId}" in ${label} at ${filePath}`
    );
  }

  if (referencedIndex >= currentIndex) {
    throw new AITeamError(
      "workflow_reference_order_invalid",
      `Workflow "${workflow.name}" step "${currentStepId}" references non-prior step "${referencedStepId}" in ${label} at ${filePath}`
    );
  }
}

function validateConditionReferences(
  workflow: WorkflowDefinition,
  currentStepId: string,
  currentIndex: number,
  condition: WorkflowCondition,
  stepIndexById: Map<string, number>,
  filePath: string
): void {
  assertPriorStepReference(
    workflow,
    currentStepId,
    currentIndex,
    condition.step,
    stepIndexById,
    "when.step",
    filePath
  );
}

function getInputStepReferences(step: WorkflowDefinition["steps"][number]): string[] {
  return step.input
    .filter((item): item is { step: string } => typeof item.step === "string")
    .map((item) => item.step);
}

function getInputFileReferences(step: WorkflowDefinition["steps"][number]): string[] {
  return step.input
    .filter((item): item is { file: string } => typeof item.file === "string")
    .map((item) => item.file);
}

function roleAllowsWrites(role: RoleDefinition): boolean {
  return role.permissions.allowWrite && !role.permissions.readOnly;
}

export function validateWorkflowDefinition(definition: WorkflowDefinition, filePath: string): void {
  const stepIndexById = new Map<string, number>();
  const outputOwners = new Map<string, string>();
  const parallelGroups = new Map<string, number[]>();
  for (const [index, step] of definition.steps.entries()) {
    if (stepIndexById.has(step.id)) {
      throw new AITeamError(
        "workflow_duplicate_step",
        `Workflow "${definition.name}" has duplicate step id "${step.id}" in ${filePath}`
      );
    }
    stepIndexById.set(step.id, index);

    const priorOwner = outputOwners.get(step.output);
    if (priorOwner) {
      throw new AITeamError(
        "workflow_output_conflict",
        `Workflow "${definition.name}" step "${step.id}" reuses output path "${step.output}" already owned by step "${priorOwner}" in ${filePath}`
      );
    }
    outputOwners.set(step.output, step.id);

    if (step.mode === "parallel") {
      const groupId = step.parallelGroup ?? step.id;
      const group = parallelGroups.get(groupId) ?? [];
      group.push(index);
      parallelGroups.set(groupId, group);
    }
  }

  for (const [index, step] of definition.steps.entries()) {
    if (!isSafeRelativeOutputPath(step.output)) {
      throw new AITeamError(
        "workflow_output_path_invalid",
        `Workflow "${definition.name}" step "${step.id}" has invalid output path "${step.output}" in ${filePath}`
      );
    }

    for (const referencedStep of getInputStepReferences(step)) {
      assertPriorStepReference(
        definition,
        step.id,
        index,
        referencedStep,
        stepIndexById,
        "input.step",
        filePath
      );
    }

    if (step.reviewLoop) {
      if (step.mode === "parallel") {
        throw new AITeamError(
          "workflow_review_loop_parallel_invalid",
          `Workflow "${definition.name}" step "${step.id}" uses reviewLoop in parallel mode, which is not supported in the MVP`
        );
      }

      assertPriorStepReference(
        definition,
        step.id,
        index,
        step.reviewLoop.targetStep,
        stepIndexById,
        "reviewLoop.targetStep",
        filePath
      );
    }

    if (step.when) {
      validateConditionReferences(definition, step.id, index, step.when, stepIndexById, filePath);
    }
  }

  for (const [groupId, indexes] of parallelGroups.entries()) {
    for (let index = 1; index < indexes.length; index += 1) {
      if (indexes[index] !== indexes[index - 1] + 1) {
        throw new AITeamError(
          "workflow_parallel_group_noncontiguous",
          `Workflow "${definition.name}" parallel group "${groupId}" must be defined in one contiguous block in ${filePath}`
        );
      }
    }
  }
}

async function ensureFileExists(
  absolutePath: string,
  description: string
): Promise<void> {
  if (!(await fs.pathExists(absolutePath))) {
    throw new AITeamError("workspace_reference_missing", `${description}: ${absolutePath}`);
  }
}

export async function validateWorkflowAgainstWorkspace(
  bundle: WorkspaceBundle,
  workflow: LoadedWorkflow
): Promise<void> {
  for (const contextFile of workflow.definition.contextFiles) {
    await ensureFileExists(
      path.resolve(bundle.paths.aiTeamDir, contextFile),
      `Workflow "${workflow.definition.name}" references missing context file`
    );
  }

  for (const step of workflow.definition.steps) {
    const role = bundle.roles[step.role];
    if (!role) {
      throw new AITeamError(
        "workflow_role_missing",
        `Workflow "${workflow.definition.name}" step "${step.id}" references unknown role "${step.role}"`
      );
    }

    if (step.prompt) {
      await ensureFileExists(
        path.resolve(bundle.paths.aiTeamDir, step.prompt),
        `Workflow "${workflow.definition.name}" step "${step.id}" references missing prompt override`
      );
    }

    for (const inputFile of getInputFileReferences(step)) {
      await ensureFileExists(
        path.resolve(bundle.paths.aiTeamDir, inputFile),
        `Workflow "${workflow.definition.name}" step "${step.id}" references missing input file`
      );
    }

    if (step.mode === "parallel" && roleAllowsWrites(role)) {
      throw new AITeamError(
        "workflow_parallel_write_not_supported",
        `Workflow "${workflow.definition.name}" step "${step.id}" uses role "${step.role}" in parallel mode, but parallel steps must be read-only in the MVP`
      );
    }
  }
}
