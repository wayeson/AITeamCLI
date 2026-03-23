export type LogLevel = "silent" | "error" | "warn" | "info" | "debug";

export type PromptTransport = "stdin" | "args" | "file";
export type AdapterType = "shell";
export type CwdStrategy = "project" | "workspace";
export type AdapterExpectedMode = "headless" | "interactive" | "unknown";

export interface WorkspaceConfig {
  version: number;
  workspaceDir: string;
  defaultWorkflow?: string;
  defaultContextFiles: string[];
  logLevel: LogLevel;
  safety: PolicyConfig;
}

export interface RoleAdapterDefinition {
  type: AdapterType;
  command: string;
  args: string[];
  env: Record<string, string>;
  promptTransport: PromptTransport;
  promptFileName?: string;
  commandTemplate?: string;
  expectedMode: AdapterExpectedMode;
  successExitCodes: number[];
  preset?: string;
  notes?: string;
}

export interface RolePermissions {
  readOnly: boolean;
  allowWrite: boolean;
  allowShell: boolean;
}

export interface PolicyApprovalConfig {
  destructiveChanges: boolean;
  dependencyChanges: boolean;
  outsideAllowedPaths: boolean;
}

export interface PolicyConfig {
  allowPaths: string[];
  denyPaths: string[];
  maxReviewLoops: number;
  requireApprovalFor: PolicyApprovalConfig;
}

export interface RoleDefinition {
  name: string;
  prompt: string;
  adapter: RoleAdapterDefinition;
  permissions: RolePermissions;
  timeoutMs?: number;
  env: Record<string, string>;
  cwdStrategy: CwdStrategy;
  allowedPaths: string[];
  deniedPaths: string[];
  maxRetries: number;
}

export interface WorkspacePaths {
  projectRoot: string;
  aiTeamDir: string;
  configPath: string;
  rolesPath: string;
  statePath: string;
  workflowsDir: string;
  promptsDir: string;
  contextDir: string;
  runsDir: string;
}

export interface WorkspaceBundle {
  paths: WorkspacePaths;
  config: WorkspaceConfig;
  roles: Record<string, RoleDefinition>;
  policies: PolicyConfig;
}
