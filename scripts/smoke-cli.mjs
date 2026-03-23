#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const programModule = await import(pathToFileURL(path.join(repoRoot, "dist", "cli", "program.js")).href);
const runCli = programModule.runCli;

async function run(args) {
  let stdout = "";
  let stderr = "";
  const originalStdoutWrite = process.stdout.write.bind(process.stdout);
  const originalStderrWrite = process.stderr.write.bind(process.stderr);

  process.stdout.write = ((chunk, encoding, callback) => {
    stdout += String(chunk);
    if (typeof callback === "function") {
      callback();
    }
    return true;
  });
  process.stderr.write = ((chunk, encoding, callback) => {
    stderr += String(chunk);
    if (typeof callback === "function") {
      callback();
    }
    return true;
  });

  process.exitCode = 0;
  try {
    await runCli(["node", "aiteam", ...args]);
  } finally {
    process.stdout.write = originalStdoutWrite;
    process.stderr.write = originalStderrWrite;
  }

  if (process.exitCode && process.exitCode !== 0) {
    throw new Error(`Smoke command failed: aiteam ${args.join(" ")}\n${stdout}${stderr}`.trim());
  }
}

await run(["--help"]);
await run(["init", "--help"]);
await run(["run", "--help"]);
await run(["doctor", "--help"]);
await run(["inspect", "--help"]);

console.log("CLI help smoke passed");
