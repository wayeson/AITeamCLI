import path from "node:path";
import fs from "fs-extra";
import type { WorkspacePaths } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";

export interface RunPaths {
  runDir: string;
  runJsonPath: string;
  statePath: string;
  taskPath: string;
  reportPath: string;
  approvalsDir: string;
  inputsDir: string;
  promptsDir: string;
  transcriptsDir: string;
  logsDir: string;
  artifactsDir: string;
  logFilePath: string;
}

export function resolveRunPaths(paths: WorkspacePaths, runId: string): RunPaths {
  const runDir = path.join(paths.runsDir, runId);
  const logsDir = path.join(runDir, "logs");

  return {
    runDir,
    runJsonPath: path.join(runDir, "run.json"),
    statePath: path.join(runDir, "state.json"),
    taskPath: path.join(runDir, "task.md"),
    reportPath: path.join(runDir, "report.md"),
    approvalsDir: path.join(runDir, "approvals"),
    inputsDir: path.join(runDir, "inputs"),
    promptsDir: path.join(runDir, "prompts"),
    transcriptsDir: path.join(runDir, "transcripts"),
    logsDir,
    artifactsDir: path.join(runDir, "artifacts"),
    logFilePath: path.join(logsDir, "orchestrator.log")
  };
}

export async function ensureRunDirectories(runPaths: RunPaths): Promise<void> {
  await Promise.all([
    fs.ensureDir(runPaths.runDir),
    fs.ensureDir(runPaths.approvalsDir),
    fs.ensureDir(runPaths.inputsDir),
    fs.ensureDir(runPaths.promptsDir),
    fs.ensureDir(runPaths.transcriptsDir),
    fs.ensureDir(runPaths.logsDir),
    fs.ensureDir(runPaths.artifactsDir)
  ]);
}

export function resolveRunRelativePath(runPaths: RunPaths, relativePath: string): string {
  if (path.isAbsolute(relativePath)) {
    throw new AITeamError(
      "invalid_run_output_path",
      `Run artifact paths must be relative, received absolute path "${relativePath}"`
    );
  }

  const resolved = path.resolve(runPaths.runDir, relativePath);
  const relativeToRunDir = path.relative(runPaths.runDir, resolved);
  if (
    relativeToRunDir === "" ||
    relativeToRunDir === "." ||
    (!relativeToRunDir.startsWith("..") && !path.isAbsolute(relativeToRunDir))
  ) {
    return resolved;
  }

  throw new AITeamError(
    "invalid_run_output_path",
    `Run artifact path "${relativePath}" escapes the run directory`
  );
}
