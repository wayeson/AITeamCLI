# Limitations

AITeam CLI is designed to be useful without pretending to solve problems it does not solve yet.

## External CLI behavior varies

AITeam CLI orchestrates external commands. Different AI CLIs expose different flags, prompt formats, exit-code behavior, and non-interactive support.

- Some tools work cleanly with stdin.
- Some need a prompt file or wrapper script.
- Some are still interactive-first and need custom flags before they behave well in workflows.

The built-in presets are thin hints, not a compatibility contract.

## Permissions are best-effort

Role permissions, allowlists, deny lists, approval gates, dry runs, and git-based change detection improve trust, but they do not sandbox arbitrary external CLIs.

- A write-capable CLI can still ignore your intent.
- A read-only role can still mutate files if the underlying command does so.
- Path checks happen after execution by comparing repository state.

Use workspace permissions as guardrails, not as hard isolation.

## Non-interactive mode depends on the underlying tool

AITeam CLI can pass prompts through stdin, args, files, and command templates, but the underlying command still has to support unattended execution.

- `aiteam doctor` warns when a role looks interactive-first.
- `aiteam validate` only checks schema and workspace correctness.
- Wrapper scripts are sometimes the right answer.

## Git context is best-effort

Git metadata is captured when available, but it is optional.

- Workflows do not fail just because git data is unavailable.
- Large diffs are intentionally summarized instead of dumped into prompts.
- Worktrees and unusual repo layouts may expose less metadata than a standard checkout.

## Parallel execution is intentionally limited

Parallel steps are supported only for read-only branches in the current release candidate.

- Write-capable parallel steps are rejected during workflow validation.
- Review loops remain sequential.
- This is a deliberate reliability tradeoff.

## Command templates require care

Command templates are powerful, but they also move more responsibility into configuration.

- Include `{{cmd}}` so the role command remains explicit.
- Include `{{prompt}}`, `{{prompt_file}}`, or `{{stdin_file}}` so prompt delivery is not ambiguous.
- Prefer dry-run and doctor before trusting a new template in a real repository.
