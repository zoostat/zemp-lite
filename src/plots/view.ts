// A plot as the reader looks at it in the viewer (open decision #350, points 3, 4 and 6;
// release 0.5, step 16): within limits along its axes of numbers, and without the groups
// whose keys of the legend are switched off. All of it is view state (Zemp Specification,
// section 5): it is never written into the script, and it goes when a new run draws the
// plot. The engine lays the kept plot out again under the view, with nothing run and nothing
// computed again (`zeff_plot::view`); what is worked out here is what to ask it for, from
// where the pointer was pressed and let go.
import type { Frame, FrameKey, FramePanel, FrameScale, Scene } from "./scene";

/** A key of a legend, as the engine names it: a scale and the key's place on it, from 1. */
export interface KeyOf {
  scale: string;
  place: number;
}

/** What the reader has asked of a plot's view. */
export interface PlotView {
  /** The limits along `x` and along `y`, in the units of the axis, where the reader set them. */
  x: [number, number] | null;
  y: [number, number] | null;
  /** The keys switched off. */
  hidden: KeyOf[];
  /**
   * Of a diagram: the column and the row of each of its nodes on the grid of `g.plot(at:)`,
   * in the order of the graph, where the reader has moved one (step 17; `./graph`).
   */
  at?: [number, number][];
}

/** The plot as its script made it. */
export const PLAIN: PlotView = { x: null, y: null, hidden: [] };

export const isPlain = (view: PlotView) =>
  view.x === null && view.y === null && view.hidden.length === 0 && view.at === undefined;

/** Whether the view has limits: whether there is a whole figure to go back to. */
export const isZoomed = (view: PlotView) => view.x !== null || view.y !== null;

/** Whether the nodes of a diagram stand where the reader put them, and not where its script does. */
export const isMoved = (view: PlotView) => view.at !== undefined;

/**
 * The view as the worker reads it (`worker/src/seen.rs`). With limits along one axis alone
 * the other is fitted to the marks that stay in sight, as #350 has it. A plain view is `{}`,
 * for which the engine gives the figure of the plot as it is, byte for byte.
 */
export function viewText(view: PlotView): string {
  const parts: string[] = [];
  if (view.x !== null) parts.push(`"x":[${view.x[0]},${view.x[1]}]`);
  if (view.y !== null) parts.push(`"y":[${view.y[0]},${view.y[1]}]`);
  if ((view.x === null) !== (view.y === null)) parts.push(`"fit":true`);
  if (view.hidden.length > 0) {
    const keys = [...view.hidden]
      .sort((a, b) => a.scale.localeCompare(b.scale) || a.place - b.place)
      .map((key) => `{"scale":"${key.scale}","place":${key.place}}`);
    parts.push(`"hidden":[${keys.join(",")}]`);
  }
  if (view.at !== undefined) {
    parts.push(`"at":[${view.at.map(([column, row]) => `[${column},${row}]`).join(",")}]`);
  }
  return `{${parts.join(",")}}`;
}

/** Which ways a drag over a panel zooms: along its foot, up its side, both or neither. */
export interface Ways {
  across: boolean;
  up: boolean;
}

const numbers = (scale: FrameScale | null) => scale !== null && scale.kind !== "category";

/**
 * The ways a drag zooms a plot (#350, point 3): "along each axis of numbers (both for a cloud
 * of points, the one for bars, boxes, a histogram, lines and coefficients)". A plot with one
 * axis of numbers zooms along it. With two, a plot that draws points zooms along both, and
 * any other (a histogram, lines, a density) along `x`, which is drawn up the side where the
 * coordinates are flipped. A plot bent round a centre and a diagram have no such axis.
 */
export function waysOf(scene: Scene, frame: Frame): Ways {
  const panel = frame.panels[0];
  const none = { across: false, up: false };
  if (panel === undefined || scene.graph !== undefined) return none;
  if (frame.coord !== "cartesian" && frame.coord !== "flip") return none;
  const across = numbers(panel.across);
  const up = numbers(panel.up);
  if (!across || !up) return { across, up };
  const cloud = scene.panels.some((one) => one.layers.some((layer) => layer.mark === "points"));
  if (cloud) return { across: true, up: true };
  return frame.coord === "flip" ? { across: false, up: true } : { across: true, up: false };
}

/**
 * The value that stands at a share of the way along an axis: the layout's own rule
 * (`share` in `scene.ts`), turned round. On a square-root axis no place lies below 0.
 */
export function valueAt(scale: FrameScale, share: number): number {
  const [low, high] = scale.limits;
  if (scale.kind === "log") {
    return 10 ** (Math.log10(low) + share * (Math.log10(high) - Math.log10(low)));
  }
  if (scale.kind === "sqrt") {
    return Math.max(0, Math.sqrt(low) + share * (Math.sqrt(high) - Math.sqrt(low))) ** 2;
  }
  return low + share * (high - low);
}

/** A day and a second, in the microseconds an axis of dates counts in. */
const DAY = 86_400_000_000;
const SECOND = 1_000_000;

/**
 * Two limits written no finer than the screen shows them, so that a statement that holds
 * them is short: to a two-hundredth of their distance or finer on an axis of numbers, to
 * three digits on a log axis, and to the day on an axis of dates (to the second where the
 * limits are less than twenty days apart). Where that would bring the two together they are
 * left as they are.
 */
export function neat(kind: FrameScale["kind"], limits: [number, number]): [number, number] {
  const [low, high] = limits;
  let round: (value: number) => number;
  if (kind === "log") {
    round = (value) => Number(value.toPrecision(3));
  } else if (kind === "date") {
    const unit = high - low >= 20 * DAY ? DAY : SECOND;
    round = (value) => Math.round(value / unit) * unit;
  } else {
    const digits = Math.floor(Math.log10((high - low) / 200));
    // Rounded through the digits written, so that 0.1 + 0.2 is not kept as 0.30000000000000004.
    round = (value) =>
      digits >= 0
        ? Math.round(value / 10 ** digits) * 10 ** digits
        : Number(value.toFixed(Math.min(-digits, 100)));
  }
  const neater: [number, number] = [round(low), round(high)];
  if (kind === "sqrt") neater[0] = Math.max(0, neater[0]);
  const good = Number.isFinite(neater[0]) && Number.isFinite(neater[1]) && neater[0] < neater[1];
  return good ? neater : limits;
}

/** A place on the page, in points from its top left corner. */
export interface Place {
  left: number;
  top: number;
}

/** The shortest drag that zooms, in points: a press that moves less is a click. */
export const SHORTEST = 4;

const within = (share: number) => Math.min(1, Math.max(0, share));

/** The view with limits along the axis a panel draws across or up, the other axis kept. */
function limited(
  view: PlotView,
  frame: Frame,
  way: "across" | "up",
  limits: [number, number] | null,
): PlotView {
  // Flipped, `x` runs up the side of the panel and `y` along its foot.
  const axis = (way === "across") === (frame.coord !== "flip") ? "x" : "y";
  return { ...view, [axis]: limits };
}

/** The limits a panel shows between two shares of the way along one of its scales. */
function between(scale: FrameScale, from: number, to: number): [number, number] {
  return neat(scale.kind, [valueAt(scale, Math.min(from, to)), valueAt(scale, Math.max(from, to))]);
}

/**
 * The view after a drag over a panel, from where the pointer was pressed to where it was let
 * go: the limits are the values at the two places, along each way the plot zooms and the
 * drag is long enough in. An axis the drag does not set is left to the engine, which fits
 * it to the marks that stay in sight. `null` where the drag sets nothing.
 */
export function zoomed(
  view: PlotView,
  frame: Frame,
  panel: FramePanel,
  ways: Ways,
  from: Place,
  to: Place,
): PlotView | null {
  const a = [from, to].map((at) => within((at.left - panel.left) / panel.width));
  const u = [from, to].map((at) => within(1 - (at.top - panel.top) / panel.height));
  const across =
    ways.across &&
    panel.across !== null &&
    Math.abs((a[1] ?? 0) - (a[0] ?? 0)) * panel.width >= SHORTEST
      ? between(panel.across, a[0] ?? 0, a[1] ?? 0)
      : null;
  const up =
    ways.up && panel.up !== null && Math.abs((u[1] ?? 0) - (u[0] ?? 0)) * panel.height >= SHORTEST
      ? between(panel.up, u[0] ?? 0, u[1] ?? 0)
      : null;
  if (across === null && up === null) return null;
  return limited(limited(view, frame, "across", across), frame, "up", up);
}

/**
 * The view moved by a drag of `right` and `down` points, from the frame the drag began on:
 * what stood under the pointer stays under it. Along a way the plot does not zoom, the axis
 * is left to the engine to fit.
 */
export function panned(
  view: PlotView,
  frame: Frame,
  panel: FramePanel,
  ways: Ways,
  right: number,
  down: number,
): PlotView {
  const moved = (scale: FrameScale, by: number): [number, number] => {
    let shift = by;
    if (scale.kind === "sqrt") {
      // No place lies below 0: the view stops there.
      const [low, high] = scale.limits.map(Math.sqrt) as [number, number];
      shift = Math.max(by, -low / (high - low));
    }
    return neat(scale.kind, [valueAt(scale, shift), valueAt(scale, 1 + shift)]);
  };
  const across =
    ways.across && panel.across !== null ? moved(panel.across, -right / panel.width) : null;
  const up = ways.up && panel.up !== null ? moved(panel.up, down / panel.height) : null;
  return limited(limited(view, frame, "across", across), frame, "up", up);
}

/**
 * The view nearer or further, about the middle of the panel: `by` is the share of what is
 * shown that stays, 0.8 to come nearer and 1.25 to go further. For the keys.
 */
export function nearer(
  view: PlotView,
  frame: Frame,
  panel: FramePanel,
  ways: Ways,
  by: number,
): PlotView {
  const ends = (scale: FrameScale) => between(scale, (1 - by) / 2, (1 + by) / 2);
  const across = ways.across && panel.across !== null ? ends(panel.across) : null;
  const up = ways.up && panel.up !== null ? ends(panel.up) : null;
  return limited(limited(view, frame, "across", across), frame, "up", up);
}

/**
 * The view as its script made the axes: the whole figure, with the groups hidden as they are,
 * and the nodes of a diagram where its script puts them.
 */
export const whole = (view: PlotView): PlotView => ({ x: null, y: null, hidden: view.hidden });

/** The scales whose keys the engine switches off (`zeff_plot::view`). */
const KEYED = ["color", "fill", "shape", "linetype"];

/** A key of the page as the engine names it, or `null` where its legend has no groups to hide. */
export function keyOf(key: FrameKey): KeyOf | null {
  const scale = key.scales.find((one) => KEYED.includes(one));
  return scale === undefined ? null : { scale, place: key.place };
}

const same = (a: KeyOf, b: KeyOf) => a.scale === b.scale && a.place === b.place;

/** The keys of the legend a key stands in, as the engine names them. */
function legendOf(frame: Frame, key: FrameKey): KeyOf[] {
  const name = key.scales.join(" ");
  return frame.keys
    .filter((one) => one.scales.join(" ") === name)
    .map(keyOf)
    .filter((one): one is KeyOf => one !== null);
}

/** A key clicked: its group is hidden, and shown again. */
export function toggled(view: PlotView, key: FrameKey): PlotView {
  const mine = keyOf(key);
  if (mine === null) return view;
  const hidden = view.hidden.some((one) => same(one, mine))
    ? view.hidden.filter((one) => !same(one, mine))
    : [...view.hidden, mine];
  return { ...view, hidden };
}

/** A key double-clicked: its group is shown alone, and double-clicked again, all are. */
export function alone(view: PlotView, frame: Frame, key: FrameKey): PlotView {
  const mine = keyOf(key);
  if (mine === null) return view;
  const legend = legendOf(frame, key);
  const others = legend.filter((one) => !same(one, mine));
  const elsewhere = view.hidden.filter((one) => !legend.some((of) => same(of, one)));
  const isAlone =
    !view.hidden.some((one) => same(one, mine)) &&
    others.length > 0 &&
    others.every((one) => view.hidden.some((of) => same(of, one)));
  return { ...view, hidden: isAlone ? elsewhere : [...elsewhere, ...others] };
}

/**
 * The view that draws the group of a key alone, on the axes of the figure shown: what is
 * laid over the figure, faded, to bring the group forward while the pointer is on its key.
 * `null` for a key whose group is hidden, or whose legend has no groups.
 */
export function forward(view: PlotView, frame: Frame, key: FrameKey): PlotView | null {
  const mine = keyOf(key);
  if (mine === null || view.hidden.some((one) => same(one, mine))) return null;
  const others = legendOf(frame, key).filter(
    (one) => !same(one, mine) && !view.hidden.some((of) => same(of, one)),
  );
  if (others.length === 0) return null;
  // The limits are those the frame was laid out within, so that every mark stands where it
  // does in the figure below.
  return { x: frame.limits.x, y: frame.limits.y, hidden: [...view.hidden, ...others] };
}
