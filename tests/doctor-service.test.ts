import { describe, expect, test } from "vitest";
import { createTempWorkspace } from "./helpers/temp-workspace.js";
import { runDoctor } from "../src/core/doctor/doctor-service.js";
import { loadWorkspaceBundle } from "../src/core/config/loader.js";
import { readYamlFile, writeYamlFile } from "../src/utils/yaml.js";
import { RolesFileSchema } from "../src/core/config/schemas.js";

describe("doctor service", () => {
  test("reports a missing role command", async () => {
    const { projectRoot, bundle } = await createTempWorkspace();
    const rawRoles = await readYamlFile<unknown>(bundle.paths.rolesPath);
    const parsed = RolesFileSchema.parse(rawRoles);

    for (const role of Object.values(parsed.roles)) {
      role.adapter.command = "node";
      role.adapter.args = ["-e", "process.stdout.write('ok')"];
    }
    parsed.roles.planner.adapter.command = "definitely-missing-aiteam-command";

    await writeYamlFile(bundle.paths.rolesPath, parsed);
    const reloaded = await loadWorkspaceBundle(projectRoot);
    const issues = await runDoctor(reloaded);

    expect(issues.some((issue) => issue.level === "fail")).toBe(true);
    expect(issues.some((issue) => issue.message.includes("planner"))).toBe(true);
  });
});
