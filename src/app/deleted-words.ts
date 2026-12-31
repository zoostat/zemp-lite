// Recently deleted, in words (release 0.5, step 34; open decision #394, point 7): what the
// note after a delete says, what a row of the list says of a file or a folder, the room, and
// what Settings says of every project's. Nothing here reads a file.
import type { Deleted, PutBack } from "../project/deleted";
import { DAYS, daysLeft } from "../project/deleted";
import { placeOf } from "../project/files";
import { changedAt } from "./all-files";
import { sizeOf } from "./projects-list";

const counted = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** Several things deleted, counted as one phrase: "1 file", "2 files and folders". */
export const things = (count: number): string =>
  count === 1 ? "1 file or folder" : `${count} files and folders`;

/**
 * The note after a delete, beside **Undo**: where what went is, and for how long.
 * "`pay.csv` is in Recently deleted for 30 days."
 */
export function noteOf(taken: readonly Deleted[]): string {
  const [first] = taken;
  if (first === undefined) return "";
  return taken.length === 1
    ? `\`${placeOf(first.path).name}\` is in Recently deleted for ${DAYS} days.`
    : `${things(taken.length)} are in Recently deleted for ${DAYS} days.`;
}

/** What a thing in Recently deleted is: "file, 1.2 kB", "folder with 3 files, 4 kB", "empty folder". */
export function whatOf(one: Deleted): string {
  if (one.kind === "file") return `file, ${sizeOf(one.bytes)}`;
  return one.files === 0
    ? "empty folder"
    : `folder with ${counted(one.files, "file")}, ${sizeOf(one.bytes)}`;
}

/** When it was deleted, and the days it still has: "deleted 14:03, 30 days left". */
export function whenOf(one: Deleted, now: number): string {
  const when = changedAt(one.at, now);
  const left = daysLeft(one.at, now);
  const said = when.includes(":") ? `at ${when}` : when === "yesterday" ? when : `on ${when}`;
  return `deleted ${said}, ${counted(left, "day")} left`;
}

/** The room Recently deleted takes in a project, as its list's head says it. */
export function roomWords(deleted: readonly Deleted[]): string {
  if (deleted.length === 0) return "Nothing is in Recently deleted.";
  const bytes = deleted.reduce((sum, one) => sum + one.bytes, 0);
  return `${things(deleted.length)}, ${sizeOf(bytes)}. Each stays for ${DAYS} days from the day it was deleted.`;
}

/** What is said in the list once a thing is put back. */
export function besideWords(put: PutBack): string {
  return put.beside
    ? `\`${put.was}\` was put back as \`${put.path}\`, beside what has its name now.`
    : put.path === put.was
      ? `\`${put.path}\` was put back.`
      : `\`${put.was}\` was put back as \`${put.path}\`.`;
}

/** The same at the window's foot, in a few words. */
export const deletedStatus = (put: PutBack): string =>
  put.path === put.was ? `put back ${placeOf(put.path).name}` : `put back as ${put.path}`;

/** What the projects of a browser keep in Recently deleted (`Projects.recentlyDeleted`). */
export interface DeletedRoom {
  items: number;
  projects: number;
  bytes: number;
}

/**
 * The row **Recently deleted** of Settings: while it is counted (`undefined`), where there is
 * no storage to count in (`null`) or nothing deleted, and the figure, "3 files and folders
 * in 2 projects, 480 kB".
 */
export function settingsWords(room: DeletedRoom | null | undefined): string {
  if (room === undefined) return "being counted";
  if (room === null || room.items === 0) return "nothing";
  return `${things(room.items)} in ${counted(room.projects, "project")}, ${sizeOf(room.bytes)}`;
}

/** What Settings says once Recently deleted is emptied. */
export function emptiedWords(items: number): string {
  return items === 0
    ? "There was nothing to empty."
    : `${things(items)} ${items === 1 ? "was" : "were"} deleted for good.`;
}
