// What the viewer asks of the engine for a drag, a pan and a key of the legend (open decision
// #350, points 3, 4 and 6; release 0.5, step 16).
import { describe, expect, it } from "vitest";

import type { Frame, FrameKey, FramePanel, FrameScale, Scene, SceneLayer } from "./scene";
import { share } from "./scene";
import {
  PLAIN,
  alone,
  forward,
  isPlain,
  isZoomed,
  keyOf,
  nearer,
  neat,
  panned,
  toggled,
  valueAt,
  viewText,
  waysOf,
  whole,
  zoomed,
  type PlotView,
} from "./view";

const scale = (id: string, kind: FrameScale["kind"], limits: [number, number]): FrameScale => ({
  scale: id,
  kind,
  limits,
});

/** A panel of 400 by 200 points, 50 from the left and 20 from the top. */
const panelOf = (across: FrameScale | null, up: FrameScale | null): FramePanel => ({
  panel: 0,
  left: 50,
  top: 20,
  width: 400,
  height: 200,
  across,
  up,
});

const key = (place: number, scales = ["color"], hidden = false): FrameKey => ({
  scales,
  place,
  left: 460,
  top: 20 + 12 * place,
  width: 50,
  height: 11,
  hidden,
});

const frameOf = (panel: FramePanel, more: Partial<Frame> = {}): Frame => ({
  coord: "cartesian",
  panels: [panel],
  keys: [],
  limits: { x: null, y: null },
  ...more,
});

const layer = (mark: string): SceneLayer => ({
  mark,
  x: [],
  y: [],
  color: null,
  size: 1,
  shape: "circle",
  data: null,
  rows: [],
});

const sceneOf = (marks: string[], more: Partial<Scene> = {}): Scene => ({
  scales: [],
  guides: { axes: [], legends: [] },
  panels: [{ row: 1, column: 1, x: null, y: null, layers: marks.map(layer) }],
  notes: [],
  ...more,
});

const linear = panelOf(scale("x", "linear", [0, 20]), scale("y", "linear", [0, 100]));
const both = { across: true, up: true };

describe("the view as the worker reads it", () => {
  it("is `{}` for the plot as its script made it", () => {
    expect(viewText(PLAIN)).toBe("{}");
    expect(isPlain(PLAIN)).toBe(true);
    expect(isZoomed(PLAIN)).toBe(false);
  });

  it("asks for the other axis to be fitted where one alone has limits", () => {
    expect(viewText({ ...PLAIN, x: [2, 4.5] })).toBe('{"x":[2,4.5],"fit":true}');
    expect(viewText({ ...PLAIN, y: [-1, 1] })).toBe('{"y":[-1,1],"fit":true}');
    expect(viewText({ ...PLAIN, x: [2, 4], y: [0, 1] })).toBe('{"x":[2,4],"y":[0,1]}');
  });

  it("names the keys switched off in one order, however they were pressed", () => {
    const one: PlotView = {
      ...PLAIN,
      hidden: [
        { scale: "shape", place: 1 },
        { scale: "color", place: 3 },
        { scale: "color", place: 1 },
      ],
    };
    expect(viewText(one)).toBe(
      '{"hidden":[{"scale":"color","place":1},{"scale":"color","place":3},{"scale":"shape","place":1}]}',
    );
    expect(viewText({ ...one, hidden: [...one.hidden].reverse() })).toBe(viewText(one));
    expect(isPlain(one)).toBe(false);
    expect(isZoomed(one)).toBe(false);
  });
});

describe("the ways a drag zooms", () => {
  const numbers = frameOf(linear);
  it("are both for a cloud of points", () => {
    expect(waysOf(sceneOf(["points", "lines"]), numbers)).toEqual(both);
  });

  it("are along x alone for a histogram, lines and a density, with y left to be fitted", () => {
    expect(waysOf(sceneOf(["bars"]), numbers)).toEqual({ across: true, up: false });
    expect(waysOf(sceneOf(["lines", "ribbon"]), numbers)).toEqual({ across: true, up: false });
    // Flipped, x is drawn up the side.
    expect(waysOf(sceneOf(["bars"]), frameOf(linear, { coord: "flip" }))).toEqual({
      across: false,
      up: true,
    });
  });

  it("are along the one axis of numbers for bars, boxes and coefficients", () => {
    const boxes = frameOf(
      panelOf(scale("x", "category", [0.4, 5.6]), scale("y", "linear", [0, 9])),
    );
    expect(waysOf(sceneOf(["boxplot"]), boxes)).toEqual({ across: false, up: true });
    const terms = frameOf(
      panelOf(scale("y", "linear", [-1, 1]), scale("x", "category", [0.4, 5.6])),
      { coord: "flip" },
    );
    expect(waysOf(sceneOf(["points", "errorbars"]), terms)).toEqual({ across: true, up: false });
  });

  it("are none for a plot bent round a centre, a diagram, and a plot with no axis of numbers", () => {
    const none = { across: false, up: false };
    expect(waysOf(sceneOf(["bars"]), frameOf(linear, { coord: "polar" }))).toEqual(none);
    expect(waysOf(sceneOf([], { graph: { nodes: [], edges: [] } }), frameOf(linear))).toEqual(none);
    expect(waysOf(sceneOf([]), { ...frameOf(linear), panels: [] })).toEqual(none);
    const names = panelOf(scale("x", "category", [0.4, 3.6]), scale("y", "category", [0.4, 2.6]));
    expect(waysOf(sceneOf(["tile"]), frameOf(names))).toEqual(none);
  });
});

describe("the value at a share of the way along an axis", () => {
  it("is the layout's own rule turned round, on every kind of axis", () => {
    for (const one of [
      scale("x", "linear", [-3, 12]),
      scale("x", "log", [0.5, 2000]),
      scale("x", "sqrt", [0, 400]),
      scale("x", "date", [1.5e15, 1.6e15]),
    ]) {
      for (const at of [0, 0.125, 0.5, 0.9, 1]) {
        expect(share(one, valueAt(one, at)), `${one.kind} at ${at}`).toBeCloseTo(at, 12);
      }
    }
    expect(valueAt(scale("x", "log", [1, 100]), 0.5)).toBeCloseTo(10, 12);
    expect(valueAt(scale("x", "sqrt", [0, 100]), 0.5)).toBeCloseTo(25, 12);
    // No place lies below 0 on a square-root axis.
    expect(valueAt(scale("x", "sqrt", [0, 100]), -0.2)).toBe(0);
  });
});

describe("limits written no finer than the screen shows", () => {
  it("are rounded to a two-hundredth of their distance or finer", () => {
    expect(neat("linear", [2.0312345, 4.4987654])).toEqual([2.03, 4.5]);
    expect(neat("linear", [1234.5678, 98765.4321])).toEqual([1200, 98800]);
    expect(neat("linear", [0.1 + 0.2, 0.9])).toEqual([0.3, 0.9]);
    expect(neat("linear", [-0.000123456, 0.000987654])).toEqual([-0.000123, 0.000988]);
    expect(neat("sqrt", [-0.004, 9.9961])).toEqual([0, 10]);
  });

  it("are of three digits on a log axis, and whole days or seconds on an axis of dates", () => {
    expect(neat("log", [0.0123456, 98765.4])).toEqual([0.0123, 98800]);
    const day = 86_400_000_000;
    expect(neat("date", [100.4 * day, 400.6 * day])).toEqual([100 * day, 401 * day]);
    expect(neat("date", [100.4 * day, 101.2 * day])).toEqual([
      8_674_560_000_000, 8_743_680_000_000,
    ]);
  });

  it("are left as they are where rounding would bring them together", () => {
    expect(neat("log", [10.001, 10.002])).toEqual([10.001, 10.002]);
  });
});

describe("a drag over a panel", () => {
  const frame = frameOf(linear);
  it("sets the limits at the two places, whichever way it was drawn", () => {
    // From a quarter to a half of the width, and from the top down to the middle.
    const from = { left: 150, top: 20 };
    const to = { left: 250, top: 120 };
    const view = zoomed(PLAIN, frame, linear, both, from, to);
    expect(view).toEqual({ x: [5, 10], y: [50, 100], hidden: [] });
    expect(zoomed(PLAIN, frame, linear, both, to, from)).toEqual(view);
  });

  it("stops at the edges of the panel", () => {
    const view = zoomed(
      PLAIN,
      frame,
      linear,
      both,
      { left: 250, top: 120 },
      { left: 900, top: 900 },
    );
    expect(view).toEqual({ x: [10, 20], y: [0, 50], hidden: [] });
  });

  it("sets one axis alone where the plot zooms one way, and leaves the other to be fitted", () => {
    const across = { across: true, up: false };
    const view = zoomed(
      { x: null, y: [1, 2], hidden: [{ scale: "color", place: 2 }] },
      frame,
      linear,
      across,
      { left: 150, top: 30 },
      { left: 250, top: 200 },
    );
    expect(view).toEqual({ x: [5, 10], y: null, hidden: [{ scale: "color", place: 2 }] });
    expect(viewText(view!)).toBe('{"x":[5,10],"fit":true,"hidden":[{"scale":"color","place":2}]}');
  });

  it("drawn along one way alone on a cloud of points sets that axis and has the other fitted", () => {
    const view = zoomed(PLAIN, frame, linear, both, { left: 150, top: 60 }, { left: 250, top: 62 });
    expect(view).toEqual({ x: [5, 10], y: null, hidden: [] });
  });

  it("that is shorter than a click's tremor sets nothing", () => {
    expect(
      zoomed(PLAIN, frame, linear, both, { left: 150, top: 60 }, { left: 153, top: 62 }),
    ).toBeNull();
    const up = { across: false, up: true };
    expect(
      zoomed(PLAIN, frame, linear, up, { left: 150, top: 60 }, { left: 350, top: 62 }),
    ).toBeNull();
  });

  it("sets y from the foot and x from the side where the coordinates are flipped", () => {
    const flipped = panelOf(scale("y", "linear", [0, 100]), scale("x", "linear", [0, 20]));
    const view = zoomed(
      PLAIN,
      frameOf(flipped, { coord: "flip" }),
      flipped,
      both,
      { left: 150, top: 20 },
      { left: 250, top: 120 },
    );
    expect(view).toEqual({ x: [10, 20], y: [25, 50], hidden: [] });
  });

  it("on a log axis sets limits a like share of the way apart", () => {
    const log = panelOf(scale("x", "log", [1, 10000]), scale("y", "linear", [0, 1]));
    const view = zoomed(
      PLAIN,
      frameOf(log),
      log,
      { across: true, up: false },
      { left: 150, top: 50 },
      { left: 350, top: 60 },
    );
    expect(view?.x).toEqual([10, 1000]);
  });
});

describe("a pan", () => {
  const frame = frameOf(linear);
  it("moves the limits with the pointer: what stood under it stays under it", () => {
    // A hundred points to the right is a quarter of the width: the view goes 5 to the left.
    expect(panned(PLAIN, frame, linear, both, 100, 0)).toEqual({
      x: [-5, 15],
      y: [0, 100],
      hidden: [],
    });
    // Fifty points down is a quarter of the height: the view goes 25 up.
    expect(panned(PLAIN, frame, linear, both, 0, 50)).toEqual({
      x: [0, 20],
      y: [25, 125],
      hidden: [],
    });
  });

  it("moves along the one way the plot zooms, the other axis left to be fitted", () => {
    const view = panned(
      { ...PLAIN, y: [3, 4] },
      frame,
      linear,
      { across: true, up: false },
      -40,
      70,
    );
    expect(view).toEqual({ x: [2, 22], y: null, hidden: [] });
  });

  it("keeps the ratio of the limits on a log axis, and stops at 0 on a square-root axis", () => {
    const log = panelOf(scale("x", "log", [1, 100]), null);
    expect(panned(PLAIN, frameOf(log), log, { across: true, up: false }, -200, 0).x).toEqual([
      10, 1000,
    ]);
    const root = panelOf(scale("x", "sqrt", [0, 100]), null);
    expect(panned(PLAIN, frameOf(root), root, { across: true, up: false }, 200, 0).x).toEqual([
      0, 100,
    ]);
    expect(panned(PLAIN, frameOf(root), root, { across: true, up: false }, -200, 0).x).toEqual([
      25, 225,
    ]);
  });
});

describe("nearer and further, for the keys", () => {
  const frame = frameOf(linear);
  it("keeps the middle where it is", () => {
    expect(nearer(PLAIN, frame, linear, both, 0.5)).toEqual({
      x: [5, 15],
      y: [25, 75],
      hidden: [],
    });
    expect(nearer(PLAIN, frame, linear, { across: true, up: false }, 1.5)).toEqual({
      x: [-5, 25],
      y: null,
      hidden: [],
    });
  });

  it("is undone by the whole figure, which leaves the groups hidden as they are", () => {
    const hidden = [{ scale: "fill", place: 1 }];
    expect(whole({ x: [1, 2], y: [3, 4], hidden })).toEqual({ x: null, y: null, hidden });
  });
});

describe("the keys of a legend", () => {
  const keys = [key(1), key(2), key(3), key(1, ["shape"]), key(2, ["shape"])];
  const frame = frameOf(linear, { keys });
  const colour = (place: number) => ({ scale: "color", place });

  it("are named as the engine names them, by a scale that has groups", () => {
    expect(keyOf(key(2, ["size", "fill"]))).toEqual({ scale: "fill", place: 2 });
    expect(keyOf(key(1, ["size"]))).toBeNull();
    expect(toggled(PLAIN, key(1, ["size"]))).toBe(PLAIN);
  });

  it("clicked, hides its group, and clicked again, shows it", () => {
    const hidden = toggled(PLAIN, key(2));
    expect(hidden.hidden).toEqual([colour(2)]);
    expect(toggled(toggled(hidden, key(3)), key(2)).hidden).toEqual([colour(3)]);
    expect(toggled(hidden, key(2))).toEqual(PLAIN);
  });

  it("double-clicked, shows its group alone, and double-clicked again, all", () => {
    const shape = { scale: "shape", place: 2 };
    const first = alone({ ...PLAIN, x: [1, 2], hidden: [shape, colour(2)] }, frame, key(2));
    // The key's own group is shown, the others of its legend hidden, another legend's left.
    expect(first).toEqual({ x: [1, 2], y: null, hidden: [shape, colour(1), colour(3)] });
    expect(alone(first, frame, key(2)).hidden).toEqual([shape]);
    // Alone on another key of the same legend.
    expect(alone(first, frame, key(3)).hidden).toEqual([shape, colour(1), colour(2)]);
  });

  it("under the pointer, has its group drawn alone on the axes of the figure shown", () => {
    const zoom = frameOf(linear, { keys, limits: { x: [2, 4], y: [10, 60] } });
    const view = forward({ ...PLAIN, x: [2, 4], hidden: [colour(3)] }, zoom, key(1));
    expect(view).toEqual({ x: [2, 4], y: [10, 60], hidden: [colour(3), colour(2)] });
    // No fitting is asked for: the marks stand where they do in the figure below.
    expect(viewText(view!)).not.toContain("fit");
    // A hidden group is not brought forward, nor the one group that is shown.
    expect(forward({ ...PLAIN, hidden: [colour(1)] }, frame, key(1))).toBeNull();
    expect(forward({ ...PLAIN, hidden: [colour(2), colour(3)] }, frame, key(1))).toBeNull();
    expect(forward(PLAIN, frame, key(1, ["size"]))).toBeNull();
  });
});
