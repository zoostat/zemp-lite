// The causal graph in the viewer (open decisions #350, point 8, and #193; release 0.5, step
// 17): the statement for positions on a grid and off one, the places a drag gives, and what
// the cards say, on the scene of the sample graph as the engine writes it (Zeff 0.11.0).
import { describe, expect, it } from "vitest";
import {
  arrowCard,
  counted,
  movedBy,
  onGrid,
  pathState,
  placing,
  restedBy,
  samePlaces,
  sourceOf,
  spoken,
  statementWith,
  variableCard,
  type Places,
} from "./graph";
import type { SceneGraph } from "./scene";
import { PLAIN, isMoved, isPlain, viewText, whole } from "./view";

// The graph of `tests/scripts/figures/graph.zeff`, as its scene has it.
const edge = (name: string, from: number, to: number) => ({
  name,
  from: { node: from },
  to: { node: to },
  kind: "path",
  heads: [false, true] as [boolean, boolean],
});
const node = (id: string, role: string | null = null, kind = "observed") => ({
  name: `node:${id}`,
  id,
  kind,
  shape: kind === "latent" ? "ellipse" : "box",
  label: [id],
  role,
});
const STAFF: SceneGraph = {
  nodes: [
    node("ability", null, "latent"),
    node("training", "exposure"),
    node("productivity", "outcome"),
    node("tenure"),
    node("age"),
    node("region"),
  ],
  edges: [
    edge("edge:ability->training", 0, 1),
    edge("edge:training->productivity", 1, 2),
    edge("edge:ability->productivity", 0, 2),
    edge("edge:training->tenure", 1, 3),
    edge("edge:tenure->productivity", 3, 2),
    edge("edge:age->training", 4, 1),
    edge("edge:region->training", 5, 1),
  ],
  causal: {
    question: true,
    variables: [
      { part: "latent_common_cause", given: [], causes: [1, 2], caused_by: [] },
      { part: "exposure", given: [], causes: [2, 3], caused_by: [0, 4, 5] },
      { part: "outcome", given: [], causes: [], caused_by: [1, 0, 3] },
      { part: "mediator", given: [], causes: [2], caused_by: [1] },
      { part: "instrument", given: [], causes: [1], caused_by: [] },
      { part: "instrument", given: [], causes: [1], caused_by: [] },
    ],
    unsettled: 0,
    paths: [
      { nodes: [1, 2], edges: [1], text: "training → productivity", kind: "causal", open: true },
      {
        nodes: [1, 3, 2],
        edges: [3, 4],
        text: "training → tenure → productivity",
        kind: "causal",
        open: true,
      },
      {
        nodes: [1, 0, 2],
        edges: [0, 2],
        text: "training ← ability → productivity",
        kind: "back_door",
        open: true,
      },
    ],
    complete: true,
    along: [[2], [0], [2], [1], [1], [], []],
  },
};
const NAMES = STAFF.nodes.map((one) => one.id);

describe("the places of a graph's variables", () => {
  it("are counted from the variable furthest left and the one furthest up, to the hundredth of a step", () => {
    expect(
      counted([
        [1.3333, 2],
        [0.5, 3.004],
        [2, 2.5],
      ]),
    ).toEqual([
      [0.83, 0],
      [0, 1],
      [1.5, 0.5],
    ]);
  });

  it("a variable dragged comes to rest on the nearest half step, the others where they were", () => {
    const places: Places = [
      [0.83, 0],
      [0, 1],
      [1.66, 1],
    ];
    // 0.83 and 0.7 of a step to the right is 1.53: on the half step, 1.5.
    expect(movedBy(places, 0, 0.7, 0.2)).toEqual([
      [1.5, 0],
      [0, 1],
      [1.66, 1],
    ]);
    // Dragged across, it is not set higher or lower: a way it was hardly moved along, under
    // a quarter of a step, keeps its place off the grid as it is.
    expect(movedBy(places, 2, 0.6, 0.2)).toEqual([
      [0.83, 0],
      [0, 1],
      [2.5, 1],
    ]);
    // (It is the highest, half a step lower: the rows of the others count from it.)
    expect(movedBy(places, 0, 0.2, 0.6)).toEqual([
      [0.83, 0],
      [0, 0.5],
      [1.66, 0.5],
    ]);
    // And hardly moved at all, nothing is moved.
    expect(movedBy(places, 2, 0.2, -0.24)).toEqual(places);
    expect(restedBy(1.76, 0.5)).toBe(2.5);
    expect(restedBy(1.76, -0.24)).toBe(1.76);
    expect(restedBy(1.76, -0.26)).toBe(1.5);
    expect(restedBy(1.76, 0.1, true)).toBe(1.86);
    // Let go freely, it stays where it was let go, to the hundredth: a fifth of a step
    // lower, it is still the highest, and the rows of the others count from it.
    expect(movedBy(places, 0, 0.7, 0.2, true)).toEqual([
      [1.53, 0],
      [0, 0.8],
      [1.66, 0.8],
    ]);
  });

  it("a variable dragged past the first column or row is the new first, and the rest count from it", () => {
    const places: Places = [
      [0, 0],
      [1, 0],
      [1, 1],
    ];
    expect(movedBy(places, 2, -2, -2)).toEqual([
      [1, 1],
      [2, 1],
      [0, 0],
    ]);
  });

  it("no variable comes to rest on another's place, which the engine refuses", () => {
    const places: Places = [
      [0, 0],
      [1, 0],
      [1, 1],
    ];
    expect(movedBy(places, 2, 0.1, -0.9)).toBeNull();
    expect(movedBy(places, 2, -1, 0)).toEqual([
      [0, 0],
      [1, 0],
      [0, 1],
    ]);
    expect(movedBy(places, 7, 1, 1)).toBeNull();
  });

  it("are the same or not, place by place", () => {
    expect(samePlaces([[0, 1]], [[0, 1]])).toBe(true);
    expect(samePlaces([[0, 1]], [[0, 1.5]])).toBe(false);
    expect(samePlaces([[0, 1]], [])).toBe(false);
  });
});

describe("the option that places the variables", () => {
  it("is `layout:`, a grid of names with a dot for an empty place, where they stand on a grid", () => {
    const places: Places = [
      [1, 0],
      [1, 1],
      [2, 2],
      [2, 1],
      [0, 0],
      [2, 0],
    ];
    expect(onGrid(places)).toBe(true);
    expect(placing(places, NAMES)).toBe(
      'layout: ["age ability region", ". training tenure", ". . productivity"]',
    );
    // The reference's own example (Language Reference, section 7.3).
    expect(
      placing(
        [
          [0, 0],
          [0, 1],
          [1, 1],
          [2, 1],
        ],
        ["z", "x", "m", "y"],
      ),
    ).toBe('layout: ["z . .", "x m y"]');
  });

  it("is `at:`, a column and a row to each name, where one stands off the grid", () => {
    const places: Places = [
      [1, 0],
      [1, 1],
      [2, 2],
      [2.5, 1],
      [0, 0],
      [2, 0],
    ];
    expect(onGrid(places)).toBe(false);
    expect(placing(places, NAMES)).toBe(
      "at: {ability: [1, 0], training: [1, 1], productivity: [2, 2], tenure: [2.5, 1], age: [0, 0], region: [2, 0]}",
    );
  });

  it("counts from 0 whatever the places count from", () => {
    expect(
      placing(
        [
          [2, 3],
          [3, 3],
        ],
        ["x", "y"],
      ),
    ).toBe('layout: ["x y"]');
    expect(
      placing(
        [
          [2, 3],
          [3.5, 3],
        ],
        ["x", "y"],
      ),
    ).toBe("at: {x: [0, 0], y: [1.5, 0]}");
  });

  it("writes a name that is not a plain one in backticks", () => {
    expect(
      placing(
        [
          [0, 0],
          [1, 0],
        ],
        ["years of school", "wage"],
      ),
    ).toBe('layout: ["`years of school` wage"]');
    expect(
      placing(
        [
          [0, 0],
          [1.5, 0],
        ],
        ["years of school", "wage"],
      ),
    ).toBe("at: {`years of school`: [0, 0], wage: [1.5, 0]}");
  });
});

describe("the statement that draws the graph with its variables placed", () => {
  const option = 'layout: ["x y"]';

  it("has the option in the call of `plot`, after the options it had", () => {
    expect(statementWith("let drawn = g.plot(exposure: x, outcome: y)", option)).toBe(
      'let drawn = g.plot(exposure: x, outcome: y, layout: ["x y"])',
    );
    expect(statementWith("g.plot()", option)).toBe('g.plot(layout: ["x y"])');
    expect(statementWith("g . plot ( )", option)).toBe('g . plot (layout: ["x y"])');
  });

  it("takes the place of what placed the variables before, and of `same_rank:`", () => {
    expect(
      statementWith(
        'let drawn = g.plot(exposure: x, layout: ["x", "y"], outcome: y, direction: right)',
        option,
      ),
    ).toBe('let drawn = g.plot(exposure: x, outcome: y, direction: right, layout: ["x y"])');
    expect(
      statementWith(
        "g.plot(at: {x: [0, 0], y: [1, 0.5]}, same_rank: [[x, y]], spacing: [12, 6])",
        option,
      ),
    ).toBe('g.plot(spacing: [12, 6], layout: ["x y"])');
  });

  it("keeps what follows the call, and a statement written over several lines", () => {
    expect(
      statementWith('let drawn = g.plot(exposure: x).labels(title: "A plot (drawn)")', option),
    ).toBe('let drawn = g.plot(exposure: x, layout: ["x y"]).labels(title: "A plot (drawn)")');
    expect(statementWith("let drawn = g.plot(\n    exposure: x,\n    outcome: y,\n)", option)).toBe(
      'let drawn = g.plot(exposure: x, outcome: y, layout: ["x y"])',
    );
  });

  it("is not misled by a bracket or a call written inside a text or a name", () => {
    expect(
      statementWith('let drawn = note("see .plot(") + g.plot(exposure: `a (b)`)', option),
    ).toBe('let drawn = note("see .plot(") + g.plot(exposure: `a (b)`, layout: ["x y"])');
    expect(statementWith('print("g.plot()")', option)).toBeNull();
  });

  it("is none where the statement has no call of `plot`, or a comment inside it", () => {
    expect(statementWith("let drawn = picture(g)", option)).toBeNull();
    expect(statementWith("drawn", option)).toBeNull();
    expect(statementWith("g.plots()", option)).toBeNull();
    expect(statementWith("g.plot(exposure: x, // the course\n    outcome: y)", option)).toBeNull();
    expect(statementWith("g.plot(exposure: x", option)).toBeNull();
  });
});

describe("the card of a variable", () => {
  it("says its part, what it is caused by and what it causes", () => {
    expect(variableCard(STAFF, 3)).toEqual({
      title: "tenure",
      rows: [
        { name: "Part", value: "mediator" },
        { name: "Caused by", value: "training" },
        { name: "Causes", value: "productivity" },
      ],
      paths: [],
      note: "On a causal path from training to productivity. Adjusting for it takes away the part of the effect that runs through it.",
    });
    const ability = variableCard(STAFF, 0);
    expect(ability.rows).toEqual([
      { name: "Part", value: "latent common cause" },
      { name: "Caused by", value: "nothing in the graph" },
      { name: "Causes", value: "training, productivity" },
    ]);
    expect(variableCard(STAFF, 1).rows[0]).toEqual({ name: "Part", value: "exposure" });
    expect(variableCard(STAFF, 2).rows).toEqual([
      { name: "Part", value: "outcome" },
      { name: "Caused by", value: "training, ability, tenure" },
      { name: "Causes", value: "nothing in the graph" },
    ]);
    expect(variableCard(STAFF, 4).note).toBe(
      "Moves training and reaches productivity only through it.",
    );
  });

  it("names what an instrument needs adjusted for", () => {
    const graph: SceneGraph = {
      ...STAFF,
      causal: {
        ...STAFF.causal!,
        variables: STAFF.causal!.variables.map((one, at) =>
          at === 5 ? { ...one, given: [4] } : one,
        ),
      },
    };
    const region = variableCard(graph, 5);
    expect(region.rows[0]).toEqual({ name: "Part", value: "instrument, once age is adjusted for" });
    expect(region.note).toBe(
      "Moves training, and reaches productivity only through it once age is adjusted for.",
    );
  });

  it("has every part the engine gives in words, and one for a variable with none", () => {
    const parts = [
      ["common_cause", "common cause"],
      ["common_effect", "common effect"],
      ["cause_of_exposure", "cause of the exposure"],
      ["cause_of_outcome", "cause of the outcome"],
      ["effect_of_outcome", "effect of the outcome"],
      ["effect_of_exposure", "effect of the exposure"],
      [null, "none"],
    ] as const;
    for (const [part, words] of parts) {
      const graph: SceneGraph = {
        ...STAFF,
        causal: {
          ...STAFF.causal!,
          variables: STAFF.causal!.variables.map((one, at) => (at === 3 ? { ...one, part } : one)),
        },
      };
      const card = variableCard(graph, 3);
      expect(card.rows[0]).toEqual({ name: "Part", value: words });
      expect(card.note).toMatch(/training|productivity/);
    }
  });

  it("says where the search for instruments stopped short, of a variable it may have left", () => {
    const graph: SceneGraph = {
      ...STAFF,
      causal: {
        ...STAFF.causal!,
        unsettled: 1,
        variables: STAFF.causal!.variables.map((one, at) =>
          at === 4 ? { ...one, part: "cause_of_exposure" } : one,
        ),
      },
    };
    expect(variableCard(graph, 4).note).toBe(
      "A cause of training. The search for instruments stopped at its limit, so it may be an instrument too.",
    );
    expect(variableCard(graph, 3).note).not.toMatch(/search/);
  });

  it("gives no part where the figure marks no exposure and outcome", () => {
    const graph: SceneGraph = {
      nodes: STAFF.nodes.map((one) => ({ ...one, role: null })),
      edges: STAFF.edges,
      causal: {
        question: false,
        variables: STAFF.causal!.variables.map(({ causes, caused_by }) => ({ causes, caused_by })),
      },
    };
    expect(variableCard(graph, 3)).toEqual({
      title: "tenure",
      rows: [
        { name: "Caused by", value: "training" },
        { name: "Causes", value: "productivity" },
      ],
      paths: [],
      note: "",
    });
    expect(variableCard(graph, 0).note).toBe("Not measured.");
    expect(arrowCard(graph, 0)).toEqual({
      title: "ability → training",
      rows: [],
      paths: [],
      note: "",
    });
  });
});

describe("the card of an arrow", () => {
  it("gives the paths from the exposure to the outcome that run along it, each with what it is", () => {
    expect(arrowCard(STAFF, 0)).toEqual({
      title: "ability → training",
      rows: [],
      paths: [{ text: "training ← ability → productivity", state: "back-door, open" }],
      note: "",
    });
    expect(arrowCard(STAFF, 3).paths).toEqual([
      { text: "training → tenure → productivity", state: "causal, carries the effect" },
    ]);
  });

  it("says when it is on no path, and when the graph has more paths than are listed", () => {
    expect(arrowCard(STAFF, 5)).toEqual({
      title: "age → training",
      rows: [],
      paths: [],
      note: "On no path from training to productivity.",
    });
    const more: SceneGraph = { ...STAFF, causal: { ...STAFF.causal!, complete: false } };
    expect(arrowCard(more, 5).note).toBe(
      "On no path from training to productivity. The graph has more paths than the engine lists.",
    );
    expect(arrowCard(more, 0).note).toBe("The graph has more paths than the engine lists.");
  });

  it("writes an arrow with two heads as one, and a path's state in words", () => {
    const both: SceneGraph = {
      ...STAFF,
      edges: STAFF.edges.map((one, at) => (at === 0 ? { ...one, heads: [true, true] } : one)),
    };
    expect(arrowCard(both, 0).title).toBe("ability ↔ training");
    const path = STAFF.causal!.paths![0]!;
    expect(pathState({ ...path, kind: "causal", open: false })).toBe("causal, closed");
    expect(pathState({ ...path, kind: "back_door", open: false })).toBe("back-door, closed");
    expect(pathState({ ...path, kind: "other", open: true })).toBe("not causal, open");
    expect(pathState({ ...path, kind: "other", open: false })).toBe("not causal, closed");
  });

  it("is read out in one line", () => {
    expect(spoken(arrowCard(STAFF, 0))).toBe(
      "ability → training. training ← ability → productivity, back-door, open",
    );
    expect(spoken(variableCard(STAFF, 4))).toBe(
      "age. Part instrument. Caused by nothing in the graph. Causes training. Moves training and reaches productivity only through it.",
    );
  });
});

describe("a view of a graph with a variable moved", () => {
  const at: Places = [
    [0, 0],
    [1.5, 0],
  ];

  it("is written for the worker with the place of every variable", () => {
    expect(viewText({ ...PLAIN, at })).toBe('{"at":[[0,0],[1.5,0]]}');
    expect(viewText(PLAIN)).toBe("{}");
  });

  it("is no plain view, and Reset puts the variables back where the script has them", () => {
    expect(isPlain({ ...PLAIN, at })).toBe(false);
    expect(isMoved({ ...PLAIN, at })).toBe(true);
    expect(isMoved(PLAIN)).toBe(false);
    expect(whole({ ...PLAIN, at })).toEqual(PLAIN);
    expect(isPlain(whole({ ...PLAIN, at }))).toBe(true);
  });
});

describe("the statement that makes a plot, in the script that ran", () => {
  const text = [
    "let g = dag {",
    "    a -> b",
    "}",
    "let first = g.plot()",
    "let drawn = g.plot(",
    "    exposure: a,",
    ")",
    "drawn",
    "g.plot(outcome: b)",
  ].join("\n");
  const statements = [
    { name: "g", line: 1, end: 3 },
    { name: "first", line: 4, end: 4 },
    { name: "drawn", line: 5, end: 7 },
    { name: null, line: 8, end: 8 },
    { name: null, line: 9, end: 9 },
  ];

  it("is the plot's own statement, over every line it is written on", () => {
    expect(sourceOf(text, statements, { line: 5, last: 7 })).toBe(
      "let drawn = g.plot(\n    exposure: a,\n)",
    );
    expect(sourceOf(text, statements, { line: 9, last: 9 })).toBe("g.plot(outcome: b)");
  });

  it("is the statement that bound the name, where the plot's own is the name alone", () => {
    const source = sourceOf(text, statements, { line: 8, last: 8 });
    expect(source).toBe("let drawn = g.plot(\n    exposure: a,\n)");
    // And the places go into that statement's call of `plot`, its options on one line.
    expect(statementWith(source, 'layout: ["a b"]')).toBe(
      'let drawn = g.plot(exposure: a, layout: ["a b"])',
    );
  });

  it("is the name alone where nothing before it binds the name", () => {
    expect(sourceOf(text, [], { line: 8, last: 8 })).toBe("drawn");
    expect(statementWith("drawn", 'layout: ["a b"]')).toBeNull();
  });
});
