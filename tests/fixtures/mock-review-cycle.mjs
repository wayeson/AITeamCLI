import fs from "node:fs";
import path from "node:path";

process.stdin.resume();

const counterPath = path.join(process.cwd(), ".aiteam", "review-cycle.txt");
const previous = fs.existsSync(counterPath)
  ? Number.parseInt(fs.readFileSync(counterPath, "utf8"), 10)
  : 0;
const next = Number.isNaN(previous) ? 1 : previous + 1;
fs.writeFileSync(counterPath, String(next), "utf8");

if (next === 1) {
  process.stdout.write("Reviewer found issues.\n\nAI_TEAM_DECISION: NEEDS_CHANGES\n");
} else {
  process.stdout.write("Reviewer approved the changes.\n\nAI_TEAM_DECISION: APPROVED\n");
}
