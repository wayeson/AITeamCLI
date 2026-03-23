# Launch Report

Date: 2026-03-23

This report captures the Phase 3 pre-launch audit and patch pass for AITeam CLI.

## Overall status

AITeam CLI now presents as a credible public `v0.1.0` release candidate for a shell-first, workflow-driven developer tool.

The public-facing gaps that made the repo feel unfinished were addressed without changing the underlying orchestration architecture.

## Fixed automatically

### README and positioning

- README rewritten around a clearer value proposition and first-run flow
- stronger explanation of why the tool exists and why shell-first matters
- clearer framing that this is AI CLI orchestration, not a general agent platform
- added sections for dry-run, doctor, validate, inspect, resume, use cases, examples, limitations, roadmap, contributing, and license

### First-run experience

- `aiteam init` now prints next steps instead of only the workspace path
- starter templates now include concise comments about validation, doctor, and example commands
- README now makes it explicit that starter role commands are examples and may fail doctor until configured

### Examples

- expanded `examples/` with:
  - `roles/`
  - `workflows/`
  - `tasks/`
  - `wrappers/`
  - `demo/`
- added conservative and wrapper-first role examples
- added copy-and-edit workflow examples
- added realistic task files
- added wrapper script examples for shell and PowerShell
- added demo-ready output snapshots for doctor, dry-run, inspect, report, and run-folder anatomy

### CLI help and onboarding

- top-level help text now includes quick examples
- major commands now include concrete examples
- command descriptions were tightened to be more user-facing and less internal
- help text now better distinguishes:
  - `doctor` vs `validate`
  - `run` vs `dry-run`
  - `resume` vs `approve`

### Package and publish readiness

- package description and keywords improved for discoverability
- package files list expanded to include release docs and contributor docs
- package metadata now includes a contributor-facing author value and public publish config
- `npm pack --dry-run --cache .npm-cache` passes

### Docs and trust

- added `docs/compatibility.md`
- added `docs/philosophy.md`
- kept `docs/limitations.md` as the explicit best-effort boundary doc
- added `RELEASING.md`
- added `CHANGELOG.md`
- added `CONTRIBUTING.md`

### GitHub and community health

- added bug report template
- added feature request template
- added pull request template
- added code of conduct
- added support guidance
- CI now runs:
  - install
  - typecheck
  - build
  - test
  - CLI help smoke
  - workspace dry-run smoke
  - package smoke

### Demo and smoke coverage

- added `smoke:cli`
- added `smoke:workspace`
- verified a dry-run workspace flow using the built CLI in-process

## Needs human review

These items could not be finalized automatically because they require project-owner decisions.

- Final package repository metadata:
  - `repository`
  - `homepage`
  - `bugs`
- Canonical GitHub repository URL for README badges and package metadata
- Final npm package name availability for `aiteam`
- Whether the current demo outputs should be refreshed after the first tagged release
- Whether the examples should mention specific provider CLIs more or less aggressively for the public launch

## Cannot fix automatically

These are real-world launch tasks that depend on infrastructure or human ownership.

- npm publish credentials and ownership
- GitHub release creation and release notes publishing
- branch protection and repo settings
- real compatibility verification for every external AI CLI users may configure

## Verification completed

The following checks were run successfully in the current workspace:

- `npm run typecheck`
- `npm run build`
- `npm test`
- `npm run smoke:cli`
- `npm run smoke:workspace`
- `npm run pack:check`

## Notes

- `aiteam doctor` is intentionally not part of the automated starter smoke flow because the generated starter roles use example command names. A fresh workspace is expected to require role updates before doctor passes cleanly.
- The release polish pass preserved the existing shell-first, workflow-driven, file-based architecture and avoided feature expansion.
