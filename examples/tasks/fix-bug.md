Fix a reproducible bug in the CLI where a failed adapter invocation does not produce a clear next action for the user.

Requirements:
- keep the shell-first adapter model intact
- improve the error message and run artifact summary
- add or update tests if behavior changes
- avoid unrelated refactors
