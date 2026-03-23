# Philosophy

AITeam CLI is intentionally narrow.

## Shell-first

The shell adapter is the foundation. Roles map to commands, not to a provider abstraction that promises more compatibility than it can deliver.

This keeps the tool durable:

- users can integrate anything available on the machine
- wrapper scripts remain first-class
- provider-specific behavior stays thin and inspectable
- the orchestration layer does not need to chase every vendor's SDK

## Workflow-driven

AITeam CLI uses explicit YAML workflows because hidden agent behavior is hard to trust.

- step ordering is visible
- roles are visible
- handoffs are visible
- approvals are visible
- artifacts are visible

That matters more for developer tooling than clever runtime abstractions.

## Human in control

The developer is the lead.

- `aiteam dry-run` previews what would happen
- `aiteam doctor` checks whether the environment is believable
- `aiteam inspect` and `aiteam report` explain what happened
- `aiteam resume` and `aiteam approve` keep approvals explicit

This tool is meant to help teams structure AI CLI work, not to hide it behind autonomy claims.

## Readable over clever

The codebase favors plain TypeScript, small modules, file-based state, and explicit schemas.

The project should not drift into:

- a generic agent framework
- a web product
- a plugin marketplace
- a cloud control plane
- an abstraction-heavy runtime

Keeping the surface small is part of what makes the tool trustworthy.
