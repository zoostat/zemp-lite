// The papers a person wrote, as Paper lists them while none is open (release 0.5, step 10; open
// decision #476, point 4): which files are papers, and what the table says of each, apart
// from how it is drawn (`PapersList.svelte`).
//
// A paper is a Typst file with its settings file beside it, of the same name in `.yml`. The
// Typst files a script writes with `export` have none, and stay under **Files ▸** (#403,
// point 2).
import { isPaper, PAPERS } from "../paper/place";
import { settingsOf } from "../paper/template";
import type { TreeNode } from "../project/projects";
import { filesOf, latestFirst, type FileRow } from "./all-files";

/** A paper of the project: its file, its settings file, its size and when either last changed. */
export interface PaperFile {
  path: string;
  settings: string;
  size: number;
  changed: number | null;
}

/** The later of two times, either of which may not be known. */
const later = (a: number | null, b: number | null): number | null =>
  a === null ? b : b === null ? a : Math.max(a, b);

/** The papers a person wrote, the one changed last first. */
export function papersWritten(tree: TreeNode[]): PaperFile[] {
  const rows = filesOf(tree);
  const byPath = new Map(rows.map((row) => [row.path, row]));
  const papers = rows.flatMap((row): FileRow[] => {
    const settings = isPaper(row.path) ? byPath.get(settingsOf(row.path)) : undefined;
    return settings === undefined
      ? []
      : [{ ...row, changed: later(row.changed, settings.changed) }];
  });
  return latestFirst(papers).map(({ path, size, changed }) => ({
    path,
    settings: settingsOf(path),
    size,
    changed,
  }));
}

/**
 * The Typst files of the folder `paper` that have no settings file and that no script writes:
 * a paper of Zemp Lite 0.3 may be one. They are not listed, and the place says where they are.
 */
export function withoutSettings(tree: TreeNode[], written: ReadonlySet<string>): string[] {
  const rows = filesOf(tree);
  const paths = new Set(rows.map((row) => row.path));
  return rows
    .map((row) => row.path)
    .filter(
      (path) =>
        isPaper(path) &&
        path.startsWith(`${PAPERS}/`) &&
        !paths.has(settingsOf(path)) &&
        !written.has(path),
    );
}

/** A value as YAML writes it on one line: without the note after it, and without its quotes. */
function plain(written: string): string {
  const text = written.trim();
  const double = /^"(?:[^"\\]|\\.)*"/.exec(text)?.[0];
  if (double !== undefined) {
    try {
      return String(JSON.parse(double));
    } catch {
      return double.slice(1, -1);
    }
  }
  const single = /^'((?:[^']|'')*)'/.exec(text)?.[1];
  if (single !== undefined) return single.replaceAll("''", "'");
  return text.replace(/(^|\s+)#.*$/, "").trim();
}

/**
 * A setting of the file itself, as a line of text: `""` where it is not written. A text of
 * several lines (`title: >`), or one that goes on under its first line, is joined into one.
 */
export function settingIn(text: string, name: string): string {
  const lines = text.split(/\r?\n/);
  const at = lines.findIndex((line) => line.startsWith(`${name}:`));
  if (at < 0) return "";
  const first = (lines[at] ?? "").slice(name.length + 1);
  const block = /^\s*[|>][-+0-9]*\s*(#.*)?$/.test(first);
  const under: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (!/^\s+\S/.test(line)) break;
    under.push(line.trim());
  }
  return block ? under.join(" ") : plain([first.trim(), ...under].join(" "));
}

/** The names of the page sizes, as a reader knows them. */
const SHEETS: Record<string, string> = { a4: "A4", "us-letter": "US Letter", letter: "US Letter" };

/** What a paper's settings say of it, as its row says it. */
export interface Said {
  /** Its title, or its file's name where the settings give none. */
  title: string;
  /** Its template and its page: "Article, A4". */
  template: string;
}

/** A paper's title and its template, from the text of its settings file. */
export function saidOf(path: string, settings: string): Said {
  const file = path.slice(path.lastIndexOf("/") + 1);
  const template = settingIn(settings, "template") || "article";
  const sheet = (settingIn(settings, "paper") || "a4").toLowerCase();
  return {
    title: settingIn(settings, "title") || file,
    template: `${template.charAt(0).toUpperCase()}${template.slice(1)}, ${SHEETS[sheet] ?? sheet}`,
  };
}

/** The line over the table: how many papers there are, and how one is opened. */
export function papersCount(count: number): string {
  if (count === 0) return "None yet. New paper makes one.";
  return count === 1
    ? "1 paper. Press its row to open it."
    : `${count} papers, the one changed last first. Press a row to open it.`;
}
