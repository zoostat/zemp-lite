// The lines of a project's files that name a path that has moved, and those lines as they
// would stand with the new path (release 0.5, step 35; open decision #394, point 8): what the
// note after a rename or a move lists, and what **Change these lines too** changes.
//
// A path is changed where the app is sure of it: where it stands whole as a text in quotes in
// the code of a script or of a paper, or as a file a paper's settings name (`bibliography`,
// `font-files`). The path is changed and nothing else on its line. Anything else that names
// the path is listed and left: a comment, a longer text that holds it, a name without a folder
// or an ending, a `use` line, the manifest. A name that is part of another name (`data/pay.csv`
// in `mydata/pay.csv` or in `data/pay.csv.bak`) is another file's, and is not listed.
//
// A script writes a path from the project's folder; a bare name in `save` and `export` is a
// file of `output/` (Language Reference, section 7.1, the row Writes). A paper and its
// settings file write a path from where they stand, or from the project's folder after a `/`.
// This is a reading of the text, as the editor's colours are: nothing is run.

import { start as scriptStart, tokens as scriptTokens } from "../editor/zeff";
import { start as paperStart, tokens as paperTokens } from "../editor/typst";
import { start as settingsStart, tokens as settingsTokens } from "../editor/yaml";
import { fromPaper } from "../paper/bar";
import { isPaper } from "../paper/place";
import { SETTINGS } from "../paper/template";
import { isYaml } from "../project/file-kinds";

/** The manifest, which the engine opens by its name. */
const MANIFEST = "zeff.toml";

/** A file or a folder that has another path, or none (`to` is `null` where it was deleted). */
export interface Moved {
  from: string;
  to: string | null;
  folder: boolean;
}

/** Why a line that names a path is left as it is. */
export type Why =
  "comment" | "within" | "word" | "name" | "loose" | "setting" | "write" | "use" | "manifest";

/** A line of a file that names a path that has moved. */
export interface Naming {
  file: string;
  /** Counted from 1. */
  line: number;
  /** The line as it stands. */
  was: string;
  /** The line as it would stand; `null` where it is left. */
  now: string | null;
  /** Where the path stands in `was` and in `now`: what is marked when the two are shown. */
  marks: { was: [number, number][]; now: [number, number][] };
  /** Why it is left; `null` where it is changed, and where the path is gone. */
  why: Why | null;
}

/** What a file's text says of the paths that moved. */
export interface Reading {
  lines: Naming[];
  /** The text with every line changed that can be. */
  text: string;
}

/** The files whose lines are read: a script, a paper, a settings file, the manifest. */
export const reads = (file: string): boolean =>
  file === MANIFEST || file.endsWith(".zeff") || isPaper(file) || isYaml(file);

const folderOf = (path: string): string =>
  path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
/** A name with no folder and no ending, which may as well be a word of the text. */
const plain = (written: string): boolean => !written.includes("/") && !written.includes(".");

/** Where a path now is, where it is one that moved or lies in a folder that did. */
export function movedTo(path: string, moved: readonly Moved[]): { to: string | null } | null {
  for (const one of moved) {
    if (path === one.from) return { to: one.to };
    if (one.folder && path.startsWith(`${one.from}/`)) {
      return { to: one.to === null ? null : `${one.to}${path.slice(one.from.length)}` };
    }
  }
  return null;
}

/** Where a file stood before the moves: its lines were written from there. */
export function wasAt(file: string, moved: readonly Moved[]): string {
  for (const one of moved) {
    if (one.to === null) continue;
    if (file === one.to) return one.from;
    if (one.folder && file.startsWith(`${one.to}/`)) {
      return `${one.from}${file.slice(one.to.length)}`;
    }
  }
  return file;
}

/**
 * A path as a paper or a settings file writes it, as a path of the project: from the folder
 * the file stands in, or from the project's own after a `/`. `null` where it leaves the
 * project.
 */
export function meantBy(folder: string, written: string): string | null {
  const parts = written.startsWith("/") || folder === "" ? [] : folder.split("/");
  for (const part of written.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) return null;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

/** One place on a line: what stands there is replaced by `put`, or left for `why`. */
interface Spot {
  from: number;
  to: number;
  put: string | null;
  why: Why | null;
}

const BEFORE = /[\p{L}\p{N}_\-./\\]/u;
const AFTER = /^(?:[\p{L}\p{N}_\-/\\]|\.[\p{L}\p{N}])/u;

/**
 * Where a path stands in a line as a name of its own: not as a part of another name. After a
 * folder's path with its `/` anything may follow.
 */
function standsAt(line: string, form: string): number[] {
  const found: number[] = [];
  const open = form.endsWith("/");
  for (let at = line.indexOf(form); at !== -1; at = line.indexOf(form, at + 1)) {
    if (at > 0 && BEFORE.test(line[at - 1] as string)) continue;
    if (!open && AFTER.test(line.slice(at + form.length, at + form.length + 2))) continue;
    found.push(at);
  }
  return found;
}

/** The ways a file writes the paths that moved, each to be looked for where no text is one whole. */
function formsOf(moved: readonly Moved[], written: (path: string) => string[]): string[] {
  const forms = new Set<string>();
  for (const one of moved) {
    for (const form of written(one.from)) {
      if (one.folder) forms.add(`${form}/`);
      else if (!plain(form)) forms.add(form);
    }
  }
  return [...forms];
}

/** What is said of a path that is one text whole, by where it now is. */
function judged(
  written: string,
  to: string | null,
  put: (to: string) => string | null,
): Pick<Spot, "put" | "why"> {
  if (to === null) return { put: null, why: null };
  if (plain(written)) return { put: null, why: "word" };
  const now = put(to);
  return now === null ? { put: null, why: "loose" } : { put: now, why: null };
}

const escaped = (path: string): string => path.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

/** Whether a text of a script is the first of a call of `save` or `export`: the path it writes. */
const writes = (before: string): boolean =>
  /(?:^|[^\p{L}\p{N}_])(?:save|export)\s*\(\s*(?:[^"()]*,\s*)?$/u.test(before.slice(-400));

function scriptSpots(text: string, moved: readonly Moved[]): Spot[][] {
  const forms = formsOf(moved, (path) => [path]);
  const names = moved
    .filter((one) => !one.folder && one.from.includes("/") && nameOf(one.from).includes("."))
    .map((one) => nameOf(one.from));
  const state = scriptStart();
  let before = "";
  return text.split("\n").map((line) => {
    const spots: Spot[] = [];
    for (const token of scriptTokens(line, state)) {
      const piece = line.slice(token.from, token.to);
      if (token.kind === "comment") {
        for (const form of forms) {
          for (const at of standsAt(piece, form)) {
            const from = token.from + at;
            spots.push({ from, to: from + form.length, put: null, why: "comment" });
          }
        }
        continue;
      }
      if (token.kind !== "text") continue;
      const raw = piece.startsWith("r");
      const open = raw ? 2 : 1;
      if (piece.length <= open || !piece.endsWith('"')) continue;
      const inner = piece.slice(open, -1);
      const [from, to] = [token.from + open, token.to - 1];
      const writing = writes(before + line.slice(0, token.from));
      const bare = writing && !inner.includes("/");
      const dots = /^(?:\.\/)+/.exec(inner)?.[0] ?? "";
      const meant = bare ? `output/${inner}` : inner.slice(dots.length);
      const hit = inner.includes("\\") ? null : movedTo(meant, moved);
      if (hit !== null) {
        let why: Why = "loose";
        const said = judged(bare ? meant : inner, hit.to, (now) => {
          // A script writes into `output/`, and into the folder it wrote into before.
          if (writing && !now.startsWith("output/") && folderOf(now) !== folderOf(meant)) {
            why = "write";
            return null;
          }
          // A raw text cannot hold a quote.
          if (raw && now.includes('"')) return null;
          const put =
            bare && folderOf(now) === "output" ? nameOf(now) : bare ? now : `${dots}${now}`;
          return raw ? put : escaped(put);
        });
        spots.push({ from, to, put: said.put, why: said.why === "loose" ? why : said.why });
        continue;
      }
      // Only the file's name, where the path may be joined from parts.
      if (!bare && names.includes(inner)) {
        spots.push({ from, to, put: null, why: "name" });
        continue;
      }
      for (const form of forms) {
        for (const at of standsAt(inner, form)) {
          spots.push({ from: from + at, to: from + at + form.length, put: null, why: "within" });
        }
      }
    }
    // A module is named by its file: `use functions::clean` is `functions/clean.zeff`.
    const used = /^(\s*use\s+)functions::([\p{L}_][\p{L}\p{N}_]*)/u.exec(line);
    if (used !== null && movedTo(`functions/${used[2]}.zeff`, moved) !== null) {
      const from = (used[1] as string).length;
      spots.push({ from, to: (used[0] as string).length, put: null, why: "use" });
    }
    before += `${line}\n`;
    return spots;
  });
}

/** A path of the project as a file writes it from where it stands, as the text before it did. */
function writtenFrom(file: string, inner: string, to: string): string {
  if (inner.startsWith("/")) return `/${to}`;
  const from = fromPaper(file, to);
  const tail = inner.endsWith("/") && !from.endsWith("/") ? "/" : "";
  return `${inner.startsWith("./") && !from.startsWith("../") ? "./" : ""}${from}${tail}`;
}

/** The places of a line outside the spots found, where a form of a path stands. */
function strays(
  line: string,
  forms: readonly string[],
  spots: readonly Spot[],
  why: (at: number) => Why | null,
): Spot[] {
  const found: Spot[] = [];
  for (const form of forms) {
    for (const from of standsAt(line, form)) {
      const to = from + form.length;
      if (spots.some((one) => from < one.to && one.from < to)) continue;
      if (found.some((one) => from < one.to && one.from < to)) continue;
      const reason = why(from);
      if (reason !== null) found.push({ from, to, put: null, why: reason });
    }
  }
  return found;
}

function paperSpots(file: string, text: string, moved: readonly Moved[]): Spot[][] {
  const was = wasAt(file, moved);
  const forms = formsOf(moved, (path) => [fromPaper(was, path), `/${path}`, path]);
  const state = paperStart();
  return text.split("\n").map((line) => {
    const spots: Spot[] = [];
    const found = paperTokens(line, state);
    for (const token of found) {
      if (token.kind !== "text") continue;
      const piece = line.slice(token.from, token.to);
      if (piece.length < 2 || !piece.endsWith('"') || piece.includes("\\")) continue;
      const inner = piece.slice(1, -1);
      const meant = meantBy(folderOf(was), inner);
      const hit = meant === null || meant === "" ? null : movedTo(meant, moved);
      if (hit === null) continue;
      const said = judged(inner, hit.to, (to) => escaped(writtenFrom(file, inner, to)));
      // What moved with the paper is still where the paper says.
      if (said.put !== inner) spots.push({ from: token.from + 1, to: token.to - 1, ...said });
    }
    const within = (at: number) => found.find((one) => one.from <= at && at < one.to);
    return [
      ...spots,
      ...strays(line, forms, spots, (at) => {
        const kind = within(at)?.kind;
        return kind === "comment" ? "comment" : kind === "text" ? "within" : "loose";
      }),
    ];
  });
}

/** The settings that name files of the project. */
const FILES = new Set(SETTINGS.filter((one) => one.kind === "files").map((one) => one.name));

/** A value of a settings file as it is meant, and the way to write another as it was written. */
function settingRead(piece: string): { inner: string; write: (now: string) => string } | null {
  const safe = (now: string) =>
    /^[\p{L}\p{N}_./][\p{L}\p{N}_./ -]*$/u.test(now) && !now.endsWith(" ")
      ? now
      : `"${escaped(now)}"`;
  if (piece.startsWith('"')) {
    if (piece.length < 2 || !piece.endsWith('"') || /\\[^"\\]/.test(piece)) return null;
    return {
      inner: piece.slice(1, -1).replace(/\\(["\\])/g, "$1"),
      write: (now) => `"${escaped(now)}"`,
    };
  }
  if (piece.startsWith("'")) {
    if (piece.length < 2 || !piece.endsWith("'")) return null;
    return {
      inner: piece.slice(1, -1).replace(/''/g, "'"),
      write: (now) => `'${now.replace(/'/g, "''")}'`,
    };
  }
  return { inner: piece, write: safe };
}

function settingsSpots(file: string, text: string, moved: readonly Moved[]): Spot[][] {
  const was = wasAt(file, moved);
  const forms = formsOf(moved, (path) => [fromPaper(was, path), `/${path}`, path]);
  const state = settingsStart();
  let key = "";
  return text.split("\n").map((line) => {
    // A setting begins at the line's start, where no list or group is open.
    const named =
      state.open.length === 0
        ? /^("[^"]*"|'[^']*'|[^\s#:"'-][^:#]*?)\s*:(?:\s|$)/.exec(line)
        : null;
    if (named !== null) key = (named[1] as string).replace(/^["']|["']$/g, "");
    const block = state.block !== null;
    const spots: Spot[] = [];
    const found = settingsTokens(line, state);
    for (const token of found) {
      if (token.kind !== "text" || block || !FILES.has(key)) continue;
      const read = settingRead(line.slice(token.from, token.to));
      if (read === null) continue;
      const meant = meantBy(folderOf(was), read.inner);
      const hit = meant === null || meant === "" ? null : movedTo(meant, moved);
      if (hit === null) continue;
      const said = judged(read.inner, hit.to, (to) => writtenFrom(file, read.inner, to));
      if (said.put === read.inner) continue;
      spots.push({
        from: token.from,
        to: token.to,
        put: said.put === null ? null : read.write(said.put),
        why: said.why,
      });
    }
    const within = (at: number) => found.find((one) => one.from <= at && at < one.to);
    return [
      ...spots,
      ...strays(line, forms, spots, (at) =>
        within(at)?.kind === "comment" ? "comment" : "setting",
      ),
    ];
  });
}

/** The manifest's texts in quotes that are a path that moved: listed, and left to the reader. */
function manifestSpots(text: string, moved: readonly Moved[]): Spot[][] {
  return text.split("\n").map((line) => {
    const spots: Spot[] = [];
    const code = /^(?:[^"#]|"[^"]*")*/.exec(line)?.[0] ?? "";
    for (const one of code.matchAll(/"([^"\\]*)"/g)) {
      const inner = one[1] as string;
      if (plain(inner) || movedTo(inner.replace(/\/$/, ""), moved) === null) continue;
      spots.push({
        from: one.index + 1,
        to: one.index + 1 + inner.length,
        put: null,
        why: "manifest",
      });
    }
    return spots;
  });
}

/**
 * What a file's text says of the paths that moved: each line that names one, as it stands and
 * as it would stand, and the text with those lines changed. `file` is where the file now is.
 */
export function namingIn(file: string, text: string, moved: readonly Moved[]): Reading {
  const spots =
    moved.length === 0
      ? null
      : file === MANIFEST
        ? manifestSpots(text, moved)
        : file.endsWith(".zeff")
          ? scriptSpots(text, moved)
          : isPaper(file)
            ? paperSpots(file, text, moved)
            : isYaml(file)
              ? settingsSpots(file, text, moved)
              : null;
  if (spots === null) return { lines: [], text };
  const lines: Naming[] = [];
  const written = text.split("\n").map((was, index) => {
    const here = [...(spots[index] ?? [])].sort((a, b) => a.from - b.from);
    if (here.length === 0) return was;
    const sure = here.filter((one) => one.put !== null);
    let now = "";
    let last = 0;
    const marks: Naming["marks"] = { was: [], now: [] };
    for (const one of sure) {
      now += was.slice(last, one.from);
      marks.was.push([one.from, one.to]);
      marks.now.push([now.length, now.length + (one.put as string).length]);
      now += one.put as string;
      last = one.to;
    }
    now += was.slice(last);
    if (sure.length === 0) for (const one of here) marks.was.push([one.from, one.to]);
    lines.push({
      file,
      line: index + 1,
      was,
      now: sure.length === 0 ? null : now,
      marks,
      why: sure.length === 0 ? (here[0] as Spot).why : null,
    });
    return sure.length === 0 ? was : now;
  });
  return { lines, text: written.join("\n") };
}
