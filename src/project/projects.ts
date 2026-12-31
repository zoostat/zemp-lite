// The projects of this browser. Zemp works only in projects (Zemp Specification, section 4):
// a project is a folder with `zeff.toml`, `scripts/` and `data/`. On the web the folders live
// in the browser's private file system, under `projects/`.
//
// Until release 0.4.1, step 20c, the app made a Scratch project of its own, in the folder
// `scratch`: always there, never renamed or deleted, reset to its examples, given a new
// example when a release brought one, and moved to the app's engine without being asked.
// Zemp Lite has no Scratch project now (open decision #433, as amended, points 3 and 4).
// One that a browser holds from an earlier release is an ordinary project of its reader's:
// nothing here knows its folder, so it is listed, opened, renamed, duplicated, exported and
// deleted as any other, and no file of it is ever written but by its reader.
import { ENGINE } from "../app/version";
import {
  SCRATCH,
  SCRATCH_NAME,
  judgeScratch,
  type ScratchFiles,
  type ScratchJudged,
} from "./scratch-old";
import type { Kept } from "../theme/theme";
import * as deleted from "./deleted";
import * as versions from "./versions";
import { KEPT } from "./deleted";
import { ProjectError } from "./error";
import * as files from "./files";
import { Inside, type Entry, type Folder } from "./folder";
import { PACKAGE, readOpened } from "./package";
import { clearRuns, roomOf, runsKept, type RecordIn } from "./runs-kept";
import type { ZipFile } from "./zip";

export { ProjectError };

/** A project as the welcome screen lists it. */
export interface ProjectInfo {
  /** The name of its folder, which is what the window's address carries. */
  folder: string;
  /** Its name, as `zeff.toml` has it. */
  name: string;
  /** When it was last opened in this browser, in milliseconds since 1970, or `null` if never. */
  opened: number | null;
  /** When it was last exported from this browser as a zip, or `null` if never. */
  exported: number | null;
  /** When it was made in this browser, or first seen by it, or `null` where that is not kept. */
  made: number | null;
}

/** How a project's last run of a whole script went, as this browser saw it. */
export interface Ran {
  /** When it ended, in milliseconds since 1970. */
  at: number;
  /** The errors it gave: those the check found before anything ran, or the one that stopped it. */
  errors: number;
  /** The warnings it gave. */
  warnings: number;
}

/**
 * A project as the projects screen lists it (release 0.3.1, step 12a; open decision #245):
 * what is known of it, and what it holds.
 */
export interface ProjectRow extends ProjectInfo {
  /** Its scripts, by their paths from the project's folder, in the order of the paths. */
  scripts: string[];
  /** The bytes of all it holds in this browser, the interface's and the engine's own counted. */
  size: number;
  /** How its last run went, or `null` where none is remembered. */
  ran: Ran | null;
  /**
   * Whether it is the Scratch project of a release before 0.4.1, which stays where it has
   * something of its reader's in it (release 0.5, step 6; open decision #456, point 3): its
   * row says where it comes from.
   */
  earlier: boolean;
}

/** A file or a folder of a project, with what a folder holds. */
export interface TreeNode extends Entry {
  /** Its path from the project's folder. */
  path: string;
  children: TreeNode[];
}

/** What the user asked for cannot be done, in words for the user. */

const ROOT = "projects";
const OPENED = "zemp-opened";
/** When each project was last exported, by its folder. */
const EXPORTED = "zemp-exported";
/** When each project was made here, or first seen, by its folder. */
const MADE = "zemp-made";
/** How each project's last run went, by its folder. */
const RAN = "zemp-ran";
/**
 * The notes a browser kept for the Scratch project of the releases before 0.4.1: the examples
 * it had been given, and that it had been given its sample paper. Nothing reads them now.
 */
const OLD_NOTES = ["zemp-scratch-examples", "zemp-scratch-paper"];
/**
 * That the Scratch project of earlier releases has been looked for, with the version that
 * looked (release 0.5, step 6): it is looked for once in a browser, at the first start.
 */
const LOOKED = "zemp-scratch-looked";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** The folder a project of this name is kept in: its letters and digits, in lower case. */
export function folderOf(name: string): string {
  const folder = name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return folder === "" ? "project" : folder;
}

/**
 * The `zeff.toml` of a new project: its name, the engine it is pinned to, and the edition,
 * each with the short comment the `zeff` command writes beside it. The file is the one
 * `zeff new` of the same engine writes, to the character, so that a project looks the same
 * whichever of the two made it (Zemp Specification, section 2, "Same projects").
 */
export function manifest(name: string): string {
  // A setting is set in 26 columns, as the command sets it, and its comment follows.
  const line = (setting: string, comment: string) =>
    `${setting}${" ".repeat(Math.max(0, 26 - [...setting].length))}# ${comment}\n`;
  return (
    "[project]\n" +
    line(`name = ${JSON.stringify(name)}`, "the project's name") +
    line(`zeff = "${ENGINE}"`, "the engine this project runs on, exactly") +
    line('edition = "preview"', '"2027" from Zeff 1.0.0')
  );
}

/** What a zip gives a new project: its manifest, its files and its empty folders. */
export interface FromZip {
  /** The text of its `zeff.toml`. */
  toml: string;
  /** The name its `zeff.toml` gives it, or `null` where it gives none that can be read. */
  name: string | null;
  /** Every file, `zeff.toml` among them, by its path from the project's folder. */
  files: ZipFile[];
  /** The folders that hold nothing. */
  folders: string[];
  /** Whether the zip was a replication package (`package.ts`; release 0.5, step 30). */
  package?: boolean;
}

/**
 * A `zeff.toml` with its project named anew: the line of the name rewritten, its comment kept
 * at its column where the new name leaves room, and every other character as it was. A
 * manifest with no line of a name is given one under `[project]`, or at its head.
 */
export function renamed(toml: string, name: string): string {
  const line = /^([ \t]*name[ \t]*=[ \t]*)("(?:[^"\\]|\\.)*")([ \t]*)(#.*)?$/m;
  const found = line.exec(toml);
  const written = JSON.stringify(name);
  if (found === null) {
    const setting = `name = ${written}\n`;
    return /^\[project\][ \t]*$/m.test(toml)
      ? toml.replace(/^(\[project\][ \t]*\n?)/m, `$1${setting}`)
      : `[project]\n${setting}${toml}`;
  }
  const [whole, before = "", old = "", gap = "", comment = ""] = found;
  // The comment stays where it stood, or one space after a name that reaches past it.
  const space =
    comment === ""
      ? gap
      : " ".repeat(Math.max(1, [...old].length + gap.length - [...written].length));
  return toml.replace(whole, `${before}${written}${space}${comment}`);
}

/**
 * The engine a `zeff.toml` names (`zeff = "0.10.0"`), or `null` where it names none that can be
 * read: the engine the project runs on, exactly (Engine Specification, section 2).
 */
export function engineIn(toml: string): string | null {
  const found = /^[ \t]*zeff[ \t]*=[ \t]*"([^"\\]*)"[ \t]*(?:#.*)?$/m.exec(toml);
  return found?.[1] ?? null;
}

/**
 * A `zeff.toml` moved to another engine (release 0.3, step 3b): the version in its line of
 * `zeff` rewritten, the line's comment kept at its column where the new version leaves room,
 * and every other character as it was. A manifest with no such line that can be read is given
 * back as it is: there is nothing in it to move.
 */
export function movedTo(toml: string, engine: string): string {
  const line = /^([ \t]*zeff[ \t]*=[ \t]*)("[^"\\]*")([ \t]*)(#.*)?$/m;
  const found = line.exec(toml);
  if (found === null) return toml;
  const [whole, before = "", old = "", gap = "", comment = ""] = found;
  const written = `"${engine}"`;
  const space =
    comment === ""
      ? gap
      : " ".repeat(Math.max(1, [...old].length + gap.length - [...written].length));
  return toml.replace(whole, `${before}${written}${space}${comment}`);
}

/** A name not among those taken, whatever their capitals: `Wages`, then `Wages 2`, `Wages 3`. */
export function freeName(wanted: string, taken: string[]): string {
  const lower = new Set(taken.map((name) => name.toLowerCase()));
  if (!lower.has(wanted.toLowerCase())) return wanted;
  for (let n = 2; ; n += 1) {
    if (!lower.has(`${wanted} ${n}`.toLowerCase())) return `${wanted} ${n}`;
  }
}

/** The name a `zeff.toml` gives its project, or `null` where it gives none that can be read. */
export function nameIn(toml: string): string | null {
  const found = /^\s*name\s*=\s*("(?:[^"\\]|\\.)*")\s*(?:#.*)?$/m.exec(toml);
  if (found === null) {
    return null;
  }
  try {
    return JSON.parse(found[1] as string) as string;
  } catch {
    return null;
  }
}

export class Projects {
  readonly #root: Folder;
  readonly #kept: Kept;
  readonly #now: () => number;

  /** `root` holds the projects; `kept` remembers when each was opened; `now` is the clock. */
  constructor(root: Folder, kept: Kept, now: () => number = Date.now) {
    this.#root = root;
    this.#kept = kept;
    this.#now = now;
  }

  /** A record the browser keeps of a time for each project's folder; empty where it keeps none. */
  #times(key: string): Record<string, number> {
    try {
      const read = JSON.parse(this.#kept.getItem(key) ?? "{}") as unknown;
      return typeof read === "object" && read !== null ? (read as Record<string, number>) : {};
    } catch {
      return {};
    }
  }

  #opened(): Record<string, number> {
    return this.#times(OPENED);
  }

  /**
   * When a project was made here. One not yet noted (made by a release before this was kept)
   * is noted now, as first seen: the reminder to export counts from here.
   */
  #made(folder: string): number | null {
    const times = this.#times(MADE);
    if (times[folder] !== undefined) return times[folder];
    const at = this.#now();
    try {
      this.#kept.setItem(MADE, JSON.stringify({ ...times, [folder]: at }));
      return at;
    } catch {
      return null;
    }
  }

  /** Note that a project was exported now: the reminder to export counts from here. */
  noteExported(folder: string): number {
    const at = this.#now();
    try {
      this.#kept.setItem(EXPORTED, JSON.stringify({ ...this.#times(EXPORTED), [folder]: at }));
    } catch {
      // The time is not kept; the export is made all the same.
    }
    return at;
  }

  /** What the browser keeps of each project's last run; empty where it keeps none. */
  #ran(): Record<string, Ran> {
    try {
      const read = JSON.parse(this.#kept.getItem(RAN) ?? "{}") as unknown;
      if (typeof read !== "object" || read === null) return {};
      const whole = (value: unknown): value is number =>
        typeof value === "number" && Number.isFinite(value) && value >= 0;
      return Object.fromEntries(
        Object.entries(read as Record<string, Partial<Ran> | null>).filter(
          ([, one]) =>
            one !== null &&
            typeof one === "object" &&
            whole(one.at) &&
            whole(one.errors) &&
            whole(one.warnings),
        ),
      ) as Record<string, Ran>;
    } catch {
      return {};
    }
  }

  /**
   * Note how a run of a project's script went, now (release 0.3.1, step 12a): the projects
   * screen says it in the project's row.
   */
  noteRan(folder: string, counted: { errors: number; warnings: number }): void {
    const ran: Ran = { at: this.#now(), errors: counted.errors, warnings: counted.warnings };
    try {
      this.#kept.setItem(RAN, JSON.stringify({ ...this.#ran(), [folder]: ran }));
    } catch {
      // It is not kept; the run is as it was.
    }
  }

  /**
   * The projects as the projects screen lists them, in the order of `list`: each with its
   * scripts, the bytes it holds and how its last run went.
   */
  async rows(): Promise<ProjectRow[]> {
    const ran = this.#ran();
    const rows: ProjectRow[] = [];
    for (const info of await this.list()) {
      const scripts: string[] = [];
      let size = 0;
      const within = async (path: string, from: string): Promise<void> => {
        for (const entry of await this.#root.list(path)) {
          const inside = from === "" ? entry.name : `${from}/${entry.name}`;
          if (entry.kind === "folder") {
            await within(`${path}/${entry.name}`, inside);
            continue;
          }
          size += entry.size;
          // The interface's own folder and the engine's hold no script of the reader's.
          const own = inside.startsWith(".zemp/") || inside.startsWith(".zeff/");
          if (!own && entry.name.endsWith(".zeff")) scripts.push(inside);
        }
      };
      await within(`${ROOT}/${info.folder}`, "");
      const earlier = info.folder === SCRATCH && (await this.judgeScratch()).standing !== "none";
      rows.push({ ...info, scripts: scripts.sort(), size, ran: ran[info.folder] ?? null, earlier });
    }
    return rows;
  }

  /** The projects, the one opened last first, and those never opened after them by name. */
  async list(): Promise<ProjectInfo[]> {
    const opened = this.#opened();
    const exported = this.#times(EXPORTED);
    const found: ProjectInfo[] = [];
    for (const entry of await this.#root.list(ROOT)) {
      if (entry.kind !== "folder") continue;
      const toml = await this.#root.read(`${ROOT}/${entry.name}/zeff.toml`);
      if (toml === null) continue;
      found.push({
        folder: entry.name,
        name: nameIn(decoder.decode(toml)) ?? entry.name,
        opened: opened[entry.name] ?? null,
        exported: exported[entry.name] ?? null,
        made: this.#made(entry.name),
      });
    }
    return found.sort(
      (a, b) => (b.opened ?? -1) - (a.opened ?? -1) || a.name.localeCompare(b.name),
    );
  }

  /** Make a project called `name`, with an empty script and the folders of a project. */
  async create(name: string): Promise<ProjectInfo> {
    const wanted = await this.#name(name, null);
    // The folder is the app's own key for the project, made from its name; a project renamed
    // keeps its folder, so the first free one is taken.
    const folder = await this.#freeFolder(wanted);
    await this.#fill(folder, wanted, `// ${wanted}\n`);
    return { folder, name: wanted, opened: null, exported: null, made: this.#made(folder) };
  }

  /**
   * Forget the notes a browser kept for the Scratch project of earlier releases, which nothing
   * reads now (release 0.4.1, step 20c). They held nothing of the reader's.
   */
  forgetOldNotes(): void {
    for (const key of OLD_NOTES) {
      try {
        this.#kept.removeItem?.(key);
      } catch {
        // A browser that keeps no note has none to forget.
      }
    }
  }

  /**
   * How the project in the folder `scratch` stands (`scratch-old.ts`): none of an earlier
   * release's, one with nothing of its reader's in it, or one with something of theirs.
   */
  async judgeScratch(): Promise<ScratchJudged> {
    const base = `${ROOT}/${SCRATCH}`;
    if ((await this.#root.kind(base)) !== "folder") return { standing: "none", readers: [] };
    const root = this.#root;
    const files: ScratchFiles = {
      async paths() {
        const found: string[] = [];
        const within = async (path: string, from: string): Promise<void> => {
          for (const entry of await root.list(path)) {
            const inside = from === "" ? entry.name : `${from}/${entry.name}`;
            if (entry.kind === "folder") await within(`${path}/${entry.name}`, inside);
            else found.push(inside);
          }
        };
        await within(base, "");
        return found;
      },
      read: (path) => root.read(`${base}/${path}`),
    };
    // The manifest a release gave it: a new project's, called Scratch, whatever engine it
    // names, since each release moved its own Scratch project to its engine.
    return judgeScratch(files, (toml) => movedTo(toml, ENGINE) === manifest(SCRATCH_NAME));
  }

  /**
   * At the first start of a release from 0.5 in this browser: remove the Scratch project of
   * a release before 0.4.1 where nothing in it is its reader's (open decision #456, point
   * 3), with what the browser noted of it. Whether one was removed. It is looked for once,
   * and only where the browser keeps the note of that: a project a reader opens from a zip
   * later, though it be an export of such a Scratch project, is theirs and is never removed.
   */
  async removeUnchangedScratch(version: string): Promise<boolean> {
    try {
      if (this.#kept.getItem(LOOKED) !== null) return false;
      this.#kept.setItem(LOOKED, version);
      if (this.#kept.getItem(LOOKED) !== version) return false;
    } catch {
      // A browser that keeps no note would look again at every start: nothing is removed.
      return false;
    }
    if ((await this.judgeScratch()).standing !== "unchanged") return false;
    await this.remove(SCRATCH);
    return true;
  }

  async #fill(folder: string, name: string, script: string): Promise<void> {
    const base = `${ROOT}/${folder}`;
    await this.#root.write(`${base}/zeff.toml`, encoder.encode(manifest(name)));
    await this.#root.write(`${base}/scripts/main.zeff`, encoder.encode(script));
    await this.#root.make(`${base}/data`);
  }

  /** Open a project by its folder, and note the time; `null` where there is none. */
  async open(folder: string): Promise<Project | null> {
    const toml = await this.#root.read(`${ROOT}/${folder}/zeff.toml`);
    if (toml === null) {
      return null;
    }
    const opened = this.#opened();
    opened[folder] = this.#now();
    try {
      this.#kept.setItem(OPENED, JSON.stringify(opened));
    } catch {
      // The time is not kept; the project opens all the same.
    }
    return this.#project(folder, decoder.decode(toml), opened[folder] ?? null);
  }

  /**
   * A project by its folder, to read what it holds without opening it: no time is noted, so
   * the order of the start screen's list is as it was. `null` where there is none.
   */
  async peek(folder: string): Promise<Project | null> {
    const toml = await this.#root.read(`${ROOT}/${folder}/zeff.toml`);
    return toml === null
      ? null
      : this.#project(folder, decoder.decode(toml), this.#opened()[folder] ?? null);
  }

  #project(folder: string, toml: string, opened: number | null): Project {
    const info: ProjectInfo = {
      folder,
      name: nameIn(toml) ?? folder,
      opened,
      exported: this.#times(EXPORTED)[folder] ?? null,
      made: this.#made(folder),
    };
    return new Project(
      info,
      new Inside(this.#root, `${ROOT}/${folder}`),
      () => {
        info.exported = this.noteExported(folder);
      },
      (counted) => this.noteRan(folder, counted),
    );
  }

  /**
   * Make a new project of what a zip gave (`from-zip.ts`): under the name its manifest gives,
   * or `fallback` where it gives none, with a number after it where a project of that name is
   * here already; in a folder of its own. Its files are written as they are, but for the
   * manifest's line of the name where the name had to change. If a file cannot be written,
   * what was written is removed: there is the whole project or none of it.
   */
  async adopt(from: FromZip, fallback: string): Promise<ProjectInfo> {
    const wanted = (from.name ?? fallback).trim().slice(0, 80) || "Project";
    const here = await this.list();
    const name = freeName(
      wanted,
      here.map((one) => one.name),
    );
    const folder = await this.#freeFolder(name);
    const base = `${ROOT}/${folder}`;
    try {
      for (const file of from.files) {
        const bytes =
          file.path === "zeff.toml" && name !== from.name
            ? encoder.encode(renamed(from.toml, name))
            : file.bytes;
        await this.#root.write(`${base}/${file.path}`, bytes);
      }
      for (const path of from.folders) await this.#root.make(`${base}/${path}`);
    } catch (error) {
      await this.#root.remove(base);
      throw error;
    }
    return { folder, name, opened: null, exported: null, made: this.#made(folder) };
  }

  /**
   * Hold that `name` can be a project's: a name, of 80 characters at most, that no other
   * project here has, whatever the capitals. `but` is the folder of the project being named,
   * whose own name does not count against it.
   */
  async #name(name: string, but: string | null): Promise<string> {
    const wanted = name.trim();
    if (wanted === "") throw new ProjectError("A project needs a name.");
    if (wanted.length > 80) throw new ProjectError("A project's name is at most 80 characters.");
    for (const one of await this.list()) {
      if (one.folder !== but && one.name.toLowerCase() === wanted.toLowerCase()) {
        throw new ProjectError(
          `A project called "${one.name}" is already here. Choose another name.`,
        );
      }
    }
    return wanted;
  }

  /**
   * Give a project another name (open decision #208): the line of the name in its `zeff.toml`
   * is rewritten, and every other character of the file is as it was. Its folder in the
   * browser's storage keeps its name: it is the app's own key for the project, a reader does
   * not meet it, and moving a whole tree there is a copy and a deletion that a closed tab can
   * leave half done.
   */
  async rename(folder: string, name: string): Promise<ProjectInfo> {
    const path = `${ROOT}/${folder}/zeff.toml`;
    const toml = await this.#root.read(path);
    if (toml === null) throw new ProjectError("That project is no longer here.");
    const wanted = await this.#name(name, folder);
    await this.#root.write(path, encoder.encode(renamed(decoder.decode(toml), wanted)));
    return (await this.list()).find((one) => one.folder === folder) as ProjectInfo;
  }

  /**
   * Make a copy of a project under another name: every file of it, the interface's view state
   * among them, in a folder of its own, its manifest naming it anew. The whole copy or none:
   * what was written is removed if a file cannot be.
   */
  async duplicate(folder: string, name: string): Promise<ProjectInfo> {
    const from = `${ROOT}/${folder}`;
    const toml = await this.#root.read(`${from}/zeff.toml`);
    if (toml === null) throw new ProjectError("That project is no longer here.");
    const wanted = await this.#name(name, null);
    const made = await this.#freeFolder(wanted);
    const to = `${ROOT}/${made}`;
    const copy = async (path: string): Promise<void> => {
      const entries = await this.#root.list(`${from}${path}`);
      if (entries.length === 0) await this.#root.make(`${to}${path}`);
      for (const entry of entries) {
        const at = `${path}/${entry.name}`;
        // What the original keeps for a while is not the copy's: nothing was deleted from it.
        if (at === `/${KEPT}`) continue;
        if (entry.kind === "folder") {
          await copy(at);
        } else {
          const bytes = await this.#root.read(`${from}${at}`);
          if (bytes === null)
            throw new ProjectError(`\`${at.slice(1)}\` could not be read, and nothing was copied.`);
          await this.#root.write(
            `${to}${at}`,
            at === "/zeff.toml" ? encoder.encode(renamed(decoder.decode(bytes), wanted)) : bytes,
          );
        }
      }
    };
    try {
      await copy("");
    } catch (error) {
      await this.#root.remove(to);
      throw error;
    }
    return { folder: made, name: wanted, opened: null, exported: null, made: this.#made(made) };
  }

  /**
   * The records of runs the projects of this browser keep (release 0.5, step 24): how many
   * runs, in how many projects, and the bytes they take.
   */
  async pastRuns(): Promise<{ runs: number; projects: number; bytes: number }> {
    const found = { runs: 0, projects: 0, bytes: 0 };
    for (const info of await this.list()) {
      const stay = await this.#packageRuns(info.folder);
      const runs = (await runsKept(inFolder(this.#root, `${ROOT}/${info.folder}`))).filter(
        (run) => !stay.includes(run.name),
      );
      if (runs.length === 0) continue;
      found.runs += runs.length;
      found.projects += 1;
      found.bytes += roomOf(runs);
    }
    return found;
  }

  /**
   * The runs whose records a replication package brought into a project (release 0.5, step
   * 31; `package.ts`): its author's, which are no past runs of the reader's. They are not
   * counted among the past runs and are not cleared with them.
   */
  async #packageRuns(folder: string): Promise<string[]> {
    const note = await this.#root.read(`${ROOT}/${folder}/${PACKAGE}`).catch(() => null);
    return readOpened(note === null ? null : new TextDecoder().decode(note))?.runs ?? [];
  }

  /** Let the records of every project's runs go; how many runs went and the bytes they took. */
  async clearPastRuns(): Promise<{ runs: number; bytes: number }> {
    const gone = { runs: 0, bytes: 0 };
    for (const info of await this.list()) {
      const went = await clearRuns(
        inFolder(this.#root, `${ROOT}/${info.folder}`),
        await this.#packageRuns(info.folder),
      );
      gone.runs += went.runs;
      gone.bytes += went.bytes;
    }
    return gone;
  }

  /**
   * What the projects of this browser keep in Recently deleted (release 0.5, step 34): how
   * many files and folders, in how many projects, and the bytes they take.
   */
  async recentlyDeleted(): Promise<{ items: number; projects: number; bytes: number }> {
    const found = { items: 0, projects: 0, bytes: 0 };
    for (const info of await this.list()) {
      const room = deleted.roomOf(
        await deleted.deletedIn(new Inside(this.#root, `${ROOT}/${info.folder}`)),
      );
      if (room.items === 0) continue;
      found.items += room.items;
      found.projects += 1;
      found.bytes += room.bytes;
    }
    return found;
  }

  /**
   * What the projects of this browser keep as earlier versions of files (release 0.5, step
   * 36; open decision #400): how many, in how many projects, and the bytes they take.
   */
  async versionsKept(): Promise<{ versions: number; projects: number; bytes: number }> {
    const found = { versions: 0, projects: 0, bytes: 0 };
    for (const info of await this.list()) {
      const room = await versions.roomOf(new Inside(this.#root, `${ROOT}/${info.folder}`));
      if (room.versions === 0) continue;
      found.versions += room.versions;
      found.projects += 1;
      found.bytes += room.bytes;
    }
    return found;
  }

  /** Clear the earlier versions of files in every project; how many went. */
  async clearVersions(): Promise<number> {
    let gone = 0;
    for (const info of await this.list()) {
      gone += await versions.clear(new Inside(this.#root, `${ROOT}/${info.folder}`));
    }
    return gone;
  }

  /** Empty Recently deleted in every project; how many went and the bytes they took. */
  async emptyDeleted(): Promise<{ items: number; bytes: number }> {
    const gone = { items: 0, bytes: 0 };
    for (const info of await this.list()) {
      const went = await deleted.empty(new Inside(this.#root, `${ROOT}/${info.folder}`));
      gone.items += went.items;
      gone.bytes += went.bytes;
    }
    return gone;
  }

  /** How many files a project holds, the interface's and the engine's own not counted. */
  async count(folder: string): Promise<number> {
    const within = async (path: string): Promise<number> => {
      let files = 0;
      for (const entry of await this.#root.list(path)) {
        if (path === `${ROOT}/${folder}` && (entry.name === ".zemp" || entry.name === ".zeff"))
          continue;
        files += entry.kind === "file" ? 1 : await within(`${path}/${entry.name}`);
      }
      return files;
    };
    return within(`${ROOT}/${folder}`);
  }

  /** A folder for a project of this name that no project has: `wages`, then `wages-2`. */
  async #freeFolder(name: string): Promise<string> {
    const wanted = folderOf(name);
    for (let n = 1; ; n += 1) {
      const folder = n === 1 ? wanted : `${wanted}-${n}`;
      if ((await this.#root.kind(`${ROOT}/${folder}`)) === null) return folder;
    }
  }

  /** Remove a project and all it holds. */
  async remove(folder: string): Promise<void> {
    await this.#root.remove(`${ROOT}/${folder}`);
    // What was kept of it is forgotten: a project made later in a folder of this name is new.
    for (const key of [OPENED, EXPORTED, MADE, RAN]) {
      const times = Object.fromEntries(
        Object.entries(key === RAN ? this.#ran() : this.#times(key)).filter(
          ([name]) => name !== folder,
        ),
      );
      try {
        this.#kept.setItem(key, JSON.stringify(times));
      } catch {
        // Nothing to forget.
      }
    }
  }
}

/** One open project: its files. */
export class Project {
  readonly info: ProjectInfo;
  readonly #files: Folder;
  readonly #exported: () => void;
  readonly #ran: (counted: { errors: number; warnings: number }) => void;

  /**
   * `exported` is told when the project has been given to the computer as a zip; `ran`, how a
   * run of a script of it went.
   */
  constructor(
    info: ProjectInfo,
    files: Folder,
    exported: () => void = () => {},
    ran: (counted: { errors: number; warnings: number }) => void = () => {},
  ) {
    this.info = info;
    this.#files = files;
    this.#exported = exported;
    this.#ran = ran;
  }

  /** A run of a script of the project has ended: how it went is remembered for its row. */
  noteRan(counted: { errors: number; warnings: number }): void {
    this.#ran(counted);
  }

  /** The project was exported now: when is remembered, for the reminder to export. */
  noteExported(): void {
    this.#exported();
  }

  /** The files and folders of the project, folders first and each by name, without `.zemp/`. */
  async tree(path = ""): Promise<TreeNode[]> {
    const nodes: TreeNode[] = [];
    for (const entry of await this.#files.list(path)) {
      if (path === "" && entry.name === ".zemp") continue;
      const at = path === "" ? entry.name : `${path}/${entry.name}`;
      nodes.push({
        ...entry,
        path: at,
        children: entry.kind === "folder" ? await this.tree(at) : [],
      });
    }
    return nodes.sort((a, b) =>
      a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "folder" ? -1 : 1,
    );
  }

  /** Every file of the project with its bytes, as the engine is given them; `.zemp/` is the interface's own. */
  async files(): Promise<{ path: string; bytes: Uint8Array }[]> {
    const found: { path: string; bytes: Uint8Array }[] = [];
    const walk = async (nodes: TreeNode[]): Promise<void> => {
      for (const node of nodes) {
        if (node.kind === "folder") {
          await walk(node.children);
        } else {
          const bytes = await this.#files.read(node.path);
          if (bytes !== null) found.push({ path: node.path, bytes });
        }
      }
    };
    await walk(await this.tree());
    return found;
  }

  read(path: string): Promise<Uint8Array | null> {
    return this.#files.read(path);
  }

  /** Whether a path of the project is a file, a folder, or nothing. */
  kind(path: string): Promise<"file" | "folder" | null> {
    return this.#files.kind(path);
  }

  async readText(path: string): Promise<string | null> {
    const bytes = await this.#files.read(path);
    return bytes === null ? null : decoder.decode(bytes);
  }

  write(path: string, bytes: Uint8Array): Promise<void> {
    return this.#files.write(path, bytes);
  }

  writeText(path: string, text: string): Promise<void> {
    return this.#files.write(path, encoder.encode(text));
  }

  /** Make a script, empty, in a folder of the project (`scripts` where none is named); its path. */
  newScript(name: string, folder = "scripts"): Promise<string> {
    return files.newScript(this.#files, name, folder);
  }

  /** Make a paper in a folder at the project's top, made where it is not there; its path. */
  newPaper(name: string, folder: string, text: string): Promise<string> {
    return files.newPaper(this.#files, name, folder, encoder.encode(text));
  }

  /** Make a text file, empty, in a folder of the project (its own where none is named); its path. */
  newText(name: string, folder = ""): Promise<string> {
    return files.newText(this.#files, name, folder);
  }

  /** Make a folder in a folder of the project (the project's own where none is named); its path. */
  newFolder(name: string, parent = ""): Promise<string> {
    return files.newFolder(this.#files, name, parent);
  }

  /**
   * Add a file chosen from the computer into a folder, under its own name; its path. Nothing is
   * written into a script: in Zemp Lite the reader writes the `import` (Zemp Specification,
   * section 2).
   */
  add(folder: string, name: string, bytes: Uint8Array): Promise<string> {
    return files.add(this.#files, folder, name, bytes);
  }

  /** Add a data file chosen from the computer, under `data/`, which is made where it is not there. */
  async addData(name: string, bytes: Uint8Array): Promise<string> {
    await this.#files.make("data");
    return files.add(this.#files, "data", name, bytes);
  }

  /**
   * Give a file or a folder another path in the project: another name, another folder, or
   * both. The place must be free; what the engine and Zemp open by name is not moved.
   */
  async move(from: string, to: string): Promise<void> {
    await files.move(this.#files, from, to);
    // Its earlier versions go with it (release 0.5, step 36): never a reason to refuse a move.
    await versions.moved(this.#files, from, to).catch(() => undefined);
  }

  /**
   * Move several files and folders into one folder, all or none; `mover` makes each move.
   * Gives the moves made.
   */
  moveAll(
    paths: readonly string[],
    folder: string,
    mover: (from: string, to: string) => Promise<void>,
  ): Promise<files.Move[]> {
    return files.moveAll(this.#files, paths, folder, mover);
  }

  /** Make a copy of a file or a folder beside it, under a name with "copy" in it; its path. */
  duplicate(path: string): Promise<string> {
    return files.duplicate(this.#files, path);
  }

  /** Copy a file or a folder into another folder, under a name that is free there; its path. */
  copyInto(path: string, folder: string): Promise<string> {
    return files.copyInto(this.#files, path, folder);
  }

  /** How many files a path is: one, or those a folder holds. */
  count(path: string): Promise<number> {
    return files.count(this.#files, path);
  }

  /** Delete a file, or a folder with all it holds; how many files went. */
  remove(path: string): Promise<number> {
    return files.remove(this.#files, path);
  }

  /**
   * Delete a file, or a folder with all it holds, into Recently deleted (release 0.5, step
   * 34; open decision #394, point 7; `deleted.ts`), at the moment `at`; what was kept.
   */
  keepDeleted(path: string, at: number): Promise<deleted.Deleted> {
    return deleted.keep(this.#files, path, at);
  }

  /** What is in Recently deleted at `now`, the last deleted first; what has had its 30 days goes first. */
  async deleted(now: number): Promise<deleted.Deleted[]> {
    await deleted.tidy(this.#files, now);
    return deleted.deletedIn(this.#files);
  }

  /** Put a thing back from Recently deleted: to its place, or beside what has taken its name. */
  putBack(id: string): Promise<deleted.PutBack> {
    return deleted.putBack(this.#files, id);
  }

  /** Delete one thing of Recently deleted for good; what it was. */
  deleteForGood(id: string): Promise<deleted.Deleted | null> {
    return deleted.forGood(this.#files, id);
  }

  /** Empty Recently deleted; how many went, and their bytes. */
  emptyDeleted(): Promise<{ items: number; bytes: number }> {
    return deleted.empty(this.#files);
  }

  /**
   * Keep a file's text as its version of the moment `at` (release 0.5, step 36; open decision
   * #400; `versions.ts`): none within `apart` of the last one, and none that says what the
   * last one says. The version kept, or `null`.
   */
  keepVersion(path: string, text: string, at: number, apart = 0): Promise<versions.Version | null> {
    return versions.keep(this.#files, path, encoder.encode(text), at, apart);
  }

  /** The versions kept of a file at `now`, the latest first; what has had its 30 days goes first. */
  async versions(path: string, now: number): Promise<versions.Version[]> {
    await versions.tidy(this.#files, now);
    return versions.versionsOf(this.#files, path);
  }

  /** Let go the versions that have had their 30 days; how many went. */
  tidyVersions(now: number): Promise<number> {
    return versions.tidy(this.#files, now);
  }

  /** The text of a version of a file, or `null` where none of that moment is kept. */
  async versionText(path: string, at: number): Promise<string | null> {
    const bytes = await versions.read(this.#files, path, at);
    return bytes === null ? null : decoder.decode(bytes);
  }

  /**
   * The project's folder as the keeping of the engine's records of runs needs it (release
   * 0.5, step 24; `runs-kept.ts`): what lies under `.zeff/runs/` is listed, written and
   * removed through it, which a reader's own doing never reaches.
   */
  get records(): RecordIn {
    return this.#files;
  }
}

/** A folder of a folder, as the keeping of records needs it. */
function inFolder(root: Folder, at: string): RecordIn {
  return {
    list: (path) => root.list(`${at}/${path}`),
    remove: (path) => root.remove(`${at}/${path}`),
    write: (path, bytes) => root.write(`${at}/${path}`, bytes),
  };
}

/**
 * When a project was last opened, as the welcome screen says it: "today, 10:42", "yesterday",
 * "3 November", and with the year once it is not this one.
 */
export function when(opened: number | null, now: number): string {
  if (opened === null) {
    return "not opened yet";
  }
  const then = new Date(opened);
  const today = new Date(now);
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (opened >= midnight) {
    const minutes = String(then.getMinutes()).padStart(2, "0");
    return `today, ${then.getHours()}:${minutes}`;
  }
  if (opened >= midnight - 86_400_000) {
    return "yesterday";
  }
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const day = `${then.getDate()} ${months[then.getMonth()]}`;
  return then.getFullYear() === today.getFullYear() ? day : `${day} ${then.getFullYear()}`;
}
