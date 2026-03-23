import { Command } from "commander";
import { listAdapterPresets } from "../../core/adapters/presets.js";
import { addExamples } from "../help.js";
import { info } from "../output.js";

export function registerAdaptersCommands(program: Command): void {
  const adapters = program
    .command("adapters")
    .description("Inspect supported adapter types and example presets");
  addExamples(adapters, ["aiteam adapters list"]);

  const listCommand = adapters
    .command("list")
    .description("List the built-in shell adapter and thin preset hints")
    .action(() => {
      info("shell");
      info("  transport modes: stdin, args, file, command_template");
      info("  notes: Shell-first execution with best-effort headless support. Command templates are configurable per role.");

      for (const preset of listAdapterPresets()) {
        info(
          [
            "",
            `${preset.id}`,
            `  label: ${preset.label}`,
            `  expected mode: ${preset.expectedMode}`,
            `  recommended transports: ${preset.recommendedPromptTransports.join(", ")}`,
            `  notes: ${preset.notes}`
          ].join("\n")
        );
      }
    });
  addExamples(listCommand, ["aiteam adapters list"]);
}
