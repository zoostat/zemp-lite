import { describe, expect, it } from "vitest";
import type { Ranged, StatementInfo } from "../engine/messages";
import { begin, end, hear, type Run } from "../output/run";
import type { Standing, StatementStanding } from "../engine/messages";
import { marks, merged, stood, whyOf } from "./stale";

/** The statements of a text of one line each, every line a statement but comments and blanks. */
const ranges = (text: string): Ranged[] =>
  text
    .split("\n")
    .map((line, at) => ({ line: at + 1, end: at + 1, kind: "statement" as const, text: line }))
    .filter((one) => one.text.trim() !== "" && !one.text.trim().startsWith("//"))
    .map(({ line, end, kind }) => ({ line, end, kind }));

const info = (line: number, stdout: string): StatementInfo => ({
  line,
  end: line,
  kind: "statement",
  name: null,
  type: null,
  ran: true,
  stdout,
  stderr: "",
  frame: null,
  memory: null,
  rows: null,
  columns: null,
  length: null,
  n: null,
  error: null,
});

/** A run of `text` in which the statements on `lines` ran, each printing its line's text. */
function ran(text: string, lines?: number[]): Run {
  const run = begin("s.zeff", text, 0, "9:42");
  const all = ranges(text);
  hear(run, { type: "ranges", statements: all }, 0);
  const chosen = all.filter((one) => lines === undefined || lines.includes(one.line));
  const source = text.split("\n");
  chosen.forEach(({ line }, at) => {
    hear(run, { type: "started", statement: at + 1, of: chosen.length, line }, 1);
    hear(run, { type: "output", stdout: `${source[line - 1]}\n`, stderr: "" }, 1);
    hear(run, { type: "finished", statement: at + 1, of: chosen.length, line, failed: false }, 2);
  });
  end(
    run,
    {
      exitCode: 0,
      stdout: "",
      stderr: "",
      statements: chosen.map(({ line }) => info(line, `${source[line - 1]}\n`)),
      frames: [],
      written: [],
      stopped: false,
    },
    3,
  );
  if (lines !== undefined) run.partial = lines;
  return run;
}

const byLine = (found: Map<number, { mark: string; line: number | null }>) =>
  [...found.entries()].map(([old, { mark, line }]) => [old, mark, line]);

describe("the marks of the results on the page", () => {
  it("are all fresh while the script is as it ran", () => {
    const run = ran("a\nb\nc\n");
    expect(byLine(marks(run, "a\nb\nc\n", ranges("a\nb\nc\n")))).toEqual([
      [1, "fresh", 1],
      [2, "fresh", 2],
      [3, "fresh", 3],
    ]);
  });

  it("make the edited statement edited, those below it stale, and those above it fresh", () => {
    const run = ran("a\nb\nc\nd\n");
    const now = "a\nB\nc\nd\n";
    expect(byLine(marks(run, now, ranges(now)))).toEqual([
      [1, "fresh", 1],
      [2, "edited", 2],
      [3, "stale", 3],
      [4, "stale", 4],
    ]);
  });

  it("follow the statements to their new lines, and mark nothing for a comment or a blank line", () => {
    const run = ran("a\nb\n");
    const now = "// a note\n\na\nb\n";
    expect(byLine(marks(run, now, ranges(now)))).toEqual([
      [1, "fresh", 3],
      [2, "fresh", 4],
    ]);
  });

  it("make what stands below a statement added or taken out stale", () => {
    const run = ran("a\nb\nc\n");
    const added = "a\nnew\nb\nc\n";
    expect(byLine(marks(run, added, ranges(added)))).toEqual([
      [1, "fresh", 1],
      [2, "stale", 3],
      [3, "stale", 4],
    ]);
    const taken = "a\nc\n";
    expect(byLine(marks(run, taken, ranges(taken)))).toEqual([
      [1, "fresh", 1],
      [2, "edited", null],
      [3, "stale", 2],
    ]);
  });
});

describe("the page after a run of less than the script", () => {
  it("holds the results the run made, and keeps the others where their statements now stand", () => {
    const before = ran("a\nb\nc\nd\n");
    const now = "a\nB\nc\nd\n";
    // ⌘↵ on line 2: it, and what it needs (here, line 1), are run.
    const after = merged(before, ran(now, [1, 2]));
    expect(after.statements.map((one) => [one.line, one.printed, one.mark ?? "made"])).toEqual([
      [1, "a\n", "made"],
      [2, "B\n", "made"],
      [3, "c\n", "stale"],
      [4, "d\n", "stale"],
    ]);
    expect(after.info.map((one) => one.line)).toEqual([1, 2, 3, 4]);
    expect(after.partial).toEqual([1, 2]);
  });

  it("keeps fresh a result above every change, and moves it with its statement", () => {
    const before = ran("a\nb\nc\n");
    const now = "a\n// note\nb\nC\n";
    const after = merged(before, ran(now, [4]));
    // Line 4 was run; lines 1 and 3 are the results of the run before, unmarked, since
    // nothing above them changed: a comment is not a statement.
    expect(after.statements.map((one) => [one.line, one.printed, one.mark ?? "fresh"])).toEqual([
      [1, "a\n", "fresh"],
      [3, "b\n", "fresh"],
      [4, "C\n", "fresh"],
    ]);
  });

  it("drops the result of a statement taken out", () => {
    const before = ran("a\nb\nc\n");
    const now = "a\nc\n";
    const after = merged(before, ran(now, [1]));
    expect(after.statements.map((one) => [one.line, one.printed])).toEqual([
      [1, "a\n"],
      [2, "c\n"],
    ]);
    expect(after.statements[1]?.mark).toBe("stale");
  });
});

/** The page's run made a recorded run, as the app does when a whole run ends: each result its own. */
function recorded(run: Run, name = "r1", width = 96): Run {
  for (const statement of run.statements) statement.of = { run: name, width };
  return run;
}

/** The engine's judgement of one statement of the script as it stands. */
const judged = (
  line: number,
  was: number | null,
  stands: boolean,
  reasons: StatementStanding["reasons"] = [],
  run = "r1",
): StatementStanding => ({
  index: line,
  line,
  end_line: line,
  name: null,
  stands,
  kept: false,
  was: was === null ? null : { index: was, run },
  reasons,
});

const standing = (statements: StatementStanding[], run: string | null = "r1"): Standing => ({
  checked: true,
  run,
  statements,
});

describe("the marks the engine gives (release 0.5, step 27; #175, C3)", () => {
  const TEXT = "let a = 1\nlet b = a + 1\nlet c = 5\nprint(b)\nprint(c)";

  it("leave the marks to the script's text until the engine has answered", () => {
    const run = recorded(ran(TEXT));
    const edited = TEXT.replace("let a = 1", "let a = 2");
    expect(stood(run, edited, ranges(edited), null)).toEqual(marks(run, edited, ranges(edited)));
    const unchecked: Standing = { checked: false, run: null, statements: [] };
    expect(stood(run, edited, ranges(edited), unchecked)).toEqual(
      marks(run, edited, ranges(edited)),
    );
  });

  it("mark only what rests on the change, though more lies below it", () => {
    const run = recorded(ran(TEXT));
    const edited = TEXT.replace("let a = 1", "let a = 2");
    // By the script's text alone, everything below the edit is stale.
    expect([...marks(run, edited, ranges(edited)).values()].map((one) => one.mark)).toEqual([
      "edited",
      "stale",
      "stale",
      "stale",
      "stale",
    ]);
    const told = standing([
      judged(1, 1, false, [{ what: "statement" }]),
      judged(2, 2, false, [{ what: "reads", name: "a", line: 1, index: 1 }]),
      judged(3, 3, true),
      judged(4, 4, false, [{ what: "reads", name: "b", line: 2, index: 2 }]),
      judged(5, 5, true),
    ]);
    const found = stood(run, edited, ranges(edited), told);
    expect([...found.entries()].map(([line, one]) => [line, one.mark, one.line, one.sure])).toEqual(
      [
        [1, "edited", 1, true],
        [2, "stale", 2, true],
        [3, "fresh", 3, true],
        [4, "stale", 4, true],
        [5, "fresh", 5, true],
      ],
    );
    expect(found.get(2)?.why).toBe("reads a, edited at line 1");
    expect(found.get(4)?.why).toBe("reads b, stale at line 2");
    expect(found.get(1)?.why).toBeUndefined();
  });

  it("mark a result whose file, function or seed changed, the script as it ran", () => {
    const run = recorded(ran(TEXT));
    const told = standing([
      judged(1, 1, false, [{ what: "file", path: "data/pay.csv" }]),
      judged(2, 2, false, [{ what: "reads", name: "a", line: 1, index: 1 }]),
      judged(3, 3, false, [{ what: "function", name: "clean" }]),
      judged(4, 4, false, [{ what: "seed" }]),
      judged(5, 5, true),
    ]);
    const found = stood(run, TEXT, ranges(TEXT), told);
    expect([...found.values()].map((one) => one.mark)).toEqual([
      "stale",
      "stale",
      "stale",
      "stale",
      "fresh",
    ]);
    expect(found.get(1)?.why).toBe("data/pay.csv has changed since it ran");
    expect(found.get(2)?.why).toBe("reads a, stale at line 1");
    expect(found.get(3)?.why).toBe("the function clean has changed since it ran");
    expect(found.get(4)?.why).toBe("the seed, or the statements that draw before it, have changed");
  });

  it("place each result on the statement the engine says it now is, wherever that moved", () => {
    const run = recorded(ran(TEXT));
    // The two prints change places, and a comment goes in at the top.
    const moved = "// a note\nlet a = 1\nlet b = a + 1\nlet c = 5\nprint(c)\nprint(b)";
    const told = standing([
      judged(2, 1, true),
      judged(3, 2, true),
      judged(4, 3, true),
      judged(5, 5, true),
      judged(6, 4, true),
    ]);
    const found = stood(run, moved, ranges(moved), told);
    expect([...found.entries()].map(([line, one]) => [line, one.mark, one.line])).toEqual([
      [1, "fresh", 2],
      [2, "fresh", 3],
      [3, "fresh", 4],
      [4, "fresh", 6],
      [5, "fresh", 5],
    ]);
  });

  it("keep an edited statement the engine no longer knows in its place, and never as fresh", () => {
    const run = recorded(ran(TEXT));
    // A print edited: the engine finds no statement of the run in it.
    const edited = TEXT.replace("print(b)", "print(b + 1)");
    const told = standing([
      judged(1, 1, true),
      judged(2, 2, true),
      judged(3, 3, true),
      judged(4, null, false, [{ what: "statement" }]),
      judged(5, 5, true),
    ]);
    const found = stood(run, edited, ranges(edited), told);
    expect(found.get(4)).toEqual({ mark: "edited", line: 4, sure: true });
    expect(found.get(5)).toEqual({ mark: "fresh", line: 5, sure: true });
    // A statement taken out is gone.
    const less = "let a = 1\nlet b = a + 1\nlet c = 5\nprint(c)";
    const gone = standing([
      judged(1, 1, true),
      judged(2, 2, true),
      judged(3, 3, true),
      judged(4, 5, true),
    ]);
    const after = stood(run, less, ranges(less), gone);
    expect(after.get(4)).toEqual({ mark: "edited", line: null, sure: true });
    expect(after.get(5)).toEqual({ mark: "fresh", line: 4, sure: true });
  });

  it("judge only the results of the run the engine answered for", () => {
    // A statement run alone since: the engine does not record it, and has no word of it.
    const whole = recorded(ran(TEXT));
    const edited = TEXT.replace("let c = 5", "let c = 6");
    const page = merged(whole, ran(edited, [3]));
    expect(page.statements.map((one) => [one.line, one.of?.run, one.mark])).toEqual([
      [1, "r1", undefined],
      [2, "r1", undefined],
      [3, undefined, undefined],
      [4, "r1", "stale"],
      [5, "r1", "stale"],
    ]);
    // The engine judges the script against the whole run it recorded.
    const told = standing([
      judged(1, 1, true),
      judged(2, 2, true),
      judged(3, 3, false, [{ what: "statement" }]),
      judged(4, 4, true),
      judged(5, 5, false, [{ what: "reads", name: "c", line: 3, index: 3 }]),
    ]);
    const found = stood(page, edited, ranges(edited), told);
    // The result of the statement run alone is as the page's text has it: fresh, and not
    // the engine's to mark. The print of `b` stands though it lies below the edit.
    expect(found.get(3)).toEqual({ mark: "fresh", line: 3 });
    expect(found.get(4)).toEqual({ mark: "fresh", line: 4, sure: true });
    expect(found.get(5)?.mark).toBe("stale");
    // An answer for another run says nothing of this page's results.
    const other = standing(
      told.statements.map((one) => ({ ...one, was: one.was && { ...one.was, run: "r0" } })),
    );
    const without = stood(page, edited, ranges(edited), other);
    expect(without.get(4)?.sure).toBe(true);
    expect(without.get(4)?.mark).not.toBe("fresh");
  });

  it("say why in the engine's terms, several reasons joined", () => {
    const all = [
      judged(1, 1, false, [{ what: "statement" }]),
      judged(2, 2, false, [{ what: "file", path: "a.csv" }]),
    ];
    expect(
      whyOf(
        [
          { what: "reads", name: "a", line: 1, index: 1 },
          { what: "reads", name: "b", line: 2, index: 2 },
          { what: "file", path: "data/x.csv" },
        ],
        all,
      ),
    ).toBe("reads a, edited at line 1 and b, stale at line 2, data/x.csv has changed since it ran");
    expect(whyOf([{ what: "meaning" }], all)).toBe("a name in it now stands for something else");
    expect(whyOf([{ what: "project" }], all)).toBe(
      "the code of the project has changed since it ran",
    );
    expect(whyOf([{ what: "setting" }], all)).toBe("it ran under another engine or edition");
    expect(whyOf([{ what: "statement" }, { what: "not_run" }], all)).toBe("");
  });
});
