import { describe, expect, it } from "vitest";
import {
  GROUNDS,
  SAVED_IN,
  exportStatement,
  groundOf,
  keyOf,
  nameOf,
  sizeArgument,
  themeSaved,
  withExport,
  withExports,
  type PlotStatement,
} from "./figures";
import {
  compared,
  countOf,
  grouped,
  keptAfter,
  keyAfter,
  known,
  lineOf,
  listed,
  moved,
  narrowed,
  ordered,
  pathAfter,
  renamed,
  shortName,
  toggled,
} from "./viewer";
import { figureKey, idOf, ofScript, plotsOf, themeKey } from "./figures";
import { begin, end, hear, type Run } from "../output/run";

const MAIN = "scripts/main.zeff";

const plot = (line: number, source: string, script = MAIN): PlotStatement => ({
  script,
  id: idOf(script, source),
  bare: source,
  line,
  last: line,
  kind: "",
  source,
  title: source,
});
const a = plot(3, "schooling");
const b = plot(7, "shape");
const c = plot(9, "w.plot(x: a)\n    .points()");
const sources = (plots: PlotStatement[]) => plots.map((one) => one.source);

describe("the gallery strip", () => {
  it("keeps its order from run to run, and puts a new plot at the end", () => {
    expect(sources(ordered([a, b, c], []))).toEqual([a.source, b.source, c.source]);
    expect(sources(ordered([a, b, c], [b.id, a.id]))).toEqual([b.source, a.source, c.source]);
    // As a view file of 0.3.2 names them, by their statements alone: the order is kept.
    expect(sources(ordered([a, b, c], [b.source, a.source]))).toEqual([
      b.source,
      a.source,
      c.source,
    ]);
    // A plot the order names that the run no longer has is simply not there.
    expect(sources(ordered([a], ["gone", a.source]))).toEqual([a.source]);
  });

  it("moves a plot to another place", () => {
    expect(moved(["x", "y", "z"], 0, 2)).toEqual(["y", "z", "x"]);
    expect(moved(["x", "y", "z"], 2, 0)).toEqual(["z", "x", "y"]);
    expect(moved(["x", "y", "z"], 1, 1)).toEqual(["x", "y", "z"]);
    expect(moved(["x", "y"], 0, 5)).toEqual(["x", "y"]);
  });
});

describe("the plots compared", () => {
  it("are pinned and unpinned, four at most", () => {
    expect(toggled([], "x")).toEqual(["x"]);
    expect(toggled(["x", "y"], "x")).toEqual(["y"]);
    expect(toggled(["1", "2", "3", "4"], "5")).toEqual(["1", "2", "3", "4"]);
    expect(toggled(["1", "2", "3", "4"], "2")).toEqual(["1", "3", "4"]);
  });

  it("are shown side by side from two of them on, in the strip's order", () => {
    expect(compared([a, b, c], [])).toEqual([]);
    expect(compared([a, b, c], [b.id])).toEqual([]);
    expect(sources(compared([b, a, c], [a.id, b.id]))).toEqual([b.source, a.source]);
    expect(compared([a, b], ["gone", a.id])).toEqual([]);
    // The pins of a view file of 0.3.2, which names a plot by its statement alone.
    expect(sources(compared([b, a, c], [a.source, b.source]))).toEqual([b.source, a.source]);
  });
});

describe("a figure at a named page", () => {
  it("is asked of the engine by the page's own word", () => {
    expect(keyOf({ line: 3, page: "one_column" })).toBe("3@one_column");
    expect(sizeArgument({ line: 3, page: "slide" })).toBe("slide");
    expect(sizeArgument({ line: 3, width: 96, height: 192 })).toBe("[25.4, 50.8]");
    expect(
      withExports("schooling\n", [plot(1, "schooling")], [{ line: 1, page: "two_column" }]).text,
    ).toBe('schooling\n(schooling\n).export("zemp-figure-1.svg", size: two_column)\n');
  });
});

describe("saving a figure", () => {
  it("runs the script with one export of the format and size chosen", () => {
    expect(withExport("let p = 1\np\n", plot(2, "p"), "pdf", "one_column")).toEqual({
      text: 'let p = 1\np\n(p\n).export("zemp-export.pdf", size: one_column)\n',
      file: "output/zemp-export.pdf",
    });
  });

  it("writes the export straight after the plot's own statement, where its name is still its own", () => {
    // Release 0.3, step 7b. A name bound again further down holds another plot at the end of
    // the script, and a statement further down may fail: the file is written before either.
    const script = 'let p = 1\nlet p = 2\nerror("stop")\n';
    expect(withExport(script, plot(1, "p"), "png", "[120, 80]").text).toBe(
      'let p = 1\n(p\n).export("zemp-export.png", size: [120, 80])\nlet p = 2\nerror("stop")\n',
    );
    // After the last line of a statement written over several.
    expect(
      withExport(
        "d.plot(x: a)\n    .points()\nprint(1)\n",
        { ...plot(1, "x"), last: 2 },
        "svg",
        "slide",
      ).text,
    ).toBe('d.plot(x: a)\n    .points()\n(x\n).export("zemp-export.svg", size: slide)\nprint(1)\n');
    // A script with no line break at its end, and an empty one.
    expect(withExport("p", plot(1, "p"), "svg", "slide").text).toBe(
      'p\n(p\n).export("zemp-export.svg", size: slide)\n',
    );
    expect(withExport("", plot(1, "p"), "svg", "slide").text).toBe(
      '(p\n).export("zemp-export.svg", size: slide)\n',
    );
  });

  it("offers the statement that does the same, named after the plot where it has a name", () => {
    expect(nameOf(a)).toBe("schooling");
    expect(nameOf(c)).toBe("figure-line-9");
    expect(exportStatement(a, "svg", "one_column")).toBe(
      'schooling.export("output/schooling.svg", size: one_column)',
    );
    expect(exportStatement(c, "png", "[120, 80]")).toBe(
      '(w.plot(x: a)\n    .points()\n).export("output/figure-line-9.png", size: [120, 80])',
    );
  });
});

describe("the theme of a plot shown and saved", () => {
  // Open decision #349, points 4 and 5; release 0.4, step 5.
  const unthemed = { theme: "screen", themed: false };
  const named = { theme: "slide", themed: true };

  it("is `screen` for a saved figure of a plot whose script names none, where the screen's look is chosen", () => {
    expect(SAVED_IN).toEqual(["screen", "journal"]);
    expect(themeSaved(unthemed, "screen")).toBe("screen");
    // `journal` is what `export` writes with no theme named: the statement says nothing.
    expect(themeSaved(unthemed, "journal")).toBeNull();
    // A plot whose script names a theme is saved in it, whatever is chosen.
    expect(themeSaved(named, "screen")).toBeNull();
    expect(themeSaved(named, "journal")).toBeNull();
    expect(themeSaved({ theme: "screen", themed: true }, "screen")).toBeNull();
    // Until the engine has said which the plot is, nothing is added.
    expect(themeSaved(undefined, "screen")).toBeNull();
  });

  it("is named by the statement that saves the figure, and by the run that writes the file", () => {
    expect(exportStatement(a, "svg", "one_column", "screen")).toBe(
      'schooling.theme(screen).export("output/schooling.svg", size: one_column)',
    );
    expect(exportStatement(c, "png", "[120, 80]", "screen")).toBe(
      '(w.plot(x: a)\n    .points()\n).theme(screen).export("output/figure-line-9.png", size: [120, 80])',
    );
    expect(exportStatement(a, "svg", "one_column", null)).toBe(
      exportStatement(a, "svg", "one_column"),
    );
    expect(withExport("let p = 1\np\n", plot(2, "p"), "pdf", "one_column", "screen")).toEqual({
      text: 'let p = 1\np\n(p\n).theme(screen).export("zemp-export.pdf", size: one_column)\n',
      file: "output/zemp-export.pdf",
    });
  });

  it("gives a figure a name of its own in the dark form, and the light form the name it had", () => {
    expect(keyOf({ line: 3, width: 400, height: 250, form: "light" })).toBe("3@400x250");
    expect(keyOf({ line: 3, width: 400, height: 250, form: "dark" })).toBe("3@400x250@dark");
    expect(keyOf({ line: 3, page: "slide", form: "dark" })).toBe("3@slide@dark");
    expect(keyOf({ line: 3, page: "slide" })).toBe("3@slide");
  });

  it("reads the ground a figure paints itself on", () => {
    const figure = (fill: string) =>
      `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="10pt" height="10pt" viewBox="0 0 10 10">\n<g id="background">\n<rect x="0" y="0" width="10" height="10" fill="${fill}"/>\n</g>\n<g id="grid">\n<rect x="1" y="1" width="2" height="2" fill="#0072B2"/>\n</g>\n</svg>`;
    expect(groundOf(figure("#FFFFFF"))).toBe("#ffffff");
    expect(groundOf(figure("#15171D"))).toBe(GROUNDS.dark);
    expect(GROUNDS.light).toBe("#ffffff");
    expect(groundOf('<svg><rect fill="#0072B2"/></svg>')).toBeNull();
  });
});

/**
 * A run of a script that has ended: each statement by its line and what it printed, a plot's
 * summary for a statement that ended in one.
 */
function ranOf(
  script: string,
  text: string,
  statements: [number, string][],
  number: number,
  clock: string,
): Run {
  const run = begin(script, text, 0, clock);
  run.number = number;
  hear(
    run,
    {
      type: "ranges",
      statements: statements.map(([line]) => ({ line, end: line, kind: "statement" as const })),
    },
    0,
  );
  statements.forEach(([line, printed], at) => {
    hear(run, { type: "started", statement: at + 1, of: statements.length, line }, 1);
    hear(run, { type: "output", stdout: printed, stderr: "" }, 1);
    hear(
      run,
      { type: "finished", statement: at + 1, of: statements.length, line, failed: false },
      1,
    );
  });
  end(
    run,
    {
      exitCode: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
      written: [],
      stopped: false,
    },
    2,
  );
  return run;
}

const PLOTS = "scripts/plots.zeff";
const IV = "scripts/instruments.zeff";
const PAPER = "scripts/paper.zeff";
/** The scripts of the Scratch project in the order of its Project pane. */
const scripts = [IV, MAIN, PAPER, PLOTS];
/** `main.zeff` drew two plots at 10:12, `plots.zeff` three at 10:20, and `instruments.zeff` none at 10:16. */
const runs = (): Record<string, Run> => ({
  [PLOTS]: ranOf(
    PLOTS,
    "hist\nbox\nqq\n",
    [
      [1, "plot · y2019 · lwage\n"],
      [2, "plot · y2019 · lwage by industry\n"],
      [3, "plot · y2019 · quantiles of lwage\n"],
    ],
    3,
    "10:20",
  ),
  [MAIN]: ranOf(
    MAIN,
    "shape\nprint(1)\nschooling\n",
    [
      [1, "plot · wages · lwage\n"],
      [2, "1\n"],
      [3, "plot · y2019 · lwage against educ\n"],
    ],
    1,
    "10:12",
  ),
  [IV]: ranOf(IV, "print(2)\n", [[1, "2\n"]], 2, "10:16"),
});
const heads = (groups: ReturnType<typeof grouped>) =>
  groups.map((group) => [group.name, group.clock, group.number, group.plots.map((p) => p.bare)]);

describe("the plots of every script's latest run (open decision #298)", () => {
  it("are grouped by script in the order of the Project pane, each group headed by its script and the time of its run; a script with no plot or no run has no group", () => {
    expect(heads(grouped(scripts, runs(), []))).toEqual([
      ["main.zeff", "10:12", 1, ["shape", "schooling"]],
      ["plots.zeff", "10:20", 3, ["hist", "box", "qq"]],
    ]);
    // The order is the pane's, whichever script ran first.
    expect(grouped([PLOTS, MAIN], runs(), []).map((group) => group.script)).toEqual([PLOTS, MAIN]);
    // Nothing run, nothing kept.
    expect(grouped(scripts, {}, [])).toEqual([]);
    // A script the pane has not listed yet comes after those it has, and is not lost.
    expect(grouped([MAIN], runs(), []).map((group) => group.script)).toEqual([MAIN, PLOTS]);
  });

  it("names every plot with its script, so that two scripts may both draw `shape`", () => {
    const both = {
      [MAIN]: ranOf(MAIN, "shape\n", [[1, "plot · wages · lwage\n"]], 1, "10:12"),
      [PLOTS]: ranOf(PLOTS, "shape\n", [[1, "plot · firms · size\n"]], 2, "10:20"),
    };
    const ids = grouped(scripts, both, []).flatMap((group) => group.plots.map((p) => p.id));
    expect(ids).toEqual([idOf(MAIN, "shape"), idOf(PLOTS, "shape")]);
    expect(new Set(ids).size).toBe(2);
    // Their figures and the engine's word on their themes are kept apart too.
    expect(figureKey(MAIN, { line: 1, width: 440, height: 273 })).toBe(`${MAIN}\n1@440x273`);
    expect(figureKey(MAIN, { line: 1, page: "slide", form: "dark" })).toBe(`${MAIN}\n1@slide@dark`);
    expect(themeKey(PLOTS, 1)).toBe(`${PLOTS}\n1`);
    expect(ofScript(figureKey(MAIN, { line: 1, page: "slide" }), MAIN)).toBe(true);
    expect(ofScript(figureKey(MAIN, { line: 1, page: "slide" }), PLOTS)).toBe(false);
    // A script whose path begins as another's is not that other.
    expect(ofScript(themeKey("scripts/main.zeff.old.zeff", 1), MAIN)).toBe(false);
  });

  it("replaces one script's group alone when that script runs again", () => {
    const kept = runs();
    const before = grouped(scripts, kept, []);
    kept[MAIN] = ranOf(MAIN, "shape\n", [[1, "plot · wages · lwage\n"]], 4, "10:31");
    const after = grouped(scripts, kept, []);
    expect(heads(after)).toEqual([
      ["main.zeff", "10:31", 4, ["shape"]],
      ["plots.zeff", "10:20", 3, ["hist", "box", "qq"]],
    ]);
    expect(after[1]).toEqual(before[1]);
    // A run that drew no plot takes its script's group away, and leaves the other's.
    kept[MAIN] = ranOf(MAIN, "print(1)\n", [[1, "1\n"]], 5, "10:40");
    expect(grouped(scripts, kept, []).map((group) => group.script)).toEqual([PLOTS]);
  });

  it("holds no group for a script while its run is going: it has drawn nothing yet", () => {
    const kept = runs();
    const going = begin(MAIN, "shape\n", 0, "10:50");
    kept[MAIN] = going;
    expect(grouped(scripts, kept, []).map((group) => group.script)).toEqual([PLOTS]);
    expect(listed(scripts, kept).find((one) => one.script === MAIN)?.plots).toBeNull();
  });

  it("keeps each group in the strip's own order, a plot moved only among its script's", () => {
    const order = [idOf(PLOTS, "qq"), idOf(MAIN, "schooling"), idOf(PLOTS, "hist")];
    expect(heads(grouped(scripts, runs(), order))).toEqual([
      ["main.zeff", "10:12", 1, ["schooling", "shape"]],
      ["plots.zeff", "10:20", 3, ["qq", "hist", "box"]],
    ]);
  });

  it("shows every script's groups, or one script's alone", () => {
    const groups = grouped(scripts, runs(), []);
    expect(narrowed(groups, null)).toEqual(groups);
    expect(narrowed(groups, PLOTS).map((group) => group.script)).toEqual([PLOTS]);
    // A script with no plot, held alone, shows none: the place then says so.
    expect(narrowed(groups, IV)).toEqual([]);
    expect(narrowed(groups, PAPER)).toEqual([]);
  });

  it("lists every script in the menu with its count of plots and the time of its run, or as having no plot, or as not run", () => {
    const lines = listed(scripts, runs());
    expect(lines.map((one) => [one.name, one.plots, one.clock])).toEqual([
      ["instruments.zeff", 0, "10:16"],
      ["main.zeff", 2, "10:12"],
      ["paper.zeff", null, ""],
      ["plots.zeff", 3, "10:20"],
    ]);
    expect(lines.map(lineOf)).toEqual([
      "instruments.zeff · no plot · ran 10:16",
      "main.zeff · 2 plots · ran 10:12",
      "paper.zeff · not run",
      "plots.zeff · 3 plots · ran 10:20",
    ]);
    expect([countOf(0), countOf(1), countOf(23)]).toEqual(["no plot", "1 plot", "23 plots"]);
  });

  it("names a script by its file, and by its whole path where another folder has a file of the same name", () => {
    expect(shortName(MAIN, scripts)).toBe("main.zeff");
    const twice = [MAIN, "old/main.zeff", PLOTS];
    expect(twice.map((script) => shortName(script, twice))).toEqual([
      MAIN,
      "old/main.zeff",
      "plots.zeff",
    ]);
    // No two lines of the menu read the same, whatever the folders hold.
    const lines = listed(twice, {}).map(lineOf);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

describe("a script renamed, moved or deleted (open decision #298, point 4)", () => {
  it("keeps its run under its new path when renamed, and those of the other scripts as they were", () => {
    const kept = runs();
    const after = keptAfter(kept, MAIN, "scripts/wages.zeff");
    expect(Object.keys(after).sort()).toEqual([IV, PLOTS, "scripts/wages.zeff"].sort());
    expect(after["scripts/wages.zeff"]).toBe(kept[MAIN]);
    expect(after[PLOTS]).toBe(kept[PLOTS]);
  });

  it("takes its run with it when deleted, and those of a folder with the folder", () => {
    expect(Object.keys(keptAfter(runs(), MAIN, null)).sort()).toEqual([IV, PLOTS].sort());
    expect(keptAfter(runs(), "scripts", null)).toEqual({});
    // A folder renamed carries every script in it.
    expect(Object.keys(keptAfter(runs(), "scripts", "code")).sort()).toEqual(
      ["code/instruments.zeff", "code/main.zeff", "code/plots.zeff"].sort(),
    );
    // A file that is no script of a run changes nothing.
    const kept = runs();
    expect(keptAfter(kept, "data/wages.csv", null)).toEqual(kept);
  });

  it("gives a path after the change: its own new one, one inside a folder moved, or none", () => {
    expect(pathAfter(MAIN, MAIN, "scripts/wages.zeff")).toBe("scripts/wages.zeff");
    expect(pathAfter(MAIN, "scripts", "code")).toBe("code/main.zeff");
    expect(pathAfter(MAIN, MAIN, null)).toBeNull();
    expect(pathAfter(MAIN, "scripts", null)).toBeNull();
    expect(pathAfter(PLOTS, MAIN, null)).toBe(PLOTS);
    // A path that only begins as the other does is another file.
    expect(pathAfter("scripts/main.zeff.bak", MAIN, null)).toBe("scripts/main.zeff.bak");
  });

  it("carries a plot's name, its figures and its theme to the script's new path, and lets them go with a script deleted", () => {
    const id = idOf(MAIN, "schooling");
    expect(keyAfter(id, MAIN, "scripts/wages.zeff")).toBe(idOf("scripts/wages.zeff", "schooling"));
    expect(keyAfter(id, MAIN, null)).toBeNull();
    expect(keyAfter(id, PLOTS, null)).toBe(id);
    const figure = figureKey(MAIN, { line: 3, width: 440, height: 273, form: "dark" });
    expect(keyAfter(figure, "scripts", "code")).toBe(
      figureKey("code/main.zeff", { line: 3, width: 440, height: 273, form: "dark" }),
    );
    expect(keyAfter(themeKey(MAIN, 3), MAIN, null)).toBeNull();
    // A name of 0.3.2 holds no script, on one line or on several: it is as it was.
    expect(keyAfter("schooling", MAIN, null)).toBe("schooling");
    expect(keyAfter(c.bare, MAIN, null)).toBe(c.bare);
    // A plot of a statement of several lines, named with its script, follows its script.
    expect(keyAfter(c.id, MAIN, "scripts/wages.zeff")).toBe(idOf("scripts/wages.zeff", c.bare));
  });
});

describe("a view file of 0.3.2, whose plots are named by their statements alone", () => {
  const other = plot(4, "shape", PLOTS);

  it("still names its plots: the plot shown, the pins and the order", () => {
    expect(known(["shape"], b)).toBe(0);
    expect(known([b.id], b)).toBe(0);
    expect(known(["gone", "schooling"], a)).toBe(1);
    expect(known([other.id], b)).toBe(-1);
  });

  it("is written with scripts once a pin or the order is changed, and keeps what names no plot now", () => {
    expect(renamed(["shape", "gone", a.id], [a, b])).toEqual([b.id, "gone", a.id]);
    // A name that two scripts' plots answer to becomes both, each once.
    expect(renamed(["shape"], [b, other])).toEqual([b.id, other.id]);
    expect(renamed([b.id, "shape"], [b, other])).toEqual([b.id, other.id]);
    // A plot unpinned is unpinned, however the file named it.
    expect(toggled(renamed(["shape", "schooling"], [a, b]), b.id)).toEqual([a.id]);
  });

  it("finds the plots of a run by the names 0.3.2 gave them", () => {
    const run = runs()[MAIN] as Run;
    const [shape, schooling] = plotsOf(run);
    expect([shape?.bare, schooling?.bare]).toEqual(["shape", "schooling"]);
    expect(sources(ordered(plotsOf(run), ["schooling"]))).toEqual(["schooling", "shape"]);
  });
});
