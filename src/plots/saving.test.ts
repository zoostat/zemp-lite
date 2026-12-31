import { describe, expect, it, vi } from "vitest";
import { exportStatement, withExport, type PlotStatement } from "./figures";
import { AS_MADE, expressionOf, savingOf, withRows, type Writes } from "./saving";
import { PLAIN, type PlotView } from "./view";

const plot = (source: string, line: number, last = line): PlotStatement => ({
  script: "scripts/main.zeff",
  id: source,
  bare: source,
  line,
  last,
  source,
  title: "",
  kind: "",
});
const NOTHING: Writes = { calls: [], rows: null, own: [], none: false, lines: false };
const none = () => null;
const ROWS = { rows: "female == 1", own: [] };

describe("the expression of a statement", () => {
  it("is what it binds, or the statement itself", () => {
    expect(expressionOf("let p = y.scatter(a, b)")).toBe("y.scatter(a, b)");
    expect(expressionOf("p = y.scatter(a, b)")).toBe("y.scatter(a, b)");
    expect(expressionOf("y\n    .plot(x: a)\n")).toBe("y\n    .plot(x: a)");
    // A condition in a call is no binding.
    expect(expressionOf("y.where(a == 1).scatter(a, b)")).toBe("y.where(a == 1).scatter(a, b)");
  });
});

describe("the rows of a hidden group left out", () => {
  it("stand on the frame, before the call that makes the plot of it", () => {
    expect(withRows("yearly.line(year, m, color: female)", 1, ROWS, none)).toBe(
      "yearly.where(female == 1).line(year, m, color: female)",
    );
    // After what else is done to the frame, and never inside a call of it.
    expect(
      withRows(
        "let p = w.where(a > 1).aggregate(m = mean(b), by: c).plot(x: c, y: m)",
        1,
        ROWS,
        none,
      ),
    ).toBe("w.where(a > 1).aggregate(m = mean(b), by: c).where(female == 1).plot(x: c, y: m)");
  });

  it("stand on a line of their own where the chain is written so", () => {
    expect(withRows("means\n    .plot(x: a, y: b)\n    .lines()", 1, ROWS, none)).toBe(
      "means\n    .where(female == 1)\n    .plot(x: a, y: b)\n    .lines()",
    );
  });

  it("stand on the first thing given, where the plot is made by a function", () => {
    expect(withRows("plot(t.head(5), x: a, y: b).points()", 1, ROWS, none)).toBe(
      "plot(t.head(5).where(female == 1), x: a, y: b).points()",
    );
    expect(withRows("plot(data: t, x: a)", 1, ROWS, none)).toBeNull();
  });

  it("stand on the frame of each layer that has its own, and on no other", () => {
    const source =
      "y\n    .plot(x: a, y: b, color: g)\n    .points()\n    .ribbon(data: by_a, low: l, high: h)\n    .text(data: ends.where(a > 3),\n          label: g)";
    expect(withRows(source, 1, { rows: 'g != "x"', own: [null, 'g != "x"'] }, none)).toBe(
      'y\n    .where(g != "x")\n    .plot(x: a, y: b, color: g)\n    .points()\n    .ribbon(data: by_a, low: l, high: h)\n    .text(data: ends.where(a > 3).where(g != "x"),\n          label: g)',
    );
    // As many frames in the statement as the engine has layers with one, or nothing.
    expect(withRows(source, 1, { rows: null, own: ["g == 1"] }, none)).toBeNull();
  });

  it("are written into the statement that bound the plot, as often as it takes", () => {
    const lines: Record<string, { source: string; line: number }[]> = {
      base: [
        { source: "let base = y.plot(x: a, y: b, color: g)", line: 2 },
        { source: "let base = z.plot(x: a, y: b)", line: 9 },
      ],
      both: [{ source: "let both = base.points().lines()", line: 5 }],
    };
    const bound = (name: string, before: number) =>
      (lines[name] ?? []).filter((one) => one.line < before).at(-1) ?? null;
    expect(withRows("both", 7, ROWS, bound)).toBe(
      "y.where(female == 1).plot(x: a, y: b, color: g).points().lines()",
    );
    // The name as it was bound at that line, not as it was bound further down.
    expect(withRows("base\n    .points()", 10, ROWS, bound)).toBe(
      "z.where(female == 1).plot(x: a, y: b)\n    .points()",
    );
    expect(withRows("m.coef_plot()", 7, ROWS, bound)).toBeNull();
  });

  it("are not misled by a text, a name in backticks or a comment", () => {
    expect(
      withRows('y.where(s == ".plot(").histogram(`a .plot( b`) // y.plot(x: a)', 1, ROWS, none),
    ).toBe('y.where(s == ".plot(").where(female == 1).histogram(`a .plot( b`) // y.plot(x: a)');
  });
});

describe("the statement of a figure as it is shown", () => {
  const seen = { expression: "y.scatter(a, b)", calls: [".scale_x(limits: [2, 5])"] };
  it("has a call to a line: the plot, its limits, its theme and its file", () => {
    expect(exportStatement(plot("p", 3), "pdf", "one_column", "screen", seen)).toBe(
      'y.scatter(a, b)\n    .scale_x(limits: [2, 5])\n    .theme(screen)\n    .export("output/p.pdf", size: one_column)',
    );
    expect(exportStatement(plot("p", 3), "pdf", "one_column", null, seen)).not.toContain("theme");
  });
  it("is in brackets where it holds a comment, which would swallow what follows", () => {
    expect(
      exportStatement(plot("p", 3), "svg", "slide", null, { ...seen, expression: "p // mine" }),
    ).toBe('(p // mine\n)\n    .scale_x(limits: [2, 5])\n    .export("output/p.svg", size: slide)');
  });
  it("is what is run to save it, after the plot's own statement, to a file of the app's", () => {
    const text = "let y = d\ny.scatter(a, b)\nlet y = e\n";
    const sent = withExport(text, plot("y.scatter(a, b)", 2), "svg", "slide", "screen", seen);
    expect(sent).toEqual({
      text: 'let y = d\ny.scatter(a, b)\ny.scatter(a, b)\n    .scale_x(limits: [2, 5])\n    .theme(screen)\n    .export("zemp-export.svg", size: slide)\nlet y = e\n',
      file: "output/zemp-export.svg",
    });
  });
});

describe("what Save saves", () => {
  const text = "let y = d\ny.line(a, b, color: g)\n";
  const run = { text, info: [{ name: "y", line: 1, end: 1 }] };
  const line = plot("y.line(a, b, color: g)", 2);
  const zoomed: PlotView = { x: [2, 5], y: null, hidden: [] };
  const hidden: PlotView = { ...zoomed, hidden: [{ scale: "color", place: 1 }] };
  const engine = (writes: (Writes | null)[], accepts = true) => ({
    writes: vi.fn(async () => writes.shift() ?? null),
    accepts: vi.fn(async () => accepts),
  });

  it("is the plot as its script makes it under no view, and under a graph's places alone", async () => {
    const asked = engine([]);
    expect(await savingOf(line, run, PLAIN, asked)).toEqual(AS_MADE);
    expect(await savingOf(line, run, { ...PLAIN, at: [[0, 0]] }, asked)).toEqual(AS_MADE);
    expect(asked.writes).not.toHaveBeenCalled();
  });

  it("has the limits of a zoom, on the plot by the name it has", async () => {
    const calls = [".scale_x(limits: [2, 5])", ".scale_y(limits: [0, 1])"];
    const asked = engine([{ ...NOTHING, calls }]);
    expect(await savingOf(plot("p", 2), run, zoomed, asked)).toEqual({
      ...AS_MADE,
      seen: { expression: "p", calls },
    });
    expect(asked.writes).toHaveBeenCalledWith('{"x":[2,5],"fit":true}');
    // No row goes, so there is nothing for the engine to refuse.
    expect(asked.accepts).not.toHaveBeenCalled();
  });

  it("leaves the rows of a hidden group out, once the engine accepts the statement", async () => {
    const asked = engine([
      { ...NOTHING, calls: [".scale(color: [])"], rows: "g != 1", lines: true },
    ]);
    expect(await savingOf(line, run, hidden, asked)).toEqual({
      seen: { expression: "y.where(g != 1).line(a, b, color: g)", calls: [".scale(color: [])"] },
      left: true,
      kept: false,
      none: false,
      lines: true,
    });
    expect(asked.accepts).toHaveBeenCalledWith(
      expect.stringContaining("y.where(g != 1).line(a, b, color: g)\n    .scale(color: [])"),
    );
  });

  it("keeps the groups, and the limits, where the engine refuses it", async () => {
    const calls = [".scale_x(limits: [2, 5])"];
    const asked = engine(
      [
        { ...NOTHING, rows: "g != 1" },
        { ...NOTHING, calls },
      ],
      false,
    );
    expect(await savingOf(line, run, hidden, asked)).toEqual({
      ...AS_MADE,
      seen: { expression: "y.line(a, b, color: g)", calls },
      kept: true,
    });
    expect(asked.writes).toHaveBeenLastCalledWith('{"x":[2,5],"fit":true}');
    // With no limits either it is the plot as it is made.
    const bare = engine([{ ...NOTHING, rows: "g != 1" }], false);
    expect(await savingOf(line, run, { ...hidden, x: null }, bare)).toEqual({
      ...AS_MADE,
      kept: true,
    });
  });

  it("is nothing where every group is hidden, and as made where the engine keeps no plot", async () => {
    expect(await savingOf(line, run, hidden, engine([{ ...NOTHING, none: true }]))).toEqual({
      ...AS_MADE,
      none: true,
    });
    expect(await savingOf(line, run, hidden, engine([null]))).toEqual(AS_MADE);
  });
});
