#!/usr/bin/env sh
set -eu

PROMPT_FILE="${1:?usage: prompt-file-wrapper.sh <prompt-file>}"

# Example only:
# - replace `your-ai-cli` with a real command
# - add non-interactive flags here instead of baking them into roles.yaml
exec your-ai-cli --prompt-file "$PROMPT_FILE"
