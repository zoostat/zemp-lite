// The changes the table's bar makes (release 0.4.1, step 17b; open decision #437, revamped,
// point 7): the typed table the cursor is in, each change as the text it writes, the rules
// of merging, and many drawn runs of changes from a fixed seed, in which every cell's text
// is kept and the table is read again after each.
import { describe, expect, it } from "vitest";
import { applied, type Change } from "../math/write";
import {
  WHY,
  acrossPagesAt,
  acrossPagesChange,
  cellAt,
  joined,
  landscapeAt,
  landscapeChange,
  lookOf,
  offers,
  tableChange,
  typedAt,
  whereWords,
  type Offer,
  type Offers,
  type Typed,
} from "./changes";
import studies from "./studies.typ?raw";
import { readTable, type Table } from "./table";
import { typedTable } from "./typed";

/** A table as Insert writes it, with its cells filled in. */
const table = (
  rows: string[],
  settings = "align: (left, right, right),\n    stroke: none,",
) => `#figure(
  table(
    columns: 3,
    ${settings}
${rows.map((row) => `    ${row}`).join("\n")}
  ),
  caption: [The caption.],
) <tbl-1>`;
const THREE = [
  "table.hline(stroke: 0.8pt),",
  "table.header([H1], [H2], [H3]),",
  "table.hline(stroke: 0.5pt),",
  "[a], [b], [c],",
  "[d], [e], [f],",
  "table.hline(stroke: 0.8pt),",
];
const paper = (figure: string) => `Before.\n\n${figure}\n\nAfter.\n`;
const BASE = paper(table(THREE));

/** The typed table with the cursor at the end of the cell whose text is `body` (and what is chosen reaching to `to`). */
function inCell(text: string, body: string, to?: string): Typed {
  const from = text.indexOf(`[${body}]`) + 1 + body.length;
  const end = to === undefined ? from : text.indexOf(`[${to}]`) + 1 + to.length;
  const typed = typedAt(text, Math.min(from, end), Math.max(from, end));
  if (typed === null) throw new Error(`no table at [${body}]`);
  return typed;
}
const offersOf = (typed: Typed): Offers => offers(typed.table, typed.cell, typed.other);
function made(typed: Typed, offer: Offer): Change {
  if (offer.make === null) throw new Error(offer.why);
  const change = tableChange(typed, offer.make());
  if (change === null) throw new Error("no change");
  return change;
}
/** The paper after a change of the table, with `|` where the cursor then stands. */
function after(typed: Typed, offer: Offer): string {
  const change = made(typed, offer);
  const text = applied(typed.text, change);
  expect(change.anchor).toBe(change.head);
  return `${text.slice(0, change.anchor)}|${text.slice(change.anchor)}`;
}
/** The rows of the table in a paper so shown: the lines between its settings and its closing bracket. */
const rowsOf = (text: string) => {
  const lines = text.split("\n");
  const from = lines.findIndex((line) => line.includes("stroke:"));
  const to = lines.findIndex((line) => line === "  ),");
  return lines.slice(from + 1, to).map((line) => line.slice(4));
};
const settingsOf = (text: string) => {
  const lines = text.split("\n");
  const from = lines.findIndex((line) => line.includes("table("));
  const to = lines.findIndex((line) => line.includes("stroke:"));
  return lines.slice(from + 1, to + 1).map((line) => line.trim());
};

describe("the typed table the cursor is in", () => {
  it("is the figure whose lines the cursor stands on, from after its first sign to the end of its label's line", () => {
    const figure = BASE.indexOf("#figure(");
    const end = BASE.indexOf("<tbl-1>") + "<tbl-1>".length;
    expect(typedAt(BASE, figure)).toBeNull();
    expect(typedAt(BASE, figure + 1)).not.toBeNull();
    expect(typedAt(BASE, end)).not.toBeNull();
    expect(typedAt(BASE, end + 1)).toBeNull();
    expect(typedAt(BASE, 3)).toBeNull();
    // What is chosen may not reach out of it.
    expect(typedAt(BASE, figure + 1, end)).not.toBeNull();
    expect(typedAt(BASE, figure + 1, end + 3)).toBeNull();
  });

  it("has its label, its place among the paper's figures and the cursor's cell", () => {
    const typed = inCell(BASE, "e");
    expect(typed.label).toBe("tbl-1");
    expect(typed.ordinal).toBe(0);
    expect([typed.cell?.row, typed.cell?.column, typed.cell?.body]).toEqual([2, 1, "e"]);
    expect(typed.selected).toEqual([typed.cell]);
    expect(BASE.slice(typed.figure.from, typed.figure.to)).toMatch(/^#figure\([\s\S]*\)$/);
    expect(BASE.slice(typed.table.from, typed.table.to)).toMatch(/^table\([\s\S]*\)$/);
    const two = `${BASE}\n${table(THREE).replace("<tbl-1>", "")}\n`;
    const second = typedAt(two, two.lastIndexOf("[e]") + 1);
    expect([second?.ordinal, second?.label]).toEqual([1, null]);
  });

  it("has no cell where the cursor stands on a line with none, and the next cell where it stands between two", () => {
    const caption = BASE.indexOf("The caption");
    expect(typedAt(BASE, caption)?.cell).toBeNull();
    expect(typedAt(BASE, BASE.indexOf("columns: 3"))?.cell).toBeNull();
    const typed = inCell(BASE, "a");
    const comma = BASE.indexOf("[a]") + 3;
    expect(cellAt(typed.table, BASE, comma)?.body).toBe("a");
    expect(cellAt(typed.table, BASE, comma + 1)?.body).toBe("b");
    // Before the first cell of a line, and after the last.
    expect(cellAt(typed.table, BASE, BASE.indexOf("[a]") - 2)?.body).toBe("a");
    expect(cellAt(typed.table, BASE, BASE.indexOf("[c]") + 4)?.body).toBe("c");
  });

  it("has the cells of the rectangle between the two ends of what is chosen", () => {
    expect(inCell(BASE, "a", "e").selected.map((one) => one.body)).toEqual(["a", "b", "d", "e"]);
    expect(inCell(BASE, "f", "b").selected.map((one) => one.body)).toEqual(["b", "c", "e", "f"]);
    expect(inCell(BASE, "H1", "d").selected).toHaveLength(3);
  });

  it("is none for a figure that holds no table, two tables, or a table that is not read", () => {
    const at = (text: string) => typedAt(text, text.indexOf("caption"));
    expect(at('#figure(\n  image("a.png"),\n  caption: [c],\n)')).toBeNull();
    expect(
      at("#figure(\n  table(columns: 1, [a]) + table(columns: 1, [b]),\n  caption: [c],\n)"),
    ).toBeNull();
    expect(
      at("#figure(\n  table(columns: 1, [a]), table(columns: 1, [b]),\n  caption: [c],\n)"),
    ).toBeNull();
    expect(at("#figure(\n  table(columns: 2, ..cells),\n  caption: [c],\n)")).toBeNull();
    expect(at("  #figure(\n    table(columns: 1, [a]),\n    caption: [c],\n  )")).not.toBeNull();
    expect(at("Text #figure(\n  table(columns: 1, [a]),\n  caption: [c],\n)")).toBeNull();
  });
});

describe("cells merged and split", () => {
  it("merge the cursor's cell with the one to its right, their texts joined by a space", () => {
    expect(rowsOf(after(inCell(BASE, "a"), offersOf(inCell(BASE, "a")).right))).toEqual([
      ...THREE.slice(0, 3),
      "table.cell(colspan: 2)[a b|], [c],",
      ...THREE.slice(4),
    ]);
  });

  it("merge it with the one below", () => {
    expect(rowsOf(after(inCell(BASE, "b"), offersOf(inCell(BASE, "b")).below))).toEqual([
      ...THREE.slice(0, 3),
      "[a], table.cell(rowspan: 2)[b e|], [c],",
      "[d], [f],",
      THREE[5],
    ]);
  });

  it("merge the cells selected, and split the cell again into cells of which the first keeps the text", () => {
    const merged = after(inCell(BASE, "a", "e"), offersOf(inCell(BASE, "a", "e")).selected);
    expect(rowsOf(merged)).toEqual([
      ...THREE.slice(0, 3),
      "table.cell(colspan: 2, rowspan: 2)[a b d e|], [c],",
      "[f],",
      THREE[5],
    ]);
    const text = merged.replace("|", "");
    const typed = inCell(text, "a b d e");
    expect(rowsOf(after(typed, offersOf(typed).split))).toEqual([
      ...THREE.slice(0, 3),
      "[a b d e|], [], [c],",
      "[], [], [f],",
      THREE[5],
    ]);
  });

  it("merge the headings among themselves", () => {
    const typed = inCell(BASE, "H2", "H3");
    expect(rowsOf(after(typed, offersOf(typed).selected))[1]).toBe(
      "table.header([H1], table.cell(colspan: 2)[H2 H3|]),",
    );
  });

  it("say why where they cannot be made", () => {
    const why = (typed: Typed, pick: (all: Offers) => Offer) => pick(offersOf(typed)).why;
    expect(why(inCell(BASE, "a"), (all) => all.selected)).toBe(WHY.few);
    expect(why(inCell(BASE, "H1", "a"), (all) => all.selected)).toBe(WHY.heading);
    expect(why(inCell(BASE, "H1"), (all) => all.below)).toBe(WHY.heading);
    expect(why(inCell(BASE, "c"), (all) => all.right)).toBe(WHY.noRight);
    expect(why(inCell(BASE, "d"), (all) => all.below)).toBe(WHY.noBelow);
    expect(why(inCell(BASE, "a"), (all) => all.split)).toBe(WHY.whole);
    const caption = typedAt(BASE, BASE.indexOf("The caption"));
    if (caption === null) throw new Error("no table");
    for (const pick of [
      "right",
      "below",
      "split",
      "rowAbove",
      "rowBelow",
      "rowDelete",
      "columnLeft",
      "columnRight",
      "columnDelete",
      "under",
    ] as const) {
      expect(offersOf(caption)[pick].why).toBe(WHY.cursor);
    }
    expect(offersOf(caption).selected.why).toBe(WHY.few);
    // A cell merged down beside the cursor's: not of the same rows, nor of the same columns.
    const tall = paper(
      table([
        "[a], table.cell(rowspan: 2)[b], [c],",
        "[d], table.cell(colspan: 1)[f],",
        "table.cell(colspan: 2)[g], [h],",
      ]),
    );
    expect(why(inCell(tall, "a"), (all) => all.right)).toBe(WHY.rightSpans);
    expect(why(inCell(tall, "d"), (all) => all.below)).toBe(WHY.belowSpans);
    // A merged cell that reaches out of the rectangle chosen.
    expect(why(inCell(tall, "a", "d"), (all) => all.selected)).toBeNull();
    expect(why(inCell(tall, "d", "f"), (all) => all.selected)).toBe(WHY.out);
    expect(why(inCell(tall, "d", "h"), (all) => all.selected)).toBe(WHY.out);
  });

  it("join texts so that nothing of one is taken into another's comment", () => {
    expect(joined([" a ", "", "  ", "b"])).toBe("a b");
    expect(joined(["a // note\n", "b"])).toBe("a // note\nb");
    expect(joined(["a", "b // note\n"])).toBe("a\nb // note\n");
    expect(joined(["a \\ ", "b"])).toBe("a \\\nb");
    expect(joined(["a", "b \\ "])).toBe("a\nb \\ ");
    expect(joined(["see https://a.org", "b"])).toBe("see https://a.org\nb");
    expect(joined([])).toBe("");
  });
});

describe("a row added or taken away", () => {
  it("adds a row of empty cells above the cursor's, under the line that stands there", () => {
    expect(rowsOf(after(inCell(BASE, "a"), offersOf(inCell(BASE, "a")).rowAbove))).toEqual([
      ...THREE.slice(0, 3),
      "[], [], [],",
      "[a|], [b], [c],",
      ...THREE.slice(4),
    ]);
  });

  it("adds one below it, and keeps the table's last line under the table", () => {
    expect(rowsOf(after(inCell(BASE, "e"), offersOf(inCell(BASE, "e")).rowBelow))).toEqual([
      ...THREE.slice(0, 5).map((row) => row.replace("[e]", "[e|]")),
      "[], [], [],",
      THREE[5],
    ]);
  });

  it("adds a row of headings above a heading, and a row under the headings below the last of them", () => {
    expect(rowsOf(after(inCell(BASE, "H2"), offersOf(inCell(BASE, "H2")).rowAbove))).toEqual([
      THREE[0],
      "table.header(",
      "  [], [], [],",
      "  [H1], [H2|], [H3],",
      "),",
      ...THREE.slice(2),
    ]);
    expect(rowsOf(after(inCell(BASE, "H2"), offersOf(inCell(BASE, "H2")).rowBelow))).toEqual([
      THREE[0],
      "table.header([H1], [H2|], [H3]),",
      THREE[2],
      "[], [], [],",
      ...THREE.slice(3),
    ]);
  });

  it("takes the cursor's row away, with the line the table then has no use for", () => {
    expect(rowsOf(after(inCell(BASE, "b"), offersOf(inCell(BASE, "b")).rowDelete))).toEqual([
      ...THREE.slice(0, 3),
      "[d], [e|], [f],",
      THREE[5],
    ]);
    // The last row: the cursor goes to the row above. The table's last line stays.
    expect(rowsOf(after(inCell(BASE, "f"), offersOf(inCell(BASE, "f")).rowDelete))).toEqual([
      ...THREE.slice(0, 3),
      "[a], [b], [c|],",
      THREE[5],
    ]);
    // The headings: the line under them goes with them.
    expect(rowsOf(after(inCell(BASE, "H1"), offersOf(inCell(BASE, "H1")).rowDelete))).toEqual([
      THREE[0],
      "[a|], [b], [c],",
      ...THREE.slice(4),
    ]);
  });

  it("says why where a merged cell is in the way, or the row is the only one", () => {
    const tall = paper(
      table(["[a], table.cell(rowspan: 2)[b], [c],", "[d], [f],", "[g], [h], [i],"]),
    );
    expect(offersOf(inCell(tall, "d")).rowAbove.why).toBe(WHY.rowsThere);
    expect(offersOf(inCell(tall, "a")).rowBelow.why).toBe(WHY.rowsThere);
    expect(offersOf(inCell(tall, "a")).rowAbove.why).toBeNull();
    expect(offersOf(inCell(tall, "d")).rowBelow.why).toBeNull();
    expect(offersOf(inCell(tall, "a")).rowDelete.why).toBe(WHY.thisRow);
    expect(offersOf(inCell(tall, "d")).rowDelete.why).toBe(WHY.thisRow);
    expect(offersOf(inCell(tall, "b")).rowDelete.why).toBe(WHY.thisRow);
    expect(offersOf(inCell(tall, "g")).rowDelete.why).toBeNull();
    const one = paper(table(["[a], [b], [c],"]));
    expect(offersOf(inCell(one, "a")).rowDelete.why).toBe(WHY.onlyRow);
  });

  it("keeps the heights given row by row with their rows", () => {
    const sized = paper(
      table(["[a], [b], [c],", "[d], [e], [f],"], "rows: (1em, 2em),\n    stroke: none,"),
    );
    const above = after(inCell(sized, "d"), offersOf(inCell(sized, "d")).rowAbove);
    expect(above).toContain("rows: (1em, auto, 2em),");
    expect(after(inCell(sized, "d"), offersOf(inCell(sized, "d")).rowBelow)).toContain(
      "rows: (1em, 2em),",
    );
    expect(after(inCell(sized, "a"), offersOf(inCell(sized, "a")).rowDelete)).toContain(
      "rows: (2em,),",
    );
  });
});

describe("a column added or taken away", () => {
  it("adds a column of empty cells to the left, the count and the alignments following", () => {
    const text = after(inCell(BASE, "b"), offersOf(inCell(BASE, "b")).columnLeft);
    expect(settingsOf(text)).toEqual([
      "columns: 4,",
      "align: (left, right, right, right),",
      "stroke: none,",
    ]);
    expect(rowsOf(text)).toEqual([
      THREE[0],
      "table.header([H1], [], [H2], [H3]),",
      THREE[2],
      "[a], [], [b|], [c],",
      "[d], [], [e], [f],",
      THREE[5],
    ]);
  });

  it("adds one to the right, and one before the first, which is set as the first was", () => {
    const right = after(inCell(BASE, "f"), offersOf(inCell(BASE, "f")).columnRight);
    expect(settingsOf(right).slice(0, 2)).toEqual([
      "columns: 4,",
      "align: (left, right, right, right),",
    ]);
    expect(rowsOf(right)[4]).toBe("[d], [e], [f|], [],");
    const left = after(inCell(BASE, "a"), offersOf(inCell(BASE, "a")).columnLeft);
    expect(settingsOf(left).slice(0, 2)).toEqual([
      "columns: 4,",
      "align: (left, left, right, right),",
    ]);
    expect(rowsOf(left)[3]).toBe("[], [a|], [b], [c],");
  });

  it("takes the cursor's column away", () => {
    const text = after(inCell(BASE, "b"), offersOf(inCell(BASE, "b")).columnDelete);
    expect(settingsOf(text)).toEqual(["columns: 2,", "align: (left, right),", "stroke: none,"]);
    expect(rowsOf(text)).toEqual([
      THREE[0],
      "table.header([H1], [H3]),",
      THREE[2],
      "[a], [c|],",
      "[d], [f],",
      THREE[5],
    ]);
    // The last column: the cursor goes to the one before.
    expect(rowsOf(after(inCell(BASE, "f"), offersOf(inCell(BASE, "f")).columnDelete))[4]).toBe(
      "[d], [e|],",
    );
  });

  it("keeps widths given column by column, and writes out alignments that Typst would go round again", () => {
    const wide = paper(
      table(["[a], [b], [c],"], "align: (left, right),\n    stroke: none,").replace(
        "columns: 3",
        "columns: (1fr, auto, 2cm)",
      ),
    );
    const text = after(inCell(wide, "c"), offersOf(inCell(wide, "c")).columnLeft);
    expect(settingsOf(text)).toEqual([
      "columns: (1fr, auto, auto, 2cm),",
      "align: (left, right, right, left),",
      "stroke: none,",
    ]);
    const gone = after(inCell(wide, "a"), offersOf(inCell(wide, "a")).columnDelete);
    expect(settingsOf(gone)).toEqual([
      "columns: (auto, 2cm),",
      "align: (right, left),",
      "stroke: none,",
    ]);
    // One alignment for every column is left as it is.
    const all = paper(table(["[a], [b], [c],"], "align: center,\n    stroke: none,"));
    expect(settingsOf(after(inCell(all, "a"), offersOf(inCell(all, "a")).columnRight))).toEqual([
      "columns: 4,",
      "align: center,",
      "stroke: none,",
    ]);
  });

  it("gives a table of one column, written with no count, its count", () => {
    const one = "#figure(\n  table(\n    [a],\n    [b],\n  ),\n  caption: [c],\n) <tbl-1>";
    const text = after(inCell(one, "a"), offersOf(inCell(one, "a")).columnRight);
    expect(text).toContain("  table(\n    columns: 2,\n    [a|], [],\n    [b], [],\n  ),");
    expect(offersOf(inCell(one, "a")).columnDelete.why).toBe(WHY.onlyColumn);
  });

  it("says why where a merged cell is in the way", () => {
    const wide = paper(table(["table.cell(colspan: 2)[a], [c],", "[d], [e], [f],"]));
    expect(offersOf(inCell(wide, "e")).columnLeft.why).toBe(WHY.columnsThere);
    expect(offersOf(inCell(wide, "d")).columnRight.why).toBe(WHY.columnsThere);
    expect(offersOf(inCell(wide, "d")).columnLeft.why).toBeNull();
    expect(offersOf(inCell(wide, "e")).columnRight.why).toBeNull();
    expect(offersOf(inCell(wide, "a")).columnRight.why).toBeNull();
    expect(offersOf(inCell(wide, "a")).columnDelete.why).toBe(WHY.thisColumn);
    expect(offersOf(inCell(wide, "d")).columnDelete.why).toBe(WHY.thisColumn);
    expect(offersOf(inCell(wide, "e")).columnDelete.why).toBe(WHY.thisColumn);
    expect(offersOf(inCell(wide, "f")).columnDelete.why).toBeNull();
  });
});

describe("the table's lines", () => {
  const look = (typed: Typed, name: "three" | "all" | "frame" | "none") =>
    offersOf(typed).look(name);

  it("are of one of four looks, each written in place of the lines the table had", () => {
    const typed = inCell(BASE, "a");
    expect(lookOf(typed.table)).toBe("three");
    const all = after(typed, look(typed, "all"));
    expect(settingsOf(all)[2]).toBe("stroke: 0.5pt,");
    expect(rowsOf(all)).toEqual([
      "table.header([H1], [H2], [H3]),",
      "[a|], [b], [c],",
      "[d], [e], [f],",
    ]);
    const frame = after(typed, look(typed, "frame"));
    expect(settingsOf(frame)[2]).toBe("stroke: none,");
    expect(rowsOf(frame)).toEqual([
      "table.hline(stroke: 0.5pt),",
      "table.vline(x: 0, stroke: 0.5pt),",
      "table.vline(x: 3, stroke: 0.5pt),",
      "table.header([H1], [H2], [H3]),",
      "table.hline(stroke: 0.5pt),",
      "[a|], [b], [c],",
      "[d], [e], [f],",
      "table.hline(stroke: 0.5pt),",
    ]);
    const none = after(typed, look(typed, "none"));
    expect(rowsOf(none)).toEqual([
      "table.header([H1], [H2], [H3]),",
      "[a|], [b], [c],",
      "[d], [e], [f],",
    ]);
    for (const [text, name] of [
      [all, "all"],
      [frame, "frame"],
      [none, "none"],
    ] as const) {
      const again = inCell(text.replace("|", ""), "a");
      expect(lookOf(again.table)).toBe(name);
      // And back to Zeff's three lines: the table as it was.
      expect(after(again, look(again, "three")).replace("|", "")).toBe(BASE);
    }
  });

  it("change nothing where the table has the look already", () => {
    const typed = inCell(BASE, "a");
    const make = look(typed, "three").make;
    expect(make === null ? null : tableChange(typed, make())).toBeNull();
  });

  it("are Zeff's three in a table of the studies, whose first row stands for its headings", () => {
    const text = studies.slice(studies.indexOf("#figure("));
    const typed = inCell(text, "Period");
    expect(typed.table.heads).toBe(0);
    expect(lookOf(typed.table)).toBe("three");
    const frame = after(typed, look(typed, "frame")).replace("|", "");
    const again = inCell(frame, "Period");
    expect(lookOf(again.table)).toBe("frame");
    expect(after(again, look(again, "three")).replace("|", "")).toBe(text);
  });

  it("are of no look where they are the table's own", () => {
    const own = paper(
      table([...THREE.slice(0, 4), "table.hline(stroke: 0.5pt),", ...THREE.slice(4)]),
    );
    expect(lookOf(inCell(own, "a").table)).toBeNull();
    const bare = paper(table(["[a], [b], [c],"], "align: left,"));
    expect(lookOf(inCell(bare, "a").table)).toBeNull();
  });

  it("leave the cursor where it is where it stands in no cell", () => {
    const at = BASE.indexOf("The caption");
    const typed = typedAt(BASE, at);
    if (typed === null) throw new Error("no table");
    const make = offersOf(typed).look("none").make;
    const change = make === null ? null : tableChange(typed, make(), at, at);
    if (change === null) throw new Error("no change");
    const text = applied(BASE, change);
    expect(text.slice(change.anchor, change.anchor + 11)).toBe("The caption");
    expect(change.anchor).toBe(change.head);
  });

  it("draw a line under the cursor's row, and hide it again", () => {
    const typed = inCell(BASE, "b");
    expect(offersOf(typed).underDrawn).toBe(false);
    const drawn = after(typed, offersOf(typed).under);
    expect(rowsOf(drawn)).toEqual([
      ...THREE.slice(0, 3),
      "[a], [b|], [c],",
      "table.hline(stroke: 0.5pt),",
      ...THREE.slice(4),
    ]);
    const again = inCell(drawn.replace("|", ""), "b");
    expect(offersOf(again).underDrawn).toBe(true);
    expect(after(again, offersOf(again).under).replace("|", "")).toBe(BASE);
    // Under the headings and under the last row the lines of the look are drawn already.
    expect(offersOf(inCell(BASE, "H1")).underDrawn).toBe(true);
    expect(offersOf(inCell(BASE, "e")).underDrawn).toBe(true);
  });

  it("hide a line of a table whose every cell is lined with a line of no stroke, and draw it again by taking that away", () => {
    const lined = paper(table(["[a], [b], [c],", "[d], [e], [f],"], "stroke: 0.5pt,"));
    const typed = inCell(lined, "a");
    expect(offersOf(typed).underDrawn).toBe(true);
    const hidden = after(typed, offersOf(typed).under);
    expect(rowsOf(hidden)).toEqual([
      "[a|], [b], [c],",
      "table.hline(stroke: none),",
      "[d], [e], [f],",
    ]);
    const again = inCell(hidden.replace("|", ""), "a");
    expect(offersOf(again).underDrawn).toBe(false);
    expect(after(again, offersOf(again).under).replace("|", "")).toBe(lined);
  });

  it("follow a column: the frame stays round the table, and a line over some columns stays over them", () => {
    const framed = after(inCell(BASE, "a"), look(inCell(BASE, "a"), "frame")).replace("|", "");
    const right = after(inCell(framed, "c"), offersOf(inCell(framed, "c")).columnRight);
    expect(rowsOf(right).slice(1, 3)).toEqual([
      "table.vline(x: 0, stroke: 0.5pt),",
      "table.vline(x: 4, stroke: 0.5pt),",
    ]);
    const left = after(inCell(framed, "a"), offersOf(inCell(framed, "a")).columnLeft);
    expect(rowsOf(left).slice(1, 3)).toEqual([
      "table.vline(x: 0, stroke: 0.5pt),",
      "table.vline(x: 4, stroke: 0.5pt),",
    ]);
    const gone = after(inCell(framed, "c"), offersOf(inCell(framed, "c")).columnDelete);
    expect(rowsOf(gone).slice(1, 3)).toEqual([
      "table.vline(x: 0, stroke: 0.5pt),",
      "table.vline(x: 2, stroke: 0.5pt),",
    ]);
    const part = paper(
      table(["[a], [b], [c],", "table.hline(start: 1, end: 3, stroke: 0.5pt),", "[d], [e], [f],"]),
    );
    expect(rowsOf(after(inCell(part, "a"), offersOf(inCell(part, "a")).columnLeft))[1]).toBe(
      "table.hline(start: 2, end: 4, stroke: 0.5pt),",
    );
    expect(rowsOf(after(inCell(part, "b"), offersOf(inCell(part, "b")).columnRight))[1]).toBe(
      "table.hline(start: 1, end: 4, stroke: 0.5pt),",
    );
    expect(rowsOf(after(inCell(part, "c"), offersOf(inCell(part, "c")).columnRight))[1]).toBe(
      "table.hline(start: 1, end: 3, stroke: 0.5pt),",
    );
    expect(rowsOf(after(inCell(part, "b"), offersOf(inCell(part, "b")).columnDelete))[1]).toBe(
      "table.hline(start: 1, end: 2, stroke: 0.5pt),",
    );
    // Nothing is left of a line over the one column that goes.
    const short = part.replace("end: 3", "end: 2");
    expect(rowsOf(after(inCell(short, "b"), offersOf(inCell(short, "b")).columnDelete))).toEqual([
      "[a], [c|],",
      "[d], [f],",
    ]);
  });
});

describe("the words the bar begins with", () => {
  it("name the table by its number, and the cursor's cell by its row under the headings and its column", () => {
    expect(whereWords(inCell(BASE, "a"), 1)).toBe("Table 1 · row 1, column 1");
    expect(whereWords(inCell(BASE, "f"), 12)).toBe("Table 12 · row 2, column 3");
    // A heading is not counted with the rows.
    expect(whereWords(inCell(BASE, "H2"), 3)).toBe("Table 3 · heading, column 2");
  });

  it("number the headings where a table has rows of them", () => {
    const two = paper(
      table([
        "table.header(",
        "  [H1], [H2], [H3],",
        "  [G1], [G2], [G3],",
        "),",
        "[a], [b], [c],",
      ]),
    );
    expect(whereWords(inCell(two, "H3"), 1)).toBe("Table 1 · heading 1, column 3");
    expect(whereWords(inCell(two, "G1"), 1)).toBe("Table 1 · heading 2, column 1");
    expect(whereWords(inCell(two, "c"), 1)).toBe("Table 1 · row 1, column 3");
  });

  it("count every row where a table has no headings of its own", () => {
    const plain = paper(table(["[a], [b], [c],", "[d], [e], [f],"]));
    expect(whereWords(inCell(plain, "b"), 2)).toBe("Table 2 · row 1, column 2");
    expect(whereWords(inCell(plain, "d"), 2)).toBe("Table 2 · row 2, column 1");
  });

  it("say how many cells are chosen, and name a merged cell by its first row and column", () => {
    expect(whereWords(inCell(BASE, "a", "e"), 1)).toBe("Table 1 · 4 cells");
    expect(whereWords(inCell(BASE, "b", "c"), 1)).toBe("Table 1 · 2 cells");
    const merged = paper(
      table([
        "table.header([H1], [H2], [H3]),",
        "[a], table.cell(colspan: 2)[b],",
        "[d], [e], [f],",
      ]),
    );
    expect(whereWords(inCell(merged, "b"), 1)).toBe("Table 1 · row 1, column 2");
  });

  it("name the table alone where the cursor is in none of its cells, or Typst has not numbered it yet", () => {
    const caption = typedAt(BASE, BASE.indexOf("The caption") + 3);
    expect(caption).not.toBeNull();
    if (caption === null) return;
    expect(caption.cell).toBeNull();
    expect(whereWords(caption, 4)).toBe("Table 4");
    expect(whereWords(caption, null)).toBe("Table");
    expect(whereWords(inCell(BASE, "a"), null)).toBe("Table · row 1, column 1");
  });
});

describe("a table across pages, and a table turned on a page of its own", () => {
  const cursor = BASE.indexOf("[e]") + 2;
  const typedBase = () => inCell(BASE, "e");
  const shown = (text: string, change: Change) => {
    const next = applied(text, change);
    return `${next.slice(0, change.anchor)}|${next.slice(change.anchor)}`;
  };

  it("writes the line that lets the table run on above it, and takes it away again", () => {
    expect(acrossPagesAt(typedBase())).toBeNull();
    const on = acrossPagesChange(typedBase(), cursor, cursor);
    if (on === null) throw new Error("no change");
    const text = applied(BASE, on);
    expect(text).toBe(
      BASE.replace("#figure(", "#show <tbl-1>: set block(breakable: true)\n#figure("),
    );
    expect(shown(BASE, on)).toContain("[d], [e|], [f],");
    // The figure is the part marked.
    expect(text.slice(on.written.from, on.written.to)).toMatch(/^#figure\([\s\S]*<tbl-1>$/);
    const typed = inCell(text, "e");
    expect(acrossPagesAt(typed)).not.toBeNull();
    const off = acrossPagesChange(typed, on.anchor, on.anchor);
    if (off === null) throw new Error("no change");
    expect(shown(text, off)).toBe(`${BASE.slice(0, cursor)}|${BASE.slice(cursor)}`);
  });

  it("needs a label, and is not misled by the line of another table or one below the table", () => {
    const bare = BASE.replace(" <tbl-1>", "");
    const typed = inCell(bare, "e");
    expect(typed.label).toBeNull();
    expect(acrossPagesChange(typed, 0, 0)).toBeNull();
    const other = `#show <tbl-2>: set block(breakable: true)\n${BASE}#show <tbl-1>: set block(breakable: true)\n`;
    expect(acrossPagesAt(inCell(other, "e"))).toBeNull();
    const dotted = BASE.replace("<tbl-1>", "<tbl.1>");
    expect(
      acrossPagesAt(inCell(`#show <tblx1>: set block(breakable: true)\n${dotted}`, "e")),
    ).toBeNull();
  });

  it("writes the two lines that turn the table on a page of its own, and takes them away again", () => {
    expect(landscapeAt(typedBase())).toBeNull();
    const on = landscapeChange(typedBase(), cursor, cursor);
    const text = applied(BASE, on);
    expect(text).toBe(
      BASE.replace("#figure(", "#page(flipped: true)[\n#figure(").replace("<tbl-1>", "<tbl-1>\n]"),
    );
    expect(shown(BASE, on)).toContain("[d], [e|], [f],");
    expect(text.slice(on.written.from, on.written.to)).toMatch(/^#figure\([\s\S]*<tbl-1>$/);
    const typed = inCell(text, "e");
    expect(landscapeAt(typed)).not.toBeNull();
    const off = landscapeChange(typed, on.anchor, on.anchor);
    expect(shown(text, off)).toBe(`${BASE.slice(0, cursor)}|${BASE.slice(cursor)}`);
  });

  it("turns the table with the line that lets it run on, and each is taken away with the other left", () => {
    const across = acrossPagesChange(typedBase(), cursor, cursor);
    if (across === null) throw new Error("no change");
    const one = applied(BASE, across);
    const both = applied(one, landscapeChange(inCell(one, "e"), 0, 0));
    expect(both).toContain(
      "#page(flipped: true)[\n#show <tbl-1>: set block(breakable: true)\n#figure(",
    );
    expect(both).toContain(") <tbl-1>\n]\n\nAfter.");
    const typed = inCell(both, "e");
    expect(landscapeAt(typed)).not.toBeNull();
    expect(acrossPagesAt(typed)).not.toBeNull();
    expect(applied(both, landscapeChange(typed, 0, 0))).toBe(one);
    const whole = acrossPagesChange(typed, 0, 0);
    if (whole === null) throw new Error("no change");
    const turned = applied(both, whole);
    expect(turned).toContain("#page(flipped: true)[\n#figure(");
    expect(landscapeAt(inCell(turned, "e"))).not.toBeNull();
  });

  it("keeps the cursor at the end of the table's last line where it stands there", () => {
    const end = BASE.indexOf("<tbl-1>") + "<tbl-1>".length;
    const typed = typedAt(BASE, end);
    if (typed === null) throw new Error("no table");
    const on = landscapeChange(typed, end, end);
    expect(applied(BASE, on).slice(on.anchor - 7, on.anchor + 2)).toBe("<tbl-1>\n]");
  });

  it("is not taken for turned where the lines round it are other lines", () => {
    const text = BASE.replace("#figure(", "#block[\n#figure(").replace("<tbl-1>", "<tbl-1>\n]");
    expect(landscapeAt(inCell(text, "e"))).toBeNull();
  });
});

describe("many drawn runs of changes, from a fixed seed", () => {
  /** A generator of numbers from a seed: the same run every time. */
  function drawn(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = <T>(next: () => number, from: readonly T[]): T => {
    const one = from[Math.floor(next() * from.length)];
    if (one === undefined) throw new Error("nothing to pick");
    return one;
  };
  /** The words of every cell of a table, in order of their letters: what must be kept. */
  const words = (cells: readonly { body: string }[]) =>
    cells
      .flatMap((cell) => cell.body.split(/\s+/))
      .filter((word) => word !== "")
      .sort();
  /** Every place of the table is one cell's, and one only. */
  function whole(table: Table): boolean {
    const seen = new Set<number>();
    for (const cell of table.cells) {
      for (let down = 0; down < cell.rowspan; down += 1) {
        for (let across = 0; across < cell.colspan; across += 1) {
          const at = (cell.row + down) * table.columns + cell.column + across;
          if (
            seen.has(at) ||
            cell.column + across >= table.columns ||
            cell.row + down >= table.rows
          )
            return false;
          seen.add(at);
        }
      }
    }
    return seen.size === table.rows * table.columns;
  }

  /** The papers the runs begin from: tables as Insert writes them with their cells filled, the studies', and one by hand. */
  const starts: string[] = [];
  const TEXTS = [
    "$x_1$",
    "#n",
    "plain words",
    "a \\] b",
    "`]`",
    "7.5",
    "see https://a.org/b[1]",
    "a // note\n",
    "*strong*",
    "",
  ];
  for (const [rows, columns] of [
    [2, 3],
    [4, 4],
    [1, 1],
    [3, 6],
    [8, 2],
  ] as const) {
    let count = 0;
    const text = typedTable(rows, columns, []).text.replace(/\[\]/g, () => {
      count += 1;
      return `[${TEXTS[count % TEXTS.length]}${count}]`;
    });
    starts.push(paper(text));
  }
  for (const found of studies.matchAll(/^#figure\([\s\S]*?^\) <tbl-[\w-]+>$/gm))
    starts.push(paper(found[0]));
  starts.push(
    paper(`#figure(
  table(columns: (1fr, auto, auto), stroke: 0.5pt, inset: 4pt, rows: (auto, 2em),
    table.header(repeat: false, table.cell(rowspan: 2)[*A*], table.cell(colspan: 2)[*B*], table.hline(start: 1), [b1], [b2]),
    table.cell(align: center, colspan: 3)[wide], table.hline(y: 4),
    [x], table.cell([y], fill: luma(240), rowspan: 2), table.vline(x: 1, start: 1), [z],
    [p], [q]),
  caption: [By hand.],
) <tbl-hand>`),
  );

  const NAMES = [
    "selected",
    "right",
    "below",
    "split",
    "rowAbove",
    "rowBelow",
    "rowDelete",
    "columnLeft",
    "columnRight",
    "columnDelete",
    "under",
  ] as const;
  const LOOK_NAMES = ["three", "all", "frame", "none"] as const;

  it("keep every cell's text, and leave a table that is read again and is whole", () => {
    let changes = 0;
    const kinds = new Set<string>();
    starts.forEach((start, index) => {
      for (let run = 0; run < 12; run += 1) {
        const next = drawn(1000 * (index + 1) + run);
        let text = start;
        for (let step = 0; step < 40; step += 1) {
          const figure = text.indexOf("#figure(");
          const anywhere = typedAt(text, figure + 1);
          if (anywhere === null) throw new Error(`not read after ${changes} changes:\n${text}`);
          const cells = anywhere.table.cells.filter((cell) => cell.to >= 0);
          // The cursor in a cell, and now and then something chosen up to another cell.
          const a = pick(next, cells);
          const b = next() < 0.35 ? pick(next, cells) : a;
          const typed = typedAt(text, Math.min(a.to, b.to), Math.max(a.to, b.to));
          if (typed === null || typed.cell === null) throw new Error("no cell at the cursor");
          const all = offersOf(typed);
          const name = next() < 0.12 ? "look" : pick(next, NAMES);
          const offer = name === "look" ? all.look(pick(next, LOOK_NAMES)) : all[name];
          if (offer.make === null) {
            expect(offer.why.split(" ").length).toBeGreaterThanOrEqual(3);
            continue;
          }
          const result = offer.make();
          const change = tableChange(typed, result, typed.cell.to, typed.cell.to);
          // The one change that may change nothing: a look the table has already.
          if (change === null) {
            expect(name).toBe("look");
            continue;
          }
          changes += 1;
          kinds.add(name);
          const before = typed.table;
          text = applied(text, change);
          const after = typedAt(text, change.anchor);
          if (after === null) throw new Error(`not read after ${name}:\n${text}`);
          expect(whole(after.table), `${name}\n${text}`).toBe(true);
          // The texts: all of them, but those of the row or the column that was taken away.
          const gone =
            name === "rowDelete"
              ? before.cells.filter((cell) => cell.row === typed.cell?.row)
              : name === "columnDelete"
                ? before.cells.filter((cell) => cell.column === typed.cell?.column)
                : [];
          const kept = words(before.cells.filter((cell) => !gone.includes(cell)));
          expect(words(after.table.cells), `${name}\n${text}`).toEqual(kept);
          // The cursor stands at the end of a cell's text.
          expect(
            after.table.cells.some((cell) => cell.to === change.anchor),
            `${name}\n${text}`,
          ).toBe(true);
          // The rest of the paper is as it was.
          expect(text.startsWith("Before.\n\n#figure(")).toBe(true);
          expect(text.endsWith("\n\nAfter.\n")).toBe(true);
          expect(text.slice(after.figure.to)).toBe(start.slice(start.lastIndexOf(") <") + 1));
        }
      }
    });
    // Each kind of change was made many times over.
    expect(changes).toBeGreaterThan(2000);
    expect([...kinds].sort()).toEqual([...NAMES, "look"].sort());
  });

  it("read back, after each change, exactly the table the change meant", () => {
    // `tableChange` gives no change where the table it wrote does not read back as meant: so
    // a change offered and not made, other than a look the table has, is a failure here.
    const next = drawn(7);
    let text = starts[1] ?? "";
    for (let step = 0; step < 300; step += 1) {
      const anywhere = typedAt(text, text.indexOf("#figure(") + 1);
      if (anywhere === null) throw new Error("not read");
      const cell = pick(
        next,
        anywhere.table.cells.filter((one) => one.to >= 0),
      );
      const typed = typedAt(text, cell.to);
      if (typed === null) throw new Error("not read");
      const offer = offersOf(typed)[pick(next, NAMES)];
      if (offer.make === null) continue;
      const result = offer.make();
      const change = tableChange(typed, result);
      expect(change).not.toBeNull();
      if (change === null) continue;
      text = applied(text, change);
      const again = readTable(text, typed.table.from);
      expect(again?.rows).toBe(result.table.rows);
      expect(again?.columns).toBe(result.table.columns);
    }
  });
});
