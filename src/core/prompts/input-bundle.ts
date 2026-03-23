import path from "node:path";
import fs from "fs-extra";
import type { PolicyConfig, WorkspaceBundle } from "../../types/config.js";
import type { RunState } from "../../types/run.js";
import type { WorkflowStepDefinition } from "../../types/workflow.js";
import type { RunPaths } from "../runs/artifacts.js";
import { renderGitSummary } from "../git/context.js";
import { AITeamError } from "../../utils/errors.js";
import { indentBlock } from "../../utils/text.js";

interface SectionFile {
  path: string;
  content: string;
  truncated: boolean;
  originalChars: number;
  summary?: string;
}

const MAX_CONTEXT_FILE_CHARS = 4000;
const MAX_PREVIOUS_OUTPUT_CHARS = 6000;

function truncateContent(content: string, maxChars: number): {
  value: string;
  truncated: boolean;
} {
  if (content.length <= maxChars) {
    return {
      value: content,
      truncated: false
    };
  }

  return {
    value: `${content.slice(0, maxChars)}\n\n[truncated ${content.length - maxChars} chars]`,
    truncated: true
  };
}

async function collectFiles(
  baseDir: string,
  files: string[],
  description: string,
  maxChars: number,
  summaryByPath?: Record<string, string | undefined>
): Promise<SectionFile[]> {
  const results: SectionFile[] = [];
  for (const file of files) {
    const absolutePath = path.isAbsolute(file) ? file : path.resolve(baseDir, file);
    if (!(await fs.pathExists(absolutePath))) {
      throw new AITeamError(
        "input_bundle_file_missing",
        `${description} not found: ${absolutePath}`
      );
    }

    const raw = await fs.readFile(absolutePath, "utf8");
    const truncated = truncateContent(raw, maxChars);
    results.push({
      path: file,
      content: truncated.value,
      truncated: truncated.truncated,
      originalChars: raw.length,
      summary: summaryByPath?.[file]
    });
  }
  return results;
}

function renderFileSection(title: string, files: SectionFile[]): string {
  if (files.length === 0) {
    return `## ${title}\n\nNone\n`;
  }

  return [
    `## ${title}`,
    "",
    ...files.flatMap((file) => [
      `### ${file.path}`,
      file.summary ? `summary: ${file.summary}` : undefined,
      file.truncated ? `note: truncated from ${file.originalChars} chars` : undefined,
      "```text",
      file.content.trim(),
      "```",
      ""
    ].filter((line): line is string => Boolean(line)))
  ].join("\n");
}

function renderPolicySummary(policies: PolicyConfig): string {
  return [
    `allowPaths: ${policies.allowPaths.length > 0 ? policies.allowPaths.join(", ") : "(none)"}`,
    `denyPaths: ${policies.denyPaths.length > 0 ? policies.denyPaths.join(", ") : "(none)"}`,
    `maxReviewLoops: ${policies.maxReviewLoops}`
  ].join("\n");
}

export interface BuildInputBundleOptions {
  bundle: WorkspaceBundle;
  runState: RunState;
  runPaths: RunPaths;
  workflowContextFiles: string[];
  step: WorkflowStepDefinition;
  taskText: string;
  reviewFeedback?: string;
}

export async function buildInputBundle(options: BuildInputBundleOptions): Promise<{
  markdown: string;
  contextFiles: SectionFile[];
  previousOutputs: SectionFile[];
}> {
  const stepFiles = options.step.input
    .filter((item): item is { file: string } => typeof item.file === "string")
    .map((item) => item.file);
  const contextFiles = Array.from(
    new Set([...options.bundle.config.defaultContextFiles, ...options.workflowContextFiles, ...stepFiles])
  );
  const selectedContextFiles = await collectFiles(
    options.bundle.paths.aiTeamDir,
    contextFiles,
    "Context file",
    MAX_CONTEXT_FILE_CHARS
  );

  const previousStepIds = options.step.input
    .filter((item): item is { step: string } => typeof item.step === "string")
    .map((item) => item.step);
  const previousOutputFiles = options.step.input
    .filter((item): item is { step: string } => typeof item.step === "string")
    .map((item) => item.step)
    .map((stepId) => options.runState.steps[stepId]?.latestOutputPath)
    .filter((value): value is string => typeof value === "string");
  const previousOutputSummaries = Object.fromEntries(
    previousStepIds
      .map((stepId) => {
        const step = options.runState.steps[stepId];
        return step?.latestOutputPath
          ? [step.latestOutputPath, step.latestSummary]
          : undefined;
      })
      .filter((entry): entry is [string, string | undefined] => Boolean(entry))
  );
  const previousOutputs = await collectFiles(
    options.runPaths.runDir,
    previousOutputFiles,
    "Previous output",
    MAX_PREVIOUS_OUTPUT_CHARS,
    previousOutputSummaries
  );

  const reviewFeedbackBlock = options.reviewFeedback
    ? `## Review Feedback\n\n${indentBlock(options.reviewFeedback.trim(), 0)}\n`
    : "## Review Feedback\n\nNone\n";

  const gitBlock = [
    "## Git Context",
    "",
    "```text",
    renderGitSummary(options.runState.metadata.git),
    "```",
    ""
  ].join("\n");

  const markdown = [
    "# AI Team Step Input Bundle",
    "",
    `- run_id: ${options.runState.runId}`,
    `- workflow: ${options.runState.workflowName}`,
    `- step_id: ${options.step.id}`,
    `- role: ${options.step.role}`,
    "",
    "## Task",
    "",
    options.taskText.trim(),
    "",
    "## Policies",
    "",
    "```text",
    renderPolicySummary(options.bundle.policies),
    "```",
    "",
    gitBlock,
    renderFileSection("Context Files", selectedContextFiles),
    renderFileSection("Previous Outputs", previousOutputs),
    reviewFeedbackBlock
  ].join("\n");

  return {
    markdown,
    contextFiles: selectedContextFiles,
    previousOutputs
  };
}
