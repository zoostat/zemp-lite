// A test that runs the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// A figure saved as the reader looks at it (release 0.5, step 18; open decision #350, point
// 5). For each kind of figure of the samples, under a zoom and with a group hidden, the
// statement **Save** shows is put into the script and run, and its file is the file saved, to
// the byte. The file is the figure shown too: the same limits, the same colours, the same
// marks. And where a group cannot be left out, it is in the file and the viewer says so.
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import { exportStatement, withExport, type Format, type PlotStatement } from "./figures";
import { savingOf, type Saving, type Writes } from "./saving";
import type { Frame, Scene } from "./scene";
import { PLAIN, alone, keyOf, toggled, viewText, waysOf, zoomed, type PlotView } from "./view";

const root = new URL("../../", import.meta.url);

interface Project {
  add_file(path: string, bytes: Uint8Array): void;
  run(script: string, text: string, deviceBytes: number): string;
  check(script: string, text: string): string;
  file(path: string): Uint8Array | undefined;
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
  plot_writes(script: string, text: string, line: number, view: string): string;
}
const engine = () => wholeEngine<{ Project: new (name: string) => Project }>();

function files(folder: string, under = ""): string[] {
  return readdirSync(new URL(`${folder}/${under}`, root), { withFileTypes: true }).flatMap(
    (entry) => {
      const at = under === "" ? entry.name : `${under}/${entry.name}`;
      return entry.isDirectory() ? files(folder, at) : [at];
    },
  );
}

interface Done {
  exit_code: number;
  stderr: string;
  statements: { line: number; end: number; name: string | null }[];
  plots: { line: number; kind: string }[];
}
interface Laid {
  svg: string;
  themed: boolean;
  frame: Frame;
  message: string;
}

const SCRIPT = "scripts/plots.zeff";
/** A project that has run a text, with what the tests ask of it. */
class Ran {
  readonly project = new (engine().Project)("saving");
  readonly done: Done;
  constructor(readonly text: string) {
    for (const file of files("tests/sandbox")) {
      if (file.startsWith(".zeff/") || file.startsWith(".zemp/")) continue;
      this.project.add_file(file, readFileSync(new URL(`tests/sandbox/${file}`, root)));
    }
    this.done = JSON.parse(this.project.run(SCRIPT, text, 0)) as Done;
    if (this.done.exit_code !== 0) throw new Error(this.done.stderr);
  }
  /** The plot of the statement that begins on a line. */
  plot(line: number): PlotStatement {
    const one = this.done.statements.find((each) => each.line === line)!;
    const own = this.text
      .split("\n")
      .slice(line - 1, one.end)
      .join("\n");
    const source = one.name ?? own;
    return {
      script: SCRIPT,
      id: source,
      bare: source,
      line,
      last: one.end,
      source,
      title: "",
      kind: "",
    };
  }
  laid(line: number, view: PlotView = PLAIN): Laid {
    return JSON.parse(
      this.project.plot_seen(SCRIPT, this.text, line, 180, 110, "light", viewText(view)),
    ) as Laid;
  }
  scene(line: number, view: PlotView = PLAIN): Scene {
    const said = this.project.plot_scene(SCRIPT, this.text, line, viewText(view));
    return (JSON.parse(said) as { scene: Scene }).scene;
  }
  saving(line: number, view: PlotView): Promise<Saving> {
    const run = {
      text: this.text,
      info: this.done.statements.map(({ name, line, end }) => ({ name, line, end })),
    };
    return savingOf(this.plot(line), run, view, {
      writes: async (asked) => {
        const said = JSON.parse(
          this.project.plot_writes(SCRIPT, this.text, line, asked),
        ) as Writes & { held: boolean; message: string };
        expect(said.message).toBe("");
        return said;
      },
      accepts: async (text) =>
        (JSON.parse(this.project.check(SCRIPT, text)) as { exit_code: number }).exit_code === 0,
    });
  }
}

/** The bytes a run writes to a file of the project, as text. */
function writtenBy(text: string, file: string): string {
  const { project } = new Ran(text);
  const bytes = project.file(file);
  if (bytes === undefined) throw new Error(`${file} was not written`);
  // (A picture is no text: each of its bytes is one character here.)
  return Buffer.from(bytes).toString(file.endsWith(".svg") ? "utf8" : "latin1");
}
const SIZE = "[180, 110]";
/** The file **Save** writes, and the file of the statement it shows, put after the plot. */
function both(
  ran: Ran,
  line: number,
  saving: Saving,
  format: Format = "svg",
): { saved: string; run: string; said: string } {
  const plot = ran.plot(line);
  const theme = ran.laid(line).themed ? null : "screen";
  const sent = withExport(ran.text, plot, format, SIZE, theme, saving.seen);
  const said = exportStatement(plot, format, SIZE, theme, saving.seen);
  const lines = ran.text.split("\n");
  const pasted = [...lines.slice(0, plot.last), said, ...lines.slice(plot.last)].join("\n");
  const file = /\.export\("(output\/[^"]+)"/.exec(said)![1]!;
  return { saved: writtenBy(sent.text, sent.file), run: writtenBy(pasted, file), said };
}

/** The view of a drag over the middle of the first panel of a plot, or `null` where it has no such axis. */
function near(ran: Ran, line: number): PlotView | null {
  const { frame } = ran.laid(line);
  const panel = frame.panels[0];
  if (panel === undefined) return null;
  const at = (across: number, down: number) => ({
    left: panel.left + across * panel.width,
    top: panel.top + down * panel.height,
  });
  return zoomed(PLAIN, frame, panel, waysOf(ran.scene(line), frame), at(0.2, 0.15), at(0.7, 0.8));
}
/** The view with the group of the first key of the legend hidden, or `null` where it has none. */
function without(ran: Ran, line: number): PlotView | null {
  const key = ran.laid(line).frame.keys.find((one) => keyOf(one) !== null);
  return key === undefined ? null : toggled(PLAIN, key);
}

let plots: Ran;
beforeAll(() => {
  plots = new Ran(readFileSync(new URL(`tests/sandbox/${SCRIPT}`, root), "utf8"));
}, 120_000);

const LINES = readFileSync(new URL(`tests/sandbox/${SCRIPT}`, root), "utf8").split("\n");
/** The plots of the project of plots, by the line each begins on: one or more of every kind. */
const KINDS: [number, string][] = [
  "y2019.histogram(",
  "y2019.density(",
  "y2019.boxplot(",
  "firms.bar(",
  "y2019.scatter(",
  "y2019.qq_plot(",
  "y2019.heatmap(",
  "yearly.line(",
  "fit.coef_plot(",
].map((begins): [number, string] => [
  LINES.findIndex((line) => line.startsWith(begins)) + 1,
  begins,
]);
for (const [at, line] of LINES.entries()) {
  if (!/^\s+\..*\.?plot\(/.test(line)) continue;
  // The statement begins on the last line before it that is not one of its calls.
  let from = at;
  while (/^\s/.test(LINES[from]!)) from -= 1;
  if (!KINDS.some(([one]) => one === from + 1)) {
    KINDS.push([from + 1, `${LINES[from]} ${line.trim()}`]);
  }
}
KINDS.sort(([a], [b]) => a - b);

describe("each kind of figure of the samples", () => {
  it("is every plot the project draws", () => {
    expect(KINDS.map(([line]) => line)).toEqual(plots.done.plots.map((plot) => plot.line));
  });

  it.each(KINDS)(
    "line %i, %s: zoomed, the statement's file is the file saved",
    async (line) => {
      const view = near(plots, line);
      // An axis of categories takes no limits, and no more does a plot bent round a centre.
      if (view === null) {
        const { frame } = plots.laid(line);
        const ways = waysOf(plots.scene(line), frame);
        expect(ways).toEqual({ across: false, up: false });
        return;
      }
      const saving = await plots.saving(line, view);
      expect(saving).toMatchObject({ left: false, kept: false, none: false });
      const { saved, run, said } = both(plots, line, saving);
      expect(said).toMatch(/\n {4}\.scale_[xy]\(.*limits: \[/);
      expect(run).toBe(saved);
      // Where the reader set both axes and no mark is spread at random, it is the figure shown.
      const jitter = /jitter:/.test(plots.plot(line).source);
      if (view.x !== null && view.y !== null && !jitter) {
        expect(saved).toBe(plots.laid(line, view).svg);
      }
    },
    60_000,
  );

  it.each(KINDS)(
    "line %i, %s: a group hidden, the statement's file is the file saved",
    async (line) => {
      const view = without(plots, line);
      if (view === null) return;
      const saving = await plots.saving(line, view);
      expect(saving).toMatchObject({ left: true, kept: false, none: false });
      const { saved, run, said } = both(plots, line, saving);
      expect(said).toMatch(/\.where\(/);
      expect(run).toBe(saved);
    },
    60_000,
  );
});

// What the samples have none of: dates, a scale said in the script, rows with no category, a
// plot made of a plot, a frame of a layer's own, two legends, and plots made from models.
const HARDER = `let t = frame(a = [1.0, 2, 3, 4, 5, 6, 7, 8], b = [1.0, 10, 100, 20, 30, 40, 55, 70], g = ["u", "v", "w", NA, "v", "u", "w", "v"], k = [true, false, true, true, false, false, true, false], d = [date("2020-01-01"), date("2020-02-01"), date("2020-03-01"), date("2020-04-01"), date("2020-05-01"), date("2020-06-01"), date("2020-07-01"), date("2020-08-01")])
let few = t.where(a > 5)
let start = t.plot(x: a, y: b, color: g)
let logged = start.points().scale_y(type: log, breaks: [1, 10, 100], labels: ["one", "ten", "many"])
let days = t.plot(x: d, y: b, color: k).lines().scale_x(labels: "%b %Y")
let own = start.points().text(data: few, label: g) // its own frame
let two = plot(t, x: a, y: b, color: g, shape: k).points()
let dashed = t.plot(x: a, y: b).lines(linetype: k)
let y2019 = dataset(wages).drop_missing(wage).where(year == 2019).add(lwage = log(wage))
let terms = coef_plot([y2019.reg(lwage ~ educ), y2019.reg(lwage ~ educ + exper)])
`;
const HARD: Record<string, number> = Object.fromEntries(
  HARDER.split("\n").flatMap((line, at) => {
    const name = /^let (\w+)/.exec(line)?.[1];
    return name === undefined ? [] : [[name, at + 1]];
  }),
);

describe("the statement of a figure as it is shown", () => {
  let hard: Ran;
  beforeAll(() => {
    hard = new Ran(HARDER);
  }, 60_000);
  const said = async (name: string, view: PlotView) => {
    const saving = await hard.saving(HARD[name]!, view);
    const files = both(hard, HARD[name]!, saving);
    expect(files.run, name).toBe(files.saved);
    return { saving, ...files };
  };
  const hiding = (name: string, label: string, scale?: string): PlotView => {
    const key = hard.laid(HARD[name]!).frame.keys.find((one) => {
      const of = keyOf(one);
      if (of === null || (scale !== undefined && of.scale !== scale)) return false;
      return (
        hard.scene(HARD[name]!).scales.find((each) => each.id === of.scale)!.labels[
          of.place - 1
        ] === label
      );
    });
    expect(key, `${name} has a key ${label}`).toBeDefined();
    return toggled(PLAIN, key!);
  };

  it("keeps what the script says of an axis it zooms", async () => {
    const view = near(hard, HARD.logged!)!;
    const { said: text, saved } = await said("logged", view);
    expect(text).toMatch(
      /type: log, limits: \[.*\], breaks: \[1, 10, 100\], labels: \["one", "ten", "many"\]/,
    );
    expect(saved).toBe(hard.laid(HARD.logged!, view).svg);
    const days = near(hard, HARD.days!)!;
    const dated = await said("days", days);
    expect(dated.said).toMatch(/\.scale_x\(limits: \[date(time)?\("2020-/);
    expect(dated.said).toContain('labels: "%b %Y"');
  });

  it("writes a plot made of a plot out from its frame, and keeps the rows with no category", async () => {
    const { said: text, saving } = await said("logged", hiding("logged", "u"));
    expect(saving.left).toBe(true);
    expect(text).toContain(
      't.where(g != "u" || is_missing(g)).plot(x: a, y: b, color: g).points()',
    );
    expect((await said("logged", hiding("logged", "NA"))).said).toContain(
      "t.where(!is_missing(g)).plot(",
    );
    expect(
      (await said("logged", alone(PLAIN, hard.laid(HARD.logged!).frame, keyFor("logged", "NA"))))
        .said,
    ).toContain("t.where(is_missing(g)).plot(");
  });
  const keyFor = (name: string, label: string) => {
    const view = hiding(name, label);
    return hard.laid(HARD[name]!).frame.keys.find((one) => {
      const of = keyOf(one);
      return (
        of !== null && of.place === view.hidden[0]!.place && of.scale === view.hidden[0]!.scale
      );
    })!;
  };

  it("leaves the rows out of a layer's own frame too, and is right with a comment in the script", async () => {
    const { said: text } = await said("own", hiding("own", "v"));
    expect(text).toContain('t.where(g != "v" || is_missing(g)).plot(');
    expect(text).toMatch(/data: few\.where\(g [!=]= "[uvw]"\)/);
  });

  it("leaves out the rows of two legends, and says that types of line are dealt afresh", async () => {
    const first = hiding("two", "v", "color");
    const second = hiding("two", "true", "shape");
    const { said: text } = await said("two", {
      ...first,
      hidden: [...first.hidden, ...second.hidden],
    });
    expect(text).toMatch(/^plot\(t\.where\(.*g != "v".* && k == false\), x: a/);
    expect((await said("dashed", hiding("dashed", "false"))).saving.lines).toBe(true);
    expect((await said("dashed", hiding("dashed", "true"))).saving.lines).toBe(false);
  });

  it("keeps the axes and the colours the figure has", async () => {
    // Nothing is worked out from the rows of these points, so each point that stays is in the
    // file as it is in the figure: in its colour, and at its place to the fineness the limits
    // the engine fitted are written in, a two-thousandth of the axis (a third of a point here). (The legend of the
    // file has the groups that stay alone, so with its widest name gone, as `NA` here, it is
    // narrower and the panel wider.)
    for (const [label, stay] of [
      ["u", 6],
      ["v", 5],
      ["w", 6],
    ] as const) {
      const view = hiding("logged", label);
      const { saved } = await said("logged", view);
      const points = (svg: string) =>
        [...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="[^"]+" fill="([^"]+)"/g)].map(
          ([, x, y, fill]) => ({ x: Number(x), y: Number(y), fill }),
        );
      const shown = points(hard.laid(HARD.logged!, view).svg);
      const kept = points(saved).filter((one) =>
        shown.some(
          (point) =>
            point.fill === one.fill &&
            Math.abs(point.x - one.x) < 0.3 &&
            Math.abs(point.y - one.y) < 0.3,
        ),
      );
      expect(kept.length, label).toBeGreaterThanOrEqual(stay);
    }
  });

  it("saves the same in PNG and in PDF as its statement does", async () => {
    const line = HARD.logged!;
    const saving = await hard.saving(line, {
      ...near(hard, line)!,
      hidden: hiding("logged", "u").hidden,
    });
    expect(saving.left).toBe(true);
    for (const format of ["png", "pdf"] satisfies Format[]) {
      const { saved, run } = both(hard, line, saving, format);
      expect(saved.length).toBeGreaterThan(1000);
      expect(run === saved, format).toBe(true);
    }
  });

  it("has every group of a plot of models, with the limits of its zoom", async () => {
    const keys = hard.laid(HARD.terms!).frame.keys;
    const hidden = toggled(
      near(hard, HARD.terms!)!,
      keys.find((one) => keyOf(one) !== null)!,
    );
    const { saving, said: text } = await said("terms", hidden);
    expect(saving).toMatchObject({ left: false, kept: true, none: false });
    expect(text).toMatch(/^terms\n {4}\.scale_[xy]\(limits: /);
  });
});
