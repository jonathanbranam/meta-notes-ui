import { readdir } from "node:fs/promises";
import path from "node:path";
import type { TreeNode } from "../shared/types.js";
import { isHiddenName } from "./paths.js";

/** The PPARA folders, listed before other folders. */
export const PPARA_ORDER = ["plan", "project", "area", "resource", "archive"];

function rank(n: TreeNode): number {
  if (n.type === "file") return PPARA_ORDER.length + 2;
  const i = PPARA_ORDER.indexOf(n.name);
  return i === -1 ? PPARA_ORDER.length + 1 : i;
}

export function sortNodes(nodes: TreeNode[]): TreeNode[] {
  return nodes.sort(
    (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
}

const readEntries = (dir: string) => readdir(dir, { withFileTypes: true });

/**
 * Folders and files under `root`, hidden names skipped. Empty folders are kept out, and so is a folder
 * deleted or replaced during the walk. `read` is for tests.
 */
export async function listTree(root: string, rel = "", read = readEntries): Promise<TreeNode[]> {
  let entries;
  try {
    entries = await read(path.join(root, rel));
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (rel && (code === "ENOENT" || code === "ENOTDIR")) return [];
    throw e;
  }
  const nodes: TreeNode[] = [];
  for (const e of entries) {
    if (isHiddenName(e.name)) continue;
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      const children = await listTree(root, childRel, read);
      if (children.length) nodes.push({ name: e.name, path: childRel, type: "dir", children });
    } else if (e.isFile()) {
      nodes.push({ name: e.name, path: childRel, type: "file" });
    }
  }
  return sortNodes(nodes);
}
