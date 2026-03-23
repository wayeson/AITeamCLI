# Contributing

AITeam CLI is a practical developer tool, not a general agent platform. Contributions are welcome when they preserve that direction.

## What is in scope

- shell adapter reliability
- workflow validation and execution correctness
- inspectability, logs, reports, and resume integrity
- docs, examples, prompts, and onboarding improvements
- compatibility guidance for real AI CLIs and wrapper patterns
- focused tests and release-readiness improvements

## What is out of scope

Please avoid contributions that turn the project into:

- a web app
- a TUI-first app
- a cloud service
- a plugin marketplace
- a generic multi-agent framework
- an autonomy or memory platform

## Local development

```bash
npm install
npm run build
npm test
npm run smoke:cli
npm run smoke:workspace
```

## Coding expectations

- Prefer small, explicit TypeScript modules.
- Keep shell-first behavior honest and configurable.
- Use `zod` for user-facing schema changes.
- Preserve file-based artifacts and resume behavior.
- Add tests when changing workflow execution, validation, state, or CLI behavior.

## Prompts, workflows, and examples

Prompt and workflow improvements are welcome when they stay practical:

- prefer targeted edits over broad rewrites
- keep prompts concise and repo-safe
- keep workflows readable and hand-editable
- avoid fake universality claims for provider CLIs

## Compatibility reports

If you discover a CLI compatibility quirk, include:

- operating system
- shell
- AI CLI name and version
- role adapter config
- prompt transport or command template
- `aiteam doctor` output
- a relevant run artifact or transcript excerpt

That makes shell-first compatibility bugs much easier to reproduce.

## Pull requests

- explain the user-facing problem
- keep scope tight
- mention docs or examples updated
- include verification commands

The best contributions make the tool more trustworthy without making it bigger than it needs to be.
