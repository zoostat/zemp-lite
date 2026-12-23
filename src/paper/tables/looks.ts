// The pictures of the four looks of a table's lines (release 0.4.1, step 17b; open decision
// #437, revamped, point 7): **Lines ▾** of the table's bar shows each look as Typst sets it.
// A small table is written here in each look exactly as the bar writes one (`changes.ts`,
// whose test holds the two together), and the build sets them with the app's own Typst
// beside the pictures of the notation (`tools/math-pictures.mjs`).
//
// This file imports nothing: the build's tool reads it as it stands.

/** A small table of three columns, its headings and two rows, as the bar writes it in each look. */
export const LOOK_TABLES: Readonly<Record<"three" | "all" | "frame" | "none", string>> = {
  three: [
    "table(",
    "  columns: 3,",
    "  align: (left, right, right),",
    "  stroke: none,",
    "  table.hline(stroke: 0.8pt),",
    "  table.header([Aa], [Bb], [Cc]),",
    "  table.hline(stroke: 0.5pt),",
    "  [a], [1], [2],",
    "  [b], [3], [4],",
    "  table.hline(stroke: 0.8pt),",
    ")",
  ].join("\n"),
  all: [
    "table(",
    "  columns: 3,",
    "  align: (left, right, right),",
    "  stroke: 0.5pt,",
    "  table.header([Aa], [Bb], [Cc]),",
    "  [a], [1], [2],",
    "  [b], [3], [4],",
    ")",
  ].join("\n"),
  frame: [
    "table(",
    "  columns: 3,",
    "  align: (left, right, right),",
    "  stroke: none,",
    "  table.hline(stroke: 0.5pt),",
    "  table.vline(x: 0, stroke: 0.5pt),",
    "  table.vline(x: 3, stroke: 0.5pt),",
    "  table.header([Aa], [Bb], [Cc]),",
    "  table.hline(stroke: 0.5pt),",
    "  [a], [1], [2],",
    "  [b], [3], [4],",
    "  table.hline(stroke: 0.5pt),",
    ")",
  ].join("\n"),
  none: [
    "table(",
    "  columns: 3,",
    "  align: (left, right, right),",
    "  stroke: none,",
    "  table.header([Aa], [Bb], [Cc]),",
    "  [a], [1], [2],",
    "  [b], [3], [4],",
    ")",
  ].join("\n"),
};

/** What a look's picture is kept under in the file of the pictures. */
export const lookKey = (look: string): string => `look:${look}`;

/**
 * What Typst sets for a look's picture: the table as it is written, in small letters and
 * with little room round them, so that the whole table is the size of a few words. Its lines
 * are as thick as the look writes them.
 */
export const lookPage = (table: string): string =>
  [
    '#set text(size: 5pt, top-edge: "cap-height", bottom-edge: "baseline")',
    "#set table(inset: (x: 4pt, y: 2.5pt))",
    `#${table}`,
  ].join("\n");
