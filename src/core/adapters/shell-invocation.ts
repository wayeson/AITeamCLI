import type { AdapterInvocation, AdapterExecutionStrategy } from "../../types/results.js";
import { replaceTemplateVars, replaceTemplateVarsInRecord } from "./template-vars.js";

export interface ShellExecutionPlan {
  strategy: AdapterExecutionStrategy;
  command: string;
  args: string[];
  shell: boolean;
  input?: string;
  env: Record<string, string>;
  commandPreview: string;
}

function sanitizeEnv(values: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
}

function shellQuote(value: string): string {
  if (process.platform === "win32") {
    return `"${value.replace(/"/g, '\\"')}"`;
  }

  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function joinPreview(command: string, args: string[], suffix?: string): string {
  const joined = [shellQuote(command), ...args.map(shellQuote)].join(" ").trim();
  return suffix ? `${joined} ${suffix}`.trim() : joined;
}

function buildTemplateVariables(invocation: AdapterInvocation): Record<string, string> {
  return {
    cmd: invocation.adapter.command,
    prompt: invocation.prompt,
    prompt_file: invocation.promptFilePath,
    stdin_file: invocation.promptFilePath,
    task: invocation.task,
    run_id: invocation.workflow.name
  };
}

function buildPreviewVariables(invocation: AdapterInvocation): Record<string, string> {
  return {
    cmd: invocation.adapter.command,
    prompt: "<prompt>",
    prompt_file: invocation.promptFilePath,
    stdin_file: invocation.promptFilePath,
    task: "<task>",
    run_id: invocation.workflow.name
  };
}

function buildDirectArgs(invocation: AdapterInvocation, preview = false): string[] {
  const variables = preview ? buildPreviewVariables(invocation) : buildTemplateVariables(invocation);
  const rendered = invocation.adapter.args.map((arg) => replaceTemplateVars(arg, variables));

  if (invocation.adapter.promptTransport === "args") {
    const containsPromptVariable = invocation.adapter.args.some((arg) => arg.includes("{{prompt}}"));
    if (!containsPromptVariable) {
      rendered.push(variables.prompt);
    }
  }

  if (invocation.adapter.promptTransport === "file") {
    const containsPromptFileVariable = invocation.adapter.args.some((arg) => arg.includes("{{prompt_file}}"));
    if (!containsPromptFileVariable) {
      rendered.push(variables.prompt_file);
    }
  }

  return rendered;
}

function buildTemplateCommand(invocation: AdapterInvocation, preview = false): string {
  const template = invocation.adapter.commandTemplate;
  if (!template) {
    return "";
  }

  const variables = preview ? buildPreviewVariables(invocation) : buildTemplateVariables(invocation);
  const quoted = Object.fromEntries(
    Object.entries(variables).map(([key, value]) => [key, shellQuote(value)])
  );
  return replaceTemplateVars(template, quoted);
}

export function buildShellExecutionPlan(invocation: AdapterInvocation): ShellExecutionPlan {
  const env = sanitizeEnv({
    ...process.env,
    ...replaceTemplateVarsInRecord(invocation.adapter.env, buildTemplateVariables(invocation)),
    ...invocation.env
  });

  if (invocation.adapter.commandTemplate) {
    return {
      strategy: "command_template",
      command: buildTemplateCommand(invocation),
      args: [],
      shell: true,
      input: invocation.adapter.promptTransport === "stdin" ? invocation.prompt : undefined,
      env,
      commandPreview: buildTemplateCommand(invocation, true)
    };
  }

  const args = buildDirectArgs(invocation);
  const previewArgs = buildDirectArgs(invocation, true);

  if (invocation.adapter.promptTransport === "stdin") {
    return {
      strategy: "stdin",
      command: invocation.adapter.command,
      args,
      shell: false,
      input: invocation.prompt,
      env,
      commandPreview: joinPreview(invocation.adapter.command, previewArgs, "[prompt via stdin]")
    };
  }

  if (invocation.adapter.promptTransport === "file") {
    return {
      strategy: "file",
      command: invocation.adapter.command,
      args,
      shell: false,
      env,
      commandPreview: joinPreview(invocation.adapter.command, previewArgs)
    };
  }

  return {
    strategy: "args",
    command: invocation.adapter.command,
    args,
    shell: false,
    env,
    commandPreview: joinPreview(invocation.adapter.command, previewArgs)
  };
}
