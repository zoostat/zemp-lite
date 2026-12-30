// A test that runs the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// The cards of the plot viewer (release 0.5, step 15; open decision #350, point 2), on the
// scenes the engine gives for the plots of the tests' own project (`tests/sandbox`): what
// each kind of mark says, held to the scene's own members; the place the viewer finds each
// point at, held to where the engine's figure draws it; and a number as a card writes it,
// held to the engine's own print of the same number.
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { atLines, hotOf, type Hot } from "./cards";
import { shown, type Frame, type Scene, type SceneLayer } from "./scene";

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
interface Seen {
  scene: Scene;
  frame: Frame;
  svg: string;
  jitter: boolean[] | null;
  hots: Hot[];
}
/** The plots of the sandbox's `plots.zeff`, each by the line its statement begins on. */
const seen: Record<number, Seen> = {};
/** The plots the tests read, by what each line begins. */
const BEGINS: Record<number, string> = {
  13: "y2019.histogram(lwage, bins: 30)",
  15: "y2019.boxplot(lwage, group: industry)",
  16: "firms.bar(industry)",
  17: "y2019.scatter(educ, lwage, fit: linear)",
  21: "yearly.line(year, mean_lwage, color: female)",
  23: "fit.coef_plot()",
  30: "means",
  41: "y2019",
  56: "y2019",
  112: "industries",
  117: "staff",
};
let text = "";

beforeAll(() => {
  const project = new (engine().Project)("sandbox");
  for (const file of files("tests/sandbox")) {
    if (file.startsWith(".zeff/") || file.startsWith(".zemp/")) continue;
    project.add_file(file, readFileSync(new URL(`tests/sandbox/${file}`, root)));
  }
  text = readFileSync(new URL(`tests/sandbox/${SCRIPT}`, root), "utf8");
  const done = JSON.parse(project.run(SCRIPT, text, 0)) as {
    exit_code: number;
    stderr: string;
    plots: { line: number }[];
  };
  expect(done.exit_code, done.stderr).toBe(0);
  const lines = text.split("\n");
  for (const plot of done.plots) {
    const scene = JSON.parse(project.plot_scene(SCRIPT, text, plot.line, "{}")) as {
      scene: Scene;
      jitter: boolean[];
    };
    const laid = JSON.parse(
      project.plot_seen(SCRIPT, text, plot.line, 180, 110, "light", "{}"),
    ) as { svg: string; frame: Frame };
    // A plot is known here by the line its statement begins on.
    seen[plot.line] = {
      scene: scene.scene,
      frame: laid.frame,
      svg: laid.svg,
      jitter: scene.jitter,
      hots: hotOf(scene.scene, laid.frame, scene.jitter),
    };
  }
  // The lines are those of the script as it stands: each begins the statement named for it.
  for (const [line, begins] of Object.entries(BEGINS)) {
    expect(lines[Number(line) - 1], `line ${line}`).toContain(begins);
  }
}, 120_000);

const plot = (line: number): Seen => {
  const found = seen[line];
  if (found === undefined) throw new Error(`no plot on line ${line}`);
  return found;
};
const layerOf = (of: Seen, mark: string): SceneLayer => {
  const found = of.scene.panels[0]?.layers.find((layer) => layer.mark === mark);
  if (found === undefined) throw new Error(`no layer of ${mark}`);
  return found;
};
const rows = (hot: Hot | undefined) => Object.fromEntries(hot?.card.rows ?? []);

describe("where the viewer finds a mark", () => {
  it("is where the engine's figure draws it: on plain axes, on a log axis in twelve panels, and flipped", () => {
    for (const statement of [17, 56, 23, 30]) {
      const of = plot(statement);
      const circles = [...of.svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)].map(
        (found) => [Number(found[1]), Number(found[2])] as const,
      );
      const points = of.hots.filter((hot) => hot.kind === "point" || hot.kind === "term");
      expect(points.length, `line ${statement}`).toBeGreaterThan(3);
      let worst = 0;
      for (const hot of points) {
        let nearest = Infinity;
        for (const [cx, cy] of circles) {
          nearest = Math.min(nearest, Math.hypot(cx - hot.at.left, cy - hot.at.top));
        }
        worst = Math.max(worst, nearest);
      }
      // The figure writes its places to a thousandth of a point.
      expect(worst, `line ${statement}`).toBeLessThan(0.01);
    }
  });

  it("is nowhere in a plot bent round a centre, and every mark has a name of its own", () => {
    expect(plot(117).frame.coord).toBe("polar");
    expect(plot(117).hots).toEqual([]);
    for (const [statement, of] of Object.entries(seen)) {
      const ids = of.hots.map((hot) => hot.id);
      expect(new Set(ids).size, statement).toBe(ids.length);
    }
  });
});

describe("what a card says", () => {
  it("of a point: its row, and its two values under the titles of the axes", () => {
    const of = plot(17);
    const layer = layerOf(of, "points");
    const hot = of.hots.find((one) => one.kind === "point");
    expect(hot?.card.title).toBe(`Row ${layer.rows[0]} of y2019`);
    expect(hot?.row).toEqual({ frame: "y2019", row: layer.rows[0] });
    expect(hot?.card.rows).toEqual([
      ["Years of schooling", shown(layer.x[0])],
      ["lwage", shown(layer.y[0])],
    ]);
    expect(hot?.along).toEqual({ across: shown(layer.x[0]), up: shown(layer.y[0]) });
    expect(hot?.card.hint).toContain("open the row in Data");
  });

  it("of a point the script spreads at random: its row, and never its place as a value", () => {
    // `.points(alpha: 0.08, jitter: 0.3)`: the scene has each mark where it is drawn.
    const of = plot(41);
    expect(of.jitter).toEqual([true, false, false]);
    const hot = of.hots.find((one) => one.kind === "point");
    expect(hot?.card.title).toMatch(/^Row \d+ of y2019$/);
    expect(hot?.card.rows).toEqual([["Place", "spread at random by the script"]]);
    expect(hot?.along).toBeUndefined();
    // Where the layers are not known one for one, no place is taken for a value either.
    const unknown = hotOf(of.scene, of.frame, null).find((one) => one.kind === "point");
    expect(unknown?.card.rows).toEqual([["Place", "spread at random by the script"]]);
  });

  it("of a box: its five numbers in their order and its rows, and of a value beyond the whiskers", () => {
    const of = plot(15);
    const layer = layerOf(of, "boxplot");
    const boxes = of.hots.filter((hot) => hot.kind === "box");
    expect(boxes).toHaveLength(12);
    expect(boxes[0]?.card.title).toBe("Agriculture");
    expect(boxes[0]?.card.rows).toEqual([
      ["Upper whisker", shown(layer.whiskers?.[0]?.[1])],
      ["Upper quartile", shown(layer.y[0])],
      ["Median", shown(layer.middle?.[0])],
      ["Lower quartile", shown(layer.low?.[0])],
      ["Lower whisker", shown(layer.whiskers?.[0]?.[0])],
      ["Rows", "44"],
    ]);
    for (const box of boxes) {
      const five = box.card.rows.slice(0, 5).map(([, value]) => Number(value));
      expect([...five].sort((a, b) => b - a)).toEqual(five);
    }
    // The rows of the twelve boxes are the rows of the frame: 1,492 in 2019.
    expect(boxes.reduce((sum, box) => sum + Number(rows(box).Rows), 0)).toBe(1492);
    const beyond = of.hots.filter((hot) => hot.kind === "beyond");
    expect(beyond).toHaveLength(layer.beyond?.length ?? -1);
    expect(beyond[0]?.card.title).toBe("Beyond the whiskers");
    expect(rows(beyond[0]).lwage).toBe(shown(layer.beyond?.[0]?.[1]));
  });

  it("of a bar the engine counted: its count and its share, and of a bar of the frame its value", () => {
    const counted = plot(16);
    expect(counted.hots.map((hot) => hot.kind)).toEqual(Array(12).fill("bar"));
    expect(counted.hots[0]?.card).toEqual({
      title: "Agriculture",
      rows: [
        ["Count", "13"],
        ["Share", "0.0325"],
      ],
      hint: "",
    });
    // The 400 firms, and shares that are the scene's own.
    expect(counted.hots.reduce((sum, hot) => sum + Number(rows(hot).Count), 0)).toBe(400);
    // Bars of a frame's own rows, turned on their side: the value, and the row to open.
    const bars = plot(112);
    expect(bars.frame.coord).toBe("flip");
    const bar = bars.hots[0];
    const layer = layerOf(bars, "bars");
    expect(bar?.card.rows).toEqual([["Mean hourly wage", shown(layer.y[0])]]);
    expect(bar?.row).toEqual({ frame: "industries", row: layer.rows[0] });
    // Flipped, a bar lies along the width from the axis at the left.
    expect(bar!.box!.width).toBeGreaterThan(bar!.box!.height);
  });

  it("of a bin: its range and its count, each bin beginning where the one before ends", () => {
    const of = plot(13);
    const bins = of.hots.filter((hot) => hot.kind === "bin");
    expect(bins).toHaveLength(30);
    expect(bins.reduce((sum, bin) => sum + Number(rows(bin).Count), 0)).toBe(1492);
    const ranges = bins.map((bin) => String(rows(bin).lwage).split(" to "));
    for (let at = 1; at < ranges.length; at += 1) {
      expect(ranges[at]?.[0], `bin ${at + 1}`).toBe(ranges[at - 1]?.[1]);
    }
  });

  it("of a term of a fit: its estimate, standard error, interval and p value", () => {
    const of = plot(23);
    const terms = of.hots.filter((hot) => hot.kind === "term");
    expect(terms.map((hot) => hot.card.title).sort()).toEqual(["educ", "exper", "female", "union"]);
    const points = layerOf(of, "points");
    const bars = layerOf(of, "errorbars");
    points.x.forEach((_, at) => {
      const hot = of.hots.find((one) => one.id === `0/2/${at}`);
      const row = points.rows[at]!;
      const inBars = bars.rows.indexOf(row);
      expect(hot?.card.rows).toEqual([
        ["Estimate", shown(points.y[at])],
        ["Standard error", shown(points.values?.[0]?.values[at])],
        ["Confidence interval (0.95)", `${shown(bars.low?.[inBars])} to ${shown(bars.y[inBars])}`],
        ["P value", shown(points.values?.[1]?.values[at])],
      ]);
      // The interval is the term's own: it holds the estimate.
      expect(bars.low![inBars]!).toBeLessThan(points.y[at]!);
      expect(bars.y[inBars]!).toBeGreaterThan(points.y[at]!);
      expect(hot?.row).toBeNull();
    });
  });

  it("of lines: every line's value at the place under the pointer, at a vertex and never between two", () => {
    const of = plot(21);
    const layer = layerOf(of, "lines");
    const stand = of.frame.panels[0]!;
    // A place a third of the way along: the year nearest it.
    const found = atLines(of.scene, of.frame, stand.left + stand.width / 3, stand.top + 20);
    expect(found?.card.title).toMatch(/^Calendar year 20\d\d$/);
    const year = Number(found?.card.title.slice(-4));
    const values = layer.x.flatMap((x, at) => (x === year ? [shown(layer.y[at])] : []));
    expect(found?.card.rows).toEqual([
      ["mean_lwage, male", values[0]],
      ["mean_lwage, female", values[1]],
    ]);
    expect(found?.dots).toHaveLength(2);
    // Outside the panel there is no card.
    expect(atLines(of.scene, of.frame, stand.left - 5, stand.top + 20)).toBeNull();
    // A fitted line with its band: the line's value and the two ends of the band.
    const fitted = plot(17);
    const at = fitted.frame.panels[0]!;
    const card = atLines(fitted.scene, fitted.frame, at.left + at.width / 2, at.top + 5)?.card;
    expect(card?.rows.map(([name]) => name)).toEqual(["Confidence interval (0.95)", "Fitted line"]);
    expect(card?.rows[0]?.[1]).toMatch(/^\d\.\d+ to \d\.\d+$/);
  });

  it("names the panel of a plot parted into panels", () => {
    const of = plot(56);
    expect(of.frame.panels).toHaveLength(12);
    const second = of.hots.find((hot) => hot.panel === 1);
    expect(second?.card.title).toMatch(/^Row \d+ of y2019 \(Mining\)$/);
  });
});

describe("a number on a card", () => {
  it("is written as the engine prints it", () => {
    const values = [
      2.971034413939592e-28, 0.0000123456789, 0.000123456789, 0.00001, 0.000099999999,
      123456789.123, 1234567.5, 12345678, 1e15, 1.5e15, 999999999999999, 1e21, 0.3, 100,
      3.5215524899907846, -0.11071966083840112, 0.0325, 666666.6666666666, 123456.75, 9999999.5,
      0.5, 44, 1.25e-7, 12345678901234, 1e14, 123456789012.345, -2.5e-9, 0.019107935384021,
    ];
    const project = new (engine().Project)("numbers");
    // Each as a Float of the language: a whole number is written with its point.
    const written = (value: number) => {
      const digits = String(Math.abs(value));
      return /^\d+$/.test(digits) ? `${digits}.0` : digits;
    };
    const script = values
      .map((value) => `print(${value < 0 ? `0.0 - ${written(value)}` : written(value)})`)
      .join("\n");
    const done = JSON.parse(project.run("scripts/main.zeff", `${script}\n`, 0)) as {
      exit_code: number;
      stdout: string;
      stderr: string;
    };
    expect(done.exit_code, done.stderr).toBe(0);
    const printed = done.stdout.trimEnd().split("\n");
    values.forEach((value, at) => expect(shown(value), String(value)).toBe(printed[at]));
  });
});
