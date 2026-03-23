import { execa } from "execa";
import type { GitContext } from "../../types/git.js";

interface PorcelainEntry {
  staged: string;
  unstaged: string;
  path: string;
}

async function runGit(projectRoot: string, args: string[]): Promise<string | undefined> {
  try {
    const result = await execa("git", args, {
      cwd: projectRoot,
      reject: false
    });
    if (result.exitCode !== 0) {
      return undefined;
    }
    return result.stdout.trim();
  } catch {
    return undefined;
  }
}

function parsePorcelain(stdout: string): PorcelainEntry[] {
  return stdout
    .split(/\r?\n/u)
    .map((line) => line.trimEnd())
    .filter(Boolean)
    .map((line) => {
      const staged = line.slice(0, 1);
      const unstaged = line.slice(1, 2);
      const rawPath = line.slice(3).trim();
      const path = rawPath.includes(" -> ") ? rawPath.split(" -> ").at(-1) ?? rawPath : rawPath;
      return {
        staged,
        unstaged,
        path
      };
    });
}

function trimMultiline(value: string | undefined, maxLines = 12): string | undefined {
  if (!value) {
    return undefined;
  }

  const lines = value
    .split(/\r?\n/u)
    .map((line) => line.trimEnd())
    .filter(Boolean);
  if (lines.length <= maxLines) {
    return lines.join("\n");
  }

  return `${lines.slice(0, maxLines).join("\n")}\n... (${lines.length - maxLines} more lines truncated)`;
}

export function renderGitSummary(git?: GitContext): string {
  if (!git?.isRepo) {
    return "Git context unavailable";
  }

  return [
    `branch: ${git.branch ?? "(detached)"}`,
    `head: ${git.head ?? "(unknown)"}`,
    `dirty: ${git.dirty}`,
    `staged_files: ${git.stagedFileCount}`,
    `unstaged_files: ${git.unstagedFileCount}`,
    git.latestCommit ? `latest_commit: ${git.latestCommit}` : undefined
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

export async function captureGitContext(projectRoot: string): Promise<GitContext | undefined> {
  const insideWorkTree = await runGit(projectRoot, ["rev-parse", "--is-inside-work-tree"]);
  if (insideWorkTree !== "true") {
    return undefined;
  }

  const statusOutput = (await runGit(projectRoot, ["status", "--porcelain"])) ?? "";
  const entries = parsePorcelain(statusOutput);
  const branch = await runGit(projectRoot, ["branch", "--show-current"]);
  const head = await runGit(projectRoot, ["rev-parse", "--short", "HEAD"]);
  const latestCommit = await runGit(projectRoot, ["log", "-1", "--pretty=%h %s"]);
  const diffStat = trimMultiline(
    await runGit(projectRoot, ["diff", "--stat", "--compact-summary"])
  );
  const stagedDiffStat = trimMultiline(
    await runGit(projectRoot, ["diff", "--stat", "--compact-summary", "--cached"])
  );

  return {
    isRepo: true,
    branch: branch || undefined,
    head: head || undefined,
    latestCommit: latestCommit || undefined,
    dirty: entries.length > 0,
    changedFiles: entries.map((entry) => entry.path),
    stagedFileCount: entries.filter((entry) => entry.staged && entry.staged !== "?").length,
    unstagedFileCount: entries.filter((entry) => entry.unstaged && entry.unstaged !== "?").length,
    diffStat,
    stagedDiffStat
  };
}
