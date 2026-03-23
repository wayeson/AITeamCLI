import path from "node:path";
import fs from "fs-extra";
import type { WorkspacePaths } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";

export async function loadPromptTemplate(
  paths: WorkspacePaths,
  promptPath: string
): Promise<{ absolutePath: string; content: string }> {
  const absolutePath = path.isAbsolute(promptPath)
    ? promptPath
    : path.resolve(paths.aiTeamDir, promptPath);

  if (!(await fs.pathExists(absolutePath))) {
    throw new AITeamError("prompt_not_found", `Prompt template not found at ${absolutePath}`);
  }

  return {
    absolutePath,
    content: await fs.readFile(absolutePath, "utf8")
  };
}
