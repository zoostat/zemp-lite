// A table typed in the paper, read and written again (release 0.4.1, step 17b; open
// decision #437, revamped, point 7): a table read and written back unchanged, where Typst
// sets each cell and each line, a table written by hand in another way, and the tables that
// are not read. That Typst sets the cells where they are read here is
// `table.node.test.ts`'s, which sets the same tables.
import { describe, expect, it } from "vitest";
import studies from "./studies.typ?raw";
import { cellText, listOf, place, readTable, writeTable, type Entry } from "./table";
import { SIZES, typedTable } from "./typed";

const read = (text: string) => readTable(text, text.indexOf("table("));
/** A table's cells as their places and their texts: `0,1 b`, with its spans where it is merged. */
const cellsOf = (text: string) =>
  read(text)?.cells.map(
    (cell) =>
      `${cell.row},${cell.column}${cell.colspan * cell.rowspan > 1 ? ` ${cell.colspan}x${cell.rowspan}` : ""} ${cell.from < 0 ? "-" : cell.body}`,
  ) ?? null;
const cell = (colspan = 1, rowspan = 1): Entry => ({ kind: "cell", colspan, rowspan });
const line = (at: number | null = null): Entry => ({ kind: "across", at });

/** The typed tables of the studies' papers, each from `#figure(` to the end of its label's line. */
const STUDIES = [...studies.matchAll(/^#figure\([\s\S]*?^\) <tbl-[\w-]+>$/gm)].map((one) => one[0]);

describe("a table read and written back", () => {
  it("is unchanged, letter for letter, for each of the 48 sizes Insert writes", () => {
    for (const { rows, columns } of SIZES) {
      const text = typedTable(rows, columns, []).text;
      const table = read(text);
      expect(table, `${rows} by ${columns}`).not.toBeNull();
      if (table === null) continue;
      expect([table.rows, table.columns, table.heads]).toEqual([rows + 1, columns, 1]);
      expect(table.cells).toHaveLength((rows + 1) * columns);
      expect(table.cells.every((one) => one.body === "" && one.from >= 0)).toBe(true);
      expect(table.across.map((one) => `${one.at} ${one.stroke}`)).toEqual([
        "0 0.8pt",
        "1 0.5pt",
        `${rows + 1} 0.8pt`,
      ]);
      expect(writeTable(table, "  ")).toBe(text.slice(table.from, table.to));
    }
  });

  it("is unchanged for each of the six tables typed in the studies' papers", () => {
    expect(STUDIES).toHaveLength(6);
    const sizes: number[][] = [];
    for (const text of STUDIES) {
      const table = read(text);
      expect(table).not.toBeNull();
      if (table === null) continue;
      sizes.push([table.rows, table.columns, table.heads]);
      expect(writeTable(table, "  ")).toBe(text.slice(table.from, table.to));
      // Every cell's text is what stands between its brackets in the paper.
      for (const one of table.cells) expect(text.slice(one.from, one.to)).toBe(one.body);
    }
    expect(sizes).toEqual([
      [10, 4, 0],
      [5, 3, 0],
      [3, 4, 0],
      [5, 3, 0],
      [4, 5, 0],
      [9, 3, 0],
    ]);
  });

  it("keeps each cell's text as typed, whatever stands in it", () => {
    const bodies = [
      "#w4_sv",
      "$z$",
      "#o_1 to 1",
      "31 °F (−1 °C), the forecast",
      " spaced ",
      "a \\] b",
      "see https://a.org/b[1], and `]`",
      "a, b // c, d\n",
      "$mat(1, 2; 3, 4)$",
      '#text(fill: red)[*x*, "y"]',
    ];
    const text = `table(\n    columns: 2,\n    ${bodies.map((one) => `[${one}]`).join(", ")},\n  )`;
    const table = read(text);
    expect(table?.cells.map((one) => one.body)).toEqual(bodies);
    expect(table === null ? null : writeTable(table, "  ")).toBe(
      `table(\n    columns: 2,\n${[0, 2, 4, 6, 8].map((at) => `    [${bodies[at]}], [${bodies[at + 1]}],`).join("\n")}\n  )`,
    );
  });
});

describe("where Typst sets the cells", () => {
  it("is the first free place after the cell before, past the places a merged cell takes", () => {
    expect(
      cellsOf(
        "table(columns: 3, table.cell(rowspan: 2)[a], [b], [c], [d], [e], table.cell(colspan: 3)[f])",
      ),
    ).toEqual(["0,0 1x2 a", "0,1 b", "0,2 c", "1,1 d", "1,2 e", "2,0 3x1 f"]);
    expect(
      cellsOf("table(columns: 2, [a], table.cell(rowspan: 3, colspan: 1)[b], [c], [d], [e], [f])"),
    ).toEqual(["0,0 a", "0,1 1x3 b", "1,0 c", "2,0 d", "3,0 e", "3,1 f"]);
  });

  it("leaves the places no cell is written for to empty cells", () => {
    expect(cellsOf("table(columns: 3, [a], [b], [c], [d])")).toEqual([
      "0,0 a",
      "0,1 b",
      "0,2 c",
      "1,0 d",
      "1,1 -",
      "1,2 -",
    ]);
    expect(cellsOf("table(columns: 2, table.cell(rowspan: 2)[a], [b])")).toEqual([
      "0,0 1x2 a",
      "0,1 b",
      "1,1 -",
    ]);
  });

  it("gives the headings whole rows, and the cells after them the rows below", () => {
    const text =
      "table(columns: 3, table.header(table.cell(rowspan: 2)[a], table.cell(colspan: 2)[b], [c]), [d], [e])";
    expect(cellsOf(text)).toEqual([
      "0,0 1x2 a",
      "0,1 2x1 b",
      "1,1 c",
      "1,2 -",
      "2,0 d",
      "2,1 e",
      "2,2 -",
    ]);
    expect(read(text)?.heads).toBe(2);
  });

  it("is refused where Typst refuses: a merged cell too wide, or over a place that is taken", () => {
    expect(place(3, [cell(), cell(3)])).toBeNull();
    expect(place(2, [cell(), cell(1, 2), cell(2)])).toBeNull();
    expect(place(2, [cell(3)])).toBeNull();
    expect(
      place(2, [
        { kind: "head", entries: [cell()] },
        { kind: "head", entries: [cell()] },
      ]),
    ).toBeNull();
    expect(place(2, [{ kind: "head", entries: [line()] }])).toBeNull();
  });
});

describe("where Typst sets a line across that names no place", () => {
  const edges = (columns: number, entries: Entry[]) => place(columns, entries)?.across ?? null;

  it("is the table's top before any cell, and under the row of the cell before it after", () => {
    expect(edges(3, [line(), cell(), line(), cell(), cell(), line(), cell(), line()])).toEqual([
      0, 1, 1, 2,
    ]);
  });

  it("is under the last row a merged cell reaches where the cell is as wide as the table", () => {
    expect(edges(2, [cell(2, 2), line(), cell(), cell(), line()])).toEqual([2, 3]);
  });

  it("is past the rows that merged cells take whole", () => {
    expect(edges(2, [cell(1, 2), cell(1, 2), line()])).toEqual([2]);
    // A row with one free place is not taken whole.
    expect(edges(2, [cell(1, 2), cell(), line(), cell(), line()])).toEqual([1, 2]);
    expect(edges(2, [cell(), cell(1, 2), cell(), line()])).toEqual([2]);
  });

  it("is counted within the headings from their first row, and under them after", () => {
    expect(
      edges(2, [
        line(),
        { kind: "head", entries: [line(), cell(), cell(), line(), cell(), cell(), line()] },
        line(),
        cell(),
        line(),
      ]),
    ).toEqual([0, 0, 1, 2, 2, 3]);
  });

  it("is the place it names where it names one", () => {
    expect(edges(2, [cell(), line(5), cell(), line()])).toEqual([5, 1]);
  });
});

describe("a table written by hand in another way", () => {
  const HAND = `#figure(
  table(columns: (1fr, auto), stroke: 0.5pt, inset: 4pt,
    table.header(repeat: false, [*A*], [*B*]),
    table.cell(align: center, colspan: 2)[wide], table.hline(y: 3),
    [x], table.cell([y], fill: luma(240)), table.vline(x: 1, start: 1),
    [z]),
  caption: [c],
) <tbl-h>`;

  it("is read: its settings, its headings, its merged cells and its lines", () => {
    const table = read(HAND);
    expect(table).not.toBeNull();
    if (table === null) return;
    expect(table.settings).toEqual([
      { name: "columns", value: "(1fr, auto)" },
      { name: "stroke", value: "0.5pt" },
      { name: "inset", value: "4pt" },
    ]);
    expect([table.columns, table.rows, table.heads]).toEqual([2, 4, 1]);
    expect(table.headSettings).toEqual(["repeat: false"]);
    expect(cellsOf(HAND)).toEqual([
      "0,0 *A*",
      "0,1 *B*",
      "1,0 2x1 wide",
      "2,0 x",
      "2,1 y",
      "3,0 z",
      "3,1 -",
    ]);
    expect(table.cells[2]?.named).toEqual(["align: center"]);
    expect(table.cells[4]?.named).toEqual(["fill: luma(240)"]);
    expect(table.across).toEqual([{ at: 3, stroke: null, start: null, end: null }]);
    expect(table.upright).toEqual([{ at: 1, stroke: null, start: 1, end: null }]);
  });

  it("is written with each row on a line, a line across under its row with no place named", () => {
    const table = read(HAND);
    expect(table === null ? null : writeTable(table, "  ")).toBe(`table(
    columns: (1fr, auto),
    stroke: 0.5pt,
    inset: 4pt,
    table.vline(x: 1, start: 1),
    table.header(
      repeat: false,
      [*A*], [*B*],
    ),
    table.cell(colspan: 2, align: center)[wide],
    [x], table.cell(fill: luma(240))[y],
    table.hline(),
    [z], [],
  )`);
  });

  it("reads again as the same table once written", () => {
    const table = read(HAND);
    if (table === null) throw new Error("not read");
    const written = writeTable(table, "");
    const again = read(written);
    expect(again?.cells.map((one) => [one.row, one.column, one.body, one.named])).toEqual(
      table.cells.map((one) => [one.row, one.column, one.body, one.named]),
    );
    expect(again?.across).toEqual(table.across);
    // And once more, letter for letter.
    expect(again === null ? null : writeTable(again, "")).toBe(written);
  });

  it("names a line's place only where Typst would set it on another edge", () => {
    // Two cells merged down take the second row whole: a line under the first row falls
    // under the second unless it says where it is.
    const text =
      "table(columns: 2, table.cell(rowspan: 2)[a], table.cell(rowspan: 2)[b], table.hline(y: 1), [c], [d], table.hline(y: 3))";
    const table = read(text);
    expect(table?.across.map((one) => one.at)).toEqual([1, 3]);
    expect(table === null ? null : writeTable(table, "")).toBe(`table(
  columns: 2,
  table.cell(rowspan: 2)[a], table.cell(rowspan: 2)[b],
  table.hline(y: 1),
  [c], [d],
  table.hline(),
)`);
  });

  it("writes the lines between two rows of headings among the headings", () => {
    const text =
      "table(columns: 2, table.header(table.cell(colspan: 2)[top], table.hline(start: 0, end: 2, stroke: 0.5pt), [a], [b]), [c], [d])";
    const table = read(text);
    expect(table?.heads).toBe(2);
    expect(table === null ? null : writeTable(table, "")).toBe(`table(
  columns: 2,
  table.header(
    table.cell(colspan: 2)[top],
    table.hline(start: 0, end: 2, stroke: 0.5pt),
    [a], [b],
  ),
  [c], [d],
)`);
  });
});

describe("a table that is not read", () => {
  it.each([
    ["a cell given a place of its own", "table(columns: 2, [a], table.cell(x: 1, y: 1)[b])"],
    ["a footer", "table(columns: 2, [a], [b], table.footer([c], [d]))"],
    ["a comment between two cells", "table(columns: 2, [a], // the first\n [b])"],
    ["a name where a cell is expected", "table(columns: 2, [a], total)"],
    ["cells spread from a list", "table(columns: 2, ..cells)"],
    ["a text between quotes for a cell", 'table(columns: 2, [a], "b")'],
    ["two lots of headings", "table(columns: 1, table.header([a]), table.header([b]), [c])"],
    ["headings after a cell", "table(columns: 1, [a], table.header([b]))"],
    ["headings with no cell", "table(columns: 1, table.header(), [a])"],
    ["a merged cell too wide for its row", "table(columns: 2, [a], table.cell(colspan: 2)[b])"],
    [
      "a merged cell over a place taken",
      "table(columns: 2, [a], table.cell(rowspan: 2)[b], table.cell(colspan: 2)[c])",
    ],
    ["columns counted by a name", "table(columns: n, [a], [b])"],
    ["columns worked out", "table(columns: (auto,) * 3, [a], [b], [c])"],
    ["an upright line with no place", "table(columns: 2, [a], table.vline(), [b])"],
    [
      "a line with a setting that is not read",
      "table(columns: 2, table.hline(position: bottom), [a], [b])",
    ],
    ["a line beyond the last row", "table(columns: 2, [a], [b], table.hline(y: 3))"],
    [
      "a line that ends before it starts",
      "table(columns: 3, table.hline(start: 2, end: 1), [a], [b], [c])",
    ],
    ["a cell with two texts", "table(columns: 2, table.cell[a][b], [c])"],
    ["a cell with no text", "table(columns: 2, table.cell(colspan: 2), [c])"],
    ["a span that is not a whole number", "table(columns: 2, table.cell(colspan: n)[a], [c])"],
    ["a setting written twice", "table(columns: 2, columns: 2, [a], [b])"],
    ["no cell at all", "table(columns: 2)"],
    ["a cell never closed", "table(columns: 2, [a], [b)"],
    ["a table never closed", "table(columns: 2, [a], [b]"],
    ["heights for more rows than it has", "table(columns: 1, rows: (1em, 1em, 1em), [a], [b])"],
  ])("is one with %s", (_, text) => {
    expect(read(text)).toBeNull();
  });

  it("is anything that does not begin with the word table and its bracket", () => {
    expect(readTable("#table (columns: 2, [a])", 1)).toBeNull();
    expect(readTable("grid(columns: 2, [a])", 0)).toBeNull();
  });
});

describe("the small things a table is written with", () => {
  it("a list between brackets is read item by item, and one thing between brackets is not a list", () => {
    expect(listOf("(left, right, right)")).toEqual(["left", "right", "right"]);
    expect(listOf("(left,)")).toEqual(["left"]);
    expect(listOf("(1fr, (a: 1), auto)")).toEqual(["1fr", "(a: 1)", "auto"]);
    expect(listOf("(left)")).toBeNull();
    expect(listOf("left")).toBeNull();
    expect(listOf("(auto,) * 3")).toBeNull();
    expect(listOf("(..a, b)")).toBeNull();
  });

  it("a cell is written between brackets, after its spans and its settings where it has any", () => {
    const one = {
      body: "a",
      colspan: 1,
      rowspan: 1,
      named: [],
      row: 0,
      column: 0,
      from: 0,
      to: 0,
      begins: 0,
      ends: 0,
    };
    expect(cellText(one)).toBe("[a]");
    expect(cellText({ ...one, colspan: 2 })).toBe("table.cell(colspan: 2)[a]");
    expect(cellText({ ...one, rowspan: 3, named: ["align: center"] })).toBe(
      "table.cell(rowspan: 3, align: center)[a]",
    );
  });
});
