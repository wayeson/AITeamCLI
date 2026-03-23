import { toPosixPath } from "../../utils/fs.js";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function globToRegex(pattern: string): RegExp {
  const normalized = toPosixPath(pattern);
  const regex = normalized
    .split("**")
    .map((part) =>
      part
        .split("*")
        .map((segment) => escapeRegex(segment))
        .join("[^/]*")
    )
    .join(".*");
  return new RegExp(`^${regex}$`);
}

export function matchesAnyPattern(relativePath: string, patterns: string[]): boolean {
  const normalized = toPosixPath(relativePath);
  return patterns.some((pattern) => globToRegex(pattern).test(normalized));
}
