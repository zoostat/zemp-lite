// A test that runs Typst itself, under Node, so it is named `.node.test.ts`; it needs the
// Paper module built (`npm run build:paper`).
//
// The table's bar held to Typst (release 0.4.1, step 17b; open decision #437, revamped,
// point 7). The bar works out where each cell of a typed table falls from the table's text
// alone (`table.ts`), and writes the table again after every change (`changes.ts`). Here the
// Typst this release carries sets the same tables through the Article template, and says
// where it put each cell (`Paper.cells`, `paper/src/cells.rs`): the two must agree for the
// tables of the studies, for tables written by hand in other ways, for every size Insert
// offers, and after every change the bar makes, each of which Typst must set with nothing
// said. The lines stand on the edges the reader gives them, a table let run across pages
// does, and a table turned stands on a turned page.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { applied, type Change } from "../math/write";
import type { Said } from "../messages";
import { ARTICLE, ARTICLE_TEXT, LIST, LIST_TEXT, MAIN, mainOf } from "../template";
import {
  LOOKS,
  acrossPagesChange,
  landscapeChange,
  offers,
  tableChange,
  typedAt,
  type Offer,
  type Offers,
  type Typed,
} from "./changes";
import { LOOK_TABLES } from "./looks";
import { filledText } from "./page";
import studies from "./studies.typ?raw";
import type { Table } from "./table";
import { SIZES, typedTable } from "./typed";

const root = new URL("../../../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, root));

interface Paper {
  add_font(bytes: Uint8Array): number;
  put_text(path: string, text: string): boolean;
  set(): string;
  cells(path: string, text: string, at: number): string;
}
interface Set {
  ok: boolean;
  pages: [number, number][];
  said: Said[];
}
interface Found {
  ok: boolean;
  cells: [number, number, number, number, number, number, number, number, number][];
  lines: [number, number, number, number, number][];
}

const PAPER = "paper/paper.typ";
const SETTINGS = "paper/paper.yml";

/** One paper for the whole file, set through the app's main file and the Article template. */
const paper = ((): Paper => {
  const built = at("paper/pkg/node/zemp_paper.js");
  expect(existsSync(built), "the Paper module is not built: run `npm run build:paper` first").toBe(
    true,
  );
  const module = createRequire(import.meta.url)(built) as { Paper: new (main: string) => Paper };
  const made = new module.Paper(MAIN);
  for (const name of readdirSync(at("paper/fonts")).sort()) {
    if (/\.(otf|ttf)$/.test(name)) made.add_font(readFileSync(at(`paper/fonts/${name}`)));
  }
  made.put_text(MAIN, mainOf(PAPER, SETTINGS));
  made.put_text(ARTICLE, ARTICLE_TEXT);
  made.put_text(LIST, LIST_TEXT);
  made.put_text(SETTINGS, "title: A paper\n");
  return made;
})();

/** The paper set from a text: what Typst says of it. */
function set(text: string): Set {
  paper.put_text(PAPER, text);
  return JSON.parse(paper.set()) as Set;
}

/** Where Typst sets the cells of a typed table, and its lines: the table is given a fill, as the app gives it one. */
function found(typed: Typed): Found {
  const probe = filledText(typed.text, typed.table);
  const bytes = Buffer.byteLength(probe.text.slice(0, probe.at));
  const told = JSON.parse(paper.cells(PAPER, probe.text, bytes)) as Found;
  expect(told.ok, "Typst did not find the table").toBe(true);
  return told;
}

/** Each cell by its place and its size: "row,column rows×columns", in the order of the rows. */
const key = (row: number, column: number, rows: number, columns: number) =>
  `${String(row).padStart(3, "0")},${String(column).padStart(2, "0")} ${rows}x${columns}`;
const read = (table: Table): string[] =>
  table.cells.map((cell) => key(cell.row, cell.column, cell.rowspan, cell.colspan)).sort();
const typst = (told: Found): string[] =>
  [
    ...new Set(
      told.cells
        .filter((cell) => cell[5] >= 0)
        .map((cell) => key(cell[6], cell[5], cell[8], cell[7])),
    ),
  ].sort();

/** The typed table of a text, the cursor just inside its figure. */
function typedIn(text: string, position = text.indexOf("#figure(") + 2): Typed {
  const typed = typedAt(text, position);
  if (typed === null) throw new Error(`no typed table is read at ${position}`);
  return typed;
}

/** Typst sets the text with nothing said, and puts each cell of its table where the reader does. */
function agrees(text: string, position?: number): Found {
  const told = set(text);
  expect(told.said, text).toEqual([]);
  expect(told.ok).toBe(true);
  const typed = typedIn(text, position);
  const seen = found(typed);
  expect(typst(seen), text).toEqual(read(typed.table));
  return seen;
}

// The names the studies' cells use, and the source one caption cites.
const HEAD = studies.slice(0, studies.indexOf("#figure("));
const STUDIES = [...studies.matchAll(/^#figure\([\s\S]*?^\) <tbl-[\w-]+>$/gm)].map(
  (one) => `${HEAD}${one[0]}\n\nThe words after it.\n`,
);

/** Tables written by hand in other ways than Insert writes one. */
const BY_HAND: Record<string, string> = {
  "a merged cell, a line named by its row, an upright line and a cell with its text in brackets": `#figure(
  table(columns: (1fr, auto), stroke: 0.5pt, inset: 4pt,
    table.header(repeat: false, [*A*], [*B*]),
    table.cell(align: center, colspan: 2)[wide], table.hline(y: 3),
    [x], table.cell([y], fill: luma(240)), table.vline(x: 1, start: 1),
    [z]),
  caption: [c],
) <tbl-h>`,
  "cells over rows that push the cells after them on": `#figure(
  table(
    columns: 4,
    table.cell(rowspan: 3)[a], [b], table.cell(rowspan: 2, colspan: 2)[c],
    [d],
    [e], [f], table.cell(rowspan: 2)[g],
    [h], [i], [j],
    table.cell(colspan: 4)[k],
    [l],
  ),
  caption: [c],
)`,
  "headings of two rows with a merged heading, and lines among them": `#figure(
  table(
    columns: 3,
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header(
      table.cell(rowspan: 2)[Group], table.cell(colspan: 2)[Measures],
      table.hline(start: 1, stroke: 0.3pt),
      [Mean], [SD],
    ),
    table.hline(stroke: 0.5pt),
    [a], [1], [2],
    [b], [3], [4],
    table.hline(stroke: 0.8pt),
  ),
  caption: [c],
) <tbl-two>`,
  "a cell as wide as the table and two rows high, and a row of heights": `#figure(
  table(
    columns: 2,
    rows: (auto, 20pt),
    [a], [b],
    table.cell(colspan: 2, rowspan: 2)[wide and high],
    [c],
  ),
  caption: [c],
)`,
  "one column, and no headings": `#figure(
  table(
    columns: 1,
    [a],
    [b],
    [c],
  ),
  caption: [c],
)`,
};

describe("Typst sets each cell where the reader of a typed table says it falls", () => {
  it("in the five tables typed in the studies' papers", () => {
    expect(STUDIES).toHaveLength(5);
    for (const text of STUDIES) {
      const seen = agrees(text);
      // Each cell is one rectangle: none of these tables runs over a page.
      expect(seen.cells).toHaveLength(typedIn(text).table.cells.length);
    }
  });

  it("in tables written by hand in other ways", () => {
    for (const [what, text] of Object.entries(BY_HAND)) {
      const typed = typedIn(text);
      expect(typst(found(typed)), what).toEqual(read(typed.table));
      const told = set(text);
      expect(told.said, what).toEqual([]);
      expect(told.ok, what).toBe(true);
    }
  });

  it("in a table of every size Insert offers, and in the tables of the four looks", () => {
    for (const size of SIZES) agrees(typedTable(size.rows, size.columns, []).text);
    for (const table of Object.values(LOOK_TABLES)) {
      agrees(`#figure(\n  ${table.split("\n").join("\n  ")},\n  caption: [c],\n)`);
    }
  });
});

// A small generator of numbers from a seed: the same runs every time.
function drawer(seed: number): (below: number) => number {
  let state = seed >>> 0;
  return (below) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 0x100000000) * below);
  };
}

/** The changes the bar offers of a table, each by its name. */
function offered(all: Offers): [string, Offer][] {
  return [
    ["merge the cells selected", all.selected],
    ["merge right", all.right],
    ["merge below", all.below],
    ["split", all.split],
    ["row above", all.rowAbove],
    ["row below", all.rowBelow],
    ["row deleted", all.rowDelete],
    ["column left", all.columnLeft],
    ["column right", all.columnRight],
    ["column deleted", all.columnDelete],
    ["line under the row", all.under],
    ...LOOKS.map((one): [string, Offer] => [`lines: ${one.name}`, all.look(one.look)]),
  ];
}

/** A change made of a text, or `null` where the offer cannot be made or changes nothing. */
function changed(typed: Typed, offer: Offer, from: number, to: number): Change | null {
  return offer.make === null ? null : tableChange(typed, offer.make(), from, to);
}

describe("every change the bar makes is a table Typst sets with nothing said", () => {
  // Each table has a test of its own, so that none is long: the five of the studies, the
  // five written by hand, and one as Insert writes it.
  const BASES: [string, string][] = [
    ...STUDIES.map((text, index): [string, string] => [`table ${index + 1} of the studies`, text]),
    ...Object.entries(BY_HAND).map(([name, text]): [string, string] => [
      `a table written by hand (${name})`,
      text,
    ]),
    [
      "a table of three rows by three columns as Insert writes it",
      typedTable(3, 3, []).text.replace(/\[\]/g, "[x]"),
    ],
  ];
  const textOf = (index: number): string => BASES[index]?.[1] ?? "";

  /** Every change offered from the cells at the corners and the middle of a table: its name, and the text it writes. */
  function changesOf(text: string): { name: string; next: string; anchor: number }[] {
    const all: { name: string; next: string; anchor: number }[] = [];
    const table = typedIn(text).table;
    const written = table.cells.filter((cell) => cell.to >= 0);
    const picked = new Set([0, 1, Math.floor(written.length / 2), written.length - 1]);
    for (const index of picked) {
      const cell = written[index];
      if (cell === undefined) continue;
      const typed = typedIn(text, cell.to);
      for (const [name, offer] of offered(offers(typed.table, typed.cell, typed.other))) {
        const change = changed(typed, offer, cell.to, cell.to);
        if (change === null) continue;
        all.push({ name, next: applied(text, change), anchor: change.anchor });
      }
    }
    return all;
  }

  for (const [name, text] of BASES) {
    it(`from each cell at the corners and the middle of ${name}, every change offered there`, () => {
      const all = changesOf(text);
      expect(all.length).toBeGreaterThan(5);
      for (const one of all) agrees(one.next, one.anchor);
    });
  }

  it("and those changes are more than 300, of every kind but the merge of several cells", () => {
    const all = BASES.flatMap(([, text]) => changesOf(text));
    // The merge of several cells needs several chosen: the drawn runs below make it.
    expect([...new Set(all.map((one) => one.name))].sort()).toEqual(
      offered(offers(typedIn(textOf(0)).table, null))
        .map(([name]) => name)
        .filter((name) => name !== "merge the cells selected")
        .sort(),
    );
    expect(all.length).toBeGreaterThan(300);
  });

  /** A run of thirty steps from a seed: each a change drawn among those offered, set by Typst. Gives the names of the changes made. */
  function run(seed: number, base: string): string[] {
    const made: string[] = [];
    const draw = drawer(seed);
    let text = base;
    for (let step = 0; step < 30; step += 1) {
      const table = typedIn(text).table;
      const written = table.cells.filter((cell) => cell.to >= 0);
      const one = written[draw(written.length)];
      const two = written[draw(written.length)];
      if (one === undefined || two === undefined) break;
      // One time in three, from one cell to another: what is chosen is then several cells.
      const far = draw(3) === 0 ? two : one;
      const from = Math.min(one.to, far.to);
      const to = Math.max(one.to, far.to);
      const typed = typedAt(text, from, to);
      if (typed === null) throw new Error("the table is read no more");
      const open = offered(offers(typed.table, typed.cell, typed.other)).filter(
        ([, offer]) => offer.make !== null,
      );
      const [name, offer] = open[draw(open.length)] ?? ["", null];
      if (offer === null || offer === undefined) continue;
      const change = changed(typed, offer, from, to);
      if (change === null) continue;
      text = applied(text, change);
      agrees(text, change.anchor);
      made.push(name);
    }
    return made;
  }
  const RUNS: [number, number][] = [
    [11, 0],
    [23, 2],
    [37, 6],
    [41, BASES.length - 1],
  ];
  const ran: string[] = [];

  for (const [seed, index] of RUNS) {
    it(`through a run of changes drawn from the seed ${seed}, cells chosen in twos and fours among them`, () => {
      const made = run(seed, textOf(index));
      expect(made.length).toBeGreaterThan(12);
      ran.push(...made);
    });
  }

  it("and those runs make more than 80 changes, the merge of several cells among them", () => {
    // The four runs above, where they have all been run: otherwise they are run here.
    const all =
      ran.length > 0 && RUNS.length * 13 <= ran.length
        ? ran
        : RUNS.flatMap(([seed, index]) => run(seed, textOf(index)));
    expect(all.length).toBeGreaterThan(80);
    expect(all).toContain("merge the cells selected");
  });
});

describe("the lines of a table stand on the edges the reader gives them", () => {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
  /** The edges of the rows and of the columns on the page, from the cells Typst set. */
  function edges(seen: Found, table: Table): { across: number[]; upright: number[] } {
    const placed = seen.cells.filter((cell) => cell[5] >= 0);
    const across = Array.from({ length: table.rows + 1 }, (_one, edge) => {
      const under = placed.find((cell) => cell[6] === edge);
      if (under !== undefined) return under[2];
      const over = placed.find((cell) => cell[6] + cell[8] === edge);
      return over === undefined ? Number.NaN : over[2] + over[4];
    });
    const upright = Array.from({ length: table.columns + 1 }, (_one, edge) => {
      const right = placed.find((cell) => cell[5] === edge);
      if (right !== undefined) return right[1];
      const left = placed.find((cell) => cell[5] + cell[7] === edge);
      return left === undefined ? Number.NaN : left[1] + left[3];
    });
    return { across, upright };
  }

  it("in the studies' tables and those of the looks, which draw no line but their own", () => {
    const texts = [
      ...STUDIES,
      BY_HAND["headings of two rows with a merged heading, and lines among them"] ?? "",
      ...(["three", "frame", "none"] as const).map(
        (look) => `#figure(\n  ${LOOK_TABLES[look].split("\n").join("\n  ")},\n  caption: [c],\n)`,
      ),
    ];
    let lines = 0;
    for (const text of texts) {
      const typed = typedIn(text);
      const table = typed.table;
      expect(table.settings.find((one) => one.name === "stroke")?.value, text).toBe("none");
      const seen = found(typed);
      const at = edges(seen, table);
      const drawn = (line: { stroke: string | null }) => line.stroke !== "none";
      // Across: Typst's lines lie on the edges the reader gives, and on each of them.
      const flat = seen.lines.filter((line) => near(line[2], line[4]));
      const wanted = table.across.filter(drawn).map((line) => at.across[line.at] ?? Number.NaN);
      for (const line of flat) {
        expect(
          wanted.some((y) => near(y, line[2])),
          `${text}\na line across at ${line[2]}`,
        ).toBe(true);
      }
      for (const y of wanted) {
        expect(
          flat.some((line) => near(line[2], y)),
          `${text}\nno line across at ${y}`,
        ).toBe(true);
      }
      // Upright, the same.
      const tall = seen.lines.filter((line) => near(line[1], line[3]));
      const sides = table.upright.filter(drawn).map((line) => at.upright[line.at] ?? Number.NaN);
      for (const line of tall) {
        expect(
          sides.some((x) => near(x, line[1])),
          `${text}\nan upright line at ${line[1]}`,
        ).toBe(true);
      }
      for (const x of sides) {
        expect(
          tall.some((line) => near(line[1], x)),
          `${text}\nno upright line at ${x}`,
        ).toBe(true);
      }
      expect(flat.length + tall.length).toBe(seen.lines.length);
      lines += seen.lines.length;
    }
    expect(lines).toBeGreaterThan(20);
  });

  it("a line under part of the headings runs over those columns alone", () => {
    const text = BY_HAND["headings of two rows with a merged heading, and lines among them"] ?? "";
    const typed = typedIn(text);
    const seen = found(typed);
    const at = edges(seen, typed.table);
    const part = seen.lines.find((line) => near(line[2], at.across[1] ?? Number.NaN));
    expect(part).toBeDefined();
    if (part === undefined) return;
    // From the second column's left to the table's right, within half the line's own width.
    expect(Math.abs(part[1] - (at.upright[1] ?? Number.NaN))).toBeLessThan(0.5);
    expect(Math.abs(part[3] - (at.upright[3] ?? Number.NaN))).toBeLessThan(0.5);
  });
});

describe("a table let run across pages, and a table turned", () => {
  const rows = Array.from({ length: 70 }, (_one, row) => `    [r${row + 1}], [v${row + 1}],`);
  const LONG = `Before.\n\n#figure(\n  table(\n    columns: 2,\n    table.header([Name], [Value]),\n${rows.join("\n")}\n  ),\n  caption: [Long.],\n) <tbl-long>\n\nAfter.\n`;
  const pagesOf = (seen: Found) => [...new Set(seen.cells.map((cell) => cell[0]))].sort();

  it("is whole on one page until it is let run, then goes on under its headings again", () => {
    const typed = typedIn(LONG);
    expect(set(LONG).ok).toBe(true);
    expect(pagesOf(found(typed))).toHaveLength(1);
    const change = acrossPagesChange(typed, typed.figure.from + 2, typed.figure.from + 2);
    expect(change).not.toBeNull();
    if (change === null) return;
    const across = applied(LONG, change);
    expect(across).toContain("#show <tbl-long>: set block(breakable: true)\n#figure(");
    const seen = agrees(across, change.anchor);
    const pages = pagesOf(seen);
    expect(pages.length).toBeGreaterThan(1);
    // The two headings stand on every page the table runs over, and every other cell once.
    for (const page of pages) {
      expect(seen.cells.filter((cell) => cell[0] === page && cell[6] === 0)).toHaveLength(2);
    }
    expect(seen.cells).toHaveLength(2 * 70 + 2 * pages.length);
    // Taken back, the paper is the text it was.
    const back = acrossPagesChange(typedIn(across, change.anchor), change.anchor, change.anchor);
    expect(back).not.toBeNull();
    if (back !== null) expect(applied(across, back)).toBe(LONG);
  });

  it("stands on a page of its own that is wider than it is high, and is put back", () => {
    const text = STUDIES[0] ?? "";
    const typed = typedIn(text);
    const upright = set(text);
    const before = found(typed);
    const page = before.cells[0]?.[0] ?? 0;
    expect((upright.pages[page]?.[0] ?? 0) < (upright.pages[page]?.[1] ?? 0)).toBe(true);
    const change = landscapeChange(typed, typed.figure.from + 2, typed.figure.from + 2);
    const turned = applied(text, change);
    const told = set(turned);
    expect(told.said).toEqual([]);
    const seen = agrees(turned, change.anchor);
    const on = seen.cells[0]?.[0] ?? 0;
    expect(seen.cells.every((cell) => cell[0] === on)).toBe(true);
    const [width, height] = told.pages[on] ?? [0, 0];
    expect(width).toBeGreaterThan(height);
    // Every other page is upright still.
    told.pages.forEach((size, index) => {
      if (index !== on) expect(size[0]).toBeLessThan(size[1]);
    });
    const back = landscapeChange(typedIn(turned, change.anchor), change.anchor, change.anchor);
    expect(applied(turned, back)).toBe(text);
  });

  it("both at once: turned, and run across turned pages", () => {
    const typed = typedIn(LONG);
    const across = acrossPagesChange(typed, typed.figure.from + 2, typed.figure.from + 2);
    if (across === null) throw new Error("the table has a label");
    const one = applied(LONG, across);
    const turn = landscapeChange(typedIn(one, across.anchor), across.anchor, across.anchor);
    const both = applied(one, turn);
    const told = set(both);
    expect(told.said).toEqual([]);
    const seen = agrees(both, turn.anchor);
    const pages = pagesOf(seen);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      const [width, height] = told.pages[page] ?? [0, 0];
      expect(width).toBeGreaterThan(height);
    }
  });
});
