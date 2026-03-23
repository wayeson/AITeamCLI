import type { RoleDefinition, WorkspaceBundle } from "../../types/config.js";
import { AITeamError } from "../../utils/errors.js";

export function resolveRole(bundle: WorkspaceBundle, roleName: string): RoleDefinition {
  const role = bundle.roles[roleName];
  if (!role) {
    throw new AITeamError("role_not_found", `Role "${roleName}" is not defined in roles.yaml`);
  }
  return role;
}
