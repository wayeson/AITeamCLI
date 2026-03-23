import { commandExists } from "../../utils/shell.js";
import type { RoleDefinition } from "../../types/config.js";
import { guessAdapterPreset } from "./presets.js";

export interface AdapterAvailability {
  roleName: string;
  available: boolean;
  command: string;
  interactiveRisk: "low" | "medium" | "high";
  expectedMode: "headless" | "interactive" | "unknown";
  preset?: string;
  notes?: string;
}

export async function checkAdapterAvailability(
  role: RoleDefinition
): Promise<AdapterAvailability> {
  const preset = guessAdapterPreset(role.adapter);
  const expectedMode = role.adapter.expectedMode ?? preset?.expectedMode ?? "unknown";
  return {
    roleName: role.name,
    available: await commandExists(role.adapter.command),
    command: role.adapter.command,
    interactiveRisk:
      expectedMode === "interactive" ? "high" : expectedMode === "unknown" ? "medium" : "low",
    expectedMode,
    preset: preset?.id ?? role.adapter.preset,
    notes: role.adapter.notes ?? preset?.notes
  };
}
