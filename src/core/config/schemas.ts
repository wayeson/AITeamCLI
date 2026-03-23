import { z } from "zod";

export const LogLevelSchema = z.enum(["silent", "error", "warn", "info", "debug"]);

export const PolicyConfigSchema = z.object({
  allowPaths: z.array(z.string().min(1)).default([]),
  denyPaths: z.array(z.string().min(1)).default([]),
  maxReviewLoops: z.number().int().min(0).default(2),
  requireApprovalFor: z.object({
    destructiveChanges: z.boolean().default(true),
    dependencyChanges: z.boolean().default(true),
    outsideAllowedPaths: z.boolean().default(true)
  })
});

export const WorkspaceConfigSchema = z.object({
  version: z.number().int().min(1).default(1),
  workspaceDir: z.string().min(1).default(".aiteam"),
  defaultWorkflow: z.string().min(1).optional(),
  defaultContextFiles: z.array(z.string().min(1)).default([]),
  logLevel: LogLevelSchema.default("info"),
  safety: PolicyConfigSchema.default({
    allowPaths: [],
    denyPaths: [],
    maxReviewLoops: 2,
    requireApprovalFor: {
      destructiveChanges: true,
      dependencyChanges: true,
      outsideAllowedPaths: true
    }
  })
});

export const RoleAdapterSchema = z.object({
  type: z.literal("shell").default("shell"),
  command: z.string().min(1),
  args: z.array(z.string()).default([]),
  env: z.record(z.string()).default({}),
  promptTransport: z.enum(["stdin", "args", "file"]).default("stdin"),
  promptFileName: z.string().min(1).optional(),
  commandTemplate: z.string().min(1).optional(),
  expectedMode: z.enum(["headless", "interactive", "unknown"]).default("unknown"),
  successExitCodes: z.array(z.number().int()).min(1).default([0]),
  preset: z.string().min(1).optional(),
  notes: z.string().optional()
});

export const RolePermissionsSchema = z.object({
  readOnly: z.boolean().default(true),
  allowWrite: z.boolean().default(false),
  allowShell: z.boolean().default(true)
});

export const RoleSchema = z.object({
  adapter: RoleAdapterSchema,
  prompt: z.string().min(1),
  permissions: RolePermissionsSchema,
  timeoutMs: z.number().int().positive().optional(),
  env: z.record(z.string()).default({}),
  cwdStrategy: z.enum(["project", "workspace"]).default("project"),
  allowedPaths: z.array(z.string()).default([]),
  deniedPaths: z.array(z.string()).default([]),
  maxRetries: z.number().int().min(0).default(0)
});

export const RolesFileSchema = z.object({
  roles: z.record(RoleSchema)
});

export type WorkspaceConfigInput = z.infer<typeof WorkspaceConfigSchema>;
export type RolesFileInput = z.infer<typeof RolesFileSchema>;
export type PolicyConfigInput = z.infer<typeof PolicyConfigSchema>;
