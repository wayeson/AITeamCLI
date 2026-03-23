import { describe, expect, test } from "vitest";
import { ShellAdapter } from "../src/core/adapters/shell-adapter.js";
import { fixturePath } from "./helpers/temp-workspace.js";

describe("shell adapter", () => {
  test("executes a command and captures stdout", async () => {
    const adapter = new ShellAdapter();
    const result = await adapter.execute({
      adapter: {
        type: "shell",
        command: "node",
        args: [fixturePath("mock-success.mjs")],
        env: {},
        promptTransport: "stdin"
      },
      role: {
        name: "planner",
        adapter: {
          type: "shell",
          command: "node",
          args: [fixturePath("mock-success.mjs")],
          env: {},
          promptTransport: "stdin"
        },
        prompt: "prompts/planner.md",
        permissions: {
          readOnly: true,
          allowWrite: false,
          allowShell: true
        },
        env: {},
        cwdStrategy: "project",
        allowedPaths: [],
        deniedPaths: [],
        maxRetries: 0
      },
      workflow: {
        version: 1,
        name: "test",
        contextFiles: [],
        steps: []
      },
      step: {
        id: "plan",
        role: "planner",
        mode: "sequential",
        input: [],
        output: "plan.md",
        retries: 0,
        continueOnError: false,
        approvalRequired: false
      },
      cwd: process.cwd(),
      prompt: "hello",
      promptFilePath: fixturePath("mock-success.mjs"),
      env: {},
      timeoutMs: 10000
    });

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("hello");
  });
});
