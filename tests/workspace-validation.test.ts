import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { loadWorkspaceBundle } from "../src/core/config/loader.js";
import { validateWorkspaceBundle } from "../src/core/doctor/workspace-validation.js";
import { readYamlFile, writeYamlFile } from "../src/utils/yaml.js";
import { RolesFileSchema } from "../src/core/config/schemas.js";

describe("workspace validation", () => {
  test("fails command templates that omit the adapter command placeholder", async () => {
    const { projectRoot, bundle } = await createTempWorkspace();
    const rawRoles = await readYamlFile<unknown>(bundle.paths.rolesPath);
    const parsed = RolesFileSchema.parse(rawRoles);

    parsed.roles.implementer.adapter.commandTemplate = "--prompt-file {{prompt_file}}";
    await writeYamlFile(bundle.paths.rolesPath, parsed);

    const reloaded = await loadWorkspaceBundle(projectRoot);
    const checks = await validateWorkspaceBundle(reloaded, { includeEnvironment: false });

    expect(
      checks.some(
        (check) =>
          check.level === "fail" &&
          check.message.includes('Role "implementer" commandTemplate does not include {{cmd}}')
      )
    ).toBe(true);
  });

  test("warns when a preset uses an unusual prompt transport", async () => {
    const { projectRoot, bundle } = await createTempWorkspace();
    const rawRoles = await readYamlFile<unknown>(bundle.paths.rolesPath);
    const parsed = RolesFileSchema.parse(rawRoles);

    parsed.roles.qa.adapter.preset = "aider";
    parsed.roles.qa.adapter.promptTransport = "stdin";
    await writeYamlFile(bundle.paths.rolesPath, parsed);

    const reloaded = await loadWorkspaceBundle(projectRoot);
    const checks = await validateWorkspaceBundle(reloaded, { includeEnvironment: false });

    expect(
      checks.some(
        (check) =>
          check.level === "warn" &&
          check.message.includes('Role "qa" uses promptTransport "stdin"')
      )
    ).toBe(true);
  });
});
