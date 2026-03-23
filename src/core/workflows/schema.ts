import { z } from "zod";

const StepStatusEnum = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
  "needs_changes",
  "awaiting_approval"
]);

const RawWorkflowConditionSchema = z.union([
  z.object({
    step: z.string().min(1),
    status: StepStatusEnum
  }),
  z.object({
    stepStatus: z.object({
      step: z.string().min(1),
      equals: StepStatusEnum
    })
  })
]);

export const WorkflowConditionSchema = RawWorkflowConditionSchema.transform((value) => {
  if ("stepStatus" in value) {
    return {
      step: value.stepStatus.step,
      status: value.stepStatus.equals
    };
  }

  return value;
});

const WorkflowInputSourceSchema = z.union([
  z.object({
    step: z.string().min(1)
  }),
  z.object({
    file: z.string().min(1)
  })
]);

const LegacyStepInputsSchema = z.object({
  fromSteps: z.array(z.string().min(1)).default([]),
  files: z.array(z.string().min(1)).default([])
});

const RawWorkflowStepSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).optional(),
  role: z.string().min(1),
  mode: z.enum(["sequential", "parallel"]).default("sequential"),
  parallelGroup: z.string().min(1).optional(),
  input: z.array(WorkflowInputSourceSchema).optional(),
  inputs: LegacyStepInputsSchema.optional(),
  output: z.string().min(1),
  prompt: z.string().min(1).optional(),
  retries: z.number().int().min(0).default(0),
  continueOnError: z.boolean().default(false),
  approval: z.boolean().default(false),
  approvalRequired: z.boolean().optional(),
  when: WorkflowConditionSchema.optional(),
  reviewLoop: z
    .object({
      targetStep: z.string().min(1),
      maxLoops: z.number().int().min(1).optional(),
      trigger: z.object({
        mode: z.literal("keyword").default("keyword"),
        value: z.string().min(1),
        approvalValue: z.string().min(1).optional()
      })
    })
    .optional()
});

export const WorkflowStepSchema = RawWorkflowStepSchema.transform((value) => {
  const legacyInput = [
    ...(value.inputs?.fromSteps ?? []).map((step) => ({ step })),
    ...(value.inputs?.files ?? []).map((file) => ({ file }))
  ];

  return {
    id: value.id,
    name: value.name,
    role: value.role,
    mode: value.mode,
    parallelGroup: value.parallelGroup ?? (value.mode === "parallel" ? value.id : undefined),
    input: value.input ?? legacyInput,
    output: value.output,
    prompt: value.prompt,
    retries: value.retries,
    continueOnError: value.continueOnError,
    approvalRequired: value.approvalRequired ?? value.approval,
    when: value.when,
    reviewLoop: value.reviewLoop
  };
});

export const WorkflowSchema = z.object({
  version: z.number().int().min(1).default(1),
  name: z.string().min(1),
  description: z.string().optional(),
  defaults: z
    .object({
      approvalMode: z.enum(["manual", "on-failure", "never"]).default("manual")
    })
    .optional(),
  contextFiles: z.array(z.string().min(1)).default([]),
  steps: z.array(WorkflowStepSchema).min(1)
});
