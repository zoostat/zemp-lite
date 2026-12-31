// A figure saved as the reader looks at it (open decision #350, point 5; release 0.5, step
// 18): the statement that makes the file, which **Save** shows and runs. A zoom is
// `scale_x(limits:)` and `scale_y(limits:)` after the plot, and a hidden group a `where` on
// the frame the plot is drawn from.
//
// What is written is the worker's, from the plot the engine keeps (`worker/src/writes.rs`).
// Here is found where in the plot's own statement it goes. Nothing is guessed: where the
// place of a `where` cannot be found, or the engine's check refuses the statement with it,
// the groups are saved with the rest and the viewer says so.
import { withExport, type PlotStatement, type Seen } from "./figures";
import { callAt, skipped } from "./graph";
import { isPlain, viewText, type PlotView } from "./view";

/** What a view adds to a plot's statement, as the worker says it. */
export interface Writes {
  /** The calls to write after the plot. */
  calls: string[];
  /** The condition that keeps the rows of the plot's frame, or `null` where all stay. */
  rows: string | null;
  /** The same for each layer of the script with a frame of its own (`data:`). */
  own: (string | null)[];
  /** Whether every group is hidden. */
  none: boolean;
  /** Whether the types of the lines that stay are dealt afresh. */
  lines: boolean;
}

/** What **Save** knows of the figure shown. */
export interface Saving {
  /** `null` for the plot as its script makes it. */
  seen: Seen | null;
  /** Whether groups are hidden and their rows are left out of the file. */
  left: boolean;
  /** Whether groups are hidden that the file has all the same. */
  kept: boolean;
  /** Whether every group is hidden, so that there is nothing to save. */
  none: boolean;
  /** Whether the lines that stay have other types in the file. */
  lines: boolean;
}

/** A plot saved as its script makes it. */
export const AS_MADE: Saving = { seen: null, left: false, kept: false, none: false, lines: false };

/** A statement that binds a name, up to the expression it binds. */
const BINDS = /^\s*(?:let\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=(?!=)\s*/;
/** The expression of a statement: what it binds, where it binds a name. */
export const expressionOf = (source: string) => source.replace(BINDS, "").trim();

/** The functions that make a plot of a frame (Language Reference, section 7.6). */
const MAKES = /^(plot|histogram|density|boxplot|bar|scatter|line|qq_plot|heatmap)\s*\(/;

/** A place in a statement and what is written there. */
interface Written {
  at: number;
  text: string;
}

/** The texts written into a source, each at its place. */
function withAll(source: string, all: Written[]): string {
  return [...all]
    .sort((a, b) => b.at - a.at)
    .reduce((now, one) => now.slice(0, one.at) + one.text + now.slice(one.at), source);
}

/** Every call of a chain that no bracket holds: its name, where its dot stands and its bracket. */
function callsOf(source: string): { name: string; dot: number; open: number }[] {
  const found: { name: string; dot: number; open: number }[] = [];
  let depth = 0;
  for (let at = 0; at < source.length;) {
    const past = skipped(source, at);
    if (past > at) {
      at = past;
      continue;
    }
    const one = source[at] ?? "";
    if (depth === 0) {
      const call = /^\.\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(source.slice(at));
      if (call !== null) {
        const open = at + call[0].length - 1;
        found.push({ name: call[1] ?? "", dot: at, open });
        at = open;
        continue;
      }
    }
    if ("([{".includes(one)) depth += 1;
    else if (")]}".includes(one)) depth -= 1;
    at += 1;
  }
  return found;
}

/**
 * The expression of a plot with the rows of its hidden groups left out: `.where(rows)` on
 * the frame, before the call that makes the plot of it, and on the frame of each layer that
 * has its own. A plot that begins with a name bound to a plot before it (`base.lines()`) is
 * written out from the statement that bound the name, which `bound` gives with the line it
 * begins on. `null` where the frame is not found.
 */
export function withRows(
  source: string,
  line: number,
  writes: Pick<Writes, "rows" | "own">,
  bound: (name: string, before: number) => { source: string; line: number } | null,
): string | null {
  const whole = writtenOut(expressionOf(source), line, bound);
  if (whole === null) return null;
  const all: Written[] = [];
  const calls = callsOf(whole);
  const made = calls.findIndex((call) => MAKES.test(`${call.name}(`));
  const asFunction = MAKES.exec(whole);
  if (writes.rows !== null) {
    const where = `.where(${writes.rows})`;
    if (asFunction !== null) {
      // `plot(wages, x: educ)`: the frame is the first thing given.
      const call = callAt(whole, asFunction[0].length - 1);
      const frame = call?.parts[0];
      if (frame === undefined || /^\s*[A-Za-z_][A-Za-z0-9_]*\s*:/.test(frame.text)) return null;
      all.push({ at: frame.from + frame.text.trimEnd().length, text: where });
    } else {
      const call = calls[made];
      if (call === undefined) return null;
      // A chain written one call to a line stays so.
      const gap = /\s*$/.exec(whole.slice(0, call.dot))?.[0] ?? "";
      all.push({ at: call.dot, text: `${where}${gap}` });
    }
  }
  if (writes.own.some((one) => one !== null)) {
    const after = asFunction !== null ? calls : calls.slice(made + 1);
    const frames: number[] = [];
    for (const { open } of after) {
      const call = callAt(whole, open);
      if (call === null) return null;
      for (const part of call.parts) {
        if (!/^\s*data\s*:/.test(part.text)) continue;
        if (part.text.includes("//")) return null;
        frames.push(part.from + part.text.trimEnd().length);
      }
    }
    if (frames.length !== writes.own.length) return null;
    writes.own.forEach((rows, at) => {
      if (rows !== null) all.push({ at: frames[at] ?? 0, text: `.where(${rows})` });
    });
  }
  return withAll(whole, all);
}

/**
 * An expression whose chain begins with the frame its plot is made of: where it begins with
 * a name that holds a plot, the name written out, as often as it takes.
 */
function writtenOut(
  expression: string,
  line: number,
  bound: (name: string, before: number) => { source: string; line: number } | null,
  most = 8,
): string | null {
  if (MAKES.test(expression)) return expression;
  if (callsOf(expression).some((call) => MAKES.test(`${call.name}(`))) return expression;
  const name = /^[A-Za-z_][A-Za-z0-9_]*(?=\s*(\.|$))/.exec(expression)?.[0];
  const from = name === undefined || most === 0 ? null : bound(name, line);
  if (name === undefined || from === null) return null;
  const whole = writtenOut(expressionOf(from.source), from.line, bound, most - 1);
  if (whole === null) return null;
  // A comment at the end of the statement would swallow a call written after it.
  const rest = expression.slice(name.length);
  return `${whole}${rest !== "" && whole.includes("//") && !rest.startsWith("\n") ? "\n    " : ""}${rest}`;
}

/** The run a plot is of, as much of it as the statement is written from. */
export interface RunOf {
  text: string;
  info: { name: string | null; line: number; end: number }[];
}

/**
 * What **Save** saves of a plot under a view. The engine is asked, with nothing run: what the
 * view writes, and whether it accepts the statement with its rows left out. Where it does not
 * (a plot made from a model has no frame to leave rows out of), the groups are saved with
 * the rest, and the limits of the view are kept.
 */
export async function savingOf(
  plot: PlotStatement,
  run: RunOf,
  view: PlotView,
  engine: {
    writes(view: string): Promise<Writes | null>;
    accepts(text: string): Promise<boolean>;
  },
): Promise<Saving> {
  // The places of a graph's variables are the script's in every file (#121).
  const asked: PlotView = { x: view.x, y: view.y, hidden: view.hidden };
  if (isPlain(asked)) return AS_MADE;
  const writes = await engine.writes(viewText(asked));
  if (writes === null) return AS_MADE;
  if (writes.none) return { ...AS_MADE, none: true };
  const expression = expressionOf(plot.source);
  if (writes.rows === null && writes.own.every((one) => one === null)) {
    return { ...AS_MADE, seen: { expression, calls: writes.calls } };
  }
  const lines = run.text.split("\n");
  const kept = withRows(
    lines.slice(plot.line - 1, plot.last).join("\n"),
    plot.line,
    writes,
    (name, before) => {
      const from = run.info.filter((one) => one.name === name && one.line < before).at(-1);
      return from === undefined
        ? null
        : { source: lines.slice(from.line - 1, from.end).join("\n"), line: from.line };
    },
  );
  if (kept !== null) {
    const seen = { expression: kept, calls: writes.calls };
    if (await engine.accepts(withExport(run.text, plot, "svg", "one_column", null, seen).text)) {
      return { ...AS_MADE, seen, left: true, lines: writes.lines };
    }
  }
  const limits: PlotView = { ...asked, hidden: [] };
  const whole = isPlain(limits) ? null : await engine.writes(viewText(limits));
  return {
    ...AS_MADE,
    seen: whole === null ? null : { expression, calls: whole.calls },
    kept: true,
  };
}
