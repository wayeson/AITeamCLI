# Compatibility

AITeam CLI is shell-first by design. That makes it flexible, but it also means compatibility depends on the behavior of the external commands you configure.

## Integration philosophy

AITeam CLI does not try to pretend every AI CLI exposes the same contract.

- Some tools accept prompts over stdin.
- Some need a prompt file.
- Some need wrapper scripts to become reliable in unattended workflows.
- Some return useful output with non-zero exit codes.

The role adapter settings exist to make those differences explicit.

## Prompt delivery modes

Supported prompt delivery strategies:

- `stdin`
- `args`
- `file`
- `commandTemplate`

Use the simplest mode that matches the CLI you actually have installed. If a tool has brittle flag behavior, prefer a local wrapper script plus `commandTemplate`.

## Command templates

Command templates are the best fit when the underlying CLI wants a specific flag layout.

Examples:

```yaml
command: your-wrapper.sh
promptTransport: file
commandTemplate: "{{cmd}} {{prompt_file}}"
```

```yaml
command: codex
promptTransport: file
commandTemplate: "{{cmd}} --prompt-file {{prompt_file}} --task {{task}}"
```

Recommended rules:

- Keep `{{cmd}}` in the template.
- Include one prompt input: `{{prompt}}`, `{{prompt_file}}`, or `{{stdin_file}}`.
- Use `aiteam dry-run` and `aiteam doctor` before trusting a new template in a real repository.

## Wrappers are encouraged

Wrapper scripts are often the most stable way to integrate a provider CLI.

They let you:

- normalize flags across versions
- inject headless or non-interactive flags
- add logging or environment setup
- keep provider-specific quirks out of `roles.yaml`

See [examples/wrappers/README.md](../examples/wrappers/README.md) for simple wrapper patterns.

## Headless expectations

AITeam CLI can pass prompts non-interactively, but the underlying CLI still has to support it.

- `aiteam validate` checks schema and references only.
- `aiteam doctor` warns when a role is marked interactive-first or looks risky for unattended use.
- Presets are hints, not guarantees.

## Exit codes

Some external tools return useful output with non-zero exit codes. When that happens, configure `successExitCodes` explicitly in the role adapter definition.

```yaml
successExitCodes: [0, 2]
```

That keeps exit handling explicit and inspectable instead of relying on hidden tool-specific rules.
