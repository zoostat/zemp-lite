// The messages of the paper's worker, as the interface sees them (`paper/js/host.mjs` is the
// worker's side, where each is described).

/** One thing Typst said of a setting: an error or a warning, with its place where it has one. */
export interface Said {
  severity: "error" | "warning";
  message: string;
  hints: string[];
  /** The file it points into, by its path in the project; `null` where it points into none. */
  file: string | null;
  /** The line and the column it begins on and ends on, counted from 1. */
  line: number | null;
  column: number | null;
  end_line: number | null;
  end_column: number | null;
  /** The same places as counts of bytes into the file. */
  from: number | null;
  to: number | null;
  /**
   * Added by the interface, not by the worker (release 0.4, step 21): where the thing said is
   * a name the paper cites or refers to that is not there, the name, and the nearest name
   * there is, which one press puts in its place; `null` where none is near. `as` says that the
   * name is a setting's, at the beginning of its line of a settings file (release 0.4.1, step
   * 12), and not a name the writing cites.
   */
  mend?: { was: string; now: string | null; as?: "setting" };
}

/** A setting of the paper. */
export interface Setting {
  /** Whether Typst set it. */
  ok: boolean;
  /**
   * The width and height in points of each page of the last document that set: this
   * setting's where `ok`, and otherwise those of the setting before, which stay to be shown.
   */
  pages: [number, number][];
  /**
   * A mark for each of those pages: two pages of one mark are drawn the same, so a page whose
   * mark has not changed need not be asked for again.
   */
  marks: string[];
  /** What Typst said of this setting: its errors where it refused the source, and its warnings. */
  said: Said[];
  /**
   * The files Typst asked for in this setting that the paper does not hold, each by its path
   * in the project: the page looks for them in the project and gives those it finds.
   */
  missing: string[];
  /**
   * The files besides the paper's own main file that Typst asked for in this setting and was
   * given, likewise: the files the paper reads, as it now stands.
   */
  read: string[];
}

/**
 * A text tried apart from the paper (release 0.4.1, step 16a; open decision #437, point 8):
 * the paper as it would be with the text, and where on its pages stands what the change set.
 * The paper itself is as it last set.
 */
export interface Tried {
  /** Whether Typst set the text tried. */
  ok: boolean;
  /** The width and height in points of each page it set to; none where Typst refused it. */
  pages: [number, number][];
  /** A mark for each, as a setting gives them: a page of a mark the paper has is that page. */
  marks: string[];
  /**
   * A rectangle round each thing the change set, in the paper's order: the page from 0, then
   * its left, its top, its width and its height, in points from the page's top left.
   */
  areas: [number, number, number, number, number][];
  /** What Typst said of the text tried. */
  said: Said[];
  /** The files it asked for that the paper does not hold, by their paths in the project. */
  missing: string[];
}

/**
 * Where the cells of a table stand on the pages (release 0.4.1, step 17b; open decision
 * #437, revamped, point 7), read from the paper set apart with the table given a fill.
 */
export interface CellsFound {
  /** Whether Typst set the text and found the table. */
  ok: boolean;
  /**
   * Each cell's rectangle and its place: the page from 0; its left, its top, its width and
   * its height in points from the page's top left; the column and the row Typst set it at,
   * from 0; and the columns and rows it takes. The place is -1 for the rest of a cell that
   * began on a page before.
   */
  cells: [number, number, number, number, number, number, number, number, number][];
  /** The table's lines, each from one end to the other: the page, then two points. */
  lines: [number, number, number, number, number][];
}

/** The place in the sources that a point of a page came from. */
export interface Place {
  file: string;
  /** The count of bytes into the file, and the line and column counted from 1. */
  offset: number;
  line: number | null;
  column: number | null;
}

/**
 * Where a line of a source is set on the pages (**Show in page**, release 0.4, step 22):
 * `page` counted from 0, `x` and `y` in points from the page's top left, at the start of the
 * text's line on the page.
 */
export interface Spot {
  page: number;
  x: number;
  y: number;
}

/** A heading of the paper as it last set. */
export interface Heading {
  /** 1 for a heading, 2 for one under it, and so on. */
  level: number;
  text: string;
  /** The file it is written in, by its path in the project, and its line there from 1; `null` where it comes from no file. */
  file: string | null;
  line: number | null;
  /** Where it stands on the pages: the page from 0, and points from the page's top left. */
  page: number;
  x: number;
  y: number;
}

/**
 * A table or a figure of the paper as it last set (Zemp Lite 0.3.1, for the Outline): its kind
 * as Typst names it (`table`, `image`, or a name the paper gives), the word Typst sets before
 * its number, its number among those of its kind (`null` where the paper numbers none), its
 * caption (`null` where it has none), the label the paper gives it (`tbl-1` for `<tbl-1>`,
 * `null` where it has none; release 0.4.1, step 17a, for Cross-reference), and where it is
 * written and stands, as a heading has.
 */
export interface Figure {
  kind: string;
  supplement: string;
  number: number | null;
  caption: string | null;
  label: string | null;
  file: string | null;
  line: number | null;
  page: number;
  x: number;
  y: number;
}

/**
 * A source's text read for Spelling (release 0.4, step 23): the language the paper names
 * (`#set text(lang:, region:)`, each `null` where it names none), the word list its words
 * were judged by (`null` where the worker holds none of the name asked for), and each
 * misspelt word, from where to where in the text.
 */
export interface Spelt {
  lang: string | null;
  region: string | null;
  list: string | null;
  marks: [number, number][];
}

/** A message the interface sends. Each carries an `id`, which its answer carries back. */
export type Request =
  | { type: "font"; bytes: Uint8Array; own?: boolean }
  | { type: "open"; main: string }
  | { type: "text"; path: string; text: string }
  | { type: "bytes"; path: string; bytes: Uint8Array }
  | { type: "remove"; path: string }
  | { type: "today"; year: number; month: number; day: number }
  | { type: "set" }
  | { type: "page"; index: number }
  | { type: "pdf"; created: number | null }
  | { type: "outline" }
  | { type: "click"; page: number; x: number; y: number }
  | { type: "spot"; path: string; line: number; column: number }
  | { type: "try"; path: string; text: string; from: number; to: number }
  | { type: "tried-page"; index: number }
  | { type: "untry" }
  | { type: "cells"; path: string; text: string; at: number }
  | { type: "words"; name: string; aff: string; dic: string; more: string; british: boolean }
  | { type: "spell"; text: string; list: string; of?: string };

/** An answer of the worker. */
export type Reply =
  | { type: "fonted"; faces: number; families: string[] }
  | { type: "opened"; main: string }
  | { type: "put"; path: string }
  | { type: "removed"; path: string; was: boolean }
  | { type: "dated" }
  | ({ type: "set" } & Setting)
  | { type: "page"; index: number; svg: string }
  | { type: "pdf"; bytes: Uint8Array }
  | { type: "outline"; headings: Heading[]; figures?: Figure[] }
  | {
      type: "place";
      file: string | null;
      offset?: number;
      line?: number | null;
      column?: number | null;
    }
  | { type: "spots"; spots: Spot[] }
  | ({ type: "tried" } & Tried)
  | { type: "tried-page"; index: number; svg: string }
  | { type: "untried"; was: boolean }
  | ({ type: "cells" } & CellsFound)
  | { type: "listed"; name: string }
  | ({ type: "spelt" } & Spelt)
  | { type: "error"; message: string };

/** Everything the worker sends: that it is ready, once, and its answers. */
export type FromWorker = { type: "ready"; typst: string } | (Reply & { id?: number });
