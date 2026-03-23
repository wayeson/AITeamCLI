import type { PolicyConfig } from "../../types/config.js";
import type { ReviewLoopDefinition } from "../../types/workflow.js";

export type ReviewDecision = "APPROVED" | "NEEDS_CHANGES" | "UNKNOWN";

export function parseReviewDecision(
  reviewLoop: ReviewLoopDefinition,
  output: string
): ReviewDecision {
  const approvalValue = reviewLoop.trigger.approvalValue ?? "AI_TEAM_DECISION: APPROVED";
  if (output.includes(reviewLoop.trigger.value)) {
    return "NEEDS_CHANGES";
  }
  if (output.includes(approvalValue)) {
    return "APPROVED";
  }
  return "UNKNOWN";
}

export function resolveMaxReviewLoops(
  reviewLoop: ReviewLoopDefinition,
  policies: PolicyConfig
): number {
  return Math.min(reviewLoop.maxLoops ?? policies.maxReviewLoops, policies.maxReviewLoops);
}
