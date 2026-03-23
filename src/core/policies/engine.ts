import type { RoleAdapterDefinition, RoleDefinition, WorkspaceBundle } from "../../types/config.js";
import type { WorkflowStepDefinition } from "../../types/workflow.js";
import type { RepoSnapshot } from "./diff-detector.js";
import { matchesAnyPattern } from "./path-guard.js";

export interface PolicyEvaluationResult {
  action: "allow" | "approval_required" | "deny";
  reason?: string;
  changedFiles: string[];
}

const DEPENDENCY_FILES = new Set([
  "package.json",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lockb"
]);

function getNewChanges(before?: RepoSnapshot, after?: RepoSnapshot): string[] {
  if (!after) {
    return [];
  }
  const beforeSet = new Set((before?.files ?? []).map((file) => `${file.status}:${file.path}`));
  return after.files
    .filter((file) => !beforeSet.has(`${file.status}:${file.path}`))
    .map((file) => file.path)
    .filter((file) => !file.startsWith(".aiteam/"));
}

export function evaluatePolicyResult(options: {
  bundle: WorkspaceBundle;
  role: RoleDefinition;
  adapter: RoleAdapterDefinition;
  step: WorkflowStepDefinition;
  beforeSnapshot?: RepoSnapshot;
  afterSnapshot?: RepoSnapshot;
}): PolicyEvaluationResult {
  const changedFiles = getNewChanges(options.beforeSnapshot, options.afterSnapshot);
  const stepReadOnly = options.role.permissions.readOnly || !options.role.permissions.allowWrite;

  if (stepReadOnly && changedFiles.length > 0) {
    return {
      action: "deny",
      reason: `Read-only or no-direct-writes execution changed files: ${changedFiles.join(", ")}`,
      changedFiles
    };
  }

  const allowPatterns =
    options.role.allowedPaths.length > 0 ? options.role.allowedPaths : options.bundle.policies.allowPaths;
  const denyPatterns = [...options.bundle.policies.denyPaths, ...options.role.deniedPaths];

  const deniedFiles = changedFiles.filter((file) => matchesAnyPattern(file, denyPatterns));
  if (deniedFiles.length > 0) {
    return {
      action: "deny",
      reason: `Changed denied paths: ${deniedFiles.join(", ")}`,
      changedFiles
    };
  }

  const outsideAllowed =
    allowPatterns.length === 0
      ? []
      : changedFiles.filter((file) => !matchesAnyPattern(file, allowPatterns));
  if (outsideAllowed.length > 0 && options.bundle.policies.requireApprovalFor.outsideAllowedPaths) {
    return {
      action: "approval_required",
      reason: `Changed files outside allowed paths: ${outsideAllowed.join(", ")}`,
      changedFiles
    };
  }

  const dependencyFiles = changedFiles.filter((file) => DEPENDENCY_FILES.has(file));
  if (dependencyFiles.length > 0 && options.bundle.policies.requireApprovalFor.dependencyChanges) {
    return {
      action: "approval_required",
      reason: `Dependency files changed: ${dependencyFiles.join(", ")}`,
      changedFiles
    };
  }

  const deletedFiles = (options.afterSnapshot?.files ?? [])
    .filter((file) => file.status.includes("D"))
    .map((file) => file.path)
    .filter((file) => changedFiles.includes(file));
  if (deletedFiles.length > 0 && options.bundle.policies.requireApprovalFor.destructiveChanges) {
    return {
      action: "approval_required",
      reason: `Destructive changes detected: ${deletedFiles.join(", ")}`,
      changedFiles
    };
  }

  return {
    action: "allow",
    changedFiles
  };
}
