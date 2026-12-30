// A test that runs the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// A causal graph with a variable moved (release 0.5, step 17; open decisions #350, point 8,
// and #193): the figure the viewer shows for the places of a drag is, byte for byte, the
// figure of the statement **Copy as Zeff** gives, pasted into the script and run; a variable
// that is not moved stays where the layout put it; and the cards say what the engine's scene
// says. Nothing is run for a view.
import { beforeAll, describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import {
  arrowCard,
  movedBy,
  onGrid,
  placesOf,
  placing,
  statementWith,
  variableCard,
  type Places,
  type Stand,
} from "./graph";
import type { Scene, SceneGraph } from "./scene";
import { PLAIN, viewText } from "./view";

interface Project {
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

const SCRIPT = "scripts/main.zeff";
// The graph of the sample `tests/scripts/figures/graph.zeff`.
const GRAPH = `let g = dag {
    ability -> training -> productivity
    ability -> productivity
    training -> tenure -> productivity
    [age, region] -> training
    latent ability
}
`;
const PLOT = "let drawn = g.plot(exposure: training, outcome: productivity)";
/** The line a statement written after the graph begins on. */
const LINE = GRAPH.split("\n").length;

interface Laid {
  type: string;
  svg: string;
  graph: Stand;
  message: string;
}
/** How many runs the tests have asked for. */
let runs = 0;
/** A project that has run a text. */
function ran(text: string): Project {
  const project = new (engine().Project)("graph");
  const done = JSON.parse(project.run(SCRIPT, text, 0)) as { exit_code: number; stderr: string };
  runs += 1;
  expect(done.exit_code, done.stderr).toBe(0);
  return project;
}
const laid = (project: Project, text: string, at?: Places): Laid =>
  JSON.parse(
    project.plot_seen(
      SCRIPT,
      text,
      LINE,
      180,
      110,
      "light",
      viewText(at === undefined ? PLAIN : { ...PLAIN, at }),
    ),
  ) as Laid;
const graphOf = (project: Project, text: string): SceneGraph => {
  const scene = (JSON.parse(project.plot_scene(SCRIPT, text, LINE, "{}")) as { scene: Scene })
    .scene;
  if (scene.graph === undefined) throw new Error("the scene has no graph");
  return scene.graph;
};
/** The middle of each variable's outline. */
const middles = (stand: Stand) =>
  stand.nodes.map((box) => [box.left + box.width / 2, box.top + box.height / 2] as const);

let project: Project;
let text = "";
let plain: Laid;
let graph: SceneGraph;
let names: string[] = [];

beforeAll(() => {
  text = `${GRAPH}${PLOT}\n`;
  project = ran(text);
  plain = laid(project, text);
  graph = graphOf(project, text);
  names = graph.nodes.map((node) => node.id);
}, 120_000);

describe("where a causal graph stands", () => {
  it("is the engine's drawing: an outline to each variable and a line to each arrow", () => {
    expect(plain.type).toBe("plot");
    expect(names).toEqual(["ability", "training", "productivity", "tenure", "age", "region"]);
    expect(plain.graph.nodes).toHaveLength(6);
    expect(plain.graph.edges).toHaveLength(graph.edges.length);
    expect(plain.graph.placed).toBe(false);
    for (const line of plain.graph.edges) expect(line).toMatch(/^M[-\d.]+ [-\d.]+ [LC]/);
    // The layout sets causes over effects: down the page from ability to productivity.
    const at = placesOf(plain.graph);
    expect(Math.min(...at.map((place) => place[0]))).toBe(0);
    expect(Math.min(...at.map((place) => place[1]))).toBe(0);
    expect(at[names.indexOf("productivity")]![1]).toBeGreaterThan(
      at[names.indexOf("training")]![1],
    );
  });

  it.each([
    ["as the layout places it", PLOT],
    ["laid out to the right", "let drawn = g.plot(exposure: training, direction: right)"],
    ["with the script's own gaps", "let drawn = g.plot(outcome: productivity, spacing: [14, 9])"],
  ])(
    "has the step of the engine's grid, %s: no variable moves when the places are given back",
    (_, plot) => {
      const own = `${GRAPH}${plot}\n`;
      const made = ran(own);
      const auto = laid(made, own);
      // The places the layout chose, given back unrounded as the places of a view.
      const back = laid(made, own, auto.graph.at);
      expect(back.type, back.message).toBe("plot");
      expect(back.graph.at).toEqual(auto.graph.at);
      const [first, ...others] = middles(back.graph);
      others.forEach((middle, index) => {
        // From one variable to another: the steps between their places, times the step said.
        const steps = [
          back.graph.at[index + 1]![0] - back.graph.at[0]![0],
          back.graph.at[index + 1]![1] - back.graph.at[0]![1],
        ];
        expect((middle[0] - first![0]) / back.graph.step[0]).toBeCloseTo(steps[0]!, 6);
        expect((middle[1] - first![1]) / back.graph.step[1]).toBeCloseTo(steps[1]!, 6);
      });
      // And they stand to one another as the layout had them: the same shape, at the size
      // the page gives the diagram once its arrows are straight.
      const before = middles(auto.graph);
      others.forEach((middle, index) => {
        expect((middle[0] - first![0]) / back.graph.step[0]).toBeCloseTo(
          (before[index + 1]![0] - before[0]![0]) / auto.graph.step[0],
          6,
        );
        expect((middle[1] - first![1]) / back.graph.step[1]).toBeCloseTo(
          (before[index + 1]![1] - before[0]![1]) / auto.graph.step[1],
          6,
        );
      });
    },
  );
});

describe("a variable dragged", () => {
  it("is drawn where it was let go, and the statement pasted and run gives that figure", () => {
    const before = runs;
    const places = placesOf(plain.graph);
    const tenure = names.indexOf("tenure");
    // A step and a fifth to the right and a third of a step down: to rest on the half step.
    const next = movedBy(places, tenure, 1.2, 0.3);
    expect(next).not.toBeNull();
    expect(next![tenure]![0] * 2).toBe(Math.round(next![tenure]![0] * 2));
    const moved = laid(project, text, next!);
    expect(moved.type, moved.message).toBe("plot");
    expect(moved.svg).not.toBe(plain.svg);
    expect(placesOf(moved.graph)).toEqual(next);
    expect(moved.graph.placed).toBe(false);
    // Off the grid, since the layout's own places are: the statement gives `at:`.
    expect(onGrid(next!)).toBe(false);
    const statement = statementWith(PLOT, placing(next!, names));
    expect(statement).toMatch(
      /^let drawn = g\.plot\(exposure: training, outcome: productivity, at: \{ability: \[/,
    );
    const pasted = `${GRAPH}${statement}\n`;
    const again = ran(pasted);
    const written = laid(again, pasted);
    expect(written.svg).toBe(moved.svg);
    expect(written.graph.placed).toBe(true);
    expect(placesOf(written.graph)).toEqual(next);
    expect(written.graph.nodes).toEqual(moved.graph.nodes);
    // One run, of the pasted script: none for the view, and the kept plot is as it was.
    expect(runs).toBe(before + 1);
    expect(laid(project, text).svg).toBe(plain.svg);
  });

  it("gives `layout:` where every variable stands on a grid, and that statement the same figure", () => {
    const grid: Places = [
      [1, 0],
      [1, 1],
      [2, 2],
      [2, 1],
      [0, 0],
      [2, 0],
    ];
    const moved = laid(project, text, grid);
    expect(moved.type, moved.message).toBe("plot");
    const option = placing(grid, names);
    expect(option).toBe('layout: ["age ability region", ". training tenure", ". . productivity"]');
    const pasted = `${GRAPH}${statementWith(PLOT, option)}\n`;
    const again = ran(pasted);
    const written = laid(again, pasted);
    expect(written.svg).toBe(moved.svg);
    expect(placesOf(written.graph)).toEqual(grid);
    // From a script that places its variables, a drag of one whole step keeps the grid.
    const next = movedBy(placesOf(written.graph), names.indexOf("age"), 0, 2);
    expect(next).not.toBeNull();
    expect(placing(next!, names)).toBe(
      'layout: [". ability region", ". training tenure", "age . productivity"]',
    );
    const second = statementWith(statementWith(PLOT, option)!, placing(next!, names));
    expect(second).toBe(
      'let drawn = g.plot(exposure: training, outcome: productivity, layout: [". ability region", ". training tenure", "age . productivity"])',
    );
    const text2 = `${GRAPH}${second}\n`;
    expect(laid(ran(text2), text2).svg).toBe(laid(again, pasted, next!).svg);
  });

  it("leaves `same_rank:` out of the statement, which the engine refuses beside places", () => {
    const plot = "let drawn = g.plot(exposure: training, same_rank: [[age, region]])";
    const own = `${GRAPH}${plot}\n`;
    const made = ran(own);
    const next = movedBy(placesOf(laid(made, own).graph), names.indexOf("region"), 0.5, 0);
    expect(next).not.toBeNull();
    const option = placing(next!, names);
    const statement = statementWith(plot, option)!;
    expect(statement).not.toContain("same_rank");
    const pasted = `${GRAPH}${statement}\n`;
    expect(laid(ran(pasted), pasted).svg).toBe(laid(made, own, next!).svg);
    // With it left in, the script would not run.
    const kept = `${GRAPH}${plot.replace(/\)$/, `, ${option})`)}\n`;
    const refused = JSON.parse(new (engine().Project)("graph").run(SCRIPT, kept, 0)) as {
      exit_code: number;
      stderr: string;
    };
    expect(refused.exit_code).not.toBe(0);
    expect(refused.stderr).toContain("`same_rank:` adjusts the automatic layout");
  });

  it("writes a name that is not a plain one in backticks, in `at:` and in `layout:`", () => {
    const lines = "let g = dag {\n    `years of school` -> wage\n    ability -> wage\n}\n";
    const plot = "let drawn = g.plot()";
    const own = `${lines}${plot}\n`;
    const line = lines.split("\n").length;
    const made = ran(own);
    const seen = (of: Project, text: string, at?: Places) =>
      JSON.parse(
        of.plot_seen(
          SCRIPT,
          text,
          line,
          180,
          110,
          "light",
          viewText(at ? { ...PLAIN, at } : PLAIN),
        ),
      ) as Laid;
    const scene = (JSON.parse(made.plot_scene(SCRIPT, own, line, "{}")) as { scene: Scene }).scene;
    const ids = scene.graph!.nodes.map((node) => node.id);
    expect(ids).toContain("years of school");
    for (const places of [
      [
        [0, 0],
        [1.5, 1],
        [3, 0],
      ],
      [
        [0, 0],
        [1, 1],
        [2, 0],
      ],
    ] as Places[]) {
      const option = placing(places, ids);
      expect(option).toContain("`years of school`");
      const pasted = `${lines}${statementWith(plot, option)}\n`;
      expect(seen(ran(pasted), pasted).svg).toBe(seen(made, own, places).svg);
    }
  });
});

describe("the cards of a causal graph, from the engine's scene", () => {
  it("say each variable's part and what it causes and is caused by", () => {
    const card = (name: string) => variableCard(graph, names.indexOf(name));
    expect(card("tenure").rows).toEqual([
      { name: "Part", value: "mediator" },
      { name: "Caused by", value: "training" },
      { name: "Causes", value: "productivity" },
    ]);
    expect(card("ability").rows[0]).toEqual({ name: "Part", value: "latent common cause" });
    expect(card("training").rows[0]).toEqual({ name: "Part", value: "exposure" });
    expect(card("productivity").rows[0]).toEqual({ name: "Part", value: "outcome" });
    expect(card("age").rows).toEqual([
      { name: "Part", value: "instrument" },
      { name: "Caused by", value: "nothing in the graph" },
      { name: "Causes", value: "training" },
    ]);
    expect(card("region").rows[0]).toEqual({ name: "Part", value: "instrument" });
  });

  it("say the paths from the exposure to the outcome that run along an arrow", () => {
    const arrow = (from: string, to: string) =>
      arrowCard(
        graph,
        graph.edges.findIndex(
          (edge) => edge.from.node === names.indexOf(from) && edge.to.node === names.indexOf(to),
        ),
      );
    expect(arrow("ability", "training")).toEqual({
      title: "ability → training",
      rows: [],
      paths: [{ text: "training ← ability → productivity", state: "back-door, open" }],
      note: "",
    });
    expect(arrow("training", "tenure").paths).toEqual([
      { text: "training → tenure → productivity", state: "causal, carries the effect" },
    ]);
    expect(arrow("age", "training").note).toBe("On no path from training to productivity.");
  });

  it("give no part where the figure marks no exposure and outcome", () => {
    const own = `${GRAPH}let drawn = g.plot()\n`;
    const bare = graphOf(ran(own), own);
    expect(variableCard(bare, names.indexOf("tenure")).rows).toEqual([
      { name: "Caused by", value: "training" },
      { name: "Causes", value: "productivity" },
    ]);
    expect(variableCard(bare, names.indexOf("ability")).note).toBe("Not measured.");
    expect(arrowCard(bare, 0).paths).toEqual([]);
  });
});
