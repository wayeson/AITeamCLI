#!/usr/bin/env node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const programModule = await import(pathToFileURL(path.join(repoRoot, "dist", "cli", "program.js")).href);
const runCli = programModule.runCli;

async function captureRun(args) {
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

  try {
    process.exitCode = 0;
    await runCli(["node", "aiteam", ...args]);
  } finally {
    process.stdout.write = originalStdoutWrite;
    process.stderr.write = originalStderrWrite;
  }

  return {
    stdout,
    stderr,
    exitCode: process.exitCode ?? 0
  };
}

const originalCwd = process.cwd();
const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "aiteam-release-smoke-"));

try {
  process.chdir(tempRoot);

  for (const args of [
    ["init"],
    ["validate", "--workflow", "plan-implement-review"]
  ]) {
    const result = await captureRun(args);
    if (result.exitCode !== 0) {
      throw new Error(`Smoke command failed: aiteam ${args.join(" ")}\n${result.stdout}${result.stderr}`.trim());
    }
  }

  const dryRun = await captureRun([
    "run",
    "plan-implement-review",
    "--task",
    "Release smoke test task",
    "--dry-run",
    "--output",
    "json"
  ]);
  if (dryRun.exitCode !== 0) {
    throw new Error(`Smoke dry-run command failed.\n${dryRun.stdout}${dryRun.stderr}`.trim());
  }

  const summary = JSON.parse(dryRun.stdout);
  const runId = summary.runId;
  if (!runId) {
    throw new Error("Smoke workspace run did not return a runId.");
  }

  for (const args of [
    ["inspect", runId, "--json"],
    ["report", runId]
  ]) {
    const result = await captureRun(args);
    if (result.exitCode !== 0) {
      throw new Error(`Smoke command failed: aiteam ${args.join(" ")}\n${result.stdout}${result.stderr}`.trim());
    }
  }
} finally {
  process.chdir(originalCwd);
}

process.stdout.write(`Workspace smoke passed (${tempRoot})\n`);
