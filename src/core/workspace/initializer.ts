import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "fs-extra";
import type { WorkspacePaths } from "../../types/config.js";
import type { WorkspaceState } from "../../types/run.js";
import { AITeamError } from "../../utils/errors.js";
import { writeJsonFile } from "../../utils/fs.js";
import { resolveWorkspacePaths } from "./paths.js";

function templateRoot(): string {
  return fileURLToPath(new URL("../../../templates/workspace", import.meta.url));
}

export interface InitWorkspaceOptions {
  projectRoot?: string;
  force?: boolean;
}

export async function initializeWorkspace(options: InitWorkspaceOptions = {}): Promise<WorkspacePaths> {
  const projectRoot = path.resolve(options.projectRoot ?? process.cwd());
  const paths = resolveWorkspacePaths(projectRoot);
  const exists = await fs.pathExists(paths.aiTeamDir);

  await fs.ensureDir(paths.aiTeamDir);
  await fs.copy(templateRoot(), paths.aiTeamDir, {
    overwrite: Boolean(options.force),
    errorOnExist: false
  });
  await fs.ensureDir(paths.runsDir);

  if (!exists || options.force || !(await fs.pathExists(paths.statePath))) {
    const state: WorkspaceState = {
      version: 1,
      workspaceInitializedAt: new Date().toISOString()
    };
    await writeJsonFile(paths.statePath, state);
  }

  return paths;
}
