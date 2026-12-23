// The changes the table's bar makes (release 0.4.1, step 17b; open decision #437, revamped,
// point 7): cells merged and split, a row or a column added or taken away, the table's
// lines, a table let run across pages, and a table turned on a page of its own. Each is
// worked out from the paper's text and the cursor and nothing else, as the equation's are
// (`../math/write.ts`): the editor makes it as one edit, which ⌘Z takes back, and the page
// tries the very same change before it is made.
//
// A change of the table itself reads the table, changes what was read and writes the whole
// table again, each row on a line. What is written is then read back and compared with what
// was meant, cell by cell: where the two differ in anything, the change is not offered. A
// change that cannot be made says why.
import type { Change, Edit } from "../math/write";
import { argumentsOf, codeClose } from "./scan";
import { listOf, readTable, writeTable, type Cell, type Line, type Table } from "./table";

/** The typed table the cursor is in. */
export interface Typed {
  /** The paper's text it was read from. */
  text: string;
  /** Its figure: from the `#` of `#figure(` to after its closing bracket, and the end of that line. */
  figure: { from: number; to: number; lineEnd: number };
  table: Table;
  /** The label after the figure's closing bracket; `null` where it has none. */
  label: string | null;
  /** The cell the cursor is in; `null` where it is in none (on the caption's line, say). */
  cell: Cell | null;
  /** The cell at the far end of what is chosen; the cursor's own where nothing is chosen. */
  other: Cell | null;
  /** The cells chosen: the cursor's alone, or those of the rectangle between the two ends of what is chosen. */
  selected: Cell[];
  /** Which of the paper's figures it is, counted from 0 in the order they are written. */
  ordinal: number;
}

const FIGURE = /^[ \t]*#figure\(/gm;
const LABEL = /^[ \t]*<([A-Za-z0-9_][A-Za-z0-9_.:-]*)>/;

/** The cell a place of the text is in: the one it stands in, or else the next one on its line, or the line's last. */
export function cellAt(table: Table, text: string, position: number): Cell | null {
  const written = table.cells.filter((cell) => cell.from >= 0);
  const inside = written.find((cell) => position >= cell.begins && position <= cell.ends);
  if (inside !== undefined) return inside;
  const lineOf = (at: number) => text.lastIndexOf("\n", at - 1);
  const same = written.filter((cell) => lineOf(cell.begins) === lineOf(position));
  return same.find((cell) => cell.begins >= position) ?? same[same.length - 1] ?? null;
}

/** The cells of the rectangle between two cells: every cell that has a place in it. */
export function between(table: Table, a: Cell, b: Cell): Cell[] {
  const top = Math.min(a.row, b.row);
  const bottom = Math.max(a.row + a.rowspan, b.row + b.rowspan) - 1;
  const left = Math.min(a.column, b.column);
  const right = Math.max(a.column + a.colspan, b.column + b.colspan) - 1;
  return table.cells.filter(
    (cell) =>
      cell.row <= bottom &&
      cell.row + cell.rowspan - 1 >= top &&
      cell.column <= right &&
      cell.column + cell.colspan - 1 >= left,
  );
}

/**
 * The typed table the cursor is in: a figure that begins a line with `#figure(` and holds a
 * `table( … )`, the cursor anywhere from after its `#` to the end of the line its closing
 * bracket stands on. `null` where the cursor is in none, where what is chosen reaches out of
 * it, or where the table is written in a way that is not read.
 */
export function typedAt(text: string, from: number, to: number = from): Typed | null {
  let begin = -1;
  let ordinal = -1;
  for (const found of text.matchAll(FIGURE)) {
    const hash = found.index + found[0].length - "#figure(".length;
    if (hash >= from) break;
    begin = hash;
    ordinal += 1;
  }
  if (begin < 0) return null;
  const open = begin + "#figure".length;
  const close = codeClose(text, open + 1, "(");
  if (close < 0) return null;
  const newline = text.indexOf("\n", close);
  const lineEnd = newline < 0 ? text.length : newline;
  if (to > lineEnd) return null;
  const items = argumentsOf(text, open + 1, close);
  if (items === null) return null;
  const tables = items.filter((item) => text.startsWith("table(", item.from));
  const [item] = tables;
  if (item === undefined || tables.length !== 1) return null;
  const table = readTable(text, item.from);
  if (table === null || table.to !== item.to) return null;
  const cell = cellAt(table, text, from);
  const other = to > from ? cellAt(table, text, to) : cell;
  return {
    text,
    figure: { from: begin, to: close + 1, lineEnd },
    table,
    label: LABEL.exec(text.slice(close + 1, lineEnd))?.[1] ?? null,
    cell,
    other,
    selected:
      cell === null ? [] : other === null || other === cell ? [cell] : between(table, cell, other),
    ordinal,
  };
}

// ---------------------------------------------------------------------------------------
// The table changed
// ---------------------------------------------------------------------------------------

/** A table as a change leaves it, and where the cursor then goes. */
export interface Made {
  table: Table;
  /** The cell the cursor goes to, by the row and the column of its corner. */
  row: number;
  column: number;
  /** The cells that are new or changed, by their corners, for the page to mark. */
  touched: { row: number; column: number }[];
}

/** A change the bar offers: how it is made, or why it cannot be. */
export type Offer = { make: () => Made; why: null } | { make: null; why: string };

const no = (why: string): Offer => ({ make: null, why });
const yes = (make: () => Made): Offer => ({ make, why: null });

/** The reasons a change cannot be made, as the bar says them. */
export const WHY = {
  cursor: "Put the cursor in one of its cells first",
  few: "Select two or more cells first: click one in the page and shift-click another",
  out: "A merged cell reaches out of the cells selected: split it first",
  heading: "A heading is not merged with a cell under the headings",
  noRight: "There is no cell to its right",
  rightSpans: "The cell to its right spans other rows",
  noBelow: "There is no cell below it",
  belowSpans: "The cell below it spans other columns",
  whole: "The cell is not merged",
  rowsThere: "A merged cell spans the rows there: split it first",
  onlyRow: "It is the table's only row",
  thisRow: "A merged cell spans this row: split it first",
  columnsThere: "A merged cell spans the columns there: split it first",
  onlyColumn: "It is the table's only column",
  thisColumn: "A merged cell spans this column: split it first",
  label: "Across pages needs a label after the table's closing bracket, such as <tbl-1>",
} as const;

const blank = (row: number, column: number): Cell => ({
  body: "",
  colspan: 1,
  rowspan: 1,
  named: [],
  row,
  column,
  from: -1,
  to: -1,
  begins: -1,
  ends: -1,
});

const copy = (table: Table): Table => ({
  ...table,
  settings: table.settings.map((one) => ({ ...one })),
  headSettings: [...table.headSettings],
  cells: table.cells.map((cell) => ({ ...cell, named: [...cell.named] })),
  across: table.across.map((line) => ({ ...line })),
  upright: table.upright.map((line) => ({ ...line })),
});

const ordered = (table: Table): Table => {
  table.cells.sort((a, b) => a.row - b.row || a.column - b.column);
  return table;
};

/**
 * The texts of cells as one: each without the space round it, a space between two. A text
 * with a comment that runs to the end of its line, or one that ends with a backslash, is
 * kept as it is and followed by a line break, so that nothing of the next is taken into it.
 */
export function joined(bodies: readonly string[]): string {
  const parts = bodies.filter((body) => body.trim() !== "");
  if (!parts.some((part) => part.includes("//") || /\\\s*$/.test(part))) {
    return parts.map((part) => part.trim()).join(" ");
  }
  return parts
    .map((part, index) =>
      index + 1 < parts.length ? `${part.trim()}\n` : part.replace(/^\s+/, ""),
    )
    .join("");
}

/** The cell that has a place at a row and a column. */
const holder = (table: Table, row: number, column: number): Cell | undefined =>
  table.cells.find(
    (cell) =>
      row >= cell.row &&
      row < cell.row + cell.rowspan &&
      column >= cell.column &&
      column < cell.column + cell.colspan,
  );

/** The same cell of a copy. */
const twin = (table: Table, cell: Cell): Cell | undefined =>
  table.cells.find((one) => one.row === cell.row && one.column === cell.column);

/** Whether a merged cell reaches over the edge above a row, or the edge to the left of a column. */
const overRow = (table: Table, row: number) =>
  table.cells.some((cell) => cell.row < row && cell.row + cell.rowspan > row);
const overColumn = (table: Table, column: number) =>
  table.cells.some((cell) => cell.column < column && cell.column + cell.colspan > column);

/** A setting's value, and a setting given a value (after `after` where it is new, or first). */
const valueOf = (table: Table, name: string): string | undefined =>
  table.settings.find((one) => one.name === name)?.value;
function setValue(table: Table, name: string, value: string, after: string[] = []): void {
  const old = table.settings.find((one) => one.name === name);
  if (old !== undefined) {
    old.value = value;
    return;
  }
  let at = 0;
  table.settings.forEach((one, index) => {
    if (after.includes(one.name)) at = index + 1;
  });
  table.settings.splice(at, 0, { name, value });
}
const listText = (list: readonly string[]) => `(${list.join(", ")}${list.length === 1 ? "," : ""})`;

/** A line's stretch of tracks after a track is added at `at`, or taken away there. */
function stretchAdd(line: Line, at: number): void {
  if (line.start !== null && at <= line.start) line.start += 1;
  if (line.end !== null && at < line.end) line.end += 1;
}
/** `false` where nothing is left of the stretch. */
function stretchDelete(line: Line, at: number): boolean {
  if (line.start !== null && at < line.start) line.start -= 1;
  if (line.end !== null && at < line.end) line.end -= 1;
  return line.end === null || line.end > (line.start ?? 0);
}

/**
 * The lines of one direction after a track is added at `at` of `count`. A line on the edge
 * where the track goes stays where it is, with the track after it. The lines round the
 * table stay round it.
 */
function edgesAdd(lines: Line[], at: number, count: number): void {
  for (const line of lines) if (line.at > at || (line.at === at && at === count)) line.at += 1;
}
/**
 * The lines of one direction after the track `at` of `count` is taken away: its two edges
 * become one. At the table's side the line round the table is the one that stays.
 */
function edgesDelete(lines: Line[], at: number, count: number): Line[] {
  const gone = at === 0 ? 1 : at === count - 1 ? at : -1;
  const left = lines.filter((line) => line.at !== gone);
  for (const line of left) if (line.at > at) line.at -= 1;
  return left;
}

/** The settings that list the columns, after a column is added at `at` or taken away there. */
function columnsChanged(table: Table, at: number, add: boolean, before: number): void {
  const columns = valueOf(table, "columns");
  const list = columns === undefined ? null : listOf(columns);
  if (list !== null) {
    if (add) list.splice(at, 0, list[Math.max(0, at - 1)] ?? "auto");
    else list.splice(at, 1);
    setValue(table, "columns", listText(list));
  } else if (columns !== undefined && !/^[0-9]+$/.test(columns)) {
    // One width for the table's one column: the new column takes the same.
    setValue(table, "columns", listText([columns, columns]));
  } else setValue(table, "columns", String(table.columns));
  const align = listOf(valueOf(table, "align") ?? "");
  if (align !== null && align.length > 0) {
    // Typst goes round a short list again: written out in full, it can take the change.
    const given = align.length;
    while (align.length < before) align.push(align[align.length % given] ?? "left");
    if (add) {
      const like = at === 0 ? align[0] : at === 1 ? (align[1] ?? "right") : align[at - 1];
      align.splice(at, 0, like ?? "left");
    } else align.splice(at, 1);
    setValue(table, "align", listText(align));
  }
}

/** The setting that lists the rows' heights, after a row is added at `at` or taken away there. */
function rowsChanged(table: Table, at: number, add: boolean): void {
  const list = listOf(valueOf(table, "rows") ?? "");
  if (list === null || at >= list.length) return;
  if (add) list.splice(at, 0, "auto");
  else list.splice(at, 1);
  if (list.length === 0) table.settings = table.settings.filter((one) => one.name !== "rows");
  else setValue(table, "rows", listText(list));
}

/** Whether the table's own stroke lines every cell: it does unless the table says `stroke: none`. */
export const linedAll = (table: Table): boolean => valueOf(table, "stroke") !== "none";

/** Whether a line is drawn on the edge under `edge` rows, on any column: the last line written there says. */
export function drawnUnder(table: Table, edge: number): boolean {
  const drawn = new Array<boolean>(table.columns).fill(linedAll(table));
  for (const line of table.across) {
    if (line.at !== edge) continue;
    const end = Math.min(line.end ?? table.columns, table.columns);
    for (let column = line.start ?? 0; column < end; column += 1) {
      drawn[column] = line.stroke !== "none";
    }
  }
  return drawn.some(Boolean);
}

/** The four looks of a table's lines. */
export type Look = "three" | "all" | "frame" | "none";
export const LOOKS: readonly { look: Look; name: string }[] = [
  { look: "three", name: "Zeff's three lines" },
  { look: "all", name: "Every cell lined" },
  { look: "frame", name: "A frame" },
  { look: "none", name: "No lines" },
];

/** A table with the lines of a look, in place of the lines it had. */
export function looked(table: Table, look: Look): Table {
  const next = copy(table);
  const line = (at: number, stroke: string): Line => ({ at, stroke, start: null, end: null });
  // The line under the headings: under the rows of `table.header`, or under the first row.
  const under = next.heads > 0 ? next.heads : 1;
  setValue(next, "stroke", look === "all" ? "0.5pt" : "none", ["columns", "align"]);
  next.across = [];
  next.upright = [];
  if (look === "three" || look === "frame") {
    const outer = look === "three" ? "0.8pt" : "0.5pt";
    next.across.push(line(0, outer));
    if (under < next.rows) next.across.push(line(under, "0.5pt"));
    next.across.push(line(next.rows, outer));
  }
  if (look === "frame") next.upright.push(line(0, "0.5pt"), line(next.columns, "0.5pt"));
  return next;
}

const linesKey = (table: Table) =>
  JSON.stringify([
    valueOf(table, "stroke") ?? null,
    [...table.across].sort((a, b) => a.at - b.at),
    [...table.upright].sort((a, b) => a.at - b.at),
  ]);

/** The look a table's lines are exactly; `null` where they are of none of the four. */
export function lookOf(table: Table): Look | null {
  const now = linesKey(table);
  return LOOKS.find((one) => linesKey(looked(table, one.look)) === now)?.look ?? null;
}

/** Every change of the table itself that the bar offers. */
export interface Offers {
  selected: Offer;
  right: Offer;
  below: Offer;
  split: Offer;
  rowAbove: Offer;
  rowBelow: Offer;
  rowDelete: Offer;
  columnLeft: Offer;
  columnRight: Offer;
  columnDelete: Offer;
  /** The line under the cursor's row: drawn where it is hidden, hidden where it is drawn. */
  under: Offer;
  /** Whether that line is drawn now. */
  underDrawn: boolean;
  look: (look: Look) => Offer;
}

/**
 * The changes of a table, with the cursor in `cell` and what is chosen reaching to `other`
 * (the same cell, or none, where nothing is chosen).
 */
export function offers(table: Table, cell: Cell | null, other: Cell | null = cell): Offers {
  const heading = (one: Cell) => one.row < table.heads;
  const done = (next: Table, row: number, column: number, touched: Made["touched"] = []): Made => ({
    table: ordered(next),
    row,
    column,
    touched,
  });

  const mergeSelected = (): Offer => {
    if (cell === null || other === null || other === cell) return no(WHY.few);
    // The rectangle between the two cells, and every cell that has a place in it.
    const top = Math.min(cell.row, other.row);
    const bottom = Math.max(cell.row + cell.rowspan, other.row + other.rowspan);
    const left = Math.min(cell.column, other.column);
    const right = Math.max(cell.column + cell.colspan, other.column + other.colspan);
    const within = between(table, cell, other);
    const out = within.some(
      (one) =>
        one.row < top ||
        one.row + one.rowspan > bottom ||
        one.column < left ||
        one.column + one.colspan > right,
    );
    if (out) return no(WHY.out);
    if (new Set(within.map(heading)).size > 1) return no(WHY.heading);
    return yes(() => {
      const next = copy(table);
      const first = next.cells.find((one) => one.row === top && one.column === left);
      if (first === undefined) return done(next, top, left);
      first.body = joined(within.map((one) => one.body));
      first.colspan = right - left;
      first.rowspan = bottom - top;
      next.cells = next.cells.filter(
        (one) =>
          one === first ||
          one.row < top ||
          one.row >= bottom ||
          one.column < left ||
          one.column >= right,
      );
      return done(next, top, left, [{ row: top, column: left }]);
    });
  };

  /** The cursor's cell and a neighbour made one. */
  const mergeWith = (one: Cell, other: Cell, down: boolean): Offer =>
    yes(() => {
      const next = copy(table);
      const first = twin(next, one);
      const second = twin(next, other);
      if (first === undefined || second === undefined) return done(next, one.row, one.column);
      first.body = joined([first.body, second.body]);
      if (down) first.rowspan += second.rowspan;
      else first.colspan += second.colspan;
      next.cells = next.cells.filter((cell) => cell !== second);
      return done(next, one.row, one.column, [{ row: one.row, column: one.column }]);
    });

  const addRow = (at: number, head: boolean, row: number, column: number): Offer => {
    if (overRow(table, at)) return no(WHY.rowsThere);
    return yes(() => {
      const next = copy(table);
      for (const one of next.cells) if (one.row >= at) one.row += 1;
      const touched: Made["touched"] = [];
      for (let across = 0; across < next.columns; across += 1) {
        next.cells.push(blank(at, across));
        touched.push({ row: at, column: across });
      }
      edgesAdd(next.across, at, table.rows);
      for (const line of next.upright) stretchAdd(line, at);
      rowsChanged(next, at, true);
      next.rows += 1;
      if (head) next.heads += 1;
      return done(next, row >= at ? row + 1 : row, column, touched);
    });
  };

  const addColumn = (at: number, row: number, column: number): Offer => {
    if (overColumn(table, at)) return no(WHY.columnsThere);
    return yes(() => {
      const next = copy(table);
      for (const one of next.cells) if (one.column >= at) one.column += 1;
      const touched: Made["touched"] = [];
      for (let down = 0; down < next.rows; down += 1) {
        next.cells.push(blank(down, at));
        touched.push({ row: down, column: at });
      }
      edgesAdd(next.upright, at, table.columns);
      for (const line of next.across) stretchAdd(line, at);
      next.columns += 1;
      columnsChanged(next, at, true, table.columns);
      return done(next, row, column >= at ? column + 1 : column, touched);
    });
  };

  const none = no(WHY.cursor);
  if (cell === null) {
    return {
      selected: mergeSelected(),
      right: none,
      below: none,
      split: none,
      rowAbove: none,
      rowBelow: none,
      rowDelete: none,
      columnLeft: none,
      columnRight: none,
      columnDelete: none,
      under: none,
      underDrawn: false,
      look: (look) => yes(() => done(looked(table, look), -1, -1)),
    };
  }
  const { row, column } = cell;

  const right = ((): Offer => {
    const other = holder(table, row, column + cell.colspan);
    if (other === undefined) return no(WHY.noRight);
    if (other.row !== row || other.rowspan !== cell.rowspan) return no(WHY.rightSpans);
    return mergeWith(cell, other, false);
  })();

  const below = ((): Offer => {
    const other = holder(table, row + cell.rowspan, column);
    if (other === undefined) return no(WHY.noBelow);
    if (
      other.row !== row + cell.rowspan ||
      other.column !== column ||
      other.colspan !== cell.colspan
    ) {
      return no(WHY.belowSpans);
    }
    if (heading(other) !== heading(cell)) return no(WHY.heading);
    return mergeWith(cell, other, true);
  })();

  const split: Offer =
    cell.colspan * cell.rowspan === 1
      ? no(WHY.whole)
      : yes(() => {
          const next = copy(table);
          const one = twin(next, cell);
          const touched: Made["touched"] = [];
          for (let down = 0; down < cell.rowspan; down += 1) {
            for (let across = 0; across < cell.colspan; across += 1) {
              touched.push({ row: row + down, column: column + across });
              if (down + across > 0) next.cells.push(blank(row + down, column + across));
            }
          }
          if (one !== undefined) {
            one.colspan = 1;
            one.rowspan = 1;
          }
          return done(next, row, column, touched);
        });

  const rowDelete = ((): Offer => {
    if (table.rows < 2) return no(WHY.onlyRow);
    if (cell.rowspan > 1 || overRow(table, row) || overRow(table, row + 1)) return no(WHY.thisRow);
    return yes(() => {
      const next = copy(table);
      next.cells = next.cells.filter((one) => one.row !== row);
      for (const one of next.cells) if (one.row > row) one.row -= 1;
      next.across = edgesDelete(next.across, row, table.rows);
      next.upright = next.upright.filter((line) => stretchDelete(line, row));
      rowsChanged(next, row, false);
      next.rows -= 1;
      if (row < table.heads) next.heads -= 1;
      if (next.heads === 0) next.headSettings = [];
      const to = Math.min(row, next.rows - 1);
      const at = holder(next, to, column);
      return done(next, at?.row ?? to, at?.column ?? column);
    });
  })();

  const columnDelete = ((): Offer => {
    if (table.columns < 2) return no(WHY.onlyColumn);
    if (cell.colspan > 1 || overColumn(table, column) || overColumn(table, column + 1)) {
      return no(WHY.thisColumn);
    }
    return yes(() => {
      const next = copy(table);
      next.cells = next.cells.filter((one) => one.column !== column);
      for (const one of next.cells) if (one.column > column) one.column -= 1;
      next.upright = edgesDelete(next.upright, column, table.columns);
      next.across = next.across.filter((line) => stretchDelete(line, column));
      next.columns -= 1;
      columnsChanged(next, column, false, table.columns);
      const to = Math.min(column, next.columns - 1);
      const at = holder(next, row, to);
      return done(next, at?.row ?? row, at?.column ?? to);
    });
  })();

  const edge = row + cell.rowspan;
  const underDrawn = drawnUnder(table, edge);
  const under = yes(() => {
    const next = copy(table);
    const all = linedAll(table);
    next.across = next.across.filter((line) => line.at !== edge);
    // Drawn by the table's own stroke, it is hidden by a line of no stroke. Hidden, with no
    // stroke of the table's to draw it, it is drawn by a line of its own.
    if (underDrawn && all) next.across.push({ at: edge, stroke: "none", start: null, end: null });
    if (!underDrawn && !all)
      next.across.push({ at: edge, stroke: "0.5pt", start: null, end: null });
    return done(next, row, column);
  });

  return {
    selected: mergeSelected(),
    right,
    below,
    split,
    rowAbove: addRow(row, heading(cell), row, column),
    rowBelow: addRow(edge, edge < table.heads, row, column),
    rowDelete,
    columnLeft: addColumn(column, row, column),
    columnRight: addColumn(column + cell.colspan, row, column),
    columnDelete,
    under,
    underDrawn,
    look: (look) => yes(() => done(looked(table, look), row, column)),
  };
}

/** One of the changes offered of a table, picked from them all: the bar names a change so, and it is worked out when it is made. */
export type Pick = (all: Offers) => Offer;

/**
 * Where the cursor is in a typed table, as the table's bar says it: the table with the
 * number Typst gives it (none where Typst has not numbered it yet), then the cursor's cell
 * by its row under the headings and its column, a heading as one, or how many cells are
 * chosen. The table alone where the cursor is in none of its cells.
 */
export function whereWords(typed: Typed, number: number | null): string {
  const table = number === null ? "Table" : `Table ${number}`;
  const { cell, selected } = typed;
  if (selected.length > 1) return `${table} · ${selected.length} cells`;
  if (cell === null) return table;
  const heads = typed.table.heads;
  const column = `column ${cell.column + 1}`;
  if (cell.row >= heads) return `${table} · row ${cell.row - heads + 1}, ${column}`;
  return `${table} · ${heads === 1 ? "heading" : `heading ${cell.row + 1}`}, ${column}`;
}

/** Whether two tables are the same in every cell, line and setting, wherever they are written. */
export function sameTable(a: Table, b: Table): boolean {
  const key = (table: Table) =>
    JSON.stringify([
      table.columns,
      table.rows,
      table.heads,
      table.headSettings,
      table.settings,
      table.cells.map((cell) => [
        cell.row,
        cell.column,
        cell.colspan,
        cell.rowspan,
        cell.body,
        cell.named,
      ]),
      [...table.across].sort((p, q) => p.at - q.at),
      [...table.upright].sort((p, q) => p.at - q.at),
    ]);
  return key(a) === key(b);
}

/** The space a line begins with, up to `at` on it. */
function indentAt(text: string, at: number): string {
  const start = text.lastIndexOf("\n", at - 1) + 1;
  return /^[ \t]*/.exec(text.slice(start, at))?.[0] ?? "";
}

/**
 * The change that writes a table as `made` leaves it, in place of the table as it was, with
 * the cursor at the end of its cell's text (where the change names no cell, the cursor, now
 * at `from` to `to`, stays where it is). `null` where nothing would change, or where the
 * table written does not read back as the one meant.
 */
export function tableChange(typed: Typed, made: Made, from = 0, to = from): Change | null {
  const { text, table } = typed;
  const written = writeTable(made.table, indentAt(text, table.from));
  if (written === text.slice(table.from, table.to)) return null;
  const next = text.slice(0, table.from) + written + text.slice(table.to);
  const again = readTable(next, table.from);
  if (again === null || again.to !== table.from + written.length) return null;
  if (!sameTable(again, made.table)) return null;
  const cell = again.cells.find(
    (one) => one.row === made.row && one.column === made.column && one.to >= 0,
  );
  const edits = [{ from: table.from, to: table.to, insert: written }];
  return {
    edits,
    anchor: cell?.to ?? moved(from, edits, false),
    head: cell?.to ?? moved(to, edits, false),
    written: { from: table.from, to: table.from + written.length },
    numbered: null,
  };
}

// ---------------------------------------------------------------------------------------
// Across pages, and landscape
// ---------------------------------------------------------------------------------------

const escaped = (label: string) => label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The line that lets the table of a label run across pages, as it is written. */
export const acrossText = (label: string) => `#show <${label}>: set block(breakable: true)`;
const acrossLine = (label: string) =>
  new RegExp(
    `^[ \\t]*#show\\s+<${escaped(label)}>:\\s*set\\s+block\\(\\s*breakable:\\s*true\\s*\\)[ \\t]*$`,
    "gm",
  );
const TURNED = "#page(flipped: true)[";
const TURN_OPEN = /^[ \t]*#page\(\s*flipped:\s*true\s*\)\[[ \t]*$/;
const TURN_CLOSE = /^[ \t]*\][ \t]*$/;

/**
 * A place of the text after edits. What is written at the very place goes before it where
 * `pushed` says so, and after it otherwise.
 */
function moved(position: number, edits: readonly Edit[], pushed: boolean): number {
  let delta = 0;
  for (const edit of edits) {
    const length = edit.insert.length - (edit.to - edit.from);
    if (edit.to < position || (edit.to === position && (pushed || edit.from < edit.to))) {
      delta += length;
    } else if (edit.from < position) return edit.from + delta + edit.insert.length;
  }
  return position + delta;
}

/** A change of whole lines round the figure: the cursor stays where it is in the text, and the figure is the part marked. */
function linesChange(typed: Typed, edits: Edit[], from: number, to: number): Change {
  return {
    edits,
    anchor: moved(from, edits, false),
    head: moved(to, edits, false),
    written: {
      from: moved(typed.figure.from, edits, true),
      to: moved(typed.figure.lineEnd, edits, false),
    },
    numbered: null,
  };
}

/**
 * Where the line stands that lets the typed table run across pages: a line of its own, above
 * the table. `null` where the paper has none for its label, or the table has no label.
 */
export function acrossPagesAt(typed: Typed): { from: number; to: number } | null {
  if (typed.label === null) return null;
  let last: { from: number; to: number } | null = null;
  for (const found of typed.text.matchAll(acrossLine(typed.label))) {
    if (found.index >= typed.figure.from) break;
    last = { from: found.index, to: found.index + found[0].length };
  }
  return last;
}

/** Let the typed table run across pages, or keep it whole again. `null` where it has no label. */
export function acrossPagesChange(typed: Typed, from: number, to: number): Change | null {
  if (typed.label === null) return null;
  const { text, figure } = typed;
  const now = acrossPagesAt(typed);
  if (now !== null) {
    // The line goes, with the line break after it.
    const end = text.charAt(now.to) === "\n" ? now.to + 1 : now.to;
    return linesChange(typed, [{ from: now.from, to: end, insert: "" }], from, to);
  }
  const start = text.lastIndexOf("\n", figure.from - 1) + 1;
  const insert = `${text.slice(start, figure.from)}${acrossText(typed.label)}\n`;
  return linesChange(typed, [{ from: start, to: start, insert }], from, to);
}

/** The lines of a text, each with where it begins. */
function linesOf(text: string): { from: number; text: string }[] {
  const lines: { from: number; text: string }[] = [];
  let from = 0;
  for (const line of text.split("\n")) {
    lines.push({ from, text: line });
    from += line.length + 1;
  }
  return lines;
}

/**
 * The two lines that turn the typed table on a page of its own: `#page(flipped: true)[`
 * above it (above the line that lets it run across pages, where that stands over the table)
 * and `]` below. `null` where the table is not so turned.
 */
export function landscapeAt(
  typed: Typed,
): { open: { from: number; to: number }; close: { from: number; to: number } } | null {
  const { text, figure } = typed;
  const lines = linesOf(text);
  const first = lines.findIndex((line) => line.from + line.text.length >= figure.from);
  const last = lines.findIndex((line) => line.from + line.text.length >= figure.lineEnd);
  if (first < 0 || last < 0) return null;
  const across = typed.label === null ? null : acrossLine(typed.label);
  const blank = (line: string) => line.trim() === "";
  let above = first - 1;
  while (above >= 0) {
    const line = lines[above]?.text ?? "";
    if (!blank(line) && !(across !== null && line.search(across) === 0)) break;
    above -= 1;
  }
  let under = last + 1;
  while (under < lines.length && blank(lines[under]?.text ?? "")) under += 1;
  const open = lines[above];
  const close = lines[under];
  if (open === undefined || close === undefined) return null;
  if (!TURN_OPEN.test(open.text) || !TURN_CLOSE.test(close.text)) return null;
  return {
    open: { from: open.from, to: open.from + open.text.length },
    close: { from: close.from, to: close.from + close.text.length },
  };
}

/** Turn the typed table on a page of its own, or put it back among the text. */
export function landscapeChange(typed: Typed, from: number, to: number): Change {
  const { text, figure } = typed;
  const now = landscapeAt(typed);
  if (now !== null) {
    // The line above goes with its line break, and the line below with the one before it.
    return linesChange(
      typed,
      [
        { from: now.open.from, to: Math.min(now.open.to + 1, text.length), insert: "" },
        { from: Math.max(now.close.from - 1, 0), to: now.close.to, insert: "" },
      ],
      from,
      to,
    );
  }
  let start = text.lastIndexOf("\n", figure.from - 1) + 1;
  // Over the line that lets the table run across pages, where only space stands between the two.
  const across = acrossPagesAt(typed);
  if (across !== null && text.slice(across.to, start).trim() === "") start = across.from;
  return linesChange(
    typed,
    [
      { from: start, to: start, insert: `${TURNED}\n` },
      { from: figure.lineEnd, to: figure.lineEnd, insert: "\n]" },
    ],
    from,
    to,
  );
}
