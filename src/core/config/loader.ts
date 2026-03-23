import path from "node:path";
import { z } from "zod";
import type {
  PolicyConfig,
  RoleDefinition,
  WorkspaceBundle,
  WorkspaceConfig,
  WorkspacePaths
} from "../../types/config.js";
import type { WorkspaceState } from "../../types/run.js";
import { AITeamError } from "../../utils/errors.js";
import { readTextIfExists, writeJsonFile } from "../../utils/fs.js";
import { readYamlFile } from "../../utils/yaml.js";
import {
  RolesFileSchema,
  WorkspaceConfigSchema
} from "./schemas.js";
import { findWorkspacePaths } from "./locator.js";
import { WorkspaceStateSchema } from "../runs/schema.js";

function parseWithSchema<T>(
  schema: z.ZodTypeAny,
  value: unknown,
  filePath: string,
  label: string
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AITeamError(
      "config_validation_failed",
      `Invalid ${label} at ${filePath}: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "<root>"} ${issue.message}`)
        .join("; ")}`
    );
  }
  return parsed.data as T;
}

function normalizeRoles(
  roles: Record<string, unknown>
): Record<string, RoleDefinition> {
  return Object.fromEntries(
    Object.entries(roles).map(([name, rawRole]) => {
      const role = rawRole as Omit<RoleDefinition, "name">;
      return [
      name,
      {
        name,
        ...role
      }
      ];
    })
  );
}

export async function loadWorkspaceConfig(paths: WorkspacePaths): Promise<WorkspaceConfig> {
  const raw = await readYamlFile<unknown>(paths.configPath);
  return parseWithSchema(WorkspaceConfigSchema, raw, paths.configPath, "workspace config");
}

export async function loadWorkspaceBundle(startDir = process.cwd()): Promise<WorkspaceBundle> {
  const paths = await findWorkspacePaths(startDir);
  const config = await loadWorkspaceConfig(paths);
  const rolesRaw = await readYamlFile<unknown>(paths.rolesPath);
  const rolesFile = parseWithSchema<{ roles: Record<string, unknown> }>(
    RolesFileSchema,
    rolesRaw,
    paths.rolesPath,
    "roles config"
  );

  const roles = normalizeRoles(rolesFile.roles);
  const policies = config.safety as PolicyConfig;

  validateReferences(roles, policies, paths);

  return {
    paths,
    config,
    roles,
    policies
  };
}

export async function loadWorkspaceState(paths: WorkspacePaths): Promise<WorkspaceState | undefined> {
  const raw = await readTextIfExists(paths.statePath);
  if (!raw) {
    return undefined;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (error) {
    throw new AITeamError(
      "workspace_state_corrupt",
      `Workspace state at ${paths.statePath} is not valid JSON: ${(error as Error).message}`
    );
  }

  const parsed = WorkspaceStateSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new AITeamError(
      "workspace_state_invalid",
      `Workspace state at ${paths.statePath} is invalid: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "<root>"} ${issue.message}`)
        .join("; ")}`
    );
  }

  return parsed.data as WorkspaceState;
}

export async function saveWorkspaceState(
  paths: WorkspacePaths,
  state: WorkspaceState
): Promise<void> {
  await writeJsonFile(paths.statePath, state);
}

export function resolveWorkspaceRelativePath(paths: WorkspacePaths, relativePath: string): string {
  return path.resolve(paths.aiTeamDir, relativePath);
}

function validateReferences(
  roles: Record<string, RoleDefinition>,
  _policies: PolicyConfig,
  paths: WorkspacePaths
): void {
  for (const role of Object.values(roles)) {
    if (!role.adapter.command.trim()) {
      throw new AITeamError(
        "role_adapter_missing",
        `Role "${role.name}" is missing an adapter command in ${paths.rolesPath}`
      );
    }
  }
}
