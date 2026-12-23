// A table typed in the paper (release 0.4.1, step 17a; open decision #437, revamped, point
// 6): Typst sets the text each of the 48 sizes of Insert's grid writes, through the Article
// template, with nothing said; the table is a table of the paper, numbered with a table a
// script wrote in the order they stand; its label is given with it, and the text refers to
// it. The texts are those the app writes (`src/paper/tables/typed.ts`, read as it is).
// Usage: node --test paper/js/tables.test.mjs        (after `npm run build:paper`)
import test from "node:test";
import assert from "node:assert/strict";
import {
  CAPTION,
  COLUMNS_MOST,
  ROWS_MOST,
  SIZES,
  tableLabel,
  typedTable,
} from "../../src/paper/tables/typed.ts";
import { setThroughTemplate } from "./through-template.mjs";

/** A paper with one piece of Insert's after its first paragraph, and a sentence after it. */
const paperWith = (piece, sentence = "The last words.") =>
  `= Results\n\nThe estimates follow.\n\n${piece.text}\n\n${sentence}\n`;

test("the grid offers 48 sizes, up to eight rows under the headings by six columns", () => {
  assert.equal(ROWS_MOST, 8);
  assert.equal(COLUMNS_MOST, 6);
  assert.equal(SIZES.length, 48);
});

test("Typst sets the table of each of the 48 sizes, with nothing said, as a table of the paper", () => {
  for (const { rows, columns } of SIZES) {
    const said = `${rows} by ${columns}`;
    const { set, outline } = setThroughTemplate(
      paperWith(typedTable(rows, columns, []), "As @tbl-1 shows."),
    );
    assert.equal(set.ok, true, `${said}: ${JSON.stringify(set.said)}`);
    assert.deepEqual(set.said, [], said);
    assert.equal(set.pages.length, 1, said);
    // One figure, of tables, numbered 1, with its caption and its label, written at the
    // line of its `#figure(`.
    assert.equal(outline.figures.length, 1, said);
    const [table] = outline.figures;
    assert.equal(table.kind, "table", said);
    assert.equal(table.supplement, "Table", said);
    assert.equal(table.number, 1, said);
    assert.equal(table.caption, CAPTION, said);
    assert.equal(table.label, "tbl-1", said);
    assert.equal(table.file, "paper/paper.typ", said);
    assert.equal(table.line, 5, said);
  }
});

test("an empty table grows on the page with its rows, ten points to a row, and not with its columns", () => {
  // The page as Typst sets it is taller in its lines for a table of more rows: what is under
  // the table stands lower. Read from where the next heading stands.
  const under = (rows, columns) => {
    const text = `${paperWith(typedTable(rows, columns, []))}\n= After\n`;
    const { set, outline } = setThroughTemplate(text);
    assert.equal(set.ok, true);
    assert.deepEqual(set.said, []);
    return outline.headings.find((one) => one.text === "After").y;
  };
  const one = under(1, 1);
  const eight = under(8, 1);
  // Seven more rows, each of an empty cell's height: its two insets of 5 pt.
  assert.ok(Math.abs(eight - one - 70) < 0.01, `${one} and ${eight}`);
  // More columns add no height.
  assert.ok(Math.abs(under(1, 6) - one) < 0.01);
});

test("a typed table and a table from a script are numbered together, in the order they stand", () => {
  const fromScript =
    '#figure(\n  kind: table,\n  include "../output/returns.typ",\n  caption: [From a script.],\n) <tbl-returns>';
  const files = { "output/returns.typ": "#table(columns: 2, [educ], [0.074])\n" };
  const typed = typedTable(2, 3, ["tbl-returns"]);
  const read = (text) => {
    const { set, outline } = setThroughTemplate(text, files);
    assert.equal(set.ok, true, JSON.stringify(set.said));
    assert.deepEqual(set.said, []);
    return outline.figures.map((one) => [one.label, one.kind, one.number]);
  };
  // The typed one after the script's.
  assert.deepEqual(read(`${fromScript}\n\n${typed.text}\n\n@tbl-1 and @tbl-returns.\n`), [
    ["tbl-returns", "table", 1],
    ["tbl-1", "table", 2],
  ]);
  // And before it.
  assert.deepEqual(read(`${typed.text}\n\n${fromScript}\n\n@tbl-1 and @tbl-returns.\n`), [
    ["tbl-1", "table", 1],
    ["tbl-returns", "table", 2],
  ]);
  // A second typed table takes the next label, and a figure that is no table is counted apart.
  const second = typedTable(1, 1, ["tbl-returns", "tbl-1"]);
  assert.equal(tableLabel(["tbl-returns", "tbl-1"]), "tbl-2");
  const drawing = "#figure(rect(width: 2cm, height: 1cm), caption: [A drawing.]) <fig-drawing>";
  assert.deepEqual(
    read(
      `${typed.text}\n\n${drawing}\n\n${fromScript}\n\n${second.text}\n\n@tbl-2 and @fig-drawing.\n`,
    ),
    [
      ["tbl-1", "table", 1],
      ["fig-drawing", "image", 1],
      ["tbl-returns", "table", 2],
      ["tbl-2", "table", 3],
    ],
  );
});

test("a table with its cells typed sets, and Typst refuses a label two tables share", () => {
  const empty = typedTable(2, 3, []).text;
  let count = 0;
  const filled = empty.replace(/\[\]/g, () => {
    count += 1;
    return count <= 3 ? `[Heading ${count}]` : `[${count * 1.5}]`;
  });
  assert.equal(count, 9);
  const { set, outline } = setThroughTemplate(`${filled}\n\nSee @tbl-1.\n`);
  assert.equal(set.ok, true, JSON.stringify(set.said));
  assert.deepEqual(set.said, []);
  assert.equal(outline.figures[0].label, "tbl-1");
  // A label two tables share is refused by Typst where the text refers to it: the app never
  // writes one twice (`tableLabel`), and this is why.
  const twice = setThroughTemplate(`${empty}\n\n${empty}\n\nSee @tbl-1.\n`).set;
  assert.equal(twice.ok, false);
  assert.match(twice.said[0].message, /label `<tbl-1>` occurs multiple times/);
});
