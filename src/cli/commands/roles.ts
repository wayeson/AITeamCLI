import { Command } from "commander";
import { loadWorkspaceBundle } from "../../core/config/loader.js";
import { RolesFileSchema } from "../../core/config/schemas.js";
import { AITeamError } from "../../utils/errors.js";
import { readYamlFile, writeYamlFile } from "../../utils/yaml.js";
import { addExamples } from "../help.js";
import { info, success, warn } from "../output.js";

interface RoleSetOptions {
  adapter?: string;
  cmd?: string;
  arg?: string[];
  transport?: "stdin" | "args" | "file";
  template?: string;
  clearTemplate?: boolean;
  expectedMode?: "headless" | "interactive" | "unknown";
  preset?: string;
  successExitCode?: string[];
  prompt?: string;
  timeout?: string;
  readOnly?: boolean;
  allowWrite?: boolean;
  allowShell?: boolean;
  denyShell?: boolean;
  cwd?: "project" | "workspace";
}

export function registerRolesCommands(program: Command): void {
  const roles = program.command("roles").description("Inspect and update role assignments");
  addExamples(roles, [
    "aiteam roles list",
    "aiteam roles set implementer --cmd codex --allow-write",
    "aiteam roles set reviewer --cmd examples/wrappers/prompt-file-wrapper.sh --transport file --template \"{{cmd}} {{prompt_file}}\""
  ]);

  const listCommand = roles
    .command("list")
    .description("List configured roles")
    .action(async () => {
      const bundle = await loadWorkspaceBundle();
      for (const role of Object.values(bundle.roles)) {
        const commandDisplay = [role.adapter.command, ...role.adapter.args].join(" ").trim();
        info(
          [
            `${role.name}`,
            `  adapter: ${role.adapter.type}`,
            `  command: ${commandDisplay}`,
            `  transport: ${role.adapter.commandTemplate ? "command_template" : role.adapter.promptTransport}`,
            `  expected mode: ${role.adapter.expectedMode}`,
            `  preset: ${role.adapter.preset ?? "(none)"}`,
            `  prompt: ${role.prompt}`,
            `  permissions: read_only=${role.permissions.readOnly} allow_write=${role.permissions.allowWrite} allow_shell=${role.permissions.allowShell}`,
            role.adapter.commandTemplate ? `  template: ${role.adapter.commandTemplate}` : undefined,
            `  success exit codes: ${role.adapter.successExitCodes.join(", ")}`,
            `  retries: ${role.maxRetries}`
          ]
            .filter((line): line is string => Boolean(line))
            .join("\n")
        );
      }
    });
  addExamples(listCommand, ["aiteam roles list"]);

  const setCommand = roles
    .command("set")
    .description("Assign or update one role command, prompt, or execution policy")
    .argument("<role>", "Role name")
    .option("--adapter <type>", "Adapter type", "shell")
    .option("--cmd <command>", "Command to invoke for the role")
    .option("--arg <args...>", "Adapter arguments")
    .option("--transport <mode>", "Prompt transport: stdin, args, or file")
    .option("--template <template>", "Command template, for example: {{cmd}} --prompt-file {{prompt_file}}")
    .option("--clear-template", "Remove any existing command template")
    .option("--expected-mode <mode>", "Expected CLI mode: headless, interactive, or unknown")
    .option("--preset <name>", "Record a thin preset hint such as claude, codex, gemini, aider, or opencode")
    .option("--success-exit-code <codes...>", "Explicit success exit codes for this role")
    .option("--prompt <path>", "Prompt file override")
    .option("--timeout <ms>", "Timeout override in milliseconds")
    .option("--read-only", "Mark the role as read-only")
    .option("--allow-write", "Allow the role to write to the repository")
    .option("--allow-shell", "Allow the role to execute shell-oriented adapters")
    .option("--deny-shell", "Mark the role as not intended for shell access")
    .option("--cwd <strategy>", "Execution cwd strategy: project or workspace")
    .action(async (roleName: string, options: RoleSetOptions) => {
      const bundle = await loadWorkspaceBundle();
      if (!bundle.roles[roleName]) {
        throw new AITeamError("role_not_found", `Role "${roleName}" does not exist`);
      }

      const raw = await readYamlFile<unknown>(bundle.paths.rolesPath);
      const parsed = RolesFileSchema.parse(raw);
      const role = parsed.roles[roleName];

      role.adapter.type = options.adapter === "shell" ? "shell" : role.adapter.type;
      if (options.cmd) {
        role.adapter.command = options.cmd;
      }
      if (options.arg) {
        role.adapter.args = options.arg;
      }
      if (options.transport) {
        role.adapter.promptTransport = options.transport;
      }
      if (options.template) {
        role.adapter.commandTemplate = options.template;
      }
      if (options.clearTemplate) {
        delete role.adapter.commandTemplate;
      }
      if (options.expectedMode) {
        role.adapter.expectedMode = options.expectedMode;
      }
      if (options.preset) {
        role.adapter.preset = options.preset;
      }
      if (options.successExitCode) {
        role.adapter.successExitCodes = options.successExitCode.map((value) => {
          const parsed = Number.parseInt(value, 10);
          if (Number.isNaN(parsed)) {
            throw new AITeamError("role_exit_code_invalid", `Invalid success exit code: ${value}`);
          }
          return parsed;
        });
      }
      if (options.prompt) {
        role.prompt = options.prompt;
      }
      if (options.timeout) {
        role.timeoutMs = Number.parseInt(options.timeout, 10);
      }
      if (options.cwd) {
        role.cwdStrategy = options.cwd;
      }
      if (options.readOnly) {
        role.permissions.readOnly = true;
        role.permissions.allowWrite = false;
      }
      if (options.allowWrite) {
        role.permissions.allowWrite = true;
        role.permissions.readOnly = false;
        if (roleName !== "implementer") {
          warn(`Role "${roleName}" is now write-capable. This weakens the default safety posture.`);
        }
      }
      if (options.allowShell) {
        role.permissions.allowShell = true;
      }
      if (options.denyShell) {
        role.permissions.allowShell = false;
      }

      await writeYamlFile(bundle.paths.rolesPath, parsed);
      success(`Updated role "${roleName}"`);
    });
  addExamples(setCommand, [
    "aiteam roles set planner --cmd claude --read-only",
    "aiteam roles set implementer --cmd codex --allow-write --transport file --template \"{{cmd}} --prompt-file {{prompt_file}}\"",
    "aiteam roles set qa --cmd gemini --expected-mode unknown"
  ]);
}
