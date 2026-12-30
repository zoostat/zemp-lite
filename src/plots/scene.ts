// The engine's scene of a plot, and the frame of its layout, as the viewer reads them (open
// decision #350, points 1 and 2; release 0.5, step 15). A scene is the engine's own JSON
// (Engine and Project Specification, section 8.3, point 5): the scales with their breaks and
// labels, and every layer's marks in the units of the data, each with the row it is drawn
// from. A frame says where each panel stands on the page, in points from its top left
// corner, and the two scales its marks are placed by. With the two, the viewer finds the
// mark under the pointer and reads its values: no number it shows is worked out here.

/** A scale of a scene: an axis, or what colours, sizes, shapes or lines the marks. */
export interface SceneScale {
  id: string;
  kind: ScaleKind;
  title: string;
  limits: [number, number];
  breaks: number[];
  labels: string[];
}

export type ScaleKind = "linear" | "category" | "sqrt" | "log" | "date";

/** A number of each mark that the engine gives beyond its place: a count, a share, a p value. */
export interface SceneValues {
  name: string;
  title: string;
  values: (number | null)[];
}

/** What paints, sizes, shapes or lines a layer: one for all its marks, or each mark's place on a scale. */
type Scaled<One> = One | number[];

/** A layer of a panel: the marks, in the units of the data. */
export interface SceneLayer {
  mark: string;
  x: number[];
  y: number[];
  color: Scaled<string | null>;
  size: Scaled<number>;
  shape: Scaled<string>;
  /** The frame the layer draws, by the name the script binds it to, and each mark's row in it, from 1. */
  data: string | null;
  rows: number[];
  /** Of a line, or a mark filled under one: the line each mark belongs to, from 1. */
  line?: number[];
  linetype?: Scaled<string>;
  /** Of a filled mark, a bar, a box and an interval: the lower edge of each. */
  low?: number[];
  /** Of a bar, a tile and a box: how far each reaches along `x`, half to either side. */
  span?: number[];
  fill?: Scaled<string | null>;
  /** Of a box: its median, the two ends of its whiskers, and the values beyond with their boxes, from 0. */
  middle?: number[];
  whiskers?: [number, number][];
  beyond?: [number, number][];
  /** Of an interval: `given`, or `ci 0.95`. */
  interval?: string;
  label?: string[];
  /** How the engine computed the marks from several rows: `bins`, `count`, `boxplot`, `density`, `fit`. */
  computed?: string;
  values?: SceneValues[];
}

export interface ScenePanel {
  row: number;
  column: number;
  x: string | null;
  y: string | null;
  layers: SceneLayer[];
}

/** A node of a diagram, as the scene has it. */
export interface GraphNode {
  /** The name of the element: `node:tenure`. */
  name: string;
  /** The name the script gave it. */
  id: string;
  kind: string;
  shape: string;
  label: string[];
  role: string | null;
}

/** An edge of a diagram: the places of its two nodes in the graph's order, and its kind. */
export interface GraphEdge {
  name: string;
  from: { node: number };
  to: { node: number };
  kind: string;
  heads: [boolean, boolean];
}

/** A path between the exposure and the outcome of a causal graph. */
export interface GraphPath {
  nodes: number[];
  edges: number[];
  /** The path in words, with its arrows: `training ← ability → productivity`. */
  text: string;
  kind: "causal" | "back_door" | "other";
  /** Whether it is open with nothing held fixed but what the data are selected on. */
  open: boolean;
}

/** What a causal graph says of one of its variables. */
export interface GraphVariable {
  /** Its part in the question of the effect, where an exposure and an outcome are marked. */
  part?: string | null;
  /** The variables an instrument needs held fixed, by their places. */
  given?: number[];
  causes: number[];
  caused_by: number[];
}

/** A diagram of a scene (`zeff_plot::graph`): a causal graph, from Zeff 0.10.0. */
export interface SceneGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  causal?: {
    /** Whether the figure is drawn for the effect of an exposure on an outcome. */
    question: boolean;
    variables: GraphVariable[];
    /** How many variables the search for instruments did not settle within its limit. */
    unsettled?: number;
    paths?: GraphPath[];
    /** Whether `paths` are all the paths between the two. */
    complete?: boolean;
    /** For each edge, the paths that run along it, by their places in `paths`. */
    along?: number[][];
  } | null;
}

export interface Scene {
  scales: SceneScale[];
  guides: {
    axes: { scale: string; position: string }[];
    legends: { title: string; scales: string[]; marks: string[] }[];
  };
  panels: ScenePanel[];
  notes: string[];
  coord?: string;
  /** What is written over each panel of a plot parted into panels. */
  strips?: string[];
  /** A diagram, which is no plot of data. */
  graph?: SceneGraph;
}

/** A scale as a panel of the layout places its marks by it. */
export interface FrameScale {
  scale: string;
  kind: ScaleKind;
  limits: [number, number];
}

/** A panel's place on the page, in points from the top left corner, and its two scales. */
export interface FramePanel {
  panel: number;
  left: number;
  top: number;
  width: number;
  height: number;
  across: FrameScale | null;
  up: FrameScale | null;
}

/** A key of a legend on the page. */
export interface FrameKey {
  scales: string[];
  place: number;
  left: number;
  top: number;
  width: number;
  height: number;
  hidden: boolean;
}

/** The frame of a layout (`zeff_plot::figure::Seen::frame`). */
export interface Frame {
  coord: string;
  panels: FramePanel[];
  keys: FrameKey[];
  limits: { x: [number, number] | null; y: [number, number] | null };
}

/**
 * Where a value stands between the limits of an axis, as a share of the way from the lower to
 * the upper, as the engine's layout has it (`zeff_plot::scale::share`): in proportion to the
 * value, to its logarithm on a log axis, and to its square root on a square-root axis.
 */
export function share(scale: FrameScale, value: number): number {
  const [low, high] = scale.limits;
  if (scale.kind === "log") {
    return (Math.log10(value) - Math.log10(low)) / (Math.log10(high) - Math.log10(low));
  }
  if (scale.kind === "sqrt") {
    return (Math.sqrt(value) - Math.sqrt(low)) / (Math.sqrt(high) - Math.sqrt(low));
  }
  return (value - low) / (high - low);
}

/** Whether a frame is one the viewer finds marks in: flat coordinates, as they are or flipped. */
export const flat = (frame: Frame) => frame.coord === "cartesian" || frame.coord === "flip";

/**
 * The place on the page, in points, of a mark at `x` and `y` of a panel, or `null` where it
 * has none (a panel without one of its scales, a value with no place on its axis). Flipped,
 * `x` runs up the side of the panel and `y` along its foot.
 */
export function placeOf(
  frame: Frame,
  panel: FramePanel,
  x: number,
  y: number,
): { left: number; top: number } | null {
  if (panel.across === null || panel.up === null) return null;
  const flipped = frame.coord === "flip";
  const along = share(panel.across, flipped ? y : x);
  const upward = share(panel.up, flipped ? x : y);
  if (!Number.isFinite(along) || !Number.isFinite(upward)) return null;
  return {
    left: panel.left + along * panel.width,
    top: panel.top + (1 - upward) * panel.height,
  };
}

/**
 * A number as the engine prints a Float (Zeff 0.11.0): seven significant digits without the
 * zeros that end it, the whole part never cut short, and with an exponent below 0.0001 and
 * from 1e+15. Held to the engine's own print in `cards.node.test.ts`.
 */
export function shown(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "NA";
  if (!Number.isFinite(value)) return value > 0 ? "inf" : "-inf";
  if (value === 0) return "0";
  const trimmed = (digits: string) =>
    digits.includes(".") ? digits.replace(/0+$/, "").replace(/\.$/, "") : digits;
  const size = Math.abs(Number(value.toPrecision(7)));
  if (size < 1e-4 || size >= 1e15) {
    const [digits, power] = value.toExponential(6).split("e") as [string, string];
    const exponent = Number(power);
    return `${trimmed(digits)}e${exponent < 0 ? "-" : "+"}${String(Math.abs(exponent)).padStart(2, "0")}`;
  }
  // Seven digits or more before the point: the whole part, rounded to a whole number.
  if (size >= 1e6) return value.toFixed(0);
  return trimmed(value.toPrecision(7));
}

const two = (n: number) => String(n).padStart(2, "0");

/** A value of an axis of dates, microseconds since 1970, as the engine writes a date or a time. */
export function dateShown(micros: number): string {
  if (!Number.isFinite(micros)) return "NA";
  const at = new Date(Math.floor(micros / 1000));
  const day = `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}`;
  const midnight = at.getUTCHours() === 0 && at.getUTCMinutes() === 0 && at.getUTCSeconds() === 0;
  return midnight
    ? day
    : `${day} ${two(at.getUTCHours())}:${two(at.getUTCMinutes())}:${two(at.getUTCSeconds())}`;
}

/** A value on a scale, in words: a category by its label, a date as a date, a number as the engine prints one. */
export function onScale(scale: SceneScale | undefined, value: number | null | undefined): string {
  if (value === null || value === undefined) return "NA";
  if (scale?.kind === "category") {
    const at = scale.breaks.indexOf(value);
    return at >= 0 ? (scale.labels[at] ?? shown(value)) : shown(value);
  }
  if (scale?.kind === "date") return dateShown(value);
  return shown(value);
}
