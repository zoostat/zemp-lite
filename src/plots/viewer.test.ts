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
import { compared, moved, ordered, toggled } from "./viewer";

const plot = (line: number, source: string): PlotStatement => ({
  id: source,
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
    expect(compared([a, b, c], [b.source])).toEqual([]);
    expect(sources(compared([b, a, c], [a.source, b.source]))).toEqual([b.source, a.source]);
    expect(compared([a, b], ["gone", a.source])).toEqual([]);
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
