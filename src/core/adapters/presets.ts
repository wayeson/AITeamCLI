import path from "node:path";
import type { AdapterExpectedMode, PromptTransport, RoleAdapterDefinition } from "../../types/config.js";

export interface AdapterPresetDefinition {
  id: string;
  label: string;
  expectedMode: AdapterExpectedMode;
  recommendedPromptTransports: PromptTransport[];
  notes: string;
}

const PRESETS: Record<string, AdapterPresetDefinition> = {
  claude: {
    id: "claude",
    label: "Claude Code",
    expectedMode: "unknown",
    recommendedPromptTransports: ["stdin", "file"],
    notes: "Best effort only. Verify the installed Claude CLI version supports non-interactive stdin or prompt-file execution."
  },
  codex: {
    id: "codex",
    label: "Codex CLI",
    expectedMode: "unknown",
    recommendedPromptTransports: ["stdin", "file"],
    notes: "Best effort only. Verify the installed Codex CLI version supports the chosen invocation mode."
  },
  gemini: {
    id: "gemini",
    label: "Gemini CLI",
    expectedMode: "unknown",
    recommendedPromptTransports: ["stdin", "file"],
    notes: "Best effort only. Verify prompt-file or stdin support for your installed Gemini CLI."
  },
  aider: {
    id: "aider",
    label: "Aider",
    expectedMode: "interactive",
    recommendedPromptTransports: ["file"],
    notes: "Aider often expects an interactive session. A wrapper script or dedicated headless flags may be needed."
  },
  opencode: {
    id: "opencode",
    label: "OpenCode",
    expectedMode: "unknown",
    recommendedPromptTransports: ["stdin", "file"],
    notes: "Best effort only. Verify non-interactive support and command flags for your installed version."
  }
};

function normalizeKey(value?: string): string | undefined {
  return value?.trim().toLowerCase();
}

export function getAdapterPreset(presetOrCommand?: string): AdapterPresetDefinition | undefined {
  const key = normalizeKey(presetOrCommand);
  if (!key) {
    return undefined;
  }
  return PRESETS[key];
}

export function guessAdapterPreset(adapter: RoleAdapterDefinition): AdapterPresetDefinition | undefined {
  return getAdapterPreset(adapter.preset) ?? getAdapterPreset(path.basename(adapter.command));
}

export function listAdapterPresets(): AdapterPresetDefinition[] {
  return Object.values(PRESETS);
}
