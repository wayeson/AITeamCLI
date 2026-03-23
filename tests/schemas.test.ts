import { describe, expect, test } from "vitest";
import { RolesFileSchema, WorkspaceConfigSchema } from "../src/core/config/schemas.js";

describe("schemas", () => {
  test("applies config defaults", () => {
    const parsed = WorkspaceConfigSchema.parse({});
    expect(parsed.workspaceDir).toBe(".aiteam");
    expect(parsed.logLevel).toBe("info");
    expect(parsed.defaultContextFiles).toEqual([]);
    expect(parsed.safety.maxReviewLoops).toBe(2);
  });

  test("validates nested role adapter and permissions config", () => {
    const parsed = RolesFileSchema.parse({
      roles: {
        planner: {
          prompt: "prompts/planner.md",
          adapter: {
            type: "shell",
            command: "claude"
          },
          permissions: {
            readOnly: true,
            allowWrite: false,
            allowShell: true
          }
        }
      }
    });

    expect(parsed.roles.planner.adapter.type).toBe("shell");
    expect(parsed.roles.planner.permissions.readOnly).toBe(true);
  });
});
