import { describe, expect, test } from "vitest";
import { buildShellExecutionPlan } from "../src/core/adapters/shell-invocation.js";
import { fixturePath } from "./helpers/temp-workspace.js";

function createInvocation() {
  return {
    adapter: {
      type: "shell" as const,
      command: "codex",
      args: ["run", "--task", "{{task}}"],
      env: {
        ROLE_NAME: "{{run_id}}"
      },
      promptTransport: "args" as const,
      commandTemplate: undefined,
      expectedMode: "headless" as const,
      successExitCodes: [0]
    },
    role: {
      name: "implementer",
      adapter: {
        type: "shell" as const,
        command: "codex",
        args: [],
        env: {},
        promptTransport: "stdin" as const,
        expectedMode: "headless" as const,
        successExitCodes: [0]
      },
      prompt: "prompts/implementer.md",
      permissions: {
        readOnly: false,
        allowWrite: true,
        allowShell: true
      },
      env: {},
      cwdStrategy: "project" as const,
      allowedPaths: [],
      deniedPaths: [],
      maxRetries: 1
    },
    workflow: {
      version: 1,
      name: "plan-implement-review",
      contextFiles: [],
      steps: []
    },
    step: {
      id: "implement",
      role: "implementer",
      mode: "sequential" as const,
      input: [],
      output: "implementation.md",
      retries: 0,
      continueOnError: false,
      approvalRequired: false
    },
    cwd: process.cwd(),
    task: "Fix the command construction",
    prompt: "Prompt body",
    promptFilePath: fixturePath("mock-success.mjs"),
    env: {},
    timeoutMs: 10_000
  };
}

describe("shell invocation plan", () => {
  test("renders direct args safely without string concatenation", () => {
    const plan = buildShellExecutionPlan(createInvocation());

    expect(plan.strategy).toBe("args");
    expect(plan.command).toBe("codex");
    expect(plan.args).toEqual(["run", "--task", "Fix the command construction", "Prompt body"]);
    expect(plan.shell).toBe(false);
    expect(plan.env.ROLE_NAME).toBe("plan-implement-review");
  });

  test("renders command templates as shell plans with preview placeholders", () => {
    const invocation = createInvocation();
    invocation.adapter.commandTemplate = "{{cmd}} --prompt-file {{prompt_file}} --task {{task}}";
    invocation.adapter.promptTransport = "file";

    const plan = buildShellExecutionPlan(invocation);

    expect(plan.strategy).toBe("command_template");
    expect(plan.shell).toBe(true);
    expect(plan.command).toContain("--prompt-file");
    expect(plan.command).toContain(invocation.promptFilePath);
    expect(plan.commandPreview).toContain("<task>");
  });
});
