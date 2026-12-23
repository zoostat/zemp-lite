// A typed table on the pages (release 0.4.1, step 17b; open decision #437, revamped, point
// 7): where its cells stand, so that their edges can be drawn while the cursor is in the
// table, and a press on a cell can be taken to that cell's text.
//
// Typst keeps no measure of a cell in the pages it sets. So the paper's text is set a second
// time, apart from the paper, with the one table given a fill: Typst then draws a rectangle
// behind each cell, of the cell's exact size, and the Paper module reads those rectangles
// with the column and the row of each (`paper/src/cells.rs`). A fill takes no room: the
// rectangles are those of the cells on the paper's own pages, which are never touched.
import type { CellArea } from "../live";
import { writeTable, type Cell, type Table } from "./table";

const isFill = (named: string) => /^fill\s*:/.test(named);

/**
 * A paper's text with one of its tables given a fill, and where that table begins in it:
 * what the Paper module is asked to set, to find the table's cells. The table is written
 * again as it was read, with `fill: black` for its own fill and for that of each cell, and
 * nothing else of the text is changed.
 */
export function filledText(text: string, table: Table): { text: string; at: number } {
  const filled: Table = {
    ...table,
    settings: [
      ...table.settings.filter((one) => one.name !== "fill"),
      { name: "fill", value: "black" },
    ],
    cells: table.cells.map((cell) => ({
      ...cell,
      named: cell.named.filter((one) => !isFill(one)),
    })),
  };
  return {
    text: text.slice(0, table.from) + writeTable(filled, "") + text.slice(table.to),
    at: table.from,
  };
}

/** A line drawn on a page, from one end to the other, in points from the page's top left. */
export interface Edge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Two measures of a page that are one to the eye: Typst's are given in hundredths of a point. */
const SAME = 0.06;

/** Stretches along one line, joined where they touch or lie over one another. */
function joinedStretches(stretches: [number, number][]): [number, number][] {
  const sorted = [...stretches].sort((a, b) => a[0] - b[0]);
  const joined: [number, number][] = [];
  for (const [from, to] of sorted) {
    const last = joined[joined.length - 1];
    if (last !== undefined && from <= last[1] + SAME) last[1] = Math.max(last[1], to);
    else joined.push([from, to]);
  }
  return joined;
}

/** Stretches gathered by the line they lie on: lines within a hair of one another are one. */
function gathered(
  all: { at: number; from: number; to: number }[],
): Map<number, [number, number][]> {
  const lines = new Map<number, [number, number][]>();
  let line: number | null = null;
  for (const one of [...all].sort((a, b) => a.at - b.at)) {
    if (line === null || one.at - line > SAME) line = one.at;
    const held = lines.get(line) ?? [];
    held.push([one.from, one.to]);
    lines.set(line, held);
  }
  return lines;
}

/**
 * The edges of the cells that stand on a page, each drawn once: the edge two cells share is
 * one line, and the edges that run on along a row or a column are one line from end to end,
 * so that a dashed line keeps its beat. Across first, from the top, then upright, from the left.
 */
export function edgesOf(cells: readonly CellArea[], page: number): Edge[] {
  const here = cells.filter((cell) => cell.page === page && cell.width > 0 && cell.height > 0);
  const across = gathered(
    here.flatMap((cell) => [
      { at: cell.y, from: cell.x, to: cell.x + cell.width },
      { at: cell.y + cell.height, from: cell.x, to: cell.x + cell.width },
    ]),
  );
  const upright = gathered(
    here.flatMap((cell) => [
      { at: cell.x, from: cell.y, to: cell.y + cell.height },
      { at: cell.x + cell.width, from: cell.y, to: cell.y + cell.height },
    ]),
  );
  return [
    ...[...across].flatMap(([y, stretches]) =>
      joinedStretches(stretches).map(([x0, x1]) => ({ x0, y0: y, x1, y1: y })),
    ),
    ...[...upright].flatMap(([x, stretches]) =>
      joinedStretches(stretches).map(([y0, y1]) => ({ x0: x, y0, x1: x, y1 })),
    ),
  ];
}

/**
 * The cell a point of a page is in: its rectangle, where Typst gave it a place. `null`
 * outside the table, and on the rest of a cell that began on a page before, which has none.
 */
export function areaAt(
  cells: readonly CellArea[],
  page: number,
  x: number,
  y: number,
): CellArea | null {
  return (
    cells.find(
      (cell) =>
        cell.page === page &&
        cell.column >= 0 &&
        cell.row >= 0 &&
        x >= cell.x &&
        x <= cell.x + cell.width &&
        y >= cell.y &&
        y <= cell.y + cell.height,
    ) ?? null
  );
}

/**
 * The shape of a table: its rows and columns and the places its cells take, whatever stands
 * in them. Cells found for a table of one shape are near enough to the truth for the same
 * table a letter later, and for a table of another shape they are not.
 */
export function shapeOf(table: Table): string {
  return JSON.stringify([
    table.rows,
    table.columns,
    table.cells.map((cell) => [cell.row, cell.column, cell.rowspan, cell.colspan]),
  ]);
}

/** The cell of a table that Typst set at a column and a row; `null` where the table has none there. */
export function cellOf(table: Table, column: number, row: number): Cell | null {
  return table.cells.find((cell) => cell.column === column && cell.row === row) ?? null;
}

/** The rectangles of some cells of a table on the pages: where each begins, and again under the headings of each page. */
export function areasOf(
  cells: readonly CellArea[],
  of: readonly { row: number; column: number }[],
): CellArea[] {
  return cells.filter((area) =>
    of.some((cell) => cell.row === area.row && cell.column === area.column),
  );
}

/**
 * Where a count of bytes into a text stands, counted as a browser counts a text: Typst
 * counts in bytes, and a letter beyond the first 127 is more than one of them.
 */
export function fromBytes(text: string, bytes: number): number {
  let count = 0;
  let at = 0;
  for (const sign of text) {
    if (count >= bytes) break;
    const code = sign.codePointAt(0) ?? 0;
    count += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    at += sign.length;
  }
  return at;
}
