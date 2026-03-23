# Wrapper examples

Wrapper scripts are often the cleanest way to make a provider CLI behave like a stable shell contract.

Use wrappers when:

- the underlying CLI needs non-interactive flags
- prompt-file handling is awkward
- exit-code behavior needs normalization
- environment setup belongs outside `roles.yaml`

Example role adapter using a wrapper:

```yaml
adapter:
  type: shell
  command: examples/wrappers/prompt-file-wrapper.sh
  args: []
  env: {}
  promptTransport: file
  commandTemplate: "{{cmd}} {{prompt_file}}"
  expectedMode: headless
  successExitCodes: [0]
```

These scripts are examples only. Replace `your-ai-cli` with the real command and flags you want to standardize.
