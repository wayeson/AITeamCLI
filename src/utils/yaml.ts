import fs from "fs-extra";
import yaml from "js-yaml";
import { AITeamError } from "./errors.js";
import { writeTextFile } from "./fs.js";

export async function readYamlFile<T>(filePath: string): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return yaml.load(raw) as T;
  } catch (error) {
    throw new AITeamError(
      "yaml_read_failed",
      `Failed to read YAML file at ${filePath}: ${(error as Error).message}`
    );
  }
}

export async function writeYamlFile(filePath: string, value: unknown): Promise<void> {
  await writeTextFile(filePath, yaml.dump(value, { lineWidth: 100 }));
}
