// Several rows of the project's files chosen at once, and rows dragged (release 0.4.1, step
// 8; open decision #394, points 4 and 6): which rows a ⇧-click and a ⌘-click choose, what
// the one question before several are deleted says, and what a drag carries. Nothing here
// touches a file: several are moved by `moveAll` of `src/project/files.ts`, all or none, and
// deleted one by one as a single file is.
import { own } from "../project/files";

/**
 * The rows a ⇧-click chooses: from the row the choosing began at to the row pressed, in the
 * order the rows are drawn, both among them. Where the first is no longer drawn, the row
 * pressed alone.
 */
export function rangeOf(order: readonly string[], from: string | null, to: string): string[] {
  const end = order.indexOf(to);
  if (end < 0) return [];
  const start = from === null ? -1 : order.indexOf(from);
  if (start < 0) return [to];
  return order.slice(Math.min(start, end), Math.max(start, end) + 1);
}

/** The rows chosen after a ⌘-click on one: it is added, or taken out where it was chosen. */
export function toggled(chosen: readonly string[], path: string): string[] {
  return chosen.includes(path) ? chosen.filter((one) => one !== path) : [...chosen, path];
}

/** A row to be deleted with others: a file, or a folder and the files it holds. */
export interface Counted {
  kind: "file" | "folder";
  files: number;
}

/**
 * The one question before several are deleted, which counts them: the files, the folders,
 * and the files the folders hold.
 */
export function question(rows: readonly Counted[]): string {
  const files = rows.filter((row) => row.kind === "file").length;
  const folders = rows.filter((row) => row.kind === "folder");
  const held = folders.reduce((sum, folder) => sum + folder.files, 0);
  const parts: string[] = [];
  if (files > 0) parts.push(files === 1 ? "1 file" : `${files} files`);
  if (folders.length > 0) {
    const many = folders.length > 1;
    const name = many ? `${folders.length} folders` : "1 folder";
    parts.push(
      held === 0
        ? `${name}, ${many ? "which are" : "which is"} empty`
        : `${name} with the ${held === 1 ? "file" : `${held} files`} in ${many ? "them" : "it"}`,
    );
  }
  return `Delete ${parts.join(" and ")}? ${rows.length === 1 ? "It goes" : "They go"} to Recently deleted for 30 days.`;
}

/** The kind of thing a drag of rows carries, as a browser knows it. */
export const ROWS = "application/x-zemp-rows";

/** What a drag of rows carries: the paths, as text. */
export const carried = (paths: readonly string[]): string => JSON.stringify(paths);

/** The paths a drop carries, read back; `null` where it carries none that can be read. */
export function dropped(text: string): string[] | null {
  try {
    const read: unknown = JSON.parse(text);
    if (!Array.isArray(read) || read.length === 0) return null;
    return read.every((one) => typeof one === "string" && one !== "") ? (read as string[]) : null;
  } catch {
    return null;
  }
}

/**
 * Whether a folder may take the rows dragged: it is not Zemp's or the engine's own, is none
 * of them, lies in none of them, and is not the folder all of them are in already.
 */
export function takes(folder: string, paths: readonly string[]): boolean {
  if (own(folder) || paths.length === 0) return false;
  if (paths.some((path) => folder === path || folder.startsWith(`${path}/`))) return false;
  const parent = (path: string): string =>
    path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
  return paths.some((path) => parent(path) !== folder);
}
