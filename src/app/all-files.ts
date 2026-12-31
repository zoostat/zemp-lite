// The window of all a project's files (release 0.4.1, step 6; open decision #403, point 3):
// what it lists, apart from how it is drawn. The files are those of the project's tree; the
// window shows them as that tree or the one changed last first, and what is typed in its field
// finds a file by a part of its name, in any folder.
import { own, placeOf } from "../project/files";
import type { TreeNode } from "../project/projects";

/** How the window lists the files: as the tree of their folders, or the one changed last first. */
export type FilesView = "tree" | "latest";

/** A file of the project, as a row of the window. */
export interface FileRow {
  path: string;
  name: string;
  /** The folder it lies in; `""` for the project's own. */
  folder: string;
  size: number;
  /** When it was last written, in milliseconds, or `null` where the browser does not say. */
  changed: number | null;
}

/**
 * Every file of the reader's in the project, in the tree's order. What is the engine's own
 * (`.zeff/`: its caches and records, written at every run) is left out: it would stand first
 * after each run, and none of it is opened by name. The tree does not show that folder
 * either (`readers`; release 0.5, step 24, from which the records of runs are kept in it).
 */
/**
 * The tree of a project as its reader browses it: without the engine's own folder, `.zeff/`,
 * which fills with a folder a run and holds nothing a reader opens or changes.
 */
export const readers = (tree: TreeNode[]): TreeNode[] =>
  tree.filter((node) => node.path !== ".zeff");

export function filesOf(tree: TreeNode[]): FileRow[] {
  const rows: FileRow[] = [];
  const walk = (nodes: TreeNode[]): void => {
    for (const node of nodes) {
      if (own(node.path)) continue;
      if (node.kind === "folder") walk(node.children);
      else {
        rows.push({
          path: node.path,
          name: node.name,
          folder: placeOf(node.path).parent,
          size: node.size,
          changed: node.changed ?? null,
        });
      }
    }
  };
  walk(tree);
  return rows;
}

/**
 * The files with the one changed last first. Two written in the same moment (a project just
 * made, or opened from a zip) stand by their paths, and a file whose time is not known stands
 * after those whose time is.
 */
export function latestFirst(rows: FileRow[]): FileRow[] {
  return [...rows].sort((a, b) => {
    if (a.changed !== b.changed) {
      if (a.changed === null) return 1;
      if (b.changed === null) return -1;
      return b.changed - a.changed;
    }
    return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
  });
}

/** A file found by what was typed: its row, and where in its name the part typed stands. */
export interface Found {
  row: FileRow;
  at: number;
  length: number;
}

/**
 * The files whose name has what was typed in it, capitals aside, in any folder, in the order
 * given. Spaces at either end of what was typed do not count; nothing typed finds every file,
 * with nothing marked.
 */
export function find(rows: FileRow[], typed: string): Found[] {
  const part = typed.trim().toLowerCase();
  const found: Found[] = [];
  for (const row of rows) {
    const at = row.name.toLowerCase().indexOf(part);
    if (at >= 0) found.push({ row, at, length: part.length });
  }
  return found;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * When a file last changed, as a row says it in a narrow column: the time for today ("9:05"),
 * "yesterday", the day for this year ("3 Nov"), and the day with its year before that
 * ("3 Nov 2025"). Nothing where the time is not known.
 */
export function changedAt(changed: number | null, now: number): string {
  if (changed === null) return "";
  const then = new Date(changed);
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (changed >= midnight) {
    return `${then.getHours()}:${String(then.getMinutes()).padStart(2, "0")}`;
  }
  if (changed >= midnight - 86_400_000) return "yesterday";
  const day = `${then.getDate()} ${MONTHS[then.getMonth()]}`;
  return then.getFullYear() === today.getFullYear() ? day : `${day} ${then.getFullYear()}`;
}
