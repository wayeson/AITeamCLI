import yaml from "js-yaml";
import { AITeamError } from "../../utils/errors.js";

export type PromptVariables = Record<string, unknown>;

function serializeValue(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => serializeValue(item)).join("\n");
  }
  return yaml.dump(value, { lineWidth: 100 }).trim();
}

export function renderTemplate(template: string, variables: PromptVariables): string {
  const missing = new Set<string>();
  const rendered = template.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_match, key: string) => {
    if (!(key in variables)) {
      missing.add(key);
      return "";
    }
    return serializeValue(variables[key]);
  });

  if (missing.size > 0) {
    throw new AITeamError(
      "prompt_variable_missing",
      `Prompt template references missing variables: ${Array.from(missing).sort().join(", ")}`
    );
  }

  return rendered;
}
