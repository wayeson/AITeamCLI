import type { RoleAdapterDefinition, RoleDefinition } from "./config.js";
import type { WorkflowDefinition, WorkflowStepDefinition } from "./workflow.js";

export interface AdapterInvocation {
  adapter: RoleAdapterDefinition;
  role: RoleDefinition;
  workflow: WorkflowDefinition;
  step: WorkflowStepDefinition;
  cwd: string;
  task: string;
  prompt: string;
  promptFilePath: string;
  env: Record<string, string>;
  timeoutMs: number;
}

export type AdapterExecutionStrategy = "stdin" | "args" | "file" | "command_template";

export interface AdapterResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  timedOut: boolean;
  killed: boolean;
  strategy: AdapterExecutionStrategy;
  shell: boolean;
  commandPreview: string;
  command: string;
  args: string[];
}
