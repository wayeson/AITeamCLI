import chalk from "chalk";

export function info(message: string): void {
  process.stdout.write(`${message}\n`);
}

export function success(message: string): void {
  process.stdout.write(`${chalk.green(message)}\n`);
}

export function warn(message: string): void {
  process.stdout.write(`${chalk.yellow(message)}\n`);
}

export function error(message: string): void {
  process.stderr.write(`${chalk.red(message)}\n`);
}

export type StatusLevel = "pass" | "warn" | "fail" | "info";

function formatStatusLabel(level: StatusLevel): string {
  if (level === "pass") {
    return chalk.green("[PASS]");
  }
  if (level === "warn") {
    return chalk.yellow("[WARN]");
  }
  if (level === "fail") {
    return chalk.red("[FAIL]");
  }
  return chalk.blue("[INFO]");
}

export function printStatus(level: StatusLevel, message: string, fix?: string): void {
  const stream = level === "fail" ? process.stderr : process.stdout;
  stream.write(`${formatStatusLabel(level)} ${message}\n`);
  if (fix) {
    stream.write(`       Fix: ${fix}\n`);
  }
}

export function printSummary(label: string, counts: { pass: number; warn: number; fail: number }): void {
  const summary = `${label}: ${counts.pass} pass, ${counts.warn} warn, ${counts.fail} fail`;
  if (counts.fail > 0) {
    error(summary);
    return;
  }
  if (counts.warn > 0) {
    warn(summary);
    return;
  }
  success(summary);
}
