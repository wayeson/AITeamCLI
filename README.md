# AITeam CLI

Shell-first orchestration for role-based AI CLI workflows.

AITeam CLI lets you run tools like Claude Code, Codex CLI, Gemini CLI, Aider, OpenCode, or local wrapper scripts through explicit roles and explicit workflows. It is terminal-native, inspectable on disk, resumable after interruption, and honest about the limits of external CLI automation.

This is orchestration for AI CLIs, not a general agent platform. The developer stays in control.

## Why AITeam CLI Exists

Most AI coding tools are good at single sessions. Real software work is not a single session.

Teams plan, implement, review, verify, and hand off work through artifacts. AITeam CLI brings that structure to terminal workflows without pretending multiple tools share hidden memory or autonomy.

It solves a practical problem:

- use one tool for planning
- use another for implementation
- use another for review or QA
- keep every prompt, artifact, transcript, log, and approval on disk
- resume safely when a run pauses or crashes

## Why Shell-First Matters

AI CLIs do not expose one stable contract.

- some prefer stdin
- some prefer prompt files
- some need wrapper scripts
- some are still interactive-first
- some return useful output with non-zero exit codes

AITeam CLI treats shell execution as the source of truth instead of hiding those differences behind a fake provider abstraction.

That means:

- roles map to real commands
- prompt delivery is explicit
- wrapper scripts are first-class
- provider presets stay thin and honest
- the tool can integrate anything you can run from the terminal

More detail: [docs/philosophy.md](docs/philosophy.md) and [docs/compatibility.md](docs/compatibility.md).

## How It Differs From Generic Multi-Agent Frameworks

AITeam CLI is deliberately narrower.

- It is shell-first, not provider-first.
- It is workflow-driven, not runtime-heuristic driven.
- It is file-based and inspectable, not cloud-managed.
- It is resumable and audit-friendly.
- It is best-effort and explicit about safety limits.

If you want a general agent platform, this is the wrong tool. If you want structured orchestration for AI CLIs in real repositories, this is the point.

## Core Concepts

### Roles

Roles live in `.aiteam/roles.yaml`. A role defines:

- prompt file
- shell command
- prompt transport or command template
- expected execution mode
- success exit codes
- permissions
- timeout
- env overrides
- cwd strategy
- path allow and deny rules

Default posture:

- `planner`, `architect`, `designer`, `reviewer`, `qa`, `finalizer`: read-only
- `implementer`: write-capable

### Workflows

Workflows live in `.aiteam/workflows/` and stay hand-editable.

Built-in workflows:

- `plan-implement-review`
- `audit-fix-verify`
- `spec-design-build`

Each workflow defines ordered steps, handoff inputs, artifacts, optional approvals, and an explicit review loop when needed.

### Adapters

The production adapter is the shell adapter.

Supported prompt delivery modes:

- `stdin`
- `args`
- `file`
- `commandTemplate`

Use `aiteam adapters list` to inspect the built-in shell capability and thin presets for common CLI names.

### Runs, Artifacts, Resume, And Approvals

Every run is persisted under `.aiteam/runs/<runId>/`.

```text
.aiteam/
  runs/
    <runId>/
      run.json
      state.json
      task.md
      report.md
      approvals/
      artifacts/
      inputs/
      prompts/
      transcripts/
      logs/
```

That folder is the source of truth for:

- inspect
- report
- resume
- debugging
- approval history

## Install

Requirements:

- Node.js 20+

Source install:

```bash
npm install
npm run build
npm link
```

Verify the binary:

```bash
aiteam --help
```

Useful local scripts:

```bash
npm run typecheck
npm run build
npm test
npm run smoke:cli
npm run smoke:workspace
npm run pack:check
```

## First 5 Minutes

1. Initialize a workspace:

```bash
aiteam init
```

2. Point roles at commands you actually have installed:

```bash
aiteam roles set planner --cmd claude --read-only
aiteam roles set implementer --cmd codex --allow-write
aiteam roles set reviewer --cmd gemini --read-only
```

3. Validate the workspace:

```bash
aiteam validate
```

4. Check the environment:

```bash
aiteam doctor
```

5. Preview a run before trusting it:

```bash
aiteam dry-run plan-implement-review --task-file examples/tasks/fix-bug.md
```

6. Run the workflow and inspect the result:

```bash
aiteam run plan-implement-review --task-file examples/tasks/fix-bug.md
aiteam inspect <runId>
```

Important: the generated starter roles use common CLI names such as `claude`, `codex`, and `gemini`. `aiteam doctor` is expected to fail until you point those roles at commands or wrapper scripts that exist on your machine.

## `aiteam init`

`aiteam init` creates:

```text
.aiteam/
  config.yaml
  roles.yaml
  workflows/
  prompts/
  context/
  runs/
```

The starter files are lightly commented and safe to edit by hand. Use `--force` only when you intentionally want to refresh those starter assets.

## Configure Roles

Basic role assignment:

```bash
aiteam roles set planner --cmd claude --read-only
aiteam roles set implementer --cmd codex --allow-write
aiteam roles set reviewer --cmd gemini --read-only
```

Command-template example:

```bash
aiteam roles set implementer --transport file
aiteam roles set implementer --template "{{cmd}} --prompt-file {{prompt_file}}"
aiteam roles set implementer --expected-mode headless
```

Inspect the resolved config:

```bash
aiteam roles list
```

Practical examples:

- [examples/roles/claude-codex-gemini.yaml](examples/roles/claude-codex-gemini.yaml)
- [examples/roles/conservative-safe.yaml](examples/roles/conservative-safe.yaml)
- [examples/roles/local-wrapper.yaml](examples/roles/local-wrapper.yaml)
- [examples/wrappers/README.md](examples/wrappers/README.md)

## Run A Workflow

Inline task:

```bash
aiteam run plan-implement-review --task "Fix the failing signup test"
```

Task file:

```bash
aiteam run audit-fix-verify --task-file examples/tasks/audit-repo.md
```

Machine-readable summary:

```bash
aiteam run plan-implement-review --task "Refactor prompt assembly" --output json
```

## `--dry-run`

Dry-run is a trust feature, not a stub.

```bash
aiteam run plan-implement-review --task "Refactor prompt assembly" --dry-run
```

The preview shows:

- resolved steps
- roles and write-capable steps
- adapter strategy
- sanitized command previews
- prompt files
- input sources
- output artifacts
- approval gates
- config warnings

See [examples/demo/dry-run-output.json](examples/demo/dry-run-output.json) for a sample snapshot.

## `aiteam doctor`

`aiteam doctor` checks:

- command availability in PATH
- headless vs interactive hints
- command-template sanity
- suspicious write-capable non-implementer roles
- allow and deny path overlap
- workflow validation
- git repository detection

It returns non-zero on fatal issues.

Sample output: [examples/demo/doctor-output.txt](examples/demo/doctor-output.txt)

## `aiteam validate`

`aiteam validate` focuses on config and workspace correctness without checking PATH:

- config schema
- role schema
- workflow schema
- prompt references
- context references
- workflow references

This is useful in CI and in fresh clones before all role commands are installed.

## `aiteam inspect`

Use inspect to review:

- step status
- parsed outcome
- summaries
- command strategy
- changed files
- retries
- approval state
- artifact paths

Commands:

```bash
aiteam inspect <runId>
aiteam inspect <runId> --verbose
aiteam inspect <runId> --json
```

Sample output: [examples/demo/inspect-output.txt](examples/demo/inspect-output.txt)

## `aiteam resume`

Resume an interrupted, failed, or approval-paused run:

```bash
aiteam resume <runId>
```

Approve and continue:

```bash
aiteam resume <runId> --approve --note "Reviewed dependency changes"
```

Or approve explicitly:

```bash
aiteam approve <runId> <stepId> --note "Looks safe to continue"
```

## Built-In Workflows

### `plan-implement-review`

General software delivery:

- planner
- implementer
- reviewer
- optional review loop
- finalizer

### `audit-fix-verify`

Audit and targeted fix flow:

- reviewer or auditor
- implementer
- reviewer
- qa
- finalizer

### `spec-design-build`

Product-minded delivery:

- planner
- designer
- architect
- implementer
- reviewer
- finalizer

Workflow examples live under [examples/workflows/](examples/workflows/).

## Example Role Configurations, Tasks, And Demo Assets

The [examples/](examples/) folder is meant to be immediately useful.

- `examples/roles/`: real role configuration starting points
- `examples/workflows/`: copy-and-edit workflow examples
- `examples/tasks/`: ready-to-use task prompts for a first trial
- `examples/wrappers/`: wrapper patterns for normalizing external CLIs
- `examples/demo/`: text-first demo outputs for docs, talks, and launch notes

## Compatibility Philosophy

AITeam CLI is best-effort by design.

- external CLI behavior varies
- some tools need wrapper scripts
- headless support depends on the underlying tool
- exit-code behavior may need explicit configuration
- presets are examples, not contracts

Read:

- [docs/compatibility.md](docs/compatibility.md)
- [docs/limitations.md](docs/limitations.md)

## Safety And Limitations

AITeam CLI does not claim hard sandboxing.

It provides:

- explicit role permissions
- path allow and deny rules
- approval gates
- dry-run previews
- persisted logs and transcripts
- deterministic resume behavior
- git-aware change summaries

Important limits:

- external CLIs can still ignore your intended permissions
- path controls are guardrails, not kernel isolation
- non-interactive compatibility depends on the tool you chose
- write-capable parallel steps are intentionally unsupported

## Example Use Cases

- run a planner/implementer/reviewer pipeline for a focused feature
- audit a repository area and apply a narrow fix
- run a product-oriented spec/design/build flow
- standardize multiple AI CLIs behind local wrapper scripts
- generate inspectable reports for PR notes or release prep

## Roadmap

Near-term work:

- stronger compatibility guides and wrapper examples
- better thin presets for common AI CLIs
- richer validation and smoke coverage
- safer approval and structured-output polish

The roadmap does not include a web dashboard, plugin marketplace, cloud service, or AGI team layer.

## Contributing

Contributions are welcome when they preserve the product direction:

- shell-first
- workflow-driven
- human-in-control
- inspectable by design
- readable over clever

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. See [LICENSE](LICENSE).
