import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { TreeNode } from "../shared/types.js";

const exec = promisify(execFile);

/**
 * What git ignores and does not track under `root`, root-relative; an ignored folder ends with `/`.
 * One call for the whole root. Empty without a repository or a `git` binary.
 */
async function gitIgnored(root: string): Promise<string[]> {
  try {
    const { stdout } = await exec(
      "git",
      ["ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"],
      { cwd: root, maxBuffer: 64 * 1024 * 1024 },
    );
    return stdout.split("\0").filter(Boolean);
  } catch {
    return [];
  }
}

/** Marks the files quick open and the file tree leave out: under a dot name, or ignored by git. The response keeps them all. */
export async function markQuickSkip(root: string, tree: Promise<TreeNode[]>): Promise<TreeNode[]> {
  const [nodes, ignored] = await Promise.all([tree, gitIgnored(root)]);
  const files = new Set(ignored.filter((p) => !p.endsWith("/")));
  const dirs = new Set(ignored.filter((p) => p.endsWith("/")).map((p) => p.slice(0, -1)));
  const mark = (list: TreeNode[], skipped: boolean) => {
    for (const n of list) {
      const skip = skipped || n.name.startsWith(".") || (n.type === "dir" ? dirs : files).has(n.path);
      if (n.type === "dir") mark(n.children ?? [], skip);
      else if (skip) n.quickSkip = true;
    }
  };
  mark(nodes, false);
  return nodes;
}
