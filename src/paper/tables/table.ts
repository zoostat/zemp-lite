// A table typed in the paper, read from its text and written again (release 0.4.1, step
// 17b; open decision #437, revamped, point 7). The table's bar changes a table by reading
// it, changing what it read and writing the whole of it back, each row on a line. So the
// reading is strict: a table is read only where every part of it is known and can be written
// again, each cell's text exactly as it was typed. Anything else (a cell given a place of its
// own, a footer, a comment between two cells, a name where a cell is expected) makes the
// table one this file cannot read: it gets no bar and is never written again.
//
// Where each cell falls is worked out by the rules of Typst 0.15.1 itself (its
// `layout/grid/resolve.rs`): a cell goes to the first free place after the one before it, a
// merged cell takes the places it spans, the headings take whole rows, and a line written
// without a place falls under the row of the cell before it. The tests set the same tables
// with Typst and compare.
import { argumentsOf, codeClose, nameEnd, textClose, type Span } from "./scan";

/** A cell of a table. */
export interface Cell {
  /** What stands between its square brackets, exactly as typed. */
  body: string;
  /** How many columns and how many rows it takes: 1 and 1 unless it is merged. */
  colspan: number;
  rowspan: number;
  /** Its other settings, each as typed (`align: center`), in their order. */
  named: string[];
  /** Where Typst sets it: the row and the column of its top left corner, from 0. */
  row: number;
  column: number;
  /**
   * Where its text stands in the paper: the letter after its opening bracket, and its closing
   * bracket. Both -1 for a place the table's text leaves out, which Typst fills with an
   * empty cell.
   */
  from: number;
  to: number;
  /** Where the whole of it is written, its `table.cell( … )` too; -1 as above. */
  begins: number;
  ends: number;
}

/** A line of a table, across (`table.hline`) or upright (`table.vline`). */
export interface Line {
  /** The edge it is drawn on: the count of rows above it, or of columns to its left. */
  at: number;
  /** Its stroke as typed (`0.5pt`, `none`); `null` where it names none and Typst draws its own. */
  stroke: string | null;
  /** The columns (or rows) it runs over, from `start` to before `end`; `null` for the first and the last. */
  start: number | null;
  end: number | null;
}

/** A setting of a table: `columns: 3`. */
export interface Setting {
  name: string;
  /** Its value, exactly as typed. */
  value: string;
}

/** A table as it is typed. */
export interface Table {
  /** Where it is written in the paper: from the `t` of `table(` to after its closing bracket. */
  from: number;
  to: number;
  /** Its settings, in their order. */
  settings: Setting[];
  columns: number;
  rows: number;
  /** How many of its rows are headings: those written in `table.header( … )`. */
  heads: number;
  /** The settings of `table.header( … )` itself, each as typed. */
  headSettings: string[];
  /** Its cells, in the order of their rows and, in a row, of their columns. */
  cells: Cell[];
  /** Its lines across and its upright lines, each in the order they are written. */
  across: Line[];
  upright: Line[];
}

// ---------------------------------------------------------------------------------------
// Where Typst sets each cell
// ---------------------------------------------------------------------------------------

/** One thing of a table in the order it is written: a cell, a line across, or the headings. */
export type Entry =
  | { kind: "cell"; colspan: number; rowspan: number }
  /** `at` is the place a line names (`y: 2`); `null` where it names none. */
  | { kind: "across"; at: number | null }
  | { kind: "head"; entries: Entry[] };

/** Where the cells and the lines of a table fall, each list in the order they are written. */
export interface Placed {
  cells: { row: number; column: number }[];
  across: number[];
  rows: number;
  /** The rows the headings take, from the first to before the last; both 0 where there are none. */
  headFrom: number;
  headTo: number;
  /** The places no cell takes, which Typst fills with empty cells, in the order of the rows. */
  empty: { row: number; column: number }[];
}

/**
 * Where Typst sets the cells and the lines of a table of `columns` columns, written in the
 * order of `entries`. `null` where Typst would refuse the table (a merged cell too wide for
 * the columns left, or over a place already taken) or where it has two lots of headings.
 */
export function place(columns: number, entries: readonly Entry[]): Placed | null {
  // Each place of the grid, row after row: 0 while free, 1 where a cell begins, 2 where a
  // merged cell reaches.
  const grid: number[] = [];
  const cells: { row: number; column: number }[] = [];
  const across: number[] = [];
  let headFrom = 0;
  let headTo = 0;
  let heads = 0;

  const rowOf = (index: number) => Math.floor(index / columns);
  const taken = (index: number) => (grid[index] ?? 0) !== 0;
  /** The first free place from `index` on, past the rows of the headings where `past` asks. */
  const free = (index: number, past: boolean): number => {
    let at = index;
    for (;;) {
      if (taken(at)) at += 1;
      else if (past && rowOf(at) >= headFrom && rowOf(at) < headTo) {
        at = (rowOf(at) + 1) * columns;
      } else return at;
    }
  };
  /** Whether the whole row that begins at `index` is within the grid and taken by merged cells from above. */
  const merged = (index: number): boolean => {
    if (index + columns > grid.length) return false;
    for (let at = index; at < index + columns; at += 1) if (grid[at] !== 2) return false;
    return true;
  };
  /** The edge a line with no place of its own falls on; the counter moves past rows wholly merged. */
  const edge = (counter: { at: number }): number => {
    if (counter.at % columns === 0) while (merged(counter.at)) counter.at += columns;
    return counter.at === 0 ? 0 : Math.floor((counter.at - 1) / columns) + 1;
  };
  /** Set a cell at the first free place from the counter on; the row after its last, or -1 where Typst refuses it. */
  const set = (
    counter: { at: number },
    colspan: number,
    rowspan: number,
    past: boolean,
  ): number => {
    const index = free(counter.at, past);
    counter.at = colspan === columns ? index + colspan * rowspan : index + colspan;
    const column = index % columns;
    const row = rowOf(index);
    if (colspan > columns - column) return -1;
    const length = (row + rowspan) * columns;
    while (grid.length < length) grid.push(0);
    for (let down = 0; down < rowspan; down += 1) {
      for (let right = 0; right < colspan; right += 1) {
        const at = index + down * columns + right;
        if (taken(at)) return -1;
        grid[at] = down === 0 && right === 0 ? 1 : 2;
      }
    }
    cells.push({ row, column });
    return row + rowspan;
  };

  const counter = { at: 0 };
  for (const entry of entries) {
    if (entry.kind === "across") across.push(entry.at ?? edge(counter));
    else if (entry.kind === "cell") {
      if (set(counter, entry.colspan, entry.rowspan, true) < 0) return null;
    } else {
      heads += 1;
      if (heads > 1) return null;
      // The headings begin on the first row with nothing in it, and take whole rows.
      let first = Math.ceil(counter.at / columns) * columns;
      const some = (index: number) => {
        if (index + columns > grid.length) return false;
        for (let at = index; at < index + columns; at += 1) if (taken(at)) return true;
        return false;
      };
      while (some(first)) first += columns;
      const own = { at: first };
      let to = -1;
      for (const one of entry.entries) {
        if (one.kind === "across") across.push(one.at ?? edge(own));
        else if (one.kind === "cell") {
          const end = set(own, one.colspan, one.rowspan, false);
          if (end < 0) return null;
          to = Math.max(to, end);
        } else return null;
      }
      // Headings with no cell in them are not read.
      if (to < 0) return null;
      headFrom = first / columns;
      headTo = to;
      // The headings take their rows whole, to the end of the last.
      while (grid.length < to * columns) grid.push(0);
      counter.at = to * columns;
    }
  }
  const empty: { row: number; column: number }[] = [];
  grid.forEach((what, index) => {
    if (what === 0) empty.push({ row: rowOf(index), column: index % columns });
  });
  return { cells, across, rows: grid.length / columns, headFrom, headTo, empty };
}

// ---------------------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------------------

const WHOLE = /^[0-9]+$/;
const SIZE = /^(auto|[0-9]+(\.[0-9]+)?(pt|mm|cm|in|em|fr|%))$/;

/** A named thing of a call, `name: value`; `null` where the text is not one. */
function namedOf(text: string, span: Span): Setting | null {
  const end = nameEnd(text, span.from);
  if (end === span.from) return null;
  let colon = end;
  while (colon < span.to && /\s/.test(text.charAt(colon))) colon += 1;
  if (text.charAt(colon) !== ":") return null;
  const value = text.slice(colon + 1, span.to).trim();
  return { name: text.slice(span.from, end), value };
}

/** The items of an array written between round brackets, each as typed; `null` where the value is not one. */
export function listOf(value: string): string[] | null {
  if (!value.startsWith("(") || codeClose(value, 1, "(") !== value.length - 1) return null;
  const items = argumentsOf(value, 1, value.length - 1);
  if (items === null) return null;
  const texts = items.map((item) => value.slice(item.from, item.to));
  // One thing between brackets with no comma after it is that thing, not a list of one.
  if (texts.length === 1 && !/,\s*\)$/.test(value)) return null;
  if (texts.some((one) => one.startsWith(".."))) return null;
  return texts;
}

/** How many columns the setting `columns` asks for; 0 where it is written in a way not read. */
function columnsOf(value: string | undefined): number {
  if (value === undefined) return 1;
  if (WHOLE.test(value)) return Number(value);
  const list = listOf(value);
  if (list !== null) return list.every((one) => SIZE.test(one)) ? list.length : 0;
  return SIZE.test(value) ? 1 : 0;
}

/** A cell written at `span`: `[ … ]`, or `table.cell( … )[ … ]`. `null` for anything else. */
function cellOf(text: string, span: Span): Cell | null {
  const cell = (
    from: number,
    to: number,
    colspan = 1,
    rowspan = 1,
    named: string[] = [],
  ): Cell => ({
    body: text.slice(from, to),
    colspan,
    rowspan,
    named,
    row: 0,
    column: 0,
    from,
    to,
    begins: span.from,
    ends: span.to,
  });
  /** The text between the square bracket at `open` and the one that closes it, where that is the item's last. */
  const block = (open: number, last: number): Cell | null =>
    text.charAt(open) === "[" && textClose(text, open + 1) === last - 1
      ? cell(open + 1, last - 1)
      : null;
  if (text.charAt(span.from) === "[") return block(span.from, span.to);
  if (!text.startsWith("table.cell", span.from)) return null;
  const after = span.from + "table.cell".length;
  if (text.charAt(after) === "[") return block(after, span.to);
  if (text.charAt(after) !== "(") return null;
  const close = codeClose(text, after + 1, "(");
  if (close < 0) return null;
  const items = argumentsOf(text, after + 1, close);
  if (items === null) return null;
  let colspan = 1;
  let rowspan = 1;
  const named: string[] = [];
  const names = new Set<string>();
  let body: Cell | null = null;
  for (const item of items) {
    const one = namedOf(text, item);
    if (one === null) {
      // The cell's text, written among its settings.
      if (body !== null) return null;
      body = block(item.from, item.to);
      if (body === null) return null;
      continue;
    }
    if (names.has(one.name) || one.value === "") return null;
    names.add(one.name);
    if (one.name === "colspan" || one.name === "rowspan") {
      if (!WHOLE.test(one.value) || Number(one.value) < 1) return null;
      if (one.name === "colspan") colspan = Number(one.value);
      else rowspan = Number(one.value);
      // A cell given a place of its own is not read.
    } else if (one.name === "x" || one.name === "y") return null;
    else named.push(`${one.name}: ${one.value}`);
  }
  if (close === span.to - 1) {
    if (body === null) return null;
  } else {
    // Its text after the settings, with no space between.
    if (body !== null) return null;
    body = block(close + 1, span.to);
    if (body === null) return null;
  }
  return cell(body.from, body.to, colspan, rowspan, named);
}

/** A line written at `span`, `table.hline( … )` or `table.vline( … )`; `null` where it is written in a way not read. */
function lineOf(text: string, span: Span, place: "x" | "y"): { line: Line; named: boolean } | null {
  const open = span.from + "table.hline".length;
  if (text.charAt(open) !== "(" || codeClose(text, open + 1, "(") !== span.to - 1) return null;
  const items = argumentsOf(text, open + 1, span.to - 1);
  if (items === null) return null;
  const line: Line = { at: 0, stroke: null, start: null, end: null };
  const names = new Set<string>();
  let named = false;
  for (const item of items) {
    const one = namedOf(text, item);
    if (one === null || names.has(one.name) || one.value === "") return null;
    names.add(one.name);
    if (one.name === place) {
      if (one.value === "auto") continue;
      if (!WHOLE.test(one.value)) return null;
      line.at = Number(one.value);
      named = true;
    } else if (one.name === "start") {
      if (!WHOLE.test(one.value)) return null;
      line.start = Number(one.value);
    } else if (one.name === "end") {
      if (one.value === "none") continue;
      if (!WHOLE.test(one.value)) return null;
      line.end = Number(one.value);
    } else if (one.name === "stroke") line.stroke = one.value;
    else return null;
  }
  // A line that ends where it starts, or before, is not read.
  if (line.end !== null && line.end <= (line.start ?? 0)) return null;
  return { line, named };
}

/**
 * The table written at `at` of a paper's text, where `table(` begins. `null` where it is
 * written in a way this file does not read, or in a way Typst refuses.
 */
export function readTable(text: string, at: number): Table | null {
  if (!text.startsWith("table(", at)) return null;
  const open = at + "table".length;
  const close = codeClose(text, open + 1, "(");
  if (close < 0) return null;
  const items = argumentsOf(text, open + 1, close);
  if (items === null) return null;

  const settings: Setting[] = [];
  const headSettings: string[] = [];
  const cells: Cell[] = [];
  const across: Line[] = [];
  const upright: Line[] = [];
  const entries: Entry[] = [];
  let headed = false;

  /** Read one cell or line into the lists; `false` where it is not read. */
  const take = (span: Span, into: Entry[]): boolean => {
    if (text.startsWith("table.hline", span.from)) {
      const read = lineOf(text, span, "y");
      if (read === null) return false;
      across.push(read.line);
      into.push({ kind: "across", at: read.named ? read.line.at : null });
      return true;
    }
    if (text.startsWith("table.vline", span.from)) {
      const read = lineOf(text, span, "x");
      // An upright line with no place of its own is not read.
      if (read === null || !read.named) return false;
      upright.push(read.line);
      return true;
    }
    const cell = cellOf(text, span);
    if (cell === null) return false;
    cells.push(cell);
    into.push({ kind: "cell", colspan: cell.colspan, rowspan: cell.rowspan });
    return true;
  };

  for (const item of items) {
    const setting = namedOf(text, item);
    if (setting !== null) {
      if (setting.value === "" || settings.some((one) => one.name === setting.name)) return null;
      settings.push(setting);
      continue;
    }
    if (text.startsWith("table.header", item.from)) {
      // One lot of headings, before every other cell.
      if (headed || cells.length > 0) return null;
      headed = true;
      const from = item.from + "table.header".length;
      if (text.charAt(from) !== "(" || codeClose(text, from + 1, "(") !== item.to - 1) return null;
      const inside = argumentsOf(text, from + 1, item.to - 1);
      if (inside === null) return null;
      const entry: Entry = { kind: "head", entries: [] };
      for (const one of inside) {
        const named = namedOf(text, one);
        if (named !== null) {
          if (named.value === "") return null;
          headSettings.push(`${named.name}: ${named.value}`);
        } else if (!take(one, entry.entries)) return null;
      }
      entries.push(entry);
      continue;
    }
    if (!take(item, entries)) return null;
  }

  const columns = columnsOf(settings.find((one) => one.name === "columns")?.value);
  if (columns < 1 || cells.length === 0) return null;
  const placed = place(columns, entries);
  if (placed === null || placed.headFrom !== 0) return null;
  cells.forEach((cell, index) => {
    const where = placed.cells[index];
    if (where === undefined) return;
    cell.row = where.row;
    cell.column = where.column;
  });
  // The lines across were read in the order they are written, which is the order of their edges here.
  across.forEach((line, index) => {
    line.at = placed.across[index] ?? line.at;
  });
  for (const where of placed.empty) {
    cells.push({
      body: "",
      colspan: 1,
      rowspan: 1,
      named: [],
      row: where.row,
      column: where.column,
      from: -1,
      to: -1,
      begins: -1,
      ends: -1,
    });
  }
  cells.sort((a, b) => a.row - b.row || a.column - b.column);
  const rows = placed.rows;
  // A line beyond the table's last edge, or over tracks it does not have: Typst refuses it.
  const within = (line: Line, edges: number, tracks: number) =>
    line.at <= edges && (line.start ?? 0) <= tracks && (line.end ?? 0) <= tracks;
  if (across.some((line) => !within(line, rows, columns))) return null;
  if (upright.some((line) => !within(line, columns, rows))) return null;
  // Heights given row by row, for more rows than the cells make: Typst adds the rows.
  const heights = listOf(settings.find((one) => one.name === "rows")?.value ?? "");
  if (heights !== null && heights.length > rows) return null;
  return {
    from: at,
    to: close + 1,
    settings,
    columns,
    rows,
    heads: placed.headTo,
    headSettings,
    cells,
    across,
    upright,
  };
}

// ---------------------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------------------

/** A cell as it is written: its text between square brackets, after its settings where it has any. */
export function cellText(cell: Cell): string {
  const named = [
    ...(cell.colspan > 1 ? [`colspan: ${cell.colspan}`] : []),
    ...(cell.rowspan > 1 ? [`rowspan: ${cell.rowspan}`] : []),
    ...cell.named,
  ];
  return `${named.length > 0 ? `table.cell(${named.join(", ")})` : ""}[${cell.body}]`;
}

/** A line as it is written; `place` is its edge where the text has to name it. */
function lineText(line: Line, kind: "hline" | "vline", place: number | null): string {
  const named = [
    ...(place === null ? [] : [`${kind === "hline" ? "y" : "x"}: ${place}`]),
    ...(line.start === null ? [] : [`start: ${line.start}`]),
    ...(line.end === null ? [] : [`end: ${line.end}`]),
    ...(line.stroke === null ? [] : [`stroke: ${line.stroke}`]),
  ];
  return `table.${kind}(${named.join(", ")})`;
}

/**
 * A table written again: its settings, its lines and its cells, each row on a line, the
 * headings in `table.header( … )`. `indent` is the space before the line `table(` stands on.
 * A line across is written under the row it follows, with no place named, wherever Typst
 * then sets it on its edge, and with its place named (`y: 2`) wherever Typst would not.
 */
export function writeTable(table: Table, indent: string): string {
  const inner = `${indent}  `;
  /** What is written, line by line: its text, how far in it stands, and the line across it writes. */
  const lines: { text: string; deep: number; across: Line | null }[] = [];
  const entries: Entry[] = [];
  const push = (text: string, deep = 0) => lines.push({ text, deep, across: null });
  const row = (index: number): Cell[] => table.cells.filter((cell) => cell.row === index);
  /** The lines across of an edge, each on a line of its own. */
  const edge = (at: number, deep: number, into: Entry[]) => {
    for (const line of table.across) {
      if (line.at !== at) continue;
      lines.push({ text: "", deep, across: line });
      into.push({ kind: "across", at: null });
    }
  };
  /** The cells of a row, on one line. */
  const cellsOf = (index: number, deep: number, into: Entry[]): string | null => {
    const cells = row(index);
    for (const cell of cells) {
      into.push({ kind: "cell", colspan: cell.colspan, rowspan: cell.rowspan });
    }
    if (cells.length === 0) return null;
    const text = cells.map(cellText).join(", ");
    if (deep >= 0) push(`${text},`, deep);
    return text;
  };

  for (const setting of table.settings) push(`${setting.name}: ${setting.value},`);
  edge(0, 0, entries);
  for (const line of table.upright) push(`${lineText(line, "vline", line.at)},`);
  if (table.heads > 0) {
    const head: Entry = { kind: "head", entries: [] };
    const inside = table.across.some((line) => line.at > 0 && line.at < table.heads);
    if (table.heads === 1 && table.headSettings.length === 0 && !inside) {
      push(`table.header(${cellsOf(0, -1, head.entries) ?? ""}),`);
    } else {
      push("table.header(");
      for (const setting of table.headSettings) push(`${setting},`, 1);
      for (let index = 0; index < table.heads; index += 1) {
        cellsOf(index, 1, head.entries);
        if (index + 1 < table.heads) edge(index + 1, 1, head.entries);
      }
      push("),");
    }
    entries.push(head);
    edge(table.heads, 0, entries);
  }
  for (let index = table.heads; index < table.rows; index += 1) {
    cellsOf(index, 0, entries);
    edge(index + 1, 0, entries);
  }
  // Each line across is written with no place of its own wherever Typst sets it on its edge.
  const placed = place(table.columns, entries);
  let next = 0;
  for (const line of lines) {
    if (line.across === null) continue;
    const falls = placed?.across[next] ?? -1;
    next += 1;
    line.text = `${lineText(line.across, "hline", falls === line.across.at ? null : line.across.at)},`;
  }
  const body = lines.map((line) => `${inner}${"  ".repeat(line.deep)}${line.text}`).join("\n");
  return `table(\n${body}\n${indent})`;
}
