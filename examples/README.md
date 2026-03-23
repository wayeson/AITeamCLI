# Examples

These files are example assets for trying and explaining AITeam CLI without guessing your way through a first run.

## Roles

- `roles/shell-generic.yaml`: generic shell commands with minimal assumptions
- `roles/claude-codex-gemini.yaml`: planner and reviewer on common hosted CLIs, implementer on Codex
- `roles/conservative-safe.yaml`: wrapper-first and narrow-path example for cautious teams
- `roles/aider-implementer.yaml`: implementer wired through an Aider-style wrapper
- `roles/local-wrapper.yaml`: local wrapper scripts for teams that normalize provider behavior themselves

## Workflows

- `workflows/plan-implement-review.yaml`
- `workflows/audit-fix-verify.yaml`
- `workflows/spec-design-build.yaml`

These mirror the built-in workflows and are useful as copy-and-edit starting points.

## Tasks

- `tasks/fix-bug.md`
- `tasks/add-feature.md`
- `tasks/audit-repo.md`
- `tasks/refactor-module.md`

## Wrappers

- `wrappers/README.md`
- `wrappers/prompt-file-wrapper.sh`
- `wrappers/prompt-file-wrapper.ps1`

## Demo outputs

- `demo/doctor-output.txt`
- `demo/dry-run-output.json`
- `demo/inspect-output.txt`
- `demo/report.md`
- `demo/run-folder.txt`

Treat them as starting points. Verify the flags and non-interactive behavior for the exact CLIs installed on your machine.
