export interface GitContext {
  isRepo: boolean;
  branch?: string;
  head?: string;
  latestCommit?: string;
  dirty: boolean;
  changedFiles: string[];
  stagedFileCount: number;
  unstagedFileCount: number;
  diffStat?: string;
  stagedDiffStat?: string;
}
