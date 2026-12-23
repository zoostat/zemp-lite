// A table typed in the paper (release 0.4.1, step 17a; open decision #437, revamped, point
// 6): what a size chosen on the grid of Insert's **Table** writes. It is a Typst table in a
// figure, under a row of headings, with the three lines of Zeff's own tables (a rule above,
// a finer one under the headings, a rule below), a caption and a label, `<tbl-1>` and on.
// The first column is set to the left and the others to the right, as Zeff sets its tables.
// Each row is written on a line of its own, every cell empty between its square brackets.
//
// Nothing that runs is imported here, so that the tests of the Paper module under Node read
// this file as it is.

import type { Piece } from "../bar";

/** The most rows under the headings, and the most columns, that the grid offers. */
export const ROWS_MOST = 8;
export const COLUMNS_MOST = 6;

/** A size of the grid: its rows under the headings, and its columns. */
export interface Size {
  rows: number;
  columns: number;
}

/** Every size the grid offers, a row of the grid after another. */
export const SIZES: readonly Size[] = Array.from(
  { length: ROWS_MOST * COLUMNS_MOST },
  (_one, index) => ({
    rows: Math.floor(index / COLUMNS_MOST) + 1,
    columns: (index % COLUMNS_MOST) + 1,
  }),
);

/** What stands in a new table's caption until its own words are written. */
export const CAPTION = "Write the caption here.";

const some = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

/** A size as it is said beside the grid: "1 row, 3 columns". */
export function sizeWords(rows: number, columns: number): string {
  return `${some(rows, "row", "rows")}, ${some(columns, "column", "columns")}`;
}

/** A size as a box of the grid is named: "2 rows by 3 columns". */
export function sizeName(rows: number, columns: number): string {
  return `${some(rows, "row", "rows")} by ${some(columns, "column", "columns")}`;
}

/**
 * The label of the next table typed in a paper: `tbl-1`, or the first number after it that
 * no label of the paper has. A table a script exports is named after its file
 * (`tbl-returns`), so the two kinds stand side by side.
 */
export function tableLabel(taken: readonly string[]): string {
  let count = 1;
  while (taken.includes(`tbl-${count}`)) count += 1;
  return `tbl-${count}`;
}

/**
 * The lines between the brackets of `table(`, for a table of `rows` rows under a row of
 * headings and of `columns` columns: the count of columns, the side each is set to, no lines
 * but the three that follow, and a row to a line.
 */
export function tableLines(rows: number, columns: number): string[] {
  const cells = Array.from({ length: columns }, () => "[]").join(", ");
  const sides = ["left", ...Array.from({ length: columns - 1 }, () => "right")].join(", ");
  return [
    `columns: ${columns},`,
    // One side alone needs its comma to be a list.
    `align: (${sides}${columns === 1 ? "," : ""}),`,
    "stroke: none,",
    "table.hline(stroke: 0.8pt),",
    `table.header(${cells}),`,
    "table.hline(stroke: 0.5pt),",
    ...Array.from({ length: rows }, () => `${cells},`),
    "table.hline(stroke: 0.8pt),",
  ];
}

/** Where the first heading begins in a table's text: after this. */
const FIRST_HEADING = "table.header([";

/**
 * A table typed in the paper: the table in a figure, with its caption and its label, as a
 * block of its own. The cursor waits in the first heading.
 */
export function typedTable(rows: number, columns: number, taken: readonly string[]): Piece {
  const lines = tableLines(rows, columns)
    .map((line) => `    ${line}`)
    .join("\n");
  const text = `#figure(\n  table(\n${lines}\n  ),\n  caption: [${CAPTION}],\n) <${tableLabel(taken)}>`;
  const at = text.indexOf(FIRST_HEADING) + FIRST_HEADING.length;
  return { text, select: { from: at, to: at }, block: true };
}
