// A causal graph as the reader looks at it in the viewer (open decisions #350, point 8, and
// #193; release 0.5, step 17): what the scene says of the variable or the arrow under the
// pointer, the places of its variables where the reader has dragged one, and the statement
// that places them so. A dragged place is view state: it is never written into the script,
// and a saved file has the places the script gives. **Copy as Zeff** puts the statement on
// the clipboard, and the script changes only when the reader pastes it.
//
// Nothing of the graph is worked out here. A variable's part, what it causes and is caused
// by, and the paths between the exposure and the outcome are the engine's, read from the
// scene. The figure with a variable moved is the engine's too: the worker gives the kept
// plot the places of the view and the engine lays it out as it lays out a script that writes
// them in `at:` (`worker/src/graph.rs`).
import type { GraphPath, SceneGraph } from "./scene";

/** An outline on the page, in points from its top left corner. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a diagram stands on its page, as the worker says it (`worker/src/graph.rs`). */
export interface Stand {
  /** The outline of each node, in the order of the graph. */
  nodes: Box[];
  /** The line of each edge, in the order of the graph, as the path data of an SVG, in points. */
  edges: string[];
  /** The step of the grid of `at:` across and down, in points at the size drawn. */
  step: [number, number];
  /** The column and the row of each node on that grid. */
  at: [number, number][];
  /** Whether the script places the nodes itself, with `layout:` or `at:`. */
  placed: boolean;
}

/** The column and the row of each node of a graph, in its order. */
export type Places = [number, number][];

/** A place is written to the hundredth of a step: finer than the screen shows. */
const hundredth = (value: number) => Math.round(value * 100) / 100;

/**
 * Places counted from the node furthest left and the node furthest up, as `at:` counts them
 * ("counted from 0"), to the hundredth of a step. The figure is the same wherever the count
 * begins: the engine sets the diagram in the middle of its page.
 */
export function counted(places: Places): Places {
  const left = Math.min(...places.map((place) => place[0]));
  const top = Math.min(...places.map((place) => place[1]));
  return places.map(([column, row]) => [hundredth(column - left), hundredth(row - top)]);
}

/** The places a figure shows, as the view and the statement write them. */
export const placesOf = (stand: Stand): Places => counted(stand.at);

/** Whether two lists of places are the same. */
export const samePlaces = (a: Places, b: Places) =>
  a.length === b.length &&
  a.every((place, at) => place[0] === b[at]?.[0] && place[1] === b[at]?.[1]);

/** Half a step: where a dragged variable comes to rest, so that rows and columns line up. */
export const HALF = 0.5;

/**
 * Where a node let go at `value` comes to rest: on the nearest half step, or with `free`
 * where it was let go, to the hundredth of a step.
 */
export const rested = (value: number, free = false) =>
  free ? hundredth(value) : Math.round(value / HALF) * HALF;

/**
 * Where a node comes to rest along one way of the grid, moved `by` steps from `from`: on the
 * half step nearest to where it was let go. Moved less than a quarter of a step, which is
 * no move on the grid, it stays exactly where it was, so that a variable dragged across is
 * not set higher or lower by it. With `free` it rests where it was let go.
 */
export const restedBy = (from: number, by: number, free = false) =>
  free ? hundredth(from + by) : Math.abs(by) < HALF / 2 ? from : rested(from + by);

/**
 * The places with one node moved by `across` and `down` steps of the grid, or `null` where
 * another node stands on the place it would come to: the engine gives two nodes no one place.
 * Along each way the node comes to rest as `restedBy` says: on the nearest half step,
 * counted from where the places are counted from, or where it was if it was hardly moved
 * that way. `free` leaves it where it was let go, to the hundredth of a step.
 */
export function movedBy(
  places: Places,
  node: number,
  across: number,
  down: number,
  free = false,
): Places | null {
  const from = places[node];
  if (from === undefined) return null;
  const to: [number, number] = [restedBy(from[0], across, free), restedBy(from[1], down, free)];
  const next = counted(places.map((place, at) => (at === node ? to : place)));
  const mine = next[node];
  const taken = next.some(
    (place, at) => at !== node && place[0] === mine?.[0] && place[1] === mine[1],
  );
  return taken ? null : next;
}

/** A name as a script writes it: as it is where it is a plain one, in backticks otherwise. */
const written = (name: string) => (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : `\`${name}\``);

/** Whether every place is a whole column and a whole row, with one node to a place: a grid. */
export const onGrid = (places: Places) =>
  places.every(([column, row]) => Number.isInteger(column) && Number.isInteger(row)) &&
  new Set(places.map(([column, row]) => `${column} ${row}`)).size === places.length;

/**
 * The option of `g.plot()` that gives the nodes these places (Language Reference, section
 * 7.3): `layout:`, a grid of names with a row to a text and a dot for an empty place, where
 * the places fall on a grid, and `at:`, a column and a row to each name, where they do not.
 */
export function placing(places: Places, names: string[]): string {
  const at = counted(places);
  if (onGrid(at)) {
    const columns = Math.max(...at.map((place) => place[0])) + 1;
    const rows = Math.max(...at.map((place) => place[1])) + 1;
    const grid = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: columns }, (_, column) => {
        const node = at.findIndex((place) => place[0] === column && place[1] === row);
        return node < 0 ? "." : written(names[node] ?? "");
      }).join(" "),
    );
    return `layout: [${grid.map((row) => `"${row}"`).join(", ")}]`;
  }
  const each = at.map(
    ([column, row], node) => `${written(names[node] ?? "")}: [${column}, ${row}]`,
  );
  return `at: {${each.join(", ")}}`;
}

/**
 * The statement that makes a plot, in the text of the script that ran: the lines of the
 * plot's own statement, or, where that is a name alone, which prints a plot bound before
 * it, the lines of the statement that last bound the name.
 */
export function sourceOf(
  text: string,
  statements: { name: string | null; line: number; end: number }[],
  plot: { line: number; last: number },
): string {
  const lines = text.split("\n");
  const own = lines.slice(plot.line - 1, plot.last).join("\n");
  const name = /^[A-Za-z_][A-Za-z0-9_]*$/.test(own.trim()) ? own.trim() : null;
  const bound =
    name === null
      ? undefined
      : statements.filter((one) => one.name === name && one.line < plot.line).at(-1);
  return bound === undefined ? own : lines.slice(bound.line - 1, bound.end).join("\n");
}

/** Where a text in quotes, a name in backticks or a comment that begins at `from` ends. */
export function skipped(source: string, from: number): number {
  const first = source[from];
  if (first === '"') {
    let at = from + 1;
    while (at < source.length && source[at] !== '"' && source[at] !== "\n") {
      at += source[at] === "\\" ? 2 : 1;
    }
    return Math.min(at + 1, source.length);
  }
  if (first === "`") {
    const end = source.indexOf("`", from + 1);
    return end < 0 ? source.length : end + 1;
  }
  if (first === "/" && source[from + 1] === "/") {
    const end = source.indexOf("\n", from);
    return end < 0 ? source.length : end;
  }
  return from;
}

/** A call in a statement: its arguments as written, each with where it begins. */
export interface CallAt {
  parts: { text: string; from: number }[];
  /** Where its closing bracket stands. */
  close: number;
  /** Whether a comment stands among its arguments. */
  comment: boolean;
}

/**
 * The call whose opening bracket stands at `open`: its arguments, each between two commas
 * that no bracket holds. `null` where the bracket is never closed.
 */
export function callAt(source: string, open: number): CallAt | null {
  const parts: CallAt["parts"] = [];
  let depth = 0;
  let begun = open + 1;
  let comment = false;
  for (let at = open + 1; at < source.length;) {
    const past = skipped(source, at);
    if (past > at) {
      comment ||= source[at] === "/";
      at = past;
      continue;
    }
    const one = source[at] ?? "";
    if ("([{".includes(one)) depth += 1;
    else if (")]}".includes(one)) {
      if (depth === 0) {
        parts.push({ text: source.slice(begun, at), from: begun });
        return { parts, close: at, comment };
      }
      depth -= 1;
    } else if (one === "," && depth === 0) {
      parts.push({ text: source.slice(begun, at), from: begun });
      begun = at + 1;
    }
    at += 1;
  }
  return null;
}

/** The options of `g.plot()` that place its nodes, or that only the automatic layout reads. */
const PLACING = /^(layout|at|same_rank)\s*:/;

/**
 * A statement that draws a graph, with `option` (from `placing`) in the call of `plot` in
 * place of what placed its nodes before: `layout:` and `at:`, and `same_rank:`, which the
 * engine refuses beside either. `null` where the statement has no call of `plot` to write it
 * in (a plot made by a function of the script's own, say), or has a comment inside the call.
 */
export function statementWith(source: string, option: string): string | null {
  // The last call of `plot` of the statement, outside texts and comments.
  let open = -1;
  for (let at = 0; at < source.length;) {
    const past = skipped(source, at);
    if (past > at) {
      at = past;
      continue;
    }
    const call = /^\.\s*plot\s*\(/.exec(source.slice(at, at + 40));
    if (call !== null) {
      open = at + call[0].length - 1;
      at = open + 1;
      continue;
    }
    at += 1;
  }
  if (open < 0) return null;
  const call = callAt(source, open);
  if (call === null || call.comment) return null;
  const { parts, close } = call;
  const kept = parts
    .map((part) => part.text.trim())
    .filter((part) => part !== "" && !PLACING.test(part));
  return `${source.slice(0, open + 1)}${[...kept, option].join(", ")}${source.slice(close)}`;
}

/** A row of a card: what is said, and of what. */
export interface CardRow {
  name: string;
  value: string;
}

/** What the viewer shows of a variable or of an arrow under the pointer. */
export interface GraphCard {
  title: string;
  rows: CardRow[];
  /** Of an arrow: the paths that run along it, each with what it is. */
  paths: { text: string; state: string }[];
  /** A sentence or two under the rows. */
  note: string;
}

/** Names in a sentence: "a", "a and b", "a, b and c". */
function listed(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** A node's name as its figure writes it. */
const nameOf = (graph: SceneGraph, node: number) => graph.nodes[node]?.id ?? "";

/** The exposure and the outcome of a graph, by name, where both are marked. */
function question(graph: SceneGraph): { exposure: string; outcome: string } | null {
  if (graph.causal?.question !== true) return null;
  const exposure = graph.nodes.find((node) => node.role === "exposure")?.id;
  const outcome = graph.nodes.find((node) => node.role === "outcome")?.id;
  return exposure === undefined || outcome === undefined ? null : { exposure, outcome };
}

/** The parts the search for instruments has settled before it begins, or need not settle. */
const SETTLED = new Set([
  "exposure",
  "outcome",
  "mediator",
  "common_cause",
  "latent_common_cause",
  "instrument",
]);

/**
 * A variable's part in the question of the effect (`zeff_core::value::DiagramPart`), in
 * words, and what the part means for the effect of `exposure` on `outcome`.
 */
function partOf(
  part: string | null,
  given: string[],
  { exposure, outcome }: { exposure: string; outcome: string },
): { part: string; means: string } {
  switch (part) {
    case "exposure":
      return { part: "exposure", means: `The variable whose effect on ${outcome} is asked for.` };
    case "outcome":
      return { part: "outcome", means: `The variable the effect of ${exposure} is asked on.` };
    case "mediator":
      return {
        part: "mediator",
        means: `On a causal path from ${exposure} to ${outcome}. Adjusting for it takes away the part of the effect that runs through it.`,
      };
    case "common_cause":
      return {
        part: "common cause",
        means: `A cause of ${exposure} and of ${outcome}. A back-door path runs through it until it is adjusted for.`,
      };
    case "latent_common_cause":
      return {
        part: "latent common cause",
        means: `A cause of ${exposure} and of ${outcome} that is not measured, so it cannot be adjusted for.`,
      };
    case "instrument":
      return given.length === 0
        ? {
            part: "instrument",
            means: `Moves ${exposure} and reaches ${outcome} only through it.`,
          }
        : {
            part: `instrument, once ${listed(given)} ${given.length === 1 ? "is" : "are"} adjusted for`,
            means: `Moves ${exposure}, and reaches ${outcome} only through it once ${listed(given)} ${given.length === 1 ? "is" : "are"} adjusted for.`,
          };
    case "common_effect":
      return {
        part: "common effect",
        means: `An effect of ${exposure} and of ${outcome}. Adjusting for it opens a path between the two.`,
      };
    case "cause_of_exposure":
      return { part: "cause of the exposure", means: `A cause of ${exposure}.` };
    case "cause_of_outcome":
      return { part: "cause of the outcome", means: `A cause of ${outcome}.` };
    case "effect_of_outcome":
      return { part: "effect of the outcome", means: `An effect of ${outcome}.` };
    case "effect_of_exposure":
      return {
        part: "effect of the exposure",
        means: `An effect of ${exposure} that is on no causal path to ${outcome}.`,
      };
    default:
      return {
        part: "none",
        means: `Neither a cause nor an effect of ${exposure} or of ${outcome}.`,
      };
  }
}

/** What the card of a variable says: its part, and what it causes and is caused by. */
export function variableCard(graph: SceneGraph, node: number): GraphCard {
  const variable = graph.causal?.variables[node];
  const names = (nodes: number[] | undefined) =>
    nodes === undefined || nodes.length === 0
      ? "nothing in the graph"
      : nodes.map((one) => nameOf(graph, one)).join(", ");
  const rows: CardRow[] = [];
  const asked = question(graph);
  let note = "";
  if (asked !== null) {
    const part = variable?.part ?? null;
    const said = partOf(
      part,
      (variable?.given ?? []).map((one) => nameOf(graph, one)),
      asked,
    );
    rows.push({ name: "Part", value: said.part });
    note = said.means;
    if ((graph.causal?.unsettled ?? 0) > 0 && !SETTLED.has(part ?? "")) {
      note += " The search for instruments stopped at its limit, so it may be an instrument too.";
    }
  } else if (graph.nodes[node]?.kind === "latent") {
    note = "Not measured.";
  }
  rows.push({ name: "Caused by", value: names(variable?.caused_by) });
  rows.push({ name: "Causes", value: names(variable?.causes) });
  return { title: nameOf(graph, node), rows, paths: [], note };
}

/** What a path between the exposure and the outcome is, in words. */
export function pathState(path: GraphPath): string {
  const state = path.open ? "open" : "closed";
  if (path.kind === "causal") return path.open ? "causal, carries the effect" : "causal, closed";
  return path.kind === "back_door" ? `back-door, ${state}` : `not causal, ${state}`;
}

/** What the card of an arrow says: the paths from the exposure to the outcome that run along it. */
export function arrowCard(graph: SceneGraph, edge: number): GraphCard {
  const one = graph.edges[edge];
  const from = one === undefined ? "" : nameOf(graph, one.from.node);
  const to = one === undefined ? "" : nameOf(graph, one.to.node);
  const sign =
    one === undefined ? "→" : one.heads[0] && one.heads[1] ? "↔" : one.heads[1] ? "→" : "—";
  const title = `${from} ${sign} ${to}`;
  const asked = question(graph);
  if (asked === null) return { title, rows: [], paths: [], note: "" };
  const all = graph.causal?.paths ?? [];
  const along = (graph.causal?.along?.[edge] ?? []).flatMap((at) => all[at] ?? []);
  const paths = along.map((path) => ({ text: path.text, state: pathState(path) }));
  const more =
    graph.causal?.complete === false ? " The graph has more paths than the engine lists." : "";
  const note =
    paths.length === 0
      ? `On no path from ${asked.exposure} to ${asked.outcome}.${more}`
      : more.trim();
  return { title, rows: [], paths, note };
}

/** A card in one line, for a reader who hears the page. */
export function spoken(card: GraphCard): string {
  const rows = card.rows.map((row) => `${row.name} ${row.value}`);
  const paths = card.paths.map((path) => `${path.text}, ${path.state}`);
  return [card.title, ...rows, ...paths, card.note].filter((part) => part !== "").join(". ");
}
