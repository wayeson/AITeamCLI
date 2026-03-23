import { execa } from "execa";

export interface RepoFileChange {
  path: string;
  status: string;
}

export interface RepoSnapshot {
  files: RepoFileChange[];
}

function parsePorcelainLine(line: string): RepoFileChange | undefined {
  if (!line.trim()) {
    return undefined;
  }

  const status = line.slice(0, 2).trim();
  const rawPath = line.slice(3).trim();
  const path = rawPath.includes(" -> ") ? rawPath.split(" -> ").at(-1) ?? rawPath : rawPath;
  return {
    path,
    status
  };
}

export async function captureRepoSnapshot(projectRoot: string): Promise<RepoSnapshot | undefined> {
  try {
    const result = await execa("git", ["status", "--porcelain"], {
      cwd: projectRoot,
      reject: false
    });
    if (result.exitCode !== 0) {
      return undefined;
    }
    return {
      files: result.stdout
        .split(/\r?\n/u)
        .map(parsePorcelainLine)
        .filter((value): value is RepoFileChange => Boolean(value))
    };
  } catch {
    return undefined;
  }
}
