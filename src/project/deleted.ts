// Recently deleted (release 0.5, step 34; open decision #394, point 7). A file or a folder a
// reader deletes is not removed: it is moved into the interface's own folder of the project,
// where it stays for 30 days, and from where it is put back or deleted for good.
//
// The store is `.zemp/kept/deleted/`, one folder for each thing deleted, named by the moment
// it was deleted: `about.json`, which says what it was and where, and `it`, the file or the
// folder itself. The interface's own folder is left out of what the engine is given, of the
// files window and of a project exported, so nothing deleted is run, listed or shared.
//
// The browser's storage has no moving. A delete is therefore a copy that is checked, byte
// for byte and then by its count and size, and only then the removal of the original; a put
// back is the same the other way. Whatever stops half-way leaves the one whole copy where it
// was. `about.json` is written before the copy begins and says that it is not whole yet, so
// that a copy on its way is never taken for one left behind.
import { ProjectError } from "./error";
import { copy, fixed, fixedWhy, inside, placeOf, there } from "./files";
import type { Folder } from "./folder";

/** The interface's own store of what a project keeps for a while. */
export const KEPT = ".zemp/kept";
/** Where what was deleted is kept, from the project's folder. */
export const DELETED = `${KEPT}/deleted`;
/** How many days a thing deleted is kept. */
export const DAYS = 30;
const DAY = 86_400_000;
/** A copy that was never finished is let go after an hour: no copy takes one. */
const UNFINISHED = 3_600_000;
const ABOUT = "about.json";
const IT = "it";
/** The name of a deleted thing's folder: the moment, and a number where two share it. */
const ID = /^(\d{1,16})(?:-\d{1,6})?$/;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** A file or a folder in Recently deleted. */
export interface Deleted {
  /** The name of its folder in the store. */
  id: string;
  /** The path it had in the project. */
  path: string;
  kind: "file" | "folder";
  /** When it was deleted, in milliseconds since 1970. */
  at: number;
  /** How many files it is: one, or those a folder holds. */
  files: number;
  /** The bytes of those files. */
  bytes: number;
}

/**
 * What was to be deleted could not be kept in Recently deleted, and is where it was. The
 * reader may then delete it for good, which needs no room.
 */
export class NotKept extends ProjectError {
  override name = "NotKept";
  readonly path: string;
  constructor(path: string, why: string) {
    super(`\`${path}\` could not be kept in Recently deleted, and is where it was: ${why}.`);
    this.path = path;
  }
}

/** How many files a path is, and the bytes they take, by what the folder lists. */
async function measure(files: Folder, path: string): Promise<{ files: number; bytes: number }> {
  if ((await files.kind(path)) === "file") {
    const { parent, name } = placeOf(path);
    const entry = (await files.list(parent)).find((one) => one.name === name);
    return { files: 1, bytes: entry?.size ?? 0 };
  }
  const found = { files: 0, bytes: 0 };
  for (const entry of await files.list(path)) {
    if (entry.kind === "file") {
      found.files += 1;
      found.bytes += entry.size;
    } else {
      const inner = await measure(files, inside(path, entry.name));
      found.files += inner.files;
      found.bytes += inner.bytes;
    }
  }
  return found;
}

/** What `about.json` of one thing says, where it can be read as one; whether its copy is whole. */
async function about(files: Folder, id: string): Promise<(Deleted & { whole: boolean }) | null> {
  const bytes = await files.read(`${DELETED}/${id}/${ABOUT}`).catch(() => null);
  if (bytes === null) return null;
  try {
    const read = JSON.parse(decoder.decode(bytes)) as Record<string, unknown>;
    const { path, kind, at, files: count, bytes: size, whole } = read;
    if (
      typeof path !== "string" ||
      path === "" ||
      (kind !== "file" && kind !== "folder") ||
      typeof at !== "number" ||
      typeof count !== "number" ||
      typeof size !== "number"
    ) {
      return null;
    }
    return { id, path, kind, at, files: count, bytes: size, whole: whole === true };
  } catch {
    return null;
  }
}

/** A thing as the list has it: what its note says, without whether its copy is whole. */
const listed = (one: Deleted & { whole: boolean }): Deleted => ({
  id: one.id,
  path: one.path,
  kind: one.kind,
  at: one.at,
  files: one.files,
  bytes: one.bytes,
});

/** The folders of the store that are a deleted thing's, by their names. */
async function ids(files: Folder): Promise<string[]> {
  return (await files.list(DELETED))
    .filter((entry) => entry.kind === "folder" && ID.test(entry.name))
    .map((entry) => entry.name);
}

const message = (error: unknown): string =>
  error instanceof Error ? error.message.replace(/\.$/, "") : String(error);

/**
 * Delete a file, or a folder with all it holds, into Recently deleted, at the moment `at`.
 * What is fixed is not deleted. The copy is made and checked before the original is removed:
 * where it cannot be made, nothing is deleted and no half of a copy is left (`NotKept`).
 */
export async function keep(files: Folder, path: string, at: number): Promise<Deleted> {
  const kind = await there(files, path);
  if (fixed(path)) throw new ProjectError(fixedWhy(path, "deleted"));
  const size = await measure(files, path);
  let id = String(Math.max(0, Math.trunc(at)));
  for (let n = 2; (await files.kind(`${DELETED}/${id}`)) !== null; n += 1) {
    id = `${Math.max(0, Math.trunc(at))}-${n}`;
  }
  const home = `${DELETED}/${id}`;
  const said = { path, kind, at, ...size };
  try {
    await files.write(
      `${home}/${ABOUT}`,
      encoder.encode(JSON.stringify({ ...said, whole: false })),
    );
    await copy(files, path, `${home}/${IT}`);
    const copied = await measure(files, `${home}/${IT}`);
    if (copied.files !== size.files || copied.bytes !== size.bytes) {
      throw new Error("its copy is not whole");
    }
    await files.write(`${home}/${ABOUT}`, encoder.encode(JSON.stringify({ ...said, whole: true })));
    if ((await about(files, id))?.whole !== true) throw new Error("its note was not written");
  } catch (error) {
    await files.remove(home).catch(() => undefined);
    throw new NotKept(path, message(error));
  }
  await files.remove(path);
  return { id, ...said };
}

/** What is in Recently deleted, the last deleted first. A copy that is not whole is not listed. */
export async function deletedIn(files: Folder): Promise<Deleted[]> {
  const found: Deleted[] = [];
  for (const id of await ids(files)) {
    const one = await about(files, id);
    if (one === null || !one.whole) continue;
    found.push(listed(one));
  }
  return found.sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

/** Whether a thing deleted at `at` has had its 30 days by `now`. */
export const over = (at: number, now: number): boolean => now - at >= DAYS * DAY;

/** The days a thing deleted at `at` still has at `now`: 30 on its day, never less than 1. */
export const daysLeft = (at: number, now: number): number =>
  Math.min(DAYS, Math.max(1, Math.ceil((at + DAYS * DAY - now) / DAY)));

/**
 * Let go what has had its 30 days, and what was left of a copy never finished more than an
 * hour ago. Anything younger is left: it may be a copy on its way. How many went.
 */
export async function tidy(files: Folder, now: number): Promise<number> {
  let gone = 0;
  for (const id of await ids(files)) {
    const one = await about(files, id);
    const at = one?.at ?? Number((ID.exec(id) as RegExpExecArray)[1]);
    if (one?.whole === true ? over(at, now) : now - at >= UNFINISHED) {
      await files.remove(`${DELETED}/${id}`);
      gone += 1;
    }
  }
  return gone;
}

/** A name beside one that is taken: `wages restored.csv`, then `wages restored 2.csv`. */
export function besideName(
  name: string,
  kind: "file" | "folder",
  taken: readonly string[],
): string {
  const dot = kind === "file" ? name.lastIndexOf(".") : -1;
  const [stem, ending] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  const lower = new Set(taken.map((one) => one.toLowerCase()));
  for (let n = 1; ; n += 1) {
    const wanted = `${stem} restored${n === 1 ? "" : ` ${n}`}${ending}`;
    if (!lower.has(wanted.toLowerCase())) return wanted;
  }
}

/** Where a thing was put back, and whether that is beside what has taken its name. */
export interface PutBack {
  path: string;
  beside: boolean;
  /** The path it had when it was deleted. */
  was: string;
  kind: "file" | "folder";
}

/**
 * Put a thing back from Recently deleted: to the path it had, its folders made again where
 * they are gone; or, where a file or a folder now has its name there (or a name that differs
 * only in capitals), beside it under a name with "restored" in it. A folder above it that
 * now differs only in capitals is the folder it goes into. The copy is made and checked
 * before the store lets it go: what goes wrong leaves it in Recently deleted.
 */
export async function putBack(files: Folder, id: string): Promise<PutBack> {
  const one = ID.test(id) ? await about(files, id) : null;
  const from = `${DELETED}/${id}/${IT}`;
  if (one === null || !one.whole || (await files.kind(from)) === null) {
    throw new ProjectError("That is no longer in Recently deleted.");
  }
  const { parent, name } = placeOf(one.path);
  let folder = "";
  for (const part of parent === "" ? [] : parent.split("/")) {
    const now = (await files.list(folder)).find(
      (entry) => entry.name.toLowerCase() === part.toLowerCase(),
    );
    folder = inside(folder, now?.name ?? part);
    if (now?.kind === "file") {
      throw new ProjectError(
        `\`${folder}\` is now a file, so \`${one.path}\` cannot be put back in it. Rename that file first.`,
      );
    }
  }
  const taken = (await files.list(folder)).map((entry) => entry.name);
  const beside = taken.some((other) => other.toLowerCase() === name.toLowerCase());
  const to = inside(folder, beside ? besideName(name, one.kind, taken) : name);
  try {
    await copy(files, from, to);
    const copied = await measure(files, to);
    if (copied.files !== one.files || copied.bytes !== one.bytes) {
      await files.remove(to).catch(() => undefined);
      throw new Error("its copy is not whole");
    }
  } catch (error) {
    throw new ProjectError(
      `\`${one.path}\` could not be put back, and is still in Recently deleted: ${message(error)}.`,
    );
  }
  await files.remove(`${DELETED}/${id}`);
  return { path: to, beside, was: one.path, kind: one.kind };
}

/** Delete one thing of Recently deleted for good; what it was, or `null` where it was not there. */
export async function forGood(files: Folder, id: string): Promise<Deleted | null> {
  const one = ID.test(id) ? await about(files, id) : null;
  if (one === null) return null;
  await files.remove(`${DELETED}/${id}`);
  return listed(one);
}

/** The room some deleted things take: how many they are, and their bytes. */
export const roomOf = (deleted: readonly Deleted[]): { items: number; bytes: number } => ({
  items: deleted.length,
  bytes: deleted.reduce((sum, one) => sum + one.bytes, 0),
});

/**
 * Empty Recently deleted: everything listed goes for good. A copy on its way is left, as
 * `tidy` leaves it. How many went, and the bytes they took.
 */
export async function empty(files: Folder): Promise<{ items: number; bytes: number }> {
  const listed = await deletedIn(files);
  for (const one of listed) await files.remove(`${DELETED}/${one.id}`);
  return roomOf(listed);
}
