// Earlier versions of a file (release 0.5, step 36; open decision #400). In the browser the
// project is the only copy: a file spoilt by an edit could not be got back once the page was
// closed. A version of a file is its text as it was at a moment, kept before the file is
// changed: when it is saved with changes, at most one every five minutes while one types;
// before **Change these lines too** changes it; and before **Restore** puts an earlier
// version back, so that a restore can itself be undone. A version is kept for 30 days.
//
// The versions sit in the store of Recently deleted, the interface's own `.zemp/kept/`,
// which the engine is never given and a project exported does not hold. Under
// `.zemp/kept/versions/` the project's folders are repeated, and where a file would stand
// there is a folder of its name that holds `.v`, the folder of its versions, each a file
// named by its moment in milliseconds. So a file's versions are found by its path with one
// listing, and a file or a folder renamed or moved takes its versions with it.
import { DAYS, KEPT } from "./deleted";
import { editable } from "./file-kinds";
import { own, walk } from "./files";
import type { Folder } from "./folder";

/** Where the versions are kept, from the project's folder. */
export const VERSIONS = `${KEPT}/versions`;
/** While one types, a version is kept at most this often: five minutes. */
export const APART = 300_000;
const DAY = 86_400_000;
/** The folder of a file's versions, under the file's own path in the store. */
const INSIDE = ".v";
/**
 * Whether versions are kept of a file: of the files the editor changes, which are scripts,
 * papers and the plain text beside them. The interface's and the engine's own are not.
 */
export const versioned = (path: string): boolean =>
  (editable(path) || /\.typ$/i.test(path)) && !own(path);

/** A version's name: its moment. */
const NAME = /^\d{1,16}$/;

/** An earlier version of a file. */
export interface Version {
  /** The file's path in the project. */
  path: string;
  /** The moment the file was as the version is, in milliseconds since 1970. */
  at: number;
  bytes: number;
}

const home = (path: string): string => `${VERSIONS}/${path}/${INSIDE}`;
const same = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, at) => byte === other[at]);

/** The versions kept of a file, the latest first. */
export async function versionsOf(files: Folder, path: string): Promise<Version[]> {
  const found: Version[] = [];
  for (const entry of await files.list(home(path))) {
    if (entry.kind === "file" && NAME.test(entry.name)) {
      found.push({ path, at: Number(entry.name), bytes: entry.size });
    }
  }
  return found.sort((a, b) => b.at - a.at);
}

/** The bytes of a version, or `null` where there is none of that moment. */
export const read = (files: Folder, path: string, at: number): Promise<Uint8Array | null> =>
  files.read(`${home(path)}/${at}`);

/**
 * Keep a file's bytes as its version of the moment `at`. None is kept within `apart` of the
 * last one (five minutes while one types; nothing where the version must be kept), and none
 * that says what the last one says. Gives the version kept, or `null`.
 */
export async function keep(
  files: Folder,
  path: string,
  bytes: Uint8Array,
  at: number,
  apart = 0,
): Promise<Version | null> {
  const [last] = await versionsOf(files, path);
  if (last !== undefined) {
    // (A clock set back does not wait its way to the last one again.)
    if (apart > 0 && at >= last.at && at - last.at < apart) return null;
    const said = await read(files, path, last.at);
    if (said !== null && same(said, bytes)) return null;
  }
  // No two of one moment, and never one before the last: a clock set back changes no order.
  const moment = last === undefined ? at : Math.max(at, last.at + 1);
  await files.write(`${home(path)}/${moment}`, bytes);
  return { path, at: moment, bytes: bytes.length };
}

/** Whether a version kept at `at` has had its 30 days by `now`. */
export const over = (at: number, now: number): boolean => now - at >= DAYS * DAY;

/** Every version in the store, each with the path of its file. */
async function all(files: Folder): Promise<Version[]> {
  const found: Version[] = [];
  const tail = `/${INSIDE}`;
  // A file in a folder named `.v` is a version of the file whose path the folders above spell.
  const within = async (folder: string, path: string): Promise<void> => {
    for (const entry of await files.list(folder)) {
      if (entry.kind === "folder") {
        await within(`${folder}/${entry.name}`, path === "" ? entry.name : `${path}/${entry.name}`);
      } else if (path.endsWith(tail) && NAME.test(entry.name)) {
        found.push({
          path: path.slice(0, -tail.length),
          at: Number(entry.name),
          bytes: entry.size,
        });
      }
    }
  };
  await within(VERSIONS, "");
  return found;
}

/** Let go the versions that have had their 30 days. How many went. */
export async function tidy(files: Folder, now: number): Promise<number> {
  let gone = 0;
  for (const one of await all(files)) {
    if (!over(one.at, now)) continue;
    await files.remove(`${home(one.path)}/${one.at}`);
    gone += 1;
  }
  return gone;
}

/** How many versions the project keeps, and the room they take. */
export async function roomOf(files: Folder): Promise<{ versions: number; bytes: number }> {
  const kept = await all(files);
  return { versions: kept.length, bytes: kept.reduce((sum, one) => sum + one.bytes, 0) };
}

/** Let go every version of the project. How many went. */
export async function clear(files: Folder): Promise<number> {
  const { versions } = await roomOf(files);
  await files.remove(VERSIONS);
  return versions;
}

/**
 * A file or a folder has another path: its versions, and those of the files in it, go with
 * it. Where the new path has versions already, of a file that stood there before, both are
 * kept.
 */
export async function moved(files: Folder, from: string, to: string): Promise<void> {
  const [was, now] = [`${VERSIONS}/${from}`, `${VERSIONS}/${to}`];
  if ((await files.kind(was)) !== "folder") return;
  for (const stored of (await walk(files, was)).files) {
    const bytes = await files.read(stored);
    if (bytes !== null) await files.write(`${now}${stored.slice(was.length)}`, bytes);
  }
  await files.remove(was);
}
