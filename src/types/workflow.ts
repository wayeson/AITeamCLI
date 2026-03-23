export type WorkflowStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped"
  | "needs_changes"
  | "awaiting_approval";

export type WorkflowStepMode = "sequential" | "parallel";

export interface WorkflowCondition {
  step: string;
  status: WorkflowStepStatus;
}

export interface WorkflowStepInputSource {
  step?: string;
  file?: string;
}

export interface ReviewLoopTrigger {
  mode: "keyword";
  value: string;
  approvalValue?: string;
}

export interface ReviewLoopDefinition {
  targetStep: string;
  maxLoops?: number;
  trigger: ReviewLoopTrigger;
}

export interface WorkflowStepDefinition {
  id: string;
  name?: string;
  role: string;
  mode: WorkflowStepMode;
  parallelGroup?: string;
  output: string;
  prompt?: string;
  input: WorkflowStepInputSource[];
  retries: number;
  continueOnError: boolean;
  approvalRequired: boolean;
  when?: WorkflowCondition;
  reviewLoop?: ReviewLoopDefinition;
}

export interface WorkflowDefaults {
  approvalMode?: "manual" | "on-failure" | "never";
}

export interface WorkflowDefinition {
  version: number;
  name: string;
  description?: string;
  defaults?: WorkflowDefaults;
  contextFiles: string[];
  steps: WorkflowStepDefinition[];
}

export interface LoadedWorkflow {
  filePath: string;
  definition: WorkflowDefinition;
}
