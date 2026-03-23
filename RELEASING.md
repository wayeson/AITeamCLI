# Releasing

This project is still in the `0.x` stage. Expect the CLI and config surface to keep improving, but document breaking changes clearly.

## Release checklist

1. Update the version in `package.json`.
2. Review `CHANGELOG.md` and add the release notes.
3. Run the release verification steps individually:
   - `npm run typecheck`
   - `npm run build`
   - `npm test`
   - `npm run smoke:cli`
   - `npm run smoke:workspace`
   - `npm run pack:check`
4. Verify the example flow manually:
   - `aiteam init`
   - `aiteam validate`
   - `aiteam dry-run plan-implement-review --task "Release smoke"`
   - `aiteam inspect <runId>`
5. Check README links and docs links.
6. Verify `LICENSE`, `CHANGELOG.md`, and `CONTRIBUTING.md` are current.
7. Run `npm pack --dry-run --cache .npm-cache` if you did not already run `npm run pack:check`.
8. Confirm the package name and repository metadata are correct for the target publish destination.
9. Tag the release and publish GitHub release notes.
10. Publish the npm package if applicable.
11. Perform a post-release smoke test from a clean checkout or install.

## Manual review items before a public release

- Confirm the npm package name is available and final.
- Fill in `repository`, `homepage`, and `bugs` metadata once the canonical repo URL is final.
- Verify example commands still match the supported CLIs you want to mention publicly.
