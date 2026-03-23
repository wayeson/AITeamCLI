import type { RoleAdapterDefinition } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";
import type { Adapter } from "./adapter.js";
import { ShellAdapter } from "./shell-adapter.js";

export function createAdapter(definition: RoleAdapterDefinition): Adapter {
  if (definition.type === "shell") {
    return new ShellAdapter();
  }

  throw new AITeamError("adapter_type_not_supported", `Adapter type "${definition.type}" is not supported`);
}
