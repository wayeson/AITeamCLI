import type { WorkspaceBundle } from "../../types/config.js";
import type { WorkspaceCheck } from "./workspace-validation.js";
import { validateWorkspaceBundle } from "./workspace-validation.js";

export type DoctorIssue = WorkspaceCheck;

export async function runDoctor(bundle: WorkspaceBundle): Promise<DoctorIssue[]> {
  return validateWorkspaceBundle(bundle, {
    includeEnvironment: true
  });
}
