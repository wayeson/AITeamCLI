import path from "node:path";
import fs from "fs-extra";

async function writeAtomic(filePath: string, writer: (tempPath: string) => Promise<void>): Promise<void> {
  await fs.ensureDir(path.dirname(filePath));
  const tempPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await writer(tempPath);
  // fs.move with overwrite keeps the file replacement in the same directory, which is the
  // safest cross-platform option available in this CLI without introducing a database or lock service.
  await fs.move(tempPath, filePath, { overwrite: true });
}

export async function ensureDir(dirPath: string): Promise<void> {
  await fs.ensureDir(dirPath);
}

export async function writeTextFile(filePath: string, content: string): Promise<void> {
  await writeAtomic(filePath, async (tempPath) => {
    await fs.writeFile(tempPath, content, "utf8");
  });
}

export async function writeJsonFile<T>(filePath: string, value: T): Promise<void> {
  await writeAtomic(filePath, async (tempPath) => {
    await fs.writeJson(tempPath, value, { spaces: 2 });
  });
}

export async function readTextIfExists(filePath: string): Promise<string | undefined> {
  const exists = await fs.pathExists(filePath);
  if (!exists) {
    return undefined;
  }
  return fs.readFile(filePath, "utf8");
}

export async function readJsonIfExists<T>(filePath: string): Promise<T | undefined> {
  const exists = await fs.pathExists(filePath);
  if (!exists) {
    return undefined;
  }
  return fs.readJson(filePath) as Promise<T>;
}

export function toPosixPath(value: string): string {
  return value.split(path.sep).join(path.posix.sep);
}
