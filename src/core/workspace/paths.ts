import path from "node:path";
import fs from "fs-extra";
import type { WorkspacePaths } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";

export function resolveWorkspacePaths(projectRoot: string, workspaceDir = ".aiteam"): WorkspacePaths {
  const aiTeamDir = path.resolve(projectRoot, workspaceDir);
  return {
    projectRoot,
    aiTeamDir,
    configPath: path.join(aiTeamDir, "config.yaml"),
    rolesPath: path.join(aiTeamDir, "roles.yaml"),
    statePath: path.join(aiTeamDir, "state.json"),
    workflowsDir: path.join(aiTeamDir, "workflows"),
    promptsDir: path.join(aiTeamDir, "prompts"),
    contextDir: path.join(aiTeamDir, "context"),
    runsDir: path.join(aiTeamDir, "runs")
  };
}

export async function findWorkspacePaths(startDir = process.cwd()): Promise<WorkspacePaths> {
  let current = path.resolve(startDir);

  while (true) {
    const candidate = resolveWorkspacePaths(current);
    if (await fs.pathExists(candidate.aiTeamDir)) {
      return candidate;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  throw new AITeamError(
    "workspace_not_found",
    "No .aiteam workspace found. Run `aiteam init` in your project first."
  );
}
