import fs from "fs-extra";
import path from "node:path";
import type { RoleDefinition, WorkspaceBundle } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";
import { checkAdapterAvailability } from "../adapters/availability.js";
import { guessAdapterPreset } from "../adapters/presets.js";
import { captureGitContext } from "../git/context.js";
import { listWorkflowFiles, loadWorkflowByName, loadWorkflowFile } from "../workflows/loader.js";
import { validateWorkflowAgainstWorkspace } from "../workflows/validation.js";

export interface WorkspaceCheck {
  level: "pass" | "warn" | "fail";
  message: string;
  fix?: string;
}

function findPatternOverlap(allowPaths: string[], denyPaths: string[]): string[] {
  const denySet = new Set(denyPaths);
  return allowPaths.filter((value) => denySet.has(value));
}

function validateRoleSemantics(role: RoleDefinition, includeEnvironment: boolean): WorkspaceCheck[] {
  const checks: WorkspaceCheck[] = [];
  const preset = guessAdapterPreset(role.adapter);
  const overlappingPatterns = findPatternOverlap(role.allowedPaths, role.deniedPaths);

  if (role.permissions.readOnly && role.permissions.allowWrite) {
    checks.push({
      level: "fail",
      message: `Role "${role.name}" is both read-only and write-capable.`,
      fix: "Set either permissions.readOnly=true with allowWrite=false, or make the role explicitly write-capable."
    });
  }

  if (role.name !== "implementer" && role.permissions.allowWrite) {
    checks.push({
      level: "warn",
      message: `Role "${role.name}" is write-capable.`,
      fix: "Keep non-implementer roles read-only unless you intentionally want them to edit files."
    });
  }

  if (!role.permissions.allowWrite && !role.permissions.readOnly) {
    checks.push({
      level: "warn",
      message: `Role "${role.name}" is neither write-capable nor explicitly read-only.`,
      fix: "Prefer an explicit read-only role configuration for clarity."
    });
  }

  if (!role.permissions.allowShell) {
    checks.push({
      level: "warn",
      message: `Role "${role.name}" disables allowShell while still using the shell adapter.`,
      fix: "Treat allowShell as advisory today, or remove the shell adapter assignment if the role should never execute commands."
    });
  }

  if (overlappingPatterns.length > 0) {
    checks.push({
      level: "warn",
      message: `Role "${role.name}" allow/deny path patterns overlap: ${overlappingPatterns.join(", ")}`,
      fix: "Remove overlapping patterns so the role write scope is easier to reason about."
    });
  }

  if (role.adapter.commandTemplate) {
    if (!role.adapter.commandTemplate.includes("{{cmd}}")) {
      checks.push({
        level: "fail",
        message: `Role "${role.name}" commandTemplate does not include {{cmd}}.`,
        fix: "Include {{cmd}} in commandTemplate so the configured adapter command is still the source of truth."
      });
    }

    if (
      role.adapter.promptTransport !== "stdin" &&
      !/{{\s*(prompt|prompt_file|stdin_file)\s*}}/.test(role.adapter.commandTemplate)
    ) {
      checks.push({
        level: "fail",
        message: `Role "${role.name}" commandTemplate does not reference the prompt payload.`,
        fix: "Add {{prompt}}, {{prompt_file}}, or {{stdin_file}} to the commandTemplate."
      });
    }

    if (role.adapter.args.length > 0) {
      checks.push({
        level: "warn",
        message: `Role "${role.name}" defines adapter args that will be ignored because commandTemplate is set.`,
        fix: "Move the required flags into commandTemplate or remove the unused args."
      });
    }
  }

  if (
    preset &&
    !preset.recommendedPromptTransports.includes(role.adapter.promptTransport)
  ) {
    checks.push({
      level: "warn",
      message: `Role "${role.name}" uses promptTransport "${role.adapter.promptTransport}" which is not a recommended default for preset "${preset.id}".`,
      fix: `Prefer ${preset.recommendedPromptTransports.join(", ")} for the preset, or keep the custom transport only after confirming your installed CLI supports it.`
    });
  }

  if (role.adapter.expectedMode === "interactive") {
    checks.push({
      level: includeEnvironment ? "warn" : "pass",
      message: `Role "${role.name}" is marked as interactive-first.`,
      fix: "Use a wrapper or headless flags before relying on this role in unattended workflows."
    });
  }

  return checks;
}

export async function validateWorkspaceBundle(
  bundle: WorkspaceBundle,
  options: {
    includeEnvironment: boolean;
    workflowName?: string;
  }
): Promise<WorkspaceCheck[]> {
  const checks: WorkspaceCheck[] = [];

  checks.push({
    level: "pass",
    message: `Workspace loaded from ${bundle.paths.aiTeamDir}`
  });

  if (!(await fs.pathExists(bundle.paths.runsDir))) {
    checks.push({
      level: "fail",
      message: `Run directory is missing: ${bundle.paths.runsDir}`,
      fix: "Run `aiteam init --force` or recreate the .aiteam/runs directory."
    });
  } else {
    checks.push({
      level: "pass",
      message: `Run directory exists: ${bundle.paths.runsDir}`
    });
  }

  const overlappingPatterns = findPatternOverlap(bundle.policies.allowPaths, bundle.policies.denyPaths);
  if (overlappingPatterns.length > 0) {
    checks.push({
      level: "warn",
      message: `Safety allow/deny patterns overlap: ${overlappingPatterns.join(", ")}`,
      fix: "Remove overlapping patterns so the effective write policy is easier to understand."
    });
  }

  for (const contextFile of bundle.config.defaultContextFiles) {
    const contextPath = path.resolve(bundle.paths.aiTeamDir, contextFile);
    if (!(await fs.pathExists(contextPath))) {
      checks.push({
        level: "fail",
        message: `Missing default context file: ${contextPath}`,
        fix: "Create the file or remove it from config.yaml."
      });
    }
  }

  for (const role of Object.values(bundle.roles)) {
    const promptPath = path.resolve(bundle.paths.aiTeamDir, role.prompt);
    if (!(await fs.pathExists(promptPath))) {
      checks.push({
        level: "fail",
        message: `Missing prompt template for role "${role.name}": ${promptPath}`,
        fix: "Create the prompt file or update roles.yaml."
      });
    }

    checks.push(...validateRoleSemantics(role, options.includeEnvironment));

    if (options.includeEnvironment) {
      const availability = await checkAdapterAvailability(role);
      if (!availability.available) {
        checks.push({
          level: "fail",
          message: `Role "${role.name}" command "${availability.command}" was not found in PATH.`,
          fix: "Install the CLI, use an absolute command path, or update roles.yaml."
        });
      } else {
        checks.push({
          level: "pass",
          message: `Role "${role.name}" command resolved: ${availability.command}`
        });
      }

      if (availability.interactiveRisk !== "low") {
        checks.push({
          level: "warn",
          message: `Role "${role.name}" headless compatibility is ${availability.expectedMode}.`,
          fix: availability.notes ?? "Verify the underlying CLI supports non-interactive execution."
        });
      }
    }
  }

  const workflowFiles = await listWorkflowFiles(bundle.paths);
  if (workflowFiles.length === 0) {
    checks.push({
      level: "fail",
      message: "No workflow files found in .aiteam/workflows.",
      fix: "Run `aiteam init --force` or add workflow YAML files."
    });
  }

  if (options.workflowName) {
    try {
      const workflow = await loadWorkflowByName(bundle.paths, options.workflowName);
      await validateWorkflowAgainstWorkspace(bundle, workflow);
      checks.push({
        level: "pass",
        message: `Workflow "${workflow.definition.name}" validated successfully`
      });
    } catch (error) {
      checks.push({
        level: "fail",
        message:
          error instanceof AITeamError || error instanceof Error
            ? error.message
            : `Failed to validate workflow "${options.workflowName}"`,
        fix: "Fix the referenced workflow or remove invalid step references."
      });
    }
  } else {
    for (const workflowFile of workflowFiles) {
      try {
        const workflow = await loadWorkflowFile(bundle.paths, workflowFile);
        await validateWorkflowAgainstWorkspace(bundle, workflow);
        checks.push({
          level: "pass",
          message: `Workflow "${workflow.definition.name}" validated successfully`
        });
      } catch (error) {
        checks.push({
          level: "fail",
          message:
            error instanceof AITeamError || error instanceof Error
              ? error.message
              : `Failed to validate workflow ${workflowFile}`,
          fix: "Fix the workflow file or referenced role/prompt/context path."
        });
      }
    }
  }

  if (bundle.config.defaultWorkflow) {
    const knownWorkflowNames = new Set<string>();
    for (const workflowFile of workflowFiles) {
      knownWorkflowNames.add(path.parse(workflowFile).name);
      try {
        const workflow = await loadWorkflowFile(bundle.paths, workflowFile);
        knownWorkflowNames.add(workflow.definition.name);
      } catch {
        // Validation errors are reported above; keep default workflow checks best-effort.
      }
    }
    const defaultWorkflowExists = options.workflowName
      ? bundle.config.defaultWorkflow === options.workflowName
      : knownWorkflowNames.has(bundle.config.defaultWorkflow);
    if (!defaultWorkflowExists) {
      checks.push({
        level: "fail",
        message: `defaultWorkflow "${bundle.config.defaultWorkflow}" was not found in ${bundle.paths.workflowsDir}`,
        fix: "Point defaultWorkflow to an existing workflow file or remove the setting."
      });
    }
  }

  if (bundle.paths.projectRoot) {
    const gitContext = await captureGitContext(bundle.paths.projectRoot);
    checks.push({
      level: "pass",
      message: gitContext?.isRepo
        ? `Git repository detected${gitContext.branch ? ` on branch ${gitContext.branch}` : ""}`
        : "Git repository not detected"
    });
  }

  return checks;
}
