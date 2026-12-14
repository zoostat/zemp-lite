// A paper's citations and cross-references, checked as it is typed (release 0.4, step 21;
// open decision #124). Typst is the checker: `@card1999` and `@tbl-main` are its own, and
// where one names nothing it refuses the paper, at the name. What is here reads a file of
// references for the keys it holds, finds the labels a paper writes, and, where Typst says
// a name is unknown, says so in the reader's words with the nearest name there is, to be
// put in its place by one press.
import type { Said } from "./messages";

/** An entry of a file of references. */
export interface Entry {
  key: string;
  /** Its authors' family names, or its editors' where it has no author, in their order. */
  authors: string[];
  /** Its year, as written; `null` where it gives none. */
  year: string | null;
  title: string | null;
  /** The line of the file it begins on, from 1. */
  line: number;
}

/** The kinds of BibTeX's `@` that are no entry. */
const NOT_ENTRIES = new Set(["comment", "string", "preamble"]);

/** A field's value without its braces and quotes, its spaces single. */
function plain(value: string): string {
  return value
    .replace(/\\([&%$#_])|\\[a-zA-Z]+\s*|\\./g, (_whole, sign: string | undefined) => sign ?? "")
    .replace(/[{}"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** A name's family part: before the comma where it has one, its last word otherwise. */
function family(name: string): string {
  const trimmed = name.trim();
  // A name kept whole in braces is an organisation's.
  if (/^\{.*\}$/.test(trimmed)) return plain(trimmed);
  const comma = trimmed.indexOf(",");
  if (comma !== -1) return plain(trimmed.slice(0, comma));
  const words = plain(trimmed).split(" ");
  // The particles before a family name stay with it: `van der Berg`.
  let from = words.length - 1;
  while (
    from > 0 &&
    /^(van|von|de|der|den|del|della|di|da|la|le|du|ten|ter)$/.test(words[from - 1] ?? "")
  ) {
    from -= 1;
  }
  return words.slice(from).join(" ");
}

/**
 * The entries of a file of references, as BibTeX writes them: `@book{key, field = {value},
 * …}`. It is read to name what a paper may cite, not to set it, which is Typst's; an entry it
 * cannot follow is passed over, and what stands between entries is not read, as BibTeX reads
 * none of it; nor is an entry in a line begun as a comment, with `%`.
 */
export function entriesOf(text: string): Entry[] {
  const entries: Entry[] = [];
  let at = 0;
  const lineAt = (offset: number) => text.slice(0, offset).split("\n").length;
  for (;;) {
    const start = text.indexOf("@", at);
    if (start === -1) break;
    // Between entries a `%` begins a comment that runs to the end of its line, as Typst's
    // reader takes it: an entry written after one is not read.
    const lineFrom = Math.max(text.lastIndexOf("\n", start - 1) + 1, at);
    if (text.slice(lineFrom, start).includes("%")) {
      const end = text.indexOf("\n", start);
      if (end === -1) break;
      at = end + 1;
      continue;
    }
    const head = /^@\s*([A-Za-z]+)\s*([{(])\s*/.exec(text.slice(start));
    if (head === null) {
      at = start + 1;
      continue;
    }
    const close = head[2] === "{" ? "}" : ")";
    let cursor = start + head[0].length;
    if (NOT_ENTRIES.has((head[1] ?? "").toLowerCase())) {
      // What a comment, a string or a preamble holds is passed over whole, an entry
      // written inside a comment with it.
      let depth = 1;
      for (; cursor < text.length && depth > 0; cursor += 1) {
        if (text[cursor] === "\\") cursor += 1;
        else if (text[cursor] === head[2]) depth += 1;
        else if (text[cursor] === close) depth -= 1;
      }
      at = cursor;
      continue;
    }
    const comma = /^([^\s,{}()"=@]+)\s*(,|(?=[})]))/.exec(text.slice(cursor));
    if (comma === null) {
      at = cursor;
      continue;
    }
    const key = comma[1] ?? "";
    cursor += comma[0].length;
    // The fields: a name, `=`, and a value in braces, in quotes, or bare, parts joined by `#`.
    const fields = new Map<string, string>();
    let whole = false;
    // A value whose brace or quote never closes runs to the end of the file: the entry is
    // passed over, and the reading taken up again just after where it began.
    let broken = false;
    for (;;) {
      const space = (/^[\s,]*/.exec(text.slice(cursor))?.[0] ?? "").length;
      cursor += space;
      if (text[cursor] === close) {
        cursor += 1;
        whole = true;
        break;
      }
      const name = /^([A-Za-z][\w-]*)\s*=\s*/.exec(text.slice(cursor));
      if (name === null) break;
      cursor += name[0].length;
      let value = "";
      for (;;) {
        const first = text[cursor];
        if (first === "{") {
          let depth = 0;
          let end = cursor;
          for (; end < text.length; end += 1) {
            if (text[end] === "\\") end += 1;
            else if (text[end] === "{") depth += 1;
            else if (text[end] === "}" && (depth -= 1) === 0) break;
          }
          if (end >= text.length) broken = true;
          value += text.slice(cursor + 1, end);
          cursor = end + 1;
        } else if (first === '"') {
          let depth = 0;
          let end = cursor + 1;
          for (; end < text.length; end += 1) {
            if (text[end] === "\\") end += 1;
            else if (text[end] === "{") depth += 1;
            else if (text[end] === "}") depth -= 1;
            else if (text[end] === '"' && depth === 0) break;
          }
          if (end >= text.length) broken = true;
          value += text.slice(cursor + 1, end);
          cursor = end + 1;
        } else {
          const bare = /^[^\s,#{}()"]+/.exec(text.slice(cursor));
          if (bare === null) break;
          value += bare[0];
          cursor += bare[0].length;
        }
        const joined = /^\s*#\s*/.exec(text.slice(cursor));
        if (joined === null) break;
        cursor += joined[0].length;
      }
      fields.set((name[1] ?? "").toLowerCase(), value);
    }
    at = broken ? start + 1 : cursor;
    if (!whole || broken) continue;
    const people = fields.get("author") ?? fields.get("editor") ?? "";
    const year = fields.get("year") ?? /\d{4}/.exec(fields.get("date") ?? "")?.[0] ?? null;
    const title = fields.get("title");
    entries.push({
      key,
      authors: people
        .split(/\s+and\s+/)
        .map(family)
        .filter((one) => one !== "" && one !== "others"),
      year: year === null ? null : plain(year) || null,
      title: title === undefined ? null : plain(title) || null,
      line: lineAt(start),
    });
  }
  return entries;
}

/** An entry as a reader names it: `Mincer (1974)`, `Card and Krueger (1994)`, `Angrist et al. (1996)`. */
export function named(entry: Entry): string {
  const [first, second] = entry.authors;
  const who =
    first === undefined
      ? (entry.title ?? "")
      : entry.authors.length === 1
        ? first
        : entry.authors.length === 2
          ? `${first} and ${second}`
          : `${first} et al.`;
  if (who === "") return entry.year ?? "";
  return entry.year === null ? who : `${who} (${entry.year})`;
}

/**
 * The labels a paper writes, as `<tbl-main>` after a table or a figure: found in its text by
 * their shape, outside its comments. They are read to offer a name near a mistyped one, no
 * more: whether a label is there is Typst's to say.
 */
export function labelsOf(text: string): string[] {
  const found = new Set<string>();
  const bare = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  for (const one of bare.matchAll(/<([A-Za-z0-9_][A-Za-z0-9_.:-]*)>/g))
    if (one[1] !== undefined) found.add(one[1]);
  return [...found];
}

/**
 * How far one name is from another: the least count of letters put in, taken out, changed
 * or two neighbours swapped that makes the one the other.
 */
export function distance(a: string, b: string): number {
  // One row for each letter of `a` taken so far, one column for each of `b`; a place holds
  // the distance between the two beginnings.
  const columns = b.length + 1;
  const table = new Array<number>((a.length + 1) * columns).fill(0);
  const at = (row: number, column: number): number => table[row * columns + column] ?? 0;
  for (let row = 0; row <= a.length; row += 1) {
    for (let column = 0; column <= b.length; column += 1) {
      if (row === 0 || column === 0) {
        table[row * columns + column] = row + column;
        continue;
      }
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      let least = Math.min(
        at(row - 1, column) + 1,
        at(row, column - 1) + 1,
        at(row - 1, column - 1) + cost,
      );
      if (row > 1 && column > 1 && a[row - 1] === b[column - 2] && a[row - 2] === b[column - 1]) {
        least = Math.min(least, at(row - 2, column - 2) + 1);
      }
      table[row * columns + column] = least;
    }
  }
  return at(a.length, b.length);
}

/**
 * The name nearest to one that is not there, among those that are: within a third of its
 * length (and at least two letters, one for a name of three or fewer), capitals apart. Of
 * two as near, the first in the order given. `null` where none is near.
 */
export function nearest(name: string, among: readonly string[]): string | null {
  const limit = name.length <= 3 ? 1 : Math.max(2, Math.floor(name.length / 3));
  let best: string | null = null;
  let least = limit + 1;
  for (const one of among) {
    if (one === name) continue;
    const far = distance(name.toLowerCase(), one.toLowerCase());
    if (far < least) {
      least = far;
      best = one;
    }
  }
  return best;
}

/** What a paper may name: the entries of each file of references it reads, and its labels. */
export interface Known {
  /** Each file of references the paper reads, by its path, with its entries. */
  references: { path: string; entries: Entry[] }[];
  labels: string[];
}

/** A file's name, without its folders. */
const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** The name Typst says is not there, from its words; `null` where they say another thing. */
export function unknownIn(message: string): string | null {
  return /^label `<(.+)>` does not exist in the document$/.exec(message)?.[1] ?? null;
}

/**
 * What Typst said, with each name it does not know said in the reader's words: which file
 * of references has no such entry, or that nothing is so labelled, and the nearest name
 * there is, to be used in its place (`mend`). Everything else is left as it is.
 */
export function checked(said: readonly Said[], known: Known): Said[] {
  const files = known.references.map((one) => nameOf(one.path));
  const where =
    files.length <= 1 ? (files[0] ?? "") : `${files.slice(0, -1).join(", ")} or ${files.at(-1)}`;
  const entries = known.references.flatMap((one) => one.entries);
  return said.map((one) => {
    const name = unknownIn(one.message);
    if (name === null) return one;
    // Of an entry and a label as near, the entry: a citation is the commoner slip.
    const near = nearest(name, [...entries.map((entry) => entry.key), ...known.labels]);
    const entry = near === null ? undefined : entries.find((each) => each.key === near);
    const nothing =
      files.length === 0
        ? `Nothing in the paper is labelled ${name}`
        : `Nothing in the paper is labelled ${name}, and ${where} has no entry of that name`;
    const none =
      files.length === 0 ? `${nothing}, and its settings name no file of references` : nothing;
    const message =
      near === null
        ? `${none}.`
        : entry !== undefined
          ? `No entry ${name} in ${where}. The nearest is ${near}${named(entry) === "" ? "" : `, ${named(entry)}`}.`
          : `${none}. The nearest is the label ${near}.`;
    return { ...one, message, hints: [], mend: { was: name, now: near } };
  });
}
