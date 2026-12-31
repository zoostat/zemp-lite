import { describe, expect, it } from "vitest";
import type { RunEvent } from "../engine/messages";
import {
  History,
  SHOWN,
  afterWords,
  asks,
  beforeAsking,
  bringing,
  broughtWords,
  composed,
  consoleRun,
  cut,
  goneWith,
  heldBack,
  letGo,
  letName,
  maySeveral,
  mended,
  namesIn,
  newLine,
  outcomeOf,
  peekOf,
  pieceOf,
  renamedIn,
  seenAgain,
  slipsOf,
  standsAt,
  startsOf,
  stoppedAt,
  turnOf,
} from "./console";

describe("a statement typed in the console", () => {
  it("is run after the script and the statements kept, the script itself unchanged", () => {
    expect(composed("let a = 6\n", [], "print(a * 7)")).toEqual({
      text: "let a = 6\nprint(a * 7)\n",
      from: 2,
    });
    // A script that does not end with a line break, and one that ends with several.
    expect(composed("let a = 6", ["let b = a + 1"], "b")).toEqual({
      text: "let a = 6\nlet b = a + 1\nb\n",
      from: 3,
    });
    expect(composed("let a = 6\n\n\n", [], "a").from).toBe(2);
    expect(composed("", [], "print(1)")).toEqual({ text: "print(1)\n", from: 1 });
    expect(composed("", ["let a = 1"], "a")).toEqual({ text: "let a = 1\na\n", from: 2 });
    // A statement kept over two lines counts for two.
    expect(composed("x\n", ["f(\n  1)"], "y").from).toBe(4);
  });

  it("shows what it printed and said, and nothing of the script's", () => {
    const { run, hear, end } = consoleRun("scripts/main.zeff", "print(1)\nprint(2)\n");
    const events: RunEvent[] = [
      { type: "started", statement: 1, of: 2, line: 1 },
      { type: "output", stdout: "1\n", stderr: "warning[W0204]: of the script (line 1)\n" },
      { type: "finished", statement: 1, of: 2, line: 1, failed: false },
      { type: "started", statement: 2, of: 2, line: 2 },
      { type: "output", stdout: "2\n", stderr: "note: of the console (line 2)\n" },
      { type: "finished", statement: 2, of: 2, line: 2, failed: false },
    ];
    events.forEach(hear);
    end({
      exitCode: 0,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
      written: [],
      stopped: false,
    });
    const outcome = outcomeOf(run, 2);
    expect(outcome.state).toBe("done");
    expect(outcome.printed).toBe("2\n");
    expect(outcome.said.map((one) => one.sentence)).toEqual(["of the console"]);
  });

  it("shows why nothing came of it, where the script stopped before reaching it", () => {
    const { run, hear, end } = consoleRun("scripts/main.zeff", "bad()\nprint(2)\n");
    hear({
      type: "output",
      stdout: "",
      stderr: "error[Z0103]: no function is called `bad`\n --> scripts/main.zeff:1:1\n",
    });
    end({
      exitCode: 1,
      stdout: "",
      stderr: "",
      statements: [],
      frames: [],
      written: [],
      stopped: false,
    });
    const outcome = outcomeOf(run, 2);
    expect(outcome.state).toBe("failed");
    expect(outcome.said.map((one) => one.code)).toEqual(["Z0103"]);
  });
});

describe("the console's history", () => {
  it("recalls what was typed, the newest first, and comes back to the line being typed", () => {
    const history = new History();
    history.add("first");
    history.add("second");
    expect(history.up("")).toBe("second");
    expect(history.up("second")).toBe("first");
    // There is nothing before the first.
    expect(history.up("first")).toBe("first");
    expect(history.down("first")).toBe("second");
    expect(history.down("second")).toBe("");
    expect(history.down("")).toBe("");
  });

  it("recalls only what begins with a word typed first, and gives the word back", () => {
    const history = new History();
    for (const line of ["wages.mean(wage)", "print(1)", "wages.reg(wage ~ educ)", "let a = 1"]) {
      history.add(line);
    }
    expect(history.up("wages.")).toBe("wages.reg(wage ~ educ)");
    expect(history.up("wages.reg(wage ~ educ)")).toBe("wages.mean(wage)");
    expect(history.up("wages.mean(wage)")).toBe("wages.mean(wage)");
    expect(history.down("wages.mean(wage)")).toBe("wages.reg(wage ~ educ)");
    expect(history.down("wages.reg(wage ~ educ)")).toBe("wages.");
    // A word nothing begins with is left as it is.
    expect(history.up("pay")).toBe("pay");
    expect(history.down("pay")).toBe("pay");
  });

  it("begins again from what the reader has changed", () => {
    const history = new History();
    history.add("print(1)");
    history.add("let a = 1");
    expect(history.up("")).toBe("let a = 1");
    history.typed();
    expect(history.up("pri")).toBe("print(1)");
    expect(history.down("print(1)")).toBe("pri");
  });

  it("keeps a line entered twice running once, and no empty line", () => {
    const history = new History();
    history.add("same");
    history.add("same");
    history.add("   ");
    expect(history.up("")).toBe("same");
    expect(history.up("")).toBe("same");
  });

  it("recalls nothing where nothing was typed", () => {
    expect(new History().up("typing")).toBe("typing");
  });
});

describe("↵ in the console", () => {
  it("asks a statement whose brackets are all closed", () => {
    for (const whole of [
      "wages.mean(wage)",
      "let m = wages.reg(\n    wage ~ educ,\n)",
      "frame(a: [1, 2], b: [3, 4])",
      // A bracket in a text or in a comment opens nothing.
      'print("a (note")',
      "print(1) // to do (later",
      "",
    ]) {
      expect(asks(whole), whole).toBe(true);
    }
  });

  it("starts a new line inside a bracket still open", () => {
    for (const open of ["wages.reg(", "wages.reg(wage ~ educ,", "frame(a: [1, 2)", 'f("a)"']) {
      expect(asks(open), open).toBe(false);
    }
  });

  it("starts one in a pair closed as it was typed, after a comma or at the head of a list", () => {
    expect(asks("wages.mean(wage", ")")).toBe(true);
    expect(asks("wages.describe(", ")")).toBe(true);
    expect(asks("report([", "])")).toBe(false);
    expect(asks("report([\n    m1,", "\n])")).toBe(false);
    expect(asks("report([\n    m1,\n    m2", "\n])")).toBe(true);
    expect(asks("wages.reg(wage ~ educ, ", ")")).toBe(false);
    // A comma in a text is no comma of a list, and after the whole statement ↵ asks.
    expect(asks('print("a,', '")')).toBe(true);
    expect(asks("report([m1, m2])")).toBe(true);
  });

  it("indents the new line as the script's editor does", () => {
    expect(newLine("wages.reg(", "")).toEqual({ insert: "\n    ", cursor: 5 });
    // Between a bracket and its closing half, that half goes to a line of its own.
    expect(newLine("wages.reg(", ")")).toEqual({ insert: "\n    \n", cursor: 5 });
    expect(newLine("print(1)", "")).toEqual({ insert: "\n", cursor: 1 });
  });

  it("asks the engine where statements end only where there may be several", () => {
    expect(maySeveral("print(1)")).toBe(false);
    expect(maySeveral("print(1)\nprint(2)")).toBe(true);
    expect(maySeveral("wages.reg(\n    wage ~ educ,\n)")).toBe(false);
    expect(maySeveral("wages\n    .mean(wage)")).toBe(false);
    expect(maySeveral("wages.reg(\nwage ~ educ)")).toBe(false);
  });
});

describe("a long answer", () => {
  const lines = (count: number) =>
    Array.from({ length: count }, (_, at) => `line ${at + 1}\n`).join("");

  it("is cut to its first 13 lines, and says how many it has", () => {
    expect(SHOWN).toBe(13);
    expect(cut(lines(40))).toEqual({ shown: lines(13), all: 40, isCut: true });
    expect(cut(lines(19))).toEqual({ shown: lines(13), all: 19, isCut: true });
  });

  it("is shown whole where only a few lines would be left out", () => {
    for (const count of [1, 13, 14, 18]) {
      expect(cut(lines(count))).toEqual({ shown: lines(count), all: count, isCut: false });
    }
  });
});

/** The console's run of a text, each statement given by its line, its name and how it ended. */
function ranAs(
  text: string,
  statements: { line: number; name?: string; sub?: string; failed?: boolean }[],
) {
  const { run, hear, end } = consoleRun("scripts/main.zeff", text);
  const of = statements.length;
  statements.forEach((one, at) => {
    hear({ type: "started", statement: at + 1, of, line: one.line });
    hear({
      type: "finished",
      statement: at + 1,
      of,
      line: one.line,
      failed: one.failed === true,
    });
  });
  const failed = statements.some((one) => one.failed === true);
  end({
    exitCode: failed ? 1 : 0,
    stdout: "",
    stderr: "",
    statements: [],
    frames: [],
    written: [],
    stopped: false,
  });
  return run;
}

describe("the statements the console has kept", () => {
  it("each begin on a line of their own after the script", () => {
    expect(startsOf("let a = 1\n", ["let b = 2", "f(\n  1)", "let c = 3"])).toEqual([2, 3, 5]);
    expect(startsOf("", ["let b = 2", "b"])).toEqual([1, 2]);
  });

  it("are known by which of them stopped a run", () => {
    const text = "let a = 1\nlet b = q\nlet c = 3\nprint(c)\n";
    const failing = ranAs(text, [{ line: 1 }, { line: 2, failed: true }]);
    expect(stoppedAt(failing, [2, 3], 4)).toBe(0);
    // The script itself, the new statement, and a run that ended well.
    expect(stoppedAt(ranAs(text, [{ line: 1, failed: true }]), [2, 3], 4)).toBeNull();
    const asked = ranAs(text, [{ line: 1 }, { line: 2 }, { line: 3 }, { line: 4, failed: true }]);
    expect(stoppedAt(asked, [2, 3], 4)).toBeNull();
    expect(stoppedAt(ranAs(text, [{ line: 1 }]), [2, 3], 4)).toBeNull();
    expect(stoppedAt(failing, [], 2)).toBeNull();
  });

  it("are said when the script no longer allows them", () => {
    const end = "after the script as it last ran, so the console let";
    expect(letGo(["let b = a"])).toBe(`\`let b = a\` no longer runs ${end} it go`);
    expect(letGo(["let b = a", "print(b)"])).toBe(
      `\`let b = a\` and \`print(b)\` no longer run ${end} them go`,
    );
    expect(letGo(["let b = a", "print(b)", "b + 1"])).toBe(
      `3 statements asked before, from \`let b = a\` on, no longer run ${end} them go`,
    );
  });

  it("go with a name forgotten where they made it or rest on it", () => {
    // let a (2), let b = a (3), let c = 1 (4), print(b) (5): b's line needs a's, and so on.
    const graph = [
      { line: 2, needs: [] },
      { line: 3, needs: [2] },
      { line: 4, needs: [] },
      { line: 5, needs: [2, 3] },
    ];
    expect(goneWith([0], [2, 3, 4, 5], graph)).toEqual([0, 1, 3]);
    expect(goneWith([1], [2, 3, 4, 5], graph)).toEqual([1, 3]);
    expect(goneWith([2], [2, 3, 4, 5], graph)).toEqual([2]);
    // What the engine does not know rests on nothing.
    expect(goneWith([0], [2, 3], [])).toEqual([0]);
  });
});

describe("the names of the console", () => {
  it("are those its lines bound, the last of each name", () => {
    const run = ranAs("let a = 1\nlet b = 2\nlet a = 3\nprint(a)\n", []);
    const info = (line: number, name: string | null, ran = true) =>
      ({ line, name, ran }) as (typeof run.info)[number];
    run.info = [info(1, "a"), info(2, "b"), info(3, "a"), info(4, null), info(5, "c", false)];
    expect(namesIn(run).map((one) => [one.name, one.line])).toEqual([
      ["b", 2],
      ["a", 3],
    ]);
    expect(namesIn(run, 3).map((one) => one.name)).toEqual(["a"]);
    expect(namesIn(run, 1, 3).map((one) => one.name)).toEqual(["a", "b"]);
  });

  it("stand after a script named with its run", () => {
    expect(afterWords("main.zeff", { number: 3, state: "done" })).toBe("after main.zeff, run 3");
    expect(afterWords("main.zeff", null)).toBe("after main.zeff, not run yet");
    expect(afterWords("main.zeff", null, true)).toBe("after main.zeff, not run in this visit");
    expect(afterWords("main.zeff", { number: 4, state: "failed" })).toBe(
      "after main.zeff as it stands, since run 4 did not finish",
    );
  });
});

describe("a slip in a statement", () => {
  const error = {
    kind: "error" as const,
    line: 5,
    from: 11,
    endLine: 5,
    to: 16,
    code: "Z0201",
    message: "`wages` has no variable `wagge`",
    label: "",
    help: ["did you mean `wage`?", "its variables are wage and educ"],
  };

  it("is said in one sentence, with the word that puts it right", () => {
    const [slip] = slipsOf([error], 5, "wages.mean(wagge)");
    expect(slip).toEqual({
      code: "Z0201",
      sentence: "`wages` has no variable `wagge`. Did you mean `wage`?",
      from: 11,
      to: 16,
      right: "wage",
      help: ["its variables are wage and educ"],
    });
    expect(slip && mended("wages.mean(wagge)", slip)).toBe("wages.mean(wage)");
  });

  it("reads each form in which the engine names the word meant", () => {
    const right = (help: string, statement = "wages.mean(wagge)") =>
      slipsOf([{ ...error, help: [help] }], 5, statement)[0];
    const level = right('did you mean `wage`? If you meant a level, write it in quotes: `"wage"`');
    expect(level?.right).toBe("wage");
    expect(level?.help).toEqual(['If you meant a level, write it in quotes: `"wage"`']);
    expect(right('did you mean "north"?')?.right).toBe('"north"');
    // An option is named with its colon, which is not written twice.
    expect(right("did you mean `level:`?", "wages.mean(levle: 1)")?.right).toBe("level");
    expect(right("write it so")?.right).toBeNull();
  });

  it("is placed in a statement of several lines", () => {
    const statement = "wages.reg(\n    wage ~ eduk)";
    const [slip] = slipsOf([{ ...error, line: 6, endLine: 6, from: 11, to: 15 }], 5, statement);
    expect(slip && statement.slice(slip.from, slip.to)).toBe("eduk");
  });

  it("has no button where the engine names no word", () => {
    const [slip] = slipsOf([{ ...error, help: [] }], 5, "wages.mean(wagge)");
    expect(slip?.right).toBeNull();
    expect(slip?.sentence).toBe("`wages` has no variable `wagge`");
    expect(slip && mended("wages.mean(wagge)", slip)).toBe("wages.mean(wagge)");
  });

  it("is of the statement alone, and never a warning", () => {
    expect(slipsOf([{ ...error, line: 4 }], 5, "wages.mean(wagge)")).toEqual([]);
    expect(slipsOf([{ ...error, line: 6 }], 5, "wages.mean(wagge)")).toEqual([]);
    expect(slipsOf([{ ...error, kind: "warning" }], 5, "wages.mean(wagge)")).toEqual([]);
  });
});

describe("the answer before ↵", () => {
  it("is asked of a whole statement alone; one still being written has its call's usage", () => {
    expect(beforeAsking("  ")).toEqual({ kind: "nothing" });
    expect(beforeAsking(":vars")).toEqual({ kind: "words" });
    for (const typed of ["wages.mean(", "wages.", "1 +", "let a =", "f(by:)", "f(x, by: )"]) {
      expect(beforeAsking(typed), typed).toEqual({ kind: "usage" });
    }
    for (const typed of ["wages", "wages.mean(wage)", "let a = 1", "f(by: x)"]) {
      expect(beforeAsking(typed), typed).toEqual({ kind: "answer" });
    }
  });

  it("is never worked out where it, or what runs with it, writes a file or draws unseeded", () => {
    const line = (at: number, runs: number[], does: object = {}) => ({
      line: at,
      runs,
      writes: false,
      draws: false,
      seeds: false,
      ...does,
    });
    const graph = [line(1, [1]), line(2, [2], { writes: true }), line(3, [1, 3])];
    // The script's own `save` on line 2 is not needed, and does not run.
    expect(heldBack(graph, 3)).toBeNull();
    const words = "It writes a file once it is asked";
    expect(heldBack([...graph, line(4, [1, 4], { writes: true })], 4)).toBe(words);
    expect(heldBack([...graph, line(4, [2, 4])], 4)).toBe(words);
    // With no seed every run draws anew; with one, ↵ draws the same numbers.
    const draws = [line(1, [1], { seeds: true }), line(2, [2], { draws: true })];
    expect(heldBack(draws, 2)).toBe("It draws at random, and no seed is set");
    expect(heldBack([draws[0]!, line(2, [1, 2], { draws: true })], 2)).toBeNull();
  });

  it("is said in one line", () => {
    const none = { type: null, rows: null, columns: null, n: null, plot: false };
    const one = { printed: "", made: null, slips: [], said: [], state: "done" as const };
    const said = (more: object, about: object = {}) =>
      peekOf({ ...one, ...more }, { ...none, ...about });
    expect(said({ printed: "0.0741727\n" })).toEqual({ words: "", value: "0.0741727" });
    expect(said({ made: { name: "older", holds: "Frame 5,031 × 13" } }).words).toBe(
      "`older` Frame 5,031 × 13",
    );
    expect(said({ printed: "a\nb\n" }, { type: "Frame", rows: 5031, columns: 13 }).words).toBe(
      "Frame 5,031 × 13",
    );
    expect(said({ printed: "a\nb\nc\n" }, { type: "Table", rows: 1, columns: 3 }).words).toBe(
      "A table of 3 lines",
    );
    expect(said({ printed: "a\nb\n" }, { type: "RegFit", n: 15366 }).words).toBe(
      "RegFit, N 15,366",
    );
    expect(said({ printed: "1\n2\n" }).words).toBe("An answer of 2 lines");
    expect(said({}, { plot: true }).words).toBe("A plot");
    expect(said({}).words).toBe("");
  });
});

describe("into the script", () => {
  it("writes another name for one it reads, and leaves what only looks like it", () => {
    const names = new Map([["older", "older_2"]]);
    expect(renamedIn('print(older.mean(older), "older", x.older) // older', names)).toBe(
      'print(older_2.mean(older_2), "older", x.older) // older',
    );
    // An option, a column being made and a function called are not the name.
    expect(renamedIn("f(older: 1, older = older)\nolder(2)", names)).toBe(
      "f(older: 1, older = older_2)\nolder(2)",
    );
    // The name the statement makes is its own to give; a comparison is not a column.
    expect(renamedIn("let older = older.where(older == 1)", names)).toBe(
      "let older = older_2.where(older_2 == 1)",
    );
  });

  it("asks a piece of a script without its let and its last comma", () => {
    expect(pieceOf("  let m = wages.mean(wage) ")).toBe("wages.mean(wage)");
    expect(pieceOf("by: x,")).toBe("by: x");
    expect(pieceOf(" ")).toBe("");
    expect(letName("let m = 1")).toBe("m");
    expect(letName("print(m)")).toBeNull();
  });

  it("knows where a statement stands in a script", () => {
    expect(standsAt("a\nf(\n  1)  \nb\n", "f(\n  1)")).toBe(2);
    expect(standsAt("a\nf(\n", "f(\n  1)")).toBeNull();
  });

  // The script: `let wages`, `let a`, `print(a)`; the console after it.
  const script = "let wages = 1\nlet a = wages\nprint(a)\n\n";
  const lines = script.split("\n");
  const statements = [
    { line: 1, end: 1, makes: "wages" },
    { line: 2, end: 2, makes: "a" },
    { line: 3, end: 3, makes: null },
  ];
  const base = [
    { line: 1, makes: "wages", reads: [], needs: [1] },
    { line: 2, makes: "a", reads: [1], needs: [1, 2] },
    { line: 3, makes: null, reads: [2], needs: [1, 2, 3] },
  ];
  const given = { script: statements, lines, put: {} };

  it("brings the lets of the console a statement rests on, and no other", () => {
    const own = [
      { id: 1, text: "let b = wages + 1", line: 4 },
      { id: 2, text: "let spare = 9", line: 5 },
      { id: 3, text: "let c = b + 1", line: 6 },
      { id: 4, text: "print(c)", line: 7 },
    ];
    const graph = [
      ...base,
      { line: 4, makes: "b", reads: [1], needs: [1, 4] },
      { line: 5, makes: "spare", reads: [], needs: [5] },
      { line: 6, makes: "c", reads: [4], needs: [1, 4, 6] },
      { line: 7, makes: null, reads: [6], needs: [1, 4, 6, 7] },
    ];
    const found = bringing({ ...given, chosen: [4], own, graph, cursor: 1 });
    expect(found.writes.map((one) => one.text)).toEqual([
      "let b = wages + 1",
      "let c = b + 1",
      "print(c)",
    ]);
    // Under line 1, where the cursor is and the name it reads is made.
    expect(found).toMatchObject({ line: 1, on: false, also: ["b", "c"], renamed: [] });
    expect(broughtWords(found)).toBe(
      "Written at lines 2 to 4, with `b` and `c`, which it needs. It has not run yet.",
    );
    // What the script holds already is not brought again, nor what that alone needs.
    const put = { 3: "let c = b + 1" };
    const more = [...lines.slice(0, 3), "let b = wages + 1", "let c = b + 1", ""];
    const now = [...statements, { line: 4, end: 4, makes: "b" }, { line: 5, end: 5, makes: "c" }];
    const again = bringing({ chosen: [4], own, graph, cursor: 1, script: now, lines: more, put });
    expect(again.writes.map((one) => one.text)).toEqual(["print(c)"]);
    expect(again).toMatchObject({ line: 5, also: [] });
  });

  it("is never above a name it reads, and on the cursor's line where that is empty", () => {
    const own = [{ id: 1, text: "print(a)", line: 4 }];
    const graph = [...base, { line: 4, makes: null, reads: [2], needs: [1, 2, 4] }];
    const at = (cursor: number) => {
      const { line, on } = bringing({ ...given, chosen: [1], own, graph, cursor });
      return { line, on };
    };
    expect(at(1)).toEqual({ line: 2, on: false });
    expect(at(3)).toEqual({ line: 3, on: false });
    expect(at(4)).toEqual({ line: 4, on: true });
  });

  it("writes a name the script has with _2, or the first number free, where it is read too", () => {
    const own = [
      { id: 1, text: "let a = 7", line: 4 },
      { id: 2, text: "print(a)", line: 5 },
    ];
    const graph = [
      ...base,
      { line: 4, makes: "a", reads: [], needs: [4] },
      { line: 5, makes: null, reads: [4], needs: [4, 5] },
    ];
    const found = bringing({ ...given, chosen: [1, 2], own, graph, cursor: 3 });
    expect(found.writes.map((one) => one.text)).toEqual(["let a_2 = 7", "print(a_2)"]);
    expect(broughtWords(found)).toBe(
      "Written at lines 4 to 5. The script has `a` already, so this one is `a_2`. It has not run yet.",
    );
    const taken = [...statements, { line: 4, end: 4, makes: "a_2" }];
    const third = bringing({ ...given, script: taken, chosen: [1], own, graph, cursor: 3 });
    expect(third.renamed).toEqual([{ from: "a", to: "a_3" }]);
  });
});

describe("after a run", () => {
  it("an answer kept in view has the old value beside a new one, for one run", () => {
    const one = { id: 1, text: "b", now: "0.07", bad: false, was: null, run: 4 };
    const changed = seenAgain(one, "0.08", false, 5);
    expect(changed).toMatchObject({ now: "0.08", was: "0.07", run: 5 });
    expect(seenAgain(changed, "0.08", false, 6)).toMatchObject({ now: "0.08", was: null, run: 6 });
  });

  it("a line stands under the last answer from before it", () => {
    const asked = (after: number | null, statement = "a", script = "main.zeff") => ({
      script,
      after,
      statement,
    });
    expect(turnOf([], "main.zeff", 2)).toBeNull();
    expect(turnOf([asked(1)], "main.zeff", null)).toBeNull();
    expect(turnOf([asked(null), asked(1), asked(2)], "main.zeff", 2)).toBe(2);
    expect(turnOf([asked(2)], "main.zeff", 2)).toBeNull();
    // Words to the console and another script's answers are of no run of this one.
    expect(turnOf([asked(1, ":vars"), asked(1, "a", "b.zeff")], "main.zeff", 2)).toBeNull();
  });
});
