// The first page of a replication package, read to be shown (release 0.5, step 30; open
// decision #117). The engine writes `REPLICATION.md` when it makes a package: what the
// package holds, the engine it pins, how to run it, its scripts and data, its external steps.
// The page is the package's own, in its author's engine's words, and it is shown as it is
// written, set as a page: a title, headings, paragraphs, lists, and lines of commands.
//
// It is read forgivingly. A package may come from a later engine, or its page may have been
// changed by hand, so nothing in it is an error: what is not one of the few forms below is a
// paragraph of plain words. Nothing of it is ever taken as markup of the app's own.
//
//   # Title              the first line that is one
//   ## Heading           a section
//   A paragraph.         lines that follow one another are one paragraph
//   - item    1. item    a list, plain or numbered; a line indented goes on with its item
//       a command        a line indented by four spaces: a line of code
//
// and within a line `code` and *words stressed*.

/** A piece of a line. */
export interface Inline {
  kind: "text" | "code" | "stressed";
  text: string;
}

/** A part of the page. */
export type PagePart =
  | { kind: "heading"; pieces: Inline[] }
  | { kind: "paragraph"; pieces: Inline[] }
  | { kind: "list"; ordered: boolean; items: Inline[][] }
  | { kind: "code"; lines: string[] };

/** The page: its title, its parts, and whether it was longer than is read. */
export interface FirstPage {
  title: Inline[];
  parts: PagePart[];
  cut: boolean;
}

/** The most of a page that is read: more than any engine writes, and no burden to draw. */
export const MOST_READ = 200_000;

const MARK = /`([^`\n]+)`|\*([^*\s][^*\n]*?)\*/g;

/** The pieces of a line: its code and its stressed words set apart, the rest as written. */
export function inlineOf(line: string): Inline[] {
  const pieces: Inline[] = [];
  let from = 0;
  for (const mark of line.matchAll(MARK)) {
    if (mark.index > from) pieces.push({ kind: "text", text: line.slice(from, mark.index) });
    if (mark[1] !== undefined) pieces.push({ kind: "code", text: mark[1] });
    else pieces.push({ kind: "stressed", text: mark[2] ?? "" });
    from = mark.index + mark[0].length;
  }
  if (from < line.length) pieces.push({ kind: "text", text: line.slice(from) });
  return pieces;
}

const ITEM = /^(?:-|\*|(\d+)\.)\s+(.*)$/;

/** Read a first page. */
export function readFirstPage(written: string): FirstPage {
  const cut = written.length > MOST_READ;
  const lines = (cut ? written.slice(0, MOST_READ) : written).replace(/\r\n?/g, "\n").split("\n");
  // A page that was cut may end in the middle of a line: that line is not shown.
  if (cut) lines.pop();
  let title: Inline[] | null = null;
  const parts: PagePart[] = [];
  /** The paragraph or the item that a line with no mark of its own goes on with. */
  let open: { kind: "paragraph" | "item"; text: string } | null = null;
  const close = (): void => {
    if (open === null) return;
    const last = parts[parts.length - 1];
    if (open.kind === "paragraph") {
      parts.push({ kind: "paragraph", pieces: inlineOf(open.text) });
    } else if (last?.kind === "list") {
      last.items.push(inlineOf(open.text));
    }
    open = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.trim() === "") {
      close();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading !== null) {
      close();
      const pieces = inlineOf(heading[2] ?? "");
      if (heading[1] === "#" && title === null && parts.length === 0) title = pieces;
      else parts.push({ kind: "heading", pieces });
      continue;
    }
    // A line indented by four spaces, where no paragraph or item is going on: a line of code.
    if (open === null && /^( {4}|\t)/.test(raw)) {
      const code = raw.replace(/^( {4}|\t)/, "").trimEnd();
      const last = parts[parts.length - 1];
      if (last?.kind === "code") last.lines.push(code);
      else parts.push({ kind: "code", lines: [code] });
      continue;
    }
    const item = ITEM.exec(line);
    if (item !== null) {
      close();
      const ordered = item[1] !== undefined;
      const last = parts[parts.length - 1];
      if (last?.kind !== "list" || last.ordered !== ordered) {
        parts.push({ kind: "list", ordered, items: [] });
      }
      open = { kind: "item", text: item[2] ?? "" };
      continue;
    }
    if (open === null) open = { kind: "paragraph", text: line.trim() };
    else open.text = `${open.text} ${line.trim()}`;
  }
  close();
  return { title: title ?? [], parts, cut };
}

/**
 * The pieces of a sentence of the engine's: what it sets between backticks as code, and the
 * rest as written. A sentence of the engine's may quote a script or a message, with a star
 * in it, so nothing of it is stressed.
 */
export function codeIn(sentence: string): Inline[] {
  return sentence
    .split(/`([^`\n]+)`/)
    .map((text, at): Inline => ({ kind: at % 2 === 1 ? "code" : "text", text }))
    .filter((piece) => piece.text !== "");
}

/** The words of some pieces, without their marks. */
export const wordsOf = (pieces: readonly Inline[]): string =>
  pieces.map((piece) => piece.text).join("");
