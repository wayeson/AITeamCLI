import { execa, type ExecaError } from "execa";
import type { Adapter } from "./adapter.js";
import type { AdapterInvocation, AdapterResult } from "../../types/results.js";
import { buildShellExecutionPlan } from "./shell-invocation.js";

function normalizeIo(value: string | Uint8Array | unknown[] | undefined): string {
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof Uint8Array) {
    return Buffer.from(value).toString("utf8");
  }
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).join("\n");
  }
  return "";
}

export class ShellAdapter implements Adapter {
  public async execute(invocation: AdapterInvocation): Promise<AdapterResult> {
    const started = Date.now();
    const plan = buildShellExecutionPlan(invocation);

    try {
      const result = await execa(plan.command, plan.args, {
        cwd: invocation.cwd,
        env: plan.env,
        reject: false,
        input: plan.input,
        timeout: invocation.timeoutMs,
        shell: plan.shell,
        cleanup: true,
        forceKillAfterDelay: 5000
      });

      return {
        stdout: normalizeIo(result.stdout),
        stderr: normalizeIo(result.stderr),
        exitCode: result.exitCode ?? 0,
        durationMs: Date.now() - started,
        timedOut: false,
        killed: false,
        strategy: plan.strategy,
        shell: plan.shell,
        commandPreview: plan.commandPreview,
        command: plan.command,
        args: plan.args
      };
    } catch (error) {
      const execaError = error as ExecaError;
      return {
        stdout: normalizeIo(execaError.stdout),
        stderr: normalizeIo(execaError.stderr) || execaError.message,
        exitCode: execaError.exitCode ?? -1,
        durationMs: Date.now() - started,
        timedOut: Boolean(execaError.timedOut),
        killed: Boolean(execaError.isCanceled),
        strategy: plan.strategy,
        shell: plan.shell,
        commandPreview: plan.commandPreview,
        command: plan.command,
        args: plan.args
      };
    }
  }
}
