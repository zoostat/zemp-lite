import { describe, expect, it } from "vitest";
import type { RunEvent } from "../engine/messages";
import {
  History,
  SHOWN,
  afterWords,
  asks,
  composed,
  consoleRun,
  cut,
  goneWith,
  letGo,
  maySeveral,
  mended,
  namesIn,
  newLine,
  outcomeOf,
  slipsOf,
  startsOf,
  stoppedAt,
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
