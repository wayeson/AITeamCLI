import os from "node:os";
import path from "node:path";
import fs from "fs-extra";
import type { WorkspaceBundle } from "../../src/types/config.js";
import { loadWorkspaceBundle, saveWorkspaceState } from "../../src/core/config/loader.js";
import { initializeWorkspace } from "../../src/core/workspace/initializer.js";

export async function createTempWorkspace(): Promise<{ projectRoot: string; bundle: WorkspaceBundle }> {
  const projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), "aiteam-"));
  const paths = await initializeWorkspace({ projectRoot });
  await saveWorkspaceState(paths, {
    version: 1,
    workspaceInitializedAt: new Date().toISOString()
  });
  const bundle = await loadWorkspaceBundle(projectRoot);
  return { projectRoot, bundle };
}

export function fixturePath(name: string): string {
  return path.resolve(process.cwd(), "tests", "fixtures", name);
}
