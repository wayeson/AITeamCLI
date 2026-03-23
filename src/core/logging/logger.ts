import path from "node:path";
import pino from "pino";
import fs from "fs-extra";
import type { LogLevel } from "../../types/config.js";

export async function createRunLogger(logFilePath: string, level: LogLevel = "info"): Promise<pino.Logger> {
  await fs.ensureDir(path.dirname(logFilePath));
  return pino(
    {
      level
    },
    pino.destination({
      dest: logFilePath,
      sync: true
    })
  );
}
