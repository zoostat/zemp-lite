// A typed table on the pages (release 0.4.1, step 17b): the text that is set to find its
// cells, the edges drawn, and the cell under a point.
import { expect, test } from "vitest";
import type { CellArea } from "../live";
import { typedAt } from "./changes";
import { areaAt, areasOf, cellOf, edgesOf, filledText, fromBytes } from "./page";
import { readTable } from "./table";
import { typedTable } from "./typed";

const area = (
  page: number,
  x: number,
  y: number,
  width: number,
  height: number,
  column: number,
  row: number,
  columns = 1,
  rows = 1,
): CellArea => ({ page, x, y, width, height, column, row, columns, rows });

test("a table is given a fill and nothing else of the paper's text is changed", () => {
  const before = "Words before.\n\n";
  const after = "\n\nWords after.\n";
  const text = `${before}${typedTable(2, 3, []).text}${after}`;
  const typed = typedAt(text, text.indexOf("table(") + 8);
  expect(typed).not.toBeNull();
  if (typed === null) return;
  const probe = filledText(text, typed.table);
  expect(probe.at).toBe(text.indexOf("table("));
  expect(probe.text.startsWith(`${before}#figure(\n  table(`)).toBe(true);
  expect(probe.text.endsWith(`caption: [Write the caption here.],\n) <tbl-1>${after}`)).toBe(true);
  // The table read from it is the table that was read, but for its fill.
  const again = readTable(probe.text, probe.at);
  expect(again).not.toBeNull();
  expect(again?.settings).toEqual([...typed.table.settings, { name: "fill", value: "black" }]);
  expect(again?.cells.map((cell) => [cell.row, cell.column, cell.body])).toEqual(
    typed.table.cells.map((cell) => [cell.row, cell.column, cell.body]),
  );
  expect(again?.across).toEqual(typed.table.across);
});

test("a fill of the table's own, and of a cell, gives way to the one that is read", () => {
  const text =
    "#figure(\n  table(\n    columns: 2,\n    fill: (x, y) => if y == 0 { gray },\n" +
    "    table.cell(fill: red, colspan: 2)[a],\n    table.cell(fill : none)[b], [c],\n  ),\n  caption: [C],\n)\n";
  const typed = typedAt(text, text.indexOf("[a]") + 1);
  expect(typed).not.toBeNull();
  if (typed === null) return;
  const probe = filledText(text, typed.table);
  expect(probe.text.match(/fill/g)).toHaveLength(1);
  expect(probe.text).toContain("fill: black,");
  expect(probe.text).toContain("table.cell(colspan: 2)[a]");
  const again = readTable(probe.text, probe.at);
  expect(again?.cells.map((cell) => [cell.row, cell.column, cell.colspan, cell.body])).toEqual([
    [0, 0, 2, "a"],
    [1, 0, 1, "b"],
    [1, 1, 1, "c"],
  ]);
});

test("the edge two cells share is drawn once, and edges in a line are one line", () => {
  // Two rows of two cells, each 50 by 20, from (100, 200).
  const cells = [
    area(0, 100, 200, 50, 20, 0, 0),
    area(0, 150, 200, 50, 20, 1, 0),
    area(0, 100, 220, 50, 20, 0, 1),
    area(0, 150, 220, 50, 20, 1, 1),
  ];
  expect(edgesOf(cells, 0)).toEqual([
    { x0: 100, y0: 200, x1: 200, y1: 200 },
    { x0: 100, y0: 220, x1: 200, y1: 220 },
    { x0: 100, y0: 240, x1: 200, y1: 240 },
    { x0: 100, y0: 200, x1: 100, y1: 240 },
    { x0: 150, y0: 200, x1: 150, y1: 240 },
    { x0: 200, y0: 200, x1: 200, y1: 240 },
  ]);
  expect(edgesOf(cells, 1)).toEqual([]);
});

test("a merged cell has no edge inside it, and measures a hair apart are one line", () => {
  // The first row is one cell over both columns; Typst's hundredths differ by one.
  const cells = [
    area(0, 100, 200, 100, 20, 0, 0, 2, 1),
    area(0, 100, 220.01, 50, 20, 0, 1),
    area(0, 150.01, 220, 49.99, 20, 1, 1),
  ];
  const edges = edgesOf(cells, 0);
  expect(edges).toHaveLength(6);
  // The upright edge in the middle runs under the merged cell only.
  expect(edges.filter((edge) => edge.x0 === edge.x1 && Math.abs(edge.x0 - 150) < 0.1)).toEqual([
    { x0: 150, y0: 220, x1: 150, y1: 240.01 },
  ]);
  // The two sides run the whole height.
  expect(edges.find((edge) => edge.x0 === 100 && edge.x1 === 100)).toEqual({
    x0: 100,
    y0: 200,
    x1: 100,
    y1: 240.01,
  });
});

test("edges on two pages are each page's own", () => {
  const cells = [area(0, 100, 700, 50, 20, 0, 0), area(1, 100, 72, 50, 20, 0, 1)];
  expect(edgesOf(cells, 0)).toHaveLength(4);
  expect(edgesOf(cells, 1)).toHaveLength(4);
  expect(edgesOf(cells, 1)[0]).toEqual({ x0: 100, y0: 72, x1: 150, y1: 72 });
});

test("a point is in the cell whose rectangle holds it, and in none outside the table", () => {
  const cells = [
    area(0, 100, 200, 50, 20, 0, 0),
    area(0, 150, 200, 50, 20, 1, 0),
    // The rest of a cell that began on the page before.
    area(1, 100, 72, 50, 20, -1, -1, 0, 0),
  ];
  expect(areaAt(cells, 0, 120, 210)?.column).toBe(0);
  expect(areaAt(cells, 0, 170, 210)?.column).toBe(1);
  expect(areaAt(cells, 0, 90, 210)).toBeNull();
  expect(areaAt(cells, 0, 120, 230)).toBeNull();
  expect(areaAt(cells, 1, 120, 80)).toBeNull();
  expect(areaAt(cells, 2, 120, 210)).toBeNull();
});

test("a rectangle's column and row find the cell of the table that was read", () => {
  const text = `${typedTable(2, 2, []).text}\n`;
  const typed = typedAt(text, text.indexOf("table(") + 8);
  expect(typed).not.toBeNull();
  if (typed === null) return;
  expect(cellOf(typed.table, 1, 2)).toBe(
    typed.table.cells.find((cell) => cell.row === 2 && cell.column === 1),
  );
  expect(cellOf(typed.table, 2, 0)).toBeNull();
  const cells = [area(0, 1, 1, 1, 1, 0, 0), area(0, 2, 1, 1, 1, 1, 0), area(1, 1, 1, 1, 1, 0, 0)];
  // A heading set again on a second page is found on both.
  expect(areasOf(cells, [{ row: 0, column: 0 }])).toEqual([cells[0], cells[2]]);
  expect(areasOf(cells, [])).toEqual([]);
});

test("a count of bytes is a place of the text as a browser counts it", () => {
  const text = "aé—😀z";
  expect(fromBytes(text, 0)).toBe(0);
  expect(fromBytes(text, 1)).toBe(1);
  expect(fromBytes(text, 3)).toBe(2);
  expect(fromBytes(text, 6)).toBe(3);
  expect(fromBytes(text, 10)).toBe(5);
  expect(fromBytes(text, 11)).toBe(6);
  expect(fromBytes(text, 99)).toBe(6);
  for (let at = 0; at <= text.length; at += 1) {
    const bytes = new TextEncoder().encode(text.slice(0, at)).length;
    // A place between the two halves of one sign is no place of the text.
    const before = text.charCodeAt(at - 1);
    if (at > 0 && before >= 0xd800 && before <= 0xdbff) continue;
    expect(fromBytes(text, bytes)).toBe(at);
  }
});
