import path from "node:path";
import fs from "fs-extra";
import type { Logger } from "pino";
import type { WorkspaceBundle } from "../../types/config.js";
import type { RunState, StepAttemptState } from "../../types/run.js";
import type { LoadedWorkflow, WorkflowStepDefinition } from "../../types/workflow.js";
import { createAdapter } from "../adapters/registry.js";
import { captureRepoSnapshot } from "../policies/diff-detector.js";
import { evaluatePolicyResult, type PolicyEvaluationResult } from "../policies/engine.js";
import { buildInputBundle } from "../prompts/input-bundle.js";
import { renderTemplate } from "../prompts/renderer.js";
import { loadPromptTemplate } from "../prompts/template-loader.js";
import { resolveRole } from "../roles/registry.js";
import type { RunPaths } from "./artifacts.js";
import { resolveRunRelativePath } from "./artifacts.js";
import { toPosixPath, writeTextFile } from "../../utils/fs.js";
import type { StepOutcomeLabel } from "../../types/run.js";

export interface StepExecutionOptions {
  bundle: WorkspaceBundle;
  workflow: LoadedWorkflow;
  runState: RunState;
  runPaths: RunPaths;
  step: WorkflowStepDefinition;
  logger: Logger;
  attempt: number;
  reviewFeedback?: string;
}

export interface StepExecutionResult {
  attemptState: StepAttemptState;
  status: "completed" | "failed";
  outputContent: string;
  policy: PolicyEvaluationResult;
}

function summarizeOutput(output: string, fallback: string): string {
  const compact = output
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ");
  if (!compact) {
    return fallback;
  }

  return compact.length <= 240 ? compact : `${compact.slice(0, 237)}...`;
}

function parseStepOutcomeLabel(
  roleName: string,
  output: string,
  succeeded: boolean
): StepOutcomeLabel {
  if (!succeeded) {
    return "fail";
  }

  if (/AI_TEAM_DECISION:\s*NEEDS_CHANGES/i.test(output) || /^NEEDS_CHANGES$/im.test(output)) {
    return "needs_changes";
  }

  if (/AI_TEAM_DECISION:\s*APPROVED/i.test(output) || /^PASS$/im.test(output)) {
    return "pass";
  }

  if (/^WARN(?:ING)?[:\s]/im.test(output) || /\bwarning\b/i.test(output)) {
    return "warning";
  }

  if (roleName === "reviewer" || roleName === "qa") {
    return "pass";
  }

  return "completed";
}

function resolveExecutionCwd(bundle: WorkspaceBundle, roleName: string): string {
  const role = bundle.roles[roleName];
  return role.cwdStrategy === "workspace" ? bundle.paths.aiTeamDir : bundle.paths.projectRoot;
}

export async function executeStep(options: StepExecutionOptions): Promise<StepExecutionResult> {
  const role = resolveRole(options.bundle, options.step.role);
  const adapterDefinition = role.adapter;
  const adapter = createAdapter(adapterDefinition);
  const promptPath = options.step.prompt ?? role.prompt;
  const promptTemplate = await loadPromptTemplate(options.bundle.paths, promptPath);
  const taskText = await fs.readFile(options.runPaths.taskPath, "utf8");
  const inputBundle = await buildInputBundle({
    bundle: options.bundle,
    runState: options.runState,
    runPaths: options.runPaths,
    workflowContextFiles: options.workflow.definition.contextFiles,
    step: options.step,
    taskText,
    reviewFeedback: options.reviewFeedback
  });

  const promptVariables = {
    task: taskText.trim(),
    role: role.name,
    workflow: options.workflow.definition.name,
    previous_outputs: inputBundle.previousOutputs.map((file) => ({
      path: file.path,
      content: file.content
    })),
    selected_context_files: inputBundle.contextFiles.map((file) => ({
      path: file.path,
      content: file.content
    })),
    permissions: role.permissions,
    policies: options.bundle.policies,
    step_name: options.step.name ?? options.step.id,
    run_id: options.runState.runId,
    review_feedback: options.reviewFeedback ?? "",
    input_bundle: inputBundle.markdown
  };

  const prompt = renderTemplate(promptTemplate.content, promptVariables);

  const attemptSuffix = `${options.step.id}__attempt-${options.attempt}`;
  const inputBundlePath = path.join(options.runPaths.inputsDir, `${attemptSuffix}.md`);
  const promptSnapshotPath = path.join(options.runPaths.promptsDir, `${attemptSuffix}.md`);
  const transcriptPath = path.join(options.runPaths.transcriptsDir, `${attemptSuffix}.txt`);
  const stdoutPath = path.join(options.runPaths.logsDir, `${attemptSuffix}.stdout.log`);
  const stderrPath = path.join(options.runPaths.logsDir, `${attemptSuffix}.stderr.log`);
  const outputPath = resolveRunRelativePath(
    options.runPaths,
    path.join("artifacts", options.step.output)
  );
  const outputPathRelative = toPosixPath(path.relative(options.runPaths.runDir, outputPath));

  await writeTextFile(inputBundlePath, inputBundle.markdown);
  await writeTextFile(promptSnapshotPath, prompt);

  const beforeSnapshot = await captureRepoSnapshot(options.bundle.paths.projectRoot);
  const startedAt = new Date().toISOString();

  if (options.runState.dryRun) {
    const summary = `Dry run preview for ${options.step.id}`;
    const outputContent = [
      "# Dry Run Output",
      "",
      `Step: ${options.step.id}`,
      `Role: ${role.name}`,
      `Command: ${adapterDefinition.command}`,
      `Invocation: ${adapterDefinition.commandTemplate ? "command_template" : adapterDefinition.promptTransport}`,
      `Prompt template: ${promptPath}`,
      `Artifact: ${outputPathRelative}`,
      "",
      "No adapter process was executed."
    ].join("\n");
    await writeTextFile(stdoutPath, "");
    await writeTextFile(stderrPath, "");
    await writeTextFile(
      transcriptPath,
      [
        "# Dry Run Transcript",
        "",
        `command: ${adapterDefinition.command}`,
        "",
        "## Prompt",
        "",
        prompt
      ].join("\n")
    );
    await writeTextFile(outputPath, outputContent);

    const policy = evaluatePolicyResult({
      bundle: options.bundle,
      role,
      adapter: adapterDefinition,
      step: options.step,
      beforeSnapshot,
      afterSnapshot: beforeSnapshot
    });

    return {
      attemptState: {
        attempt: options.attempt,
        status: "completed",
        startedAt,
        finishedAt: new Date().toISOString(),
        durationMs: 0,
        promptPath: promptSnapshotPath,
        inputBundlePath,
        transcriptPath,
        stdoutPath,
        stderrPath,
        outputPath: outputPathRelative,
        timedOut: false,
        killed: false,
        strategy: adapterDefinition.commandTemplate ? "command_template" : adapterDefinition.promptTransport,
        shell: Boolean(adapterDefinition.commandTemplate),
        command: adapterDefinition.commandTemplate ?? adapterDefinition.command,
        args: adapterDefinition.args,
        commandPreview: adapterDefinition.commandTemplate ?? `${adapterDefinition.command} [dry-run]`,
        parsedStatus: "completed",
        summary,
        changedFiles: [],
        approvalRequired: options.step.approvalRequired,
        exitCode: 0
      },
      status: "completed",
      outputContent,
      policy
    };
  }

  const result = await adapter.execute({
    adapter: adapterDefinition,
    role,
    workflow: options.workflow.definition,
    step: options.step,
    cwd: resolveExecutionCwd(options.bundle, role.name),
    task: taskText.trim(),
    prompt,
    promptFilePath: promptSnapshotPath,
    env: role.env,
    timeoutMs: role.timeoutMs ?? 120000
  });

  const successExitCodes = new Set(adapterDefinition.successExitCodes);
  const succeeded = successExitCodes.has(result.exitCode);
  const parsedStatus = parseStepOutcomeLabel(role.name, result.stdout, succeeded);
  const summary = summarizeOutput(
    succeeded ? result.stdout : result.stderr || result.stdout,
    succeeded ? `${options.step.id} completed` : `${options.step.id} failed`
  );

  await writeTextFile(stdoutPath, result.stdout);
  await writeTextFile(stderrPath, result.stderr);
  await writeTextFile(
    transcriptPath,
      [
      "# Step Transcript",
      "",
      `command: ${result.commandPreview}`,
      `strategy: ${result.strategy}`,
      `shell: ${result.shell}`,
      `exit_code: ${result.exitCode}`,
      `timed_out: ${result.timedOut}`,
      `killed: ${result.killed}`,
      "",
      "## Prompt",
      "",
      prompt,
      "",
      "## Stdout",
      "",
      result.stdout.trim(),
      "",
      "## Stderr",
      "",
      result.stderr.trim()
    ].join("\n")
  );
  await writeTextFile(outputPath, result.stdout);

  const afterSnapshot = await captureRepoSnapshot(options.bundle.paths.projectRoot);
  const policy = evaluatePolicyResult({
    bundle: options.bundle,
    role,
    adapter: adapterDefinition,
    step: options.step,
    beforeSnapshot,
    afterSnapshot
  });

  options.logger.info(
    {
      stepId: options.step.id,
      attempt: options.attempt,
      exitCode: result.exitCode,
      timedOut: result.timedOut,
      changedFiles: policy.changedFiles
    },
    "step executed"
  );

  return {
    attemptState: {
      attempt: options.attempt,
      status: succeeded ? "completed" : "failed",
      startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: result.durationMs,
      promptPath: promptSnapshotPath,
      inputBundlePath,
      transcriptPath,
      stdoutPath,
      stderrPath,
      outputPath: outputPathRelative,
      timedOut: result.timedOut,
      killed: result.killed,
      strategy: result.strategy,
      shell: result.shell,
      command: result.command,
      args: result.args,
      commandPreview: result.commandPreview,
      parsedStatus,
      summary,
      changedFiles: policy.changedFiles,
      approvalRequired: options.step.approvalRequired || executionPolicyRequiresApproval(policy),
      exitCode: result.exitCode,
      error: succeeded ? undefined : result.stderr || `Process exited with ${result.exitCode}`
    },
    status: succeeded ? "completed" : "failed",
    outputContent: result.stdout,
    policy
  };
}

function executionPolicyRequiresApproval(policy: PolicyEvaluationResult): boolean {
  return policy.action === "approval_required";
}
