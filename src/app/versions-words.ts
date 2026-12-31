// Earlier versions of a file, in words (release 0.5, step 36; open decision #400): when a
// version is of, what its row says, what is said over the two texts compared and after a
// restore, and what Settings says of every project's. Nothing here reads a file.
import { DAYS } from "../project/deleted";
import { placeOf } from "../project/files";
import type { Version } from "../project/versions";
import { changedAt } from "./all-files";
import { sizeOf } from "./projects-list";

const DAY = 86_400_000;
const counted = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** `1 version`, `3 versions`. */
export const versionsCount = (count: number): string => counted(count, "version");

/**
 * The moment a version is of, with its time, since a day may have many: "today at 9:05",
 * "yesterday at 9:05", "on 3 Nov at 9:05".
 */
export function momentOf(at: number, now: number): string {
  const then = new Date(at);
  const time = `${then.getHours()}:${String(then.getMinutes()).padStart(2, "0")}`;
  const day = changedAt(at, now);
  if (day.includes(":")) return `today at ${time}`;
  return day === "yesterday" ? `yesterday at ${time}` : `on ${day} at ${time}`;
}

/** The same as a row's own name: "Today at 9:05", "Yesterday at 9:05", "3 Nov at 9:05". */
export function headOf(at: number, now: number): string {
  const said = momentOf(at, now).replace(/^on /, "");
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** The days a version still has: 30 on its day, never less than 1. */
export const daysLeft = (at: number, now: number): number =>
  Math.min(DAYS, Math.max(1, Math.ceil((at + DAYS * DAY - now) / DAY)));

/** What a version's row says after its moment: "1 kB, 30 days left". */
export const rowOf = (one: Version, now: number): string =>
  `${sizeOf(one.bytes)}, ${counted(daysLeft(one.at, now), "day")} left`;

/** What the list says over its rows, or where it has none. */
export function listWords(path: string, versions: readonly Version[]): string {
  return versions.length === 0
    ? `No earlier version of \`${path}\` is kept. One is kept when the file is saved with changes, at most one every five minutes, and stays for ${DAYS} days.`
    : `\`${path}\` as it was, the latest first. Each version stays for ${DAYS} days.`;
}

/** What is said over the two texts set beside one another. */
export function comparedWords(path: string, at: number, now: number, changed: number): string {
  const differ =
    changed === 0
      ? "The two are the same."
      : changed === 1
        ? "A line differs, and is marked."
        : `${changed} lines differ, and are marked.`;
  return `\`${path}\` as it was ${momentOf(at, now)}, beside the file as it is. ${differ}`;
}

/** What the list says once a version is put back. */
export const restoredWords = (path: string, at: number, now: number): string =>
  `\`${path}\` is as it was ${momentOf(at, now)}. What it was until now is kept as a version.`;

/** The same at the window's foot, in a few words. */
export const restoredStatus = (path: string, at: number, now: number): string =>
  `restored ${placeOf(path).name} as it was ${momentOf(at, now)}`;

/** What the list says once a restore is undone. */
export const undoneWords = (path: string): string => `\`${path}\` is as it was before the restore.`;

/** What the list says where the file is already as the version asked for. */
export const sameWords = (path: string, at: number, now: number): string =>
  `\`${path}\` is now as it was ${momentOf(at, now)}. Nothing was changed.`;

/** What the list says where the file was edited after a restore, whose undo then leaves it. */
export const sinceWords = (path: string): string =>
  `\`${path}\` was edited since the restore, and is left as it is.`;

/** What the list says of a version that has gone meanwhile. */
export const GONE = "That version is no longer kept.";

/** What the projects of a browser keep as versions (`Projects.versionsKept`). */
export interface VersionsRoom {
  versions: number;
  projects: number;
  bytes: number;
}

/**
 * The row **Versions** of Settings: while it is counted (`undefined`), where there is no
 * storage to count in (`null`) or no version, and the figure, "12 versions in 2 projects,
 * 34 kB".
 */
export function settingsWords(room: VersionsRoom | null | undefined): string {
  if (room === undefined) return "being counted";
  if (room === null || room.versions === 0) return "none";
  return `${versionsCount(room.versions)} in ${counted(room.projects, "project")}, ${sizeOf(room.bytes)}`;
}

/** What Settings asks before the versions are cleared. */
export const clearAsked = (room: VersionsRoom): string =>
  room.versions === 1
    ? "Clear the one earlier version of a file? It cannot be brought back. The file stays as it is."
    : `Clear the ${room.versions} earlier versions of files, in every project? They cannot be brought back. The files stay as they are.`;

/** What Settings says once the versions are cleared. */
export function clearedWords(versions: number): string {
  return versions === 0
    ? "There was no version to clear."
    : `${versionsCount(versions)} ${versions === 1 ? "was" : "were"} cleared. The files are as they were.`;
}
