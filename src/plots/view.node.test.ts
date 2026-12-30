// A test that runs the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// A kept plot under a view (release 0.5, step 16; open decision #350, points 3, 4 and 6), on
// the plots of the tests' own project (`tests/sandbox`): what the viewer asks for a drag, a
// pan and a key of the legend is what the engine lays the plot out within, with no run and
// with nothing computed again; and a figure of 100,000 points is laid out again in a time
// that is measured.
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { hotOf } from "./cards";
import { faded, marksAlone } from "./figures";
import { placeOf, type Frame, type FramePanel, type Scene } from "./scene";
import {
  PLAIN,
  alone,
  forward,
  panned,
  toggled,
  viewText,
  waysOf,
  zoomed,
  type PlotView,
} from "./view";

const root = new URL("../../", import.meta.url);

interface Project {
  add_file(path: string, bytes: Uint8Array): void;
  run(script: string, text: string, deviceBytes: number): string;
  plot_seen(
    script: string,
    text: string,
    line: number,
    width: number,
    height: number,
    screen: string | undefined,
    view: string,
  ): string;
  plot_scene(script: string, text: string, line: number, view: string): string;
}
const engine = () => wholeEngine<{ Project: new (name: string) => Project }>();

/** Every file under a folder of the repository, by its path from it. */
function files(folder: string, under = ""): string[] {
  return readdirSync(new URL(`${folder}/${under}`, root), { withFileTypes: true }).flatMap(
    (entry) => {
      const at = under === "" ? entry.name : `${under}/${entry.name}`;
      return entry.isDirectory() ? files(folder, at) : [at];
    },
  );
}

const SCRIPT = "scripts/plots.zeff";
/** The plots the tests read, by the line each statement begins on and what it begins with. */
const BEGINS: Record<number, string> = {
  13: "y2019.histogram(lwage, bins: 30)",
  15: "y2019.boxplot(lwage, group: industry)",
  17: "y2019.scatter(educ, lwage, fit: linear)",
  21: "yearly.line(year, mean_lwage, color: female)",
  56: "y2019",
  117: "staff",
};
let project: Project;
let text = "";
/** How many runs the tests have asked for: one, and no view asks for another. */
let runs = 0;

interface Laid {
  type: string;
  ran: boolean;
  held: boolean;
  svg: string;
  frame: Frame;
  message: string;
}
const laid = (line: number, view: PlotView | string = PLAIN): Laid =>
  JSON.parse(
    project.plot_seen(
      SCRIPT,
      text,
      line,
      180,
      110,
      "light",
      typeof view === "string" ? view : viewText(view),
    ),
  ) as Laid;
const sceneOf = (line: number, view: PlotView = PLAIN): Scene =>
  (JSON.parse(project.plot_scene(SCRIPT, text, line, viewText(view))) as { scene: Scene }).scene;
const first = (frame: Frame): FramePanel => {
  const panel = frame.panels[0];
  if (panel === undefined) throw new Error("the frame has no panel");
  return panel;
};
/** A place on the page at shares of the way across and down a panel. */
const at = (panel: FramePanel, across: number, down: number) => ({
  left: panel.left + across * panel.width,
  top: panel.top + down * panel.height,
});

beforeAll(() => {
  project = new (engine().Project)("sandbox");
  for (const file of files("tests/sandbox")) {
    if (file.startsWith(".zeff/") || file.startsWith(".zemp/")) continue;
    project.add_file(file, readFileSync(new URL(`tests/sandbox/${file}`, root)));
  }
  text = readFileSync(new URL(`tests/sandbox/${SCRIPT}`, root), "utf8");
  const done = JSON.parse(project.run(SCRIPT, text, 0)) as { exit_code: number; stderr: string };
  runs += 1;
  expect(done.exit_code, done.stderr).toBe(0);
  const lines = text.split("\n");
  for (const [line, begins] of Object.entries(BEGINS)) {
    expect(lines[Number(line) - 1], `line ${line}`).toContain(begins);
  }
}, 120_000);

describe("a drag over a cloud of points", () => {
  it("has the engine lay the kept plot out within the limits asked, with no run", () => {
    const plain = laid(17);
    const scene = sceneOf(17);
    const ways = waysOf(scene, plain.frame);
    expect(ways).toEqual({ across: true, up: true });
    const panel = first(plain.frame);
    const view = zoomed(PLAIN, plain.frame, panel, ways, at(panel, 0.25, 0.2), at(panel, 0.6, 0.7));
    expect(view).not.toBeNull();
    const near = laid(17, view!);
    expect([near.type, near.ran, near.held]).toEqual(["plot", true, true]);
    // The limits are those asked for, and the panel's scales are theirs.
    expect(near.frame.limits).toEqual({ x: view!.x, y: view!.y });
    expect(first(near.frame).across?.limits).toEqual(view!.x);
    expect(first(near.frame).up?.limits).toEqual(view!.y);
    expect(near.svg).not.toBe(plain.svg);
    // Nothing is computed again: every layer has the marks it had, the fitted line too.
    const seen = sceneOf(17, view!);
    expect(seen.panels[0]?.layers).toEqual(scene.panels[0]?.layers);
    // The breaks are chosen afresh, within the limits.
    const breaks = (of: Scene, id: string) => of.scales.find((one) => one.id === id)?.breaks ?? [];
    for (const [id, limits] of [
      ["x", view!.x],
      ["y", view!.y],
    ] as const) {
      const fresh = breaks(seen, id);
      expect(fresh.length).toBeGreaterThan(1);
      expect(fresh).not.toEqual(breaks(scene, id));
      for (const one of fresh) {
        expect(one).toBeGreaterThanOrEqual(limits![0]);
        expect(one).toBeLessThanOrEqual(limits![1]);
      }
    }
    // What stood at the corners of the drag stands at the corners of the panel.
    const corner = placeOf(near.frame, first(near.frame), view!.x![0], view!.y![1]);
    expect(corner?.left).toBeCloseTo(first(near.frame).left, 6);
    expect(corner?.top).toBeCloseTo(first(near.frame).top, 6);
  });

  it("shows under the pointer only the marks that are in sight", () => {
    const plain = laid(17);
    const scene = sceneOf(17);
    const panel = first(plain.frame);
    const view = zoomed(
      PLAIN,
      plain.frame,
      panel,
      { across: true, up: true },
      at(panel, 0.25, 0.2),
      at(panel, 0.6, 0.7),
    );
    const near = laid(17, view!);
    const all = hotOf(scene, plain.frame, null).filter((hot) => hot.kind === "point");
    const inSight = hotOf(sceneOf(17, view!), near.frame, null).filter(
      (hot) => hot.kind === "point",
    );
    expect(inSight.length).toBeGreaterThan(0);
    expect(inSight.length).toBeLessThan(all.length);
    const within = first(near.frame);
    for (const hot of inSight) {
      expect(hot.at.left).toBeGreaterThanOrEqual(within.left - 0.01);
      expect(hot.at.left).toBeLessThanOrEqual(within.left + within.width + 0.01);
      expect(hot.at.top).toBeGreaterThanOrEqual(within.top - 0.01);
      expect(hot.at.top).toBeLessThanOrEqual(within.top + within.height + 0.01);
    }
  });

  it("moved by a pan keeps what stood under the pointer under it", () => {
    const plain = laid(17);
    const panel = first(plain.frame);
    const ways = { across: true, up: true };
    const view = panned(PLAIN, plain.frame, panel, ways, 30, -12);
    const moved = laid(17, view);
    const now = first(moved.frame);
    // A value at the middle of the panel is drawn 30 points to the right and 12 up.
    const middle = { x: (view.x![0] + view.x![1]) / 2, y: (view.y![0] + view.y![1]) / 2 };
    const before = placeOf(plain.frame, panel, middle.x, middle.y);
    const after = placeOf(moved.frame, now, middle.x, middle.y);
    expect(after!.left - before!.left).toBeCloseTo(30, 0);
    expect(after!.top - before!.top).toBeCloseTo(-12, 0);
  });
});

describe("a drag over a histogram and over boxes", () => {
  it("sets the limits along x and has the engine fit y to the bins in sight, none counted again", () => {
    const plain = laid(13);
    const scene = sceneOf(13);
    const ways = waysOf(scene, plain.frame);
    expect(ways).toEqual({ across: true, up: false });
    const panel = first(plain.frame);
    // The lower tail, where the bins are short.
    const view = zoomed(PLAIN, plain.frame, panel, ways, at(panel, 0.02, 0.5), at(panel, 0.2, 0.5));
    expect(view!.y).toBeNull();
    expect(viewText(view!)).toContain('"fit":true');
    const near = laid(13, view!);
    expect(near.frame.limits.x).toEqual(view!.x);
    const fitted = near.frame.limits.y;
    expect(fitted).not.toBeNull();
    expect(fitted![1]).toBeLessThan(first(plain.frame).up!.limits[1]);
    expect(sceneOf(13, view!).panels[0]?.layers).toEqual(scene.panels[0]?.layers);
  });

  it("sets the limits along the axis of numbers alone where the other is of categories", () => {
    const plain = laid(15);
    const ways = waysOf(sceneOf(15), plain.frame);
    expect(ways).toEqual({ across: false, up: true });
    const panel = first(plain.frame);
    const view = zoomed(PLAIN, plain.frame, panel, ways, at(panel, 0.1, 0.3), at(panel, 0.9, 0.6));
    expect(view!.x).toBeNull();
    const near = laid(15, view!);
    expect(near.type).toBe("plot");
    expect(near.frame.limits).toEqual({ x: null, y: view!.y });
    // The categories stand where they stood.
    expect(first(near.frame).across).toEqual(panel.across);
  });

  it("is refused in the engine's words where the plot has no such axis", () => {
    const refused = laid(15, '{"x": [1, 2]}');
    expect(refused.svg).toBeNull();
    expect(refused.message).toContain("categories");
    expect(waysOf(sceneOf(117), laid(117).frame)).toEqual({ across: false, up: false });
  });
});

describe("a key of the legend", () => {
  it("clicked, has the plot laid out without its group, the others as they were", () => {
    const plain = laid(21);
    const scene = sceneOf(21);
    const key = plain.frame.keys[1];
    expect(key).toBeDefined();
    const view = toggled(PLAIN, key!);
    const without = laid(21, view);
    expect(without.frame.keys.map((one) => one.hidden)).toEqual([false, true]);
    // The key keeps its place, and so does the panel, with its scales.
    const placed = (frame: Frame) => frame.keys.map((one) => ({ ...one, hidden: false }));
    expect(placed(without.frame)).toEqual(placed(plain.frame));
    expect(without.frame.panels).toEqual(plain.frame.panels);
    const lines = (of: Scene) => of.panels[0]?.layers.find((layer) => layer.mark === "lines");
    const all = lines(scene)!;
    const kept = lines(sceneOf(21, view))!;
    const own = all.x.map((_, mark) => mark).filter((mark) => (all.color as number[])[mark] === 1);
    expect(kept.x).toEqual(own.map((mark) => all.x[mark]));
    expect(kept.y).toEqual(own.map((mark) => all.y[mark]));
    // Clicked again, the figure is the plot's own, to the byte.
    expect(laid(21, toggled(view, key!)).svg).toBe(plain.svg);
  });

  it("double-clicked, shows its group alone in every panel, and again, all", () => {
    const plain = laid(56);
    const scene = sceneOf(56);
    const key = plain.frame.keys[0]!;
    const view = alone(PLAIN, plain.frame, key);
    expect(view.hidden).toEqual([{ scale: "color", place: 2 }]);
    const marks = (of: Scene) =>
      of.panels.map((panel) => panel.layers.reduce((sum, layer) => sum + layer.x.length, 0));
    const seen = sceneOf(56, view);
    expect(seen.panels).toHaveLength(12);
    marks(seen).forEach((count, panel) => expect(count).toBeLessThan(marks(scene)[panel]!));
    expect(alone(view, laid(56, view).frame, key)).toEqual(PLAIN);
  });

  it("under the pointer, has its group drawn alone where the figure draws it", () => {
    const plain = laid(21);
    const view = forward(PLAIN, plain.frame, plain.frame.keys[0]!);
    const front = laid(21, view!);
    expect(front.frame.panels).toEqual(plain.frame.panels);
    // What is laid over the figure is its marks alone, and what is under is the figure faded:
    // both by a rule on the groups the engine's figure names.
    for (const one of [plain.svg, front.svg, laid(56).svg]) {
      const groups = [...one.matchAll(/^<g id="([^"]+)">$/gm)].map((found) => found[1]);
      expect(groups).toContain("background");
      expect(groups.filter((id) => id?.startsWith("panel")).length).toBeGreaterThan(0);
      expect(one.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg ')).toBe(true);
    }
    expect(marksAlone(front.svg)).toContain(
      '<style>:root>g:not([id^="panel"]){visibility:hidden}</style>',
    );
    expect(faded(plain.svg)).toContain('<style>:root>g[id^="panel"]{opacity:0.25}</style>');
    expect(marksAlone(front.svg).replace(/<style>.*?<\/style>/, "")).toBe(front.svg);
    expect(faded(plain.svg).replace(/<style>.*?<\/style>/, "")).toBe(plain.svg);
  });

  it("no view asked for a run", () => {
    expect(runs).toBe(1);
  });
});

describe("a figure of 100,000 points", () => {
  it("is laid out again within new limits, in a time that is measured", () => {
    // Section 14 of the Zemp Specification: "A resize redraws within one frame (16 ms) for
    // plots up to 100,000 points". What is measured here is the engine's part of a redraw
    // under Node: the layout and the writing of the figure, with nothing run.
    const big = new (engine().Project)("big");
    const made = [
      "let x = dist.normal().draw(n: 100000, seed: 1)",
      "let y = dist.normal().draw(n: 100000, seed: 2)",
      "frame(x = x, y = y).scatter(x, y)",
    ].join("\n");
    const done = JSON.parse(big.run("scripts/main.zeff", `${made}\n`, 0)) as {
      exit_code: number;
      stderr: string;
      plots: { line: number }[];
    };
    expect(done.exit_code, done.stderr).toBe(0);
    const draw = (view: string) => {
      const started = performance.now();
      const answer = JSON.parse(
        big.plot_seen("scripts/main.zeff", `${made}\n`, 3, 600, 372, "light", view),
      ) as Laid;
      return { answer, ms: performance.now() - started };
    };
    const whole = draw("{}");
    expect(whole.answer.type).toBe("plot");
    const times = [0.5, 0.6, 0.7, 0.8, 0.9].map(
      (edge) => draw(`{"x":[${-edge},${edge}],"y":[${-edge},${edge}]}`).ms,
    );
    const median = [...times].sort((a, b) => a - b)[2]!;
    const circles = whole.answer.svg.split("<circle").length - 1;
    console.log(
      `100,000 points: the whole figure laid out in ${whole.ms.toFixed(0)} ms (${circles} circles, ` +
        `${(whole.answer.svg.length / 1e6).toFixed(1)} MB); within limits, a median of ${median.toFixed(0)} ms`,
    );
    // No limit of time is held here: the figure is in `docs/decisions.md`. What is held is
    // that the redraw is one the engine makes, of all the points.
    expect(circles).toBe(100000);
    expect(median).toBeGreaterThan(0);
  }, 120_000);
});
