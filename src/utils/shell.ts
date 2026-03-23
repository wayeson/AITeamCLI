import path from "node:path";
import { constants as fsConstants } from "node:fs";
import fs from "fs-extra";

async function isUsableCommandPath(candidatePath: string): Promise<boolean> {
  if (!(await fs.pathExists(candidatePath))) {
    return false;
  }

  if (process.platform === "win32") {
    return true;
  }

  try {
    await fs.access(candidatePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export async function commandExists(command: string): Promise<boolean> {
  if (path.isAbsolute(command) || command.includes(path.sep) || command.startsWith(".")) {
    return isUsableCommandPath(command);
  }

  const pathValue = process.env.PATH ?? "";
  const pathEntries = pathValue.split(path.delimiter).filter(Boolean);

  if (process.platform === "win32") {
    const pathext = (process.env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM")
      .split(";")
      .filter(Boolean);
    const hasExtension = Boolean(path.extname(command));
    const candidateNames = hasExtension ? [command] : pathext.map((ext) => `${command}${ext.toLowerCase()}`);

    for (const entry of pathEntries) {
      for (const candidate of candidateNames) {
        if (await isUsableCommandPath(path.join(entry, candidate))) {
          return true;
        }
      }
    }
    return false;
  }

  for (const entry of pathEntries) {
    if (await isUsableCommandPath(path.join(entry, command))) {
      return true;
    }
  }

  return false;
}
