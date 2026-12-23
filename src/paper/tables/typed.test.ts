// A table typed in the paper (release 0.4.1, step 17a; open decision #437, revamped, point
// 6): the text a size of the grid writes, for every size; its label beside those of the
// tables a script exports; and where it is written in a paper. That Typst sets each of the
// 48 is `paper/js/tables.test.mjs`'s, which reads the same texts.
import { describe, expect, it } from "vitest";
import { labelFor, tableOf, written } from "../bar";
import { labelsOf } from "../references";
import {
  CAPTION,
  COLUMNS_MOST,
  ROWS_MOST,
  SIZES,
  sizeName,
  sizeWords,
  tableLabel,
  tableLines,
  typedTable,
} from "./typed";

describe("the sizes of the grid", () => {
  it("are 48: up to eight rows under the headings, by up to six columns", () => {
    expect([ROWS_MOST, COLUMNS_MOST]).toEqual([8, 6]);
    expect(SIZES).toHaveLength(48);
    expect(SIZES[0]).toEqual({ rows: 1, columns: 1 });
    expect(SIZES[5]).toEqual({ rows: 1, columns: 6 });
    expect(SIZES[6]).toEqual({ rows: 2, columns: 1 });
    expect(SIZES[47]).toEqual({ rows: 8, columns: 6 });
    // None twice.
    expect(new Set(SIZES.map((one) => `${one.rows} ${one.columns}`)).size).toBe(48);
  });

  it("are said in words, one row or one column in the singular", () => {
    expect(sizeWords(1, 1)).toBe("1 row, 1 column");
    expect(sizeWords(3, 4)).toBe("3 rows, 4 columns");
    expect(sizeWords(1, 6)).toBe("1 row, 6 columns");
    expect(sizeName(1, 1)).toBe("1 row by 1 column");
    expect(sizeName(8, 6)).toBe("8 rows by 6 columns");
    expect(sizeName(2, 1)).toBe("2 rows by 1 column");
  });
});

describe("the text a size writes", () => {
  it("is a table in a figure with Zeff's three lines, a caption and a label", () => {
    expect(typedTable(2, 3, []).text).toBe(
      [
        "#figure(",
        "  table(",
        "    columns: 3,",
        "    align: (left, right, right),",
        "    stroke: none,",
        "    table.hline(stroke: 0.8pt),",
        "    table.header([], [], []),",
        "    table.hline(stroke: 0.5pt),",
        "    [], [], [],",
        "    [], [], [],",
        "    table.hline(stroke: 0.8pt),",
        "  ),",
        "  caption: [Write the caption here.],",
        ") <tbl-1>",
      ].join("\n"),
    );
    expect(CAPTION).toBe("Write the caption here.");
  });

  it("names one side with its comma where the table has one column", () => {
    expect(tableLines(1, 1)).toEqual([
      "columns: 1,",
      "align: (left,),",
      "stroke: none,",
      "table.hline(stroke: 0.8pt),",
      "table.header([]),",
      "table.hline(stroke: 0.5pt),",
      "[],",
      "table.hline(stroke: 0.8pt),",
    ]);
  });

  it("holds, for each of the 48 sizes, its headings, its rows and its three lines", () => {
    for (const { rows, columns } of SIZES) {
      const lines = tableLines(rows, columns);
      const cells = Array.from({ length: columns }, () => "[]").join(", ");
      // Seven lines that are not rows: the columns, the sides, no lines, and the three
      // rules with the headings between the first two.
      expect(lines).toHaveLength(rows + 7);
      expect(lines[0]).toBe(`columns: ${columns},`);
      expect(lines[1]?.match(/left|right/g)).toHaveLength(columns);
      expect(lines[1]?.startsWith("align: (left")).toBe(true);
      expect(lines[2]).toBe("stroke: none,");
      expect(lines[3]).toBe("table.hline(stroke: 0.8pt),");
      expect(lines[4]).toBe(`table.header(${cells}),`);
      expect(lines[5]).toBe("table.hline(stroke: 0.5pt),");
      expect(lines.slice(6, 6 + rows)).toEqual(Array.from({ length: rows }, () => `${cells},`));
      expect(lines[rows + 6]).toBe("table.hline(stroke: 0.8pt),");
      // And the figure round them: every line of the table four spaces in.
      const piece = typedTable(rows, columns, []);
      expect(piece.text.split("\n")).toEqual([
        "#figure(",
        "  table(",
        ...lines.map((line) => `    ${line}`),
        "  ),",
        `  caption: [${CAPTION}],`,
        ") <tbl-1>",
      ]);
      expect(piece.block).toBe(true);
      // Every bracket that opens is closed.
      for (const [open, close] of [
        ["(", ")"],
        ["[", "]"],
      ] as const) {
        expect(piece.text.split(open).length).toBe(piece.text.split(close).length);
      }
    }
  });

  it("leaves the cursor in the first heading, with nothing chosen", () => {
    for (const { rows, columns } of SIZES) {
      const piece = typedTable(rows, columns, []);
      expect(piece.select.from).toBe(piece.select.to);
      expect(piece.text.slice(0, piece.select.from).endsWith("table.header([")).toBe(true);
      expect(piece.text[piece.select.from]).toBe("]");
      // The first pair of square brackets of the text is that heading's.
      expect(piece.text.indexOf("[")).toBe(piece.select.from - 1);
    }
  });
});

describe("the label of a typed table", () => {
  it("is tbl-1, then the first number no label of the paper has", () => {
    expect(tableLabel([])).toBe("tbl-1");
    expect(tableLabel(["tbl-1"])).toBe("tbl-2");
    expect(tableLabel(["tbl-1", "tbl-2"])).toBe("tbl-3");
    // A number left free by a table since deleted is taken again.
    expect(tableLabel(["tbl-1", "tbl-3"])).toBe("tbl-2");
    expect(tableLabel(["tbl-2"])).toBe("tbl-1");
    // Another kind of label takes no number of a table's.
    expect(tableLabel(["eq-1", "fig-1", "tbl-10"])).toBe("tbl-1");
    expect(typedTable(1, 1, ["tbl-1"]).text.endsWith(") <tbl-2>")).toBe(true);
  });

  it("stands beside the labels of the tables a script exports", () => {
    // A script's table is named after its file, a typed one by its number.
    const paper = "paper/paper.typ";
    const first = tableOf(paper, "output/returns.typ", []);
    const labels = labelsOf(first.text);
    expect(labels).toEqual(["tbl-returns"]);
    const typed = typedTable(2, 2, labels);
    expect(labelsOf(typed.text)).toEqual(["tbl-1"]);
    // A second table from the same file, after both, keeps its own way of counting.
    expect(labelFor("output/returns.typ", "table", [...labels, "tbl-1"])).toBe("tbl-returns-2");
    // A script's file that is named with a number takes that label first, and neither kind
    // writes a label the paper has.
    expect(labelFor("output/1.typ", "table", [])).toBe("tbl-1");
    expect(tableLabel(["tbl-1"])).toBe("tbl-2");
    expect(labelFor("output/1.typ", "table", ["tbl-1"])).toBe("tbl-1-2");
    expect(tableLabel(["tbl-1", "tbl-1-2"])).toBe("tbl-2");
  });

  it("is read from the paper's text, not from its comments", () => {
    const text = "// <tbl-1> was here once\n\n#figure(table([a]), caption: [One.]) <tbl-2>\n";
    expect(tableLabel(labelsOf(text))).toBe("tbl-1");
  });
});

describe("a typed table written in a paper", () => {
  const paper = "= Results\n\nThe estimates follow.\n\nAnd a last paragraph.\n";

  it("stands after the cursor's paragraph, a blank line before and after it", () => {
    const from = paper.indexOf("estimates");
    const piece = typedTable(1, 2, labelsOf(paper));
    const change = written(paper, from, from, piece);
    const text = `${paper.slice(0, change.from)}${change.insert}${paper.slice(change.to)}`;
    expect(text).toBe(
      [
        "= Results",
        "",
        "The estimates follow.",
        "",
        "#figure(",
        "  table(",
        "    columns: 2,",
        "    align: (left, right),",
        "    stroke: none,",
        "    table.hline(stroke: 0.8pt),",
        "    table.header([], []),",
        "    table.hline(stroke: 0.5pt),",
        "    [], [],",
        "    table.hline(stroke: 0.8pt),",
        "  ),",
        "  caption: [Write the caption here.],",
        ") <tbl-1>",
        "",
        "And a last paragraph.",
        "",
      ].join("\n"),
    );
    // The cursor in the first heading, and the part written the whole of the figure.
    expect(change.anchor).toBe(change.head);
    expect(text.slice(change.anchor - 14, change.anchor + 1)).toBe("table.header([]");
    expect(text.slice(change.written.from, change.written.to)).toBe(piece.text);
  });

  it("takes the next label where the paper has a typed table already", () => {
    const first = written(paper, 0, 0, typedTable(1, 1, labelsOf(paper)));
    const once = `${paper.slice(0, first.from)}${first.insert}${paper.slice(first.to)}`;
    expect(labelsOf(once)).toEqual(["tbl-1"]);
    const second = written(once, first.anchor, first.anchor, typedTable(1, 1, labelsOf(once)));
    const twice = `${once.slice(0, second.from)}${second.insert}${once.slice(second.to)}`;
    expect(labelsOf(twice)).toEqual(["tbl-1", "tbl-2"]);
    // The second stands after the first, which is whole.
    expect(twice.indexOf("<tbl-1>")).toBeLessThan(twice.indexOf("<tbl-2>"));
    expect(twice.match(/#figure\(/g)).toHaveLength(2);
  });
});
