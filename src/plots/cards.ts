// What the viewer says of the mark under the pointer (open decision #350, point 2; release
// 0.5, step 15): for each mark of a scene that answers the pointer, its place on the page and
// its card. A point's row and its values, a box's five numbers and rows, a bar's count and
// share, a bin's range and count, a term's estimate, standard error, interval and p value,
// and, where lines are drawn, every line's value at the place under the pointer.
//
// Every figure on a card is the scene's own: a member of a layer, or a member written as the
// engine prints a number. Nothing is summed, averaged or fitted here. The one figure with a
// sum in it is the edge of a bin or a bar, its `x` less and plus half its `span`, which is
// how the scene itself says how far the mark reaches (`docs/decisions.md`).
import {
  flat,
  onScale,
  placeOf,
  share,
  shown,
  type Frame,
  type FramePanel,
  type Scene,
  type SceneLayer,
  type ScenePanel,
  type SceneScale,
} from "./scene";

/** A card: what the mark is, and its values, a name and a value to a line. */
export interface Card {
  title: string;
  rows: [string, string][];
  /** What a click or Enter does, where it does anything. */
  hint: string;
}

/** The row of a frame a mark is drawn from, as Data opens it. */
export interface RowOf {
  frame: string;
  row: number;
}

/** A mark that answers the pointer: where it is on the page, in points, and what it says. */
export interface Hot {
  /** The panel, the layer and the mark's place in the layer: the mark's own name. */
  id: string;
  kind: "point" | "term" | "box" | "beyond" | "bar" | "bin" | "tile";
  /** The middle of the mark, which a ring or the guides are drawn at. */
  at: { left: number; top: number };
  /** A round mark's radius, or the rectangle of a mark with sides. */
  radius?: number;
  box?: { left: number; top: number; width: number; height: number };
  /** The mark's values along the two axes, as the guides write them at the axes; a point's alone. */
  along?: { across: string; up: string };
  panel: number;
  card: Card;
  row: RowOf | null;
}

/** The lines of a panel at one place along its width: a guide, a dot on each, and their card. */
export interface AtLines {
  left: number;
  dots: { left: number; top: number }[];
  panel: number;
  card: Card;
}

const OPEN_ROW = "Click, or press Enter, to open the row in Data";

/** A layer's value for a mark, where the layer has one for each mark. */
const each = (values: unknown, at: number): number | null =>
  Array.isArray(values) ? ((values[at] as number | null | undefined) ?? null) : null;

const scaleOf = (scene: Scene, id: string | null) =>
  id === null ? undefined : scene.scales.find((one) => one.id === id);

/** The scale of a panel along `x` or `y`. */
const axisOf = (scene: Scene, panel: ScenePanel, which: "x" | "y") => scaleOf(scene, panel[which]);

/** The name a card gives a scale: its title, or the letter of the axis where it has none. */
const named = (scale: SceneScale | undefined, otherwise: string) =>
  scale !== undefined && scale.title !== "" ? scale.title : otherwise;

/** The rows a mark's groups add: what colours, fills, sizes and shapes it, where a scale does. */
function groupsOf(scene: Scene, layer: SceneLayer, at: number): [string, string][] {
  const rows: [string, string][] = [];
  const said: string[] = [];
  for (const id of ["color", "fill", "size", "shape", "linetype"] as const) {
    const value = each(layer[id], at);
    const scale = scaleOf(scene, id);
    if (value === null || scale === undefined) continue;
    const name = named(scale, id);
    // One variable that both colours and fills is said once.
    if (said.includes(name)) continue;
    said.push(name);
    rows.push([name, onScale(scale, value)]);
  }
  return rows;
}

/** The numbers the engine gives a mark beyond its place, each under the engine's own words. */
function valuesOf(layer: SceneLayer, at: number): [string, string][] {
  return (layer.values ?? []).map((one) => [capital(one.title), shown(one.values[at])]);
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** The row a mark is drawn from, where its layer says the frame and the row. */
const rowOf = (layer: SceneLayer, at: number): RowOf | null => {
  const row = layer.rows[at];
  return layer.data !== null && row !== undefined && row > 0 ? { frame: layer.data, row } : null;
};

/** `ci 0.95` as a card names it: the level, as the scene writes it. */
function intervalName(interval: string | undefined): string {
  const level = /^ci (\S+)$/.exec(interval ?? "")?.[1];
  return level === undefined ? "Interval" : `Confidence interval (${level})`;
}

const range = (low: string, high: string) => `${low} to ${high}`;

/** The radius a ring is drawn at round a point, in points: a little more than the mark's own. */
function radiusOf(scene: Scene, layer: SceneLayer, at: number): number {
  const scaled = each(layer.size, at);
  const size = scaleOf(scene, "size");
  let across = typeof layer.size === "number" ? layer.size : 4.5;
  if (scaled !== null && size !== undefined) {
    const range = (size as SceneScale & { range?: unknown }).range;
    if (Array.isArray(range) && range.length === 2) {
      const [least, largest] = range as [number, number];
      const along = share({ scale: "size", kind: size.kind, limits: size.limits }, scaled);
      if (Number.isFinite(along)) across = least + along * (largest - least);
    }
  }
  return Math.max(across / 2, 2) + 3;
}

/** An interval a layer of error bars draws for the row a mark is drawn from, where there is one. */
function intervalOf(panel: ScenePanel, layer: SceneLayer, at: number): [string, string] | null {
  const row = layer.rows[at];
  if (row === undefined || layer.data === null) return null;
  for (const bars of panel.layers) {
    if (bars.mark !== "errorbars" || bars.data !== layer.data) continue;
    const found = bars.rows.indexOf(row);
    if (found < 0 || bars.low === undefined) continue;
    return [intervalName(bars.interval), range(shown(bars.low[found]), shown(bars.y[found]))];
  }
  return null;
}

/**
 * The marks of a scene that answer the pointer, each with its place on the page and its card.
 * `jitter` says, for each layer the script wrote, whether it spreads its marks at random: the
 * place of such a mark is not its row's value, so its card gives the row and not the place.
 * Where the layers of the scene are not those of the script one for one, no layer's place is
 * taken for a value.
 */
export function hotOf(scene: Scene, frame: Frame, jitter: boolean[] | null): Hot[] {
  if (!flat(frame) || scene.graph !== undefined) return [];
  const flipped = frame.coord === "flip";
  const hots: Hot[] = [];
  for (const stand of frame.panels) {
    const panel = scene.panels[stand.panel];
    if (panel === undefined) continue;
    const x = axisOf(scene, panel, "x");
    const y = axisOf(scene, panel, "y");
    const strip = scene.strips?.[stand.panel];
    const known = jitter !== null && jitter.length === panel.layers.length;
    // A plot of estimates: its points have a standard error and a p value.
    panel.layers.forEach((layer, index) => {
      const id = (at: number, part = "") => `${stand.panel}/${index}/${at}${part}`;
      const spread = !known || jitter[index] === true;
      const place = (px: number, py: number) => placeOf(frame, stand, px, py);
      /** The rectangle from two corners in the units of the data. */
      const rectangle = (x0: number, y0: number, x1: number, y1: number) => {
        const a = place(x0, y0);
        const b = place(x1, y1);
        if (a === null || b === null) return null;
        return {
          left: Math.min(a.left, b.left),
          top: Math.min(a.top, b.top),
          width: Math.abs(a.left - b.left),
          height: Math.abs(a.top - b.top),
        };
      };
      const headed = (title: string) => (strip ? `${title} (${strip})` : title);
      if (layer.mark === "points") {
        const term = (layer.values ?? []).some((one) => one.name === "se");
        layer.x.forEach((px, at) => {
          const py = layer.y[at];
          if (py === undefined) return;
          const stood = place(px, py);
          if (stood === null) return;
          const row = rowOf(layer, at);
          // A plot may have a hundred thousand points: a point's card is made when it is
          // asked for, and not for every point as the scene is read.
          const cardOf = (): Card => {
            const rows: [string, string][] = [];
            if (term) {
              // A term of a fit: its estimate, standard error, interval and p value.
              rows.push([capital(named(y, "estimate")), shown(py)]);
              const [error, ...others] = valuesOf(layer, at);
              if (error !== undefined) rows.push(error);
              const interval = intervalOf(panel, layer, at);
              if (interval !== null) rows.push(interval);
              rows.push(...others);
              return { title: headed(onScale(x, px)), rows, hint: "" };
            }
            if (!spread) {
              rows.push([named(x, "x"), onScale(x, px)], [named(y, "y"), onScale(y, py)]);
            }
            const interval = intervalOf(panel, layer, at);
            if (interval !== null) rows.push(interval);
            rows.push(...groupsOf(scene, layer, at), ...valuesOf(layer, at));
            if (spread) rows.push(["Place", "spread at random by the script"]);
            return {
              title: headed(row === null ? "Point" : `Row ${row.row} of ${row.frame}`),
              rows,
              hint: row !== null ? OPEN_ROW : "",
            };
          };
          const hot: Hot = {
            id: id(at),
            kind: term ? "term" : "point",
            at: stood,
            radius: radiusOf(scene, layer, at),
            panel: stand.panel,
            get card() {
              return cardOf();
            },
            row: term ? null : row,
          };
          if (!term && !spread) {
            Object.defineProperty(hot, "along", {
              enumerable: true,
              get: () =>
                flipped
                  ? { across: onScale(y, py), up: onScale(x, px) }
                  : { across: onScale(x, px), up: onScale(y, py) },
            });
          }
          hots.push(hot);
        });
      } else if (layer.mark === "boxplot" && layer.low && layer.middle && layer.whiskers) {
        const { low, middle, whiskers } = layer;
        layer.x.forEach((px, at) => {
          const half = (layer.span?.[at] ?? 0) / 2;
          const ends = whiskers[at];
          const median = middle[at];
          if (ends === undefined || median === undefined) return;
          const box = rectangle(px - half, ends[0], px + half, ends[1]);
          const stood = place(px, median);
          if (box === null || stood === null) return;
          hots.push({
            id: id(at),
            kind: "box",
            at: stood,
            box,
            panel: stand.panel,
            card: {
              title: headed(onScale(x, px)),
              rows: [
                ["Upper whisker", shown(ends[1])],
                ["Upper quartile", shown(layer.y[at])],
                ["Median", shown(median)],
                ["Lower quartile", shown(low[at])],
                ["Lower whisker", shown(ends[0])],
                ...valuesOf(layer, at).map(([name, value]): [string, string] => [
                  name === "Count" ? "Rows" : name,
                  value,
                ]),
                ...groupsOf(scene, layer, at),
              ],
              hint: "",
            },
            row: null,
          });
        });
        // The values beyond the whiskers, each with the box it belongs to.
        (layer.beyond ?? []).forEach(([of, value], at) => {
          const px = layer.x[of];
          if (px === undefined) return;
          const stood = place(px, value);
          if (stood === null) return;
          hots.push({
            id: id(at, "b"),
            kind: "beyond",
            at: stood,
            radius: 5,
            panel: stand.panel,
            card: {
              title: headed("Beyond the whiskers"),
              rows: [
                [named(x, "x"), onScale(x, px)],
                [named(y, "y"), shown(value)],
              ],
              hint: "",
            },
            row: null,
          });
        });
      } else if (layer.mark === "bars" || layer.mark === "tile") {
        layer.x.forEach((px, at) => {
          const half = (layer.span?.[at] ?? 0) / 2;
          const top = layer.y[at];
          if (top === undefined) return;
          const foot = layer.low?.[at] ?? 0;
          const box = rectangle(px - half, foot, px + half, top);
          if (box === null) return;
          const row = rowOf(layer, at);
          const binned = layer.computed === "bins";
          const counted = layer.computed === "count";
          const tile = layer.mark === "tile";
          const rows: [string, string][] = [];
          let title: string;
          if (binned) {
            title = headed("Bin");
            rows.push([named(x, "x"), range(shown(px - half), shown(px + half))]);
            rows.push(...valuesOf(layer, at));
          } else if (tile) {
            // A tile stands at its `x` and between its two edges along `y`: on an axis of
            // categories, at the category in the middle of them.
            title = headed("Tile");
            rows.push([named(x, "x"), onScale(x, px)]);
            rows.push([named(y, "y"), tileAlong(y, foot, top)]);
          } else {
            title = headed(onScale(x, px));
            if (counted) rows.push(...valuesOf(layer, at));
            else if (foot === 0) rows.push([named(y, "y"), shown(top)]);
            else rows.push([named(y, "y"), range(shown(foot), shown(top))]);
          }
          rows.push(...groupsOf(scene, layer, at));
          if (!binned && !counted) rows.push(...valuesOf(layer, at));
          hots.push({
            id: id(at),
            kind: binned ? "bin" : tile ? "tile" : "bar",
            at: { left: box.left + box.width / 2, top: box.top + box.height / 2 },
            box,
            panel: stand.panel,
            card: { title, rows, hint: row !== null ? OPEN_ROW : "" },
            row,
          });
        });
      }
    });
  }
  // Under a view with limits a mark may lie outside its panel, where the figure does not
  // draw it: such a mark answers no pointer and no key, and a bar or a box cut by the edge of
  // the panel answers where it is drawn.
  return hots.filter((hot) => {
    const stand = standOf(frame, hot.panel);
    return stand === undefined || inSight(hot, stand);
  });
}

/** Whether a mark is drawn in its panel: what of a bar or a box is outside is cut away. */
function inSight(hot: Hot, stand: FramePanel): boolean {
  const slack = 0.01;
  const right = stand.left + stand.width;
  const foot = stand.top + stand.height;
  if (hot.box === undefined) {
    return (
      hot.at.left >= stand.left - slack &&
      hot.at.left <= right + slack &&
      hot.at.top >= stand.top - slack &&
      hot.at.top <= foot + slack
    );
  }
  const left = Math.max(hot.box.left, stand.left);
  const top = Math.max(hot.box.top, stand.top);
  const width = Math.min(hot.box.left + hot.box.width, right) - left;
  const height = Math.min(hot.box.top + hot.box.height, foot) - top;
  if (width < -slack || height < -slack) return false;
  if (width !== hot.box.width || height !== hot.box.height) {
    hot.box = { left, top, width: Math.max(width, 0), height: Math.max(height, 0) };
    hot.at = {
      left: Math.min(Math.max(hot.at.left, left), left + Math.max(width, 0)),
      top: Math.min(Math.max(hot.at.top, top), top + Math.max(height, 0)),
    };
  }
  return true;
}

/** Where a tile stands along `y`: the category in the middle of its two edges, or its two edges. */
function tileAlong(y: SceneScale | undefined, foot: number, top: number): string {
  if (y?.kind === "category") {
    const middle = y.breaks.find((one) => one > Math.min(foot, top) && one < Math.max(foot, top));
    if (middle !== undefined) return onScale(y, middle);
  }
  return range(onScale(y, foot), onScale(y, top));
}

/**
 * The mark under a place on the page, in points: the nearest round mark within its ring, or
 * else the smallest mark with sides that the place is inside. `null` where there is none.
 */
export function under(hots: Hot[], left: number, top: number): Hot | null {
  let best: Hot | null = null;
  let nearest = Infinity;
  for (const hot of hots) {
    if (hot.radius === undefined) continue;
    const away = Math.hypot(hot.at.left - left, hot.at.top - top);
    if (away <= hot.radius + 2 && away < nearest) {
      best = hot;
      nearest = away;
    }
  }
  if (best !== null) return best;
  let least = Infinity;
  for (const hot of hots) {
    const box = hot.box;
    if (box === undefined) continue;
    // A mark too thin to point at is given two points of room to either side.
    const inside =
      left >= box.left - 2 &&
      left <= box.left + box.width + 2 &&
      top >= box.top - 2 &&
      top <= box.top + box.height + 2;
    const area = box.width * box.height;
    if (inside && area < least) {
      best = hot;
      least = area;
    }
  }
  return best;
}

/** The marks that join their places into lines, or fill under one: what a line's card reads. */
const JOINED = ["lines", "step", "area", "ribbon"];

/** The name of a line: the group that colours or types it, or what its layer draws. */
function lineName(scene: Scene, panel: ScenePanel, layer: SceneLayer, at: number): string {
  const groups = groupsOf(scene, layer, at).map(([, value]) => value);
  const what =
    layer.mark === "ribbon"
      ? intervalName(layer.interval)
      : layer.computed === "fit"
        ? "Fitted line"
        : layer.computed === "density"
          ? "Density"
          : named(axisOf(scene, panel, "y"), "y");
  return groups.length === 0 ? what : `${what}, ${groups.join(", ")}`;
}

/**
 * Every line's value at the place under the pointer (open decision #350, point 2): the
 * vertex of the panel's lines nearest the pointer along the width fixes the place, and each
 * line gives its value at its own vertex there. A line with no vertex at that place is left
 * out: nothing is read between two vertices. `null` where the panel draws no line, or the
 * place is outside it.
 */
export function atLines(scene: Scene, frame: Frame, left: number, top: number): AtLines | null {
  if (!flat(frame) || frame.coord === "flip" || scene.graph !== undefined) return null;
  const stand = frame.panels.find(
    (one) =>
      left >= one.left &&
      left <= one.left + one.width &&
      top >= one.top &&
      top <= one.top + one.height,
  );
  if (stand === undefined || stand.across === null) return null;
  const scale = stand.across;
  const panel = scene.panels[stand.panel];
  if (panel === undefined) return null;
  const joined = panel.layers.filter((layer) => JOINED.includes(layer.mark));
  if (joined.length === 0) return null;
  const across = (value: number) => stand.left + share(scale, value) * stand.width;
  // The vertex nearest the pointer along the width, among every line.
  let chosen: number | null = null;
  let nearest = Infinity;
  for (const layer of joined) {
    for (const value of layer.x) {
      const stood = across(value);
      // A vertex that a view's limits put outside the panel is not drawn.
      if (stood < stand.left - 0.01 || stood > stand.left + stand.width + 0.01) continue;
      const away = Math.abs(stood - left);
      if (away < nearest) {
        nearest = away;
        chosen = value;
      }
    }
  }
  if (chosen === null) return null;
  const x = axisOf(scene, panel, "x");
  const rows: [string, string][] = [];
  const dots: { left: number; top: number }[] = [];
  for (const layer of joined) {
    const seen: number[] = [];
    layer.x.forEach((value, at) => {
      if (value !== chosen) return;
      const line = layer.line?.[at] ?? 1;
      if (seen.includes(line)) return;
      seen.push(line);
      const name = lineName(scene, panel, layer, at);
      if (layer.mark === "ribbon" && layer.low !== undefined) {
        rows.push([name, range(shown(layer.low[at]), shown(layer.y[at]))]);
        return;
      }
      const height = layer.y[at];
      rows.push([name, shown(height)]);
      const stood = height === undefined ? null : placeOf(frame, stand, value, height);
      const drawn =
        stood !== null &&
        stood.top >= stand.top - 0.01 &&
        stood.top <= stand.top + stand.height + 0.01;
      if (drawn && layer.mark !== "area") dots.push(stood);
    });
  }
  if (rows.length === 0) return null;
  const strip = scene.strips?.[stand.panel];
  const title = `${named(x, "x")} ${onScale(x, chosen)}`;
  return {
    left: across(chosen),
    dots,
    panel: stand.panel,
    card: { title: strip ? `${title} (${strip})` : title, rows, hint: "" },
  };
}

/** The panel of a frame, by its place among the scene's. */
export const standOf = (frame: Frame, panel: number): FramePanel | undefined =>
  frame.panels.find((one) => one.panel === panel);

/** The marks in the order the arrow keys go through them: by panel, then from left to right, then upward. */
export function inOrder(hots: Hot[]): Hot[] {
  return [...hots].sort(
    (a, b) => a.panel - b.panel || a.at.left - b.at.left || b.at.top - a.at.top,
  );
}

/**
 * The mark an arrow key goes to from one: the next or the one before along the width for
 * the right and the left arrows, and the nearest above or below for the up and the down
 * arrows. From no mark, the first. `null` where there is none to go to.
 */
export function stepFrom(
  hots: Hot[],
  from: Hot | null,
  key: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown",
): Hot | null {
  const ordered = inOrder(hots);
  if (ordered.length === 0) return null;
  if (from === null) return ordered[0] ?? null;
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const at = ordered.findIndex((one) => one.id === from.id);
    return ordered[at + (key === "ArrowRight" ? 1 : -1)] ?? null;
  }
  const up = key === "ArrowUp";
  let best: Hot | null = null;
  let least = Infinity;
  for (const one of ordered) {
    if (one.id === from.id || one.panel !== from.panel) continue;
    const rise = from.at.top - one.at.top;
    if (up ? rise <= 0.5 : rise >= -0.5) continue;
    // Straight above or below counts for more than far to the side.
    const away = Math.abs(rise) + 3 * Math.abs(one.at.left - from.at.left);
    if (away < least) {
      best = one;
      least = away;
    }
  }
  return best;
}
