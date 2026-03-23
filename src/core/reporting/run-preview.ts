import type { WorkspaceBundle } from "../../types/config.js";
import type { LoadedWorkflow } from "../../types/workflow.js";
import type { RunState } from "../../types/run.js";
import { checkAdapterAvailability } from "../adapters/availability.js";

function formatInputs(step: LoadedWorkflow["definition"]["steps"][number]): string {
  if (step.input.length === 0) {
    return "(none)";
  }

  return step.input
    .map((input) => {
      if (input.step) {
        return `step:${input.step}`;
      }
      if (input.file) {
        return `file:${input.file}`;
      }
      return "(unknown)";
    })
    .join(", ");
}

export async function renderDryRunPreview(
  bundle: WorkspaceBundle,
  workflow: LoadedWorkflow,
  state: RunState
): Promise<string> {
  const lines = [
    `Workflow: ${workflow.definition.name}`,
    `Run: ${state.runId}`,
    `Mode: dry-run`,
    `Steps: ${workflow.definition.steps.length}`,
    ""
  ];

  lines.push("Resolved steps:");
  for (const step of workflow.definition.steps) {
    const role = bundle.roles[step.role];
    const attempt = state.steps[step.id]?.attempts.at(-1);
    const availability = await checkAdapterAvailability(role);
    lines.push(`- ${step.id} (${step.role})`);
    lines.push(`  mode: ${step.mode}`);
    lines.push(`  write-capable: ${role.permissions.allowWrite}`);
    lines.push(`  adapter: ${role.adapter.type}${role.adapter.preset ? `/${role.adapter.preset}` : ""}`);
    lines.push(`  strategy: ${attempt?.strategy ?? (role.adapter.commandTemplate ? "command_template" : role.adapter.promptTransport)}`);
    lines.push(`  prompt: ${step.prompt ?? role.prompt}`);
    lines.push(`  inputs: ${formatInputs(step)}`);
    lines.push(`  output: artifacts/${step.output}`);
    lines.push(`  approval: ${step.approvalRequired ? "required" : "none"}`);
    lines.push(`  command: ${attempt?.commandPreview ?? role.adapter.command}`);
    if (!availability.available) {
      lines.push(`  warning: command "${availability.command}" is not currently available in PATH`);
    } else if (availability.interactiveRisk !== "low") {
      lines.push(`  warning: headless compatibility is ${availability.expectedMode}; verify this CLI supports non-interactive execution`);
    }
  }

  const riskySteps = workflow.definition.steps.filter((step) => bundle.roles[step.role].permissions.allowWrite);
  if (riskySteps.length > 0) {
    lines.push("");
    lines.push("Risk notes:");
    for (const step of riskySteps) {
      lines.push(`- ${step.id} is write-capable via role "${step.role}"`);
    }
  }

  return lines.join("\n");
}
