param(
  [Parameter(Mandatory = $true)]
  [string]$PromptFile
)

# Example only:
# - replace `your-ai-cli` with a real command
# - add headless flags and environment setup here instead of duplicating them in roles.yaml
& your-ai-cli --prompt-file $PromptFile
exit $LASTEXITCODE
