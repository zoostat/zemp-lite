// The last output of a script, laid out again when a project is opened (open decision #179;
// release 0.5, step 26): the label of each block, and what is stale against a script changed
// since the run.
import { describe, expect, it } from "vitest";
import type { LastOutput, Ranged, StatementLast } from "../engine/messages";
import { notesOf } from "../margin/notes";
import { marks } from "../margin/stale";
import { RAN, ranLabel, readRan, restoredRun, writeRan } from "./restored";
import { blocks } from "./run";

const RUN = "2026-12-31T14-03-22";
const TEXT = 'let pay = import("data/pay.csv")\nprint(pay)\nlet fit = reg(pay ~ years, pay)\nfit\n';

const statement = (line: number, over: Partial<StatementLast> = {}): StatementLast => ({
  line,
  end_line: line,
  ran: true,
  stdout: "",
  stderr: "",
  name: null,
  type: null,
  rows: null,
  columns: null,
  length: null,
  n: null,
  error: null,
  duration_us: 1500,
  run: RUN,
  ...over,
});

const kept = (over: Partial<LastOutput> = {}): LastOutput => ({
  last: {
    run: RUN,
    exit_code: 0,
    statements: [
      statement(1, { name: "pay", type: "Frame", rows: 4, columns: 3 }),
      statement(2, { stdout: "frame: 4 rows × 3 variables\n" }),
      statement(3, { name: "fit", type: "RegFit", n: 4, duration_us: 2500 }),
      statement(4, { stdout: "reg: pay ~ years\n", stderr: "warning[W0201]: few rows (line 4)\n" }),
    ],
  },
  began: { [RUN]: "31 December at 14:03:22" },
  script_text: TEXT,
  ...over,
});

const ranges = (lines: number[]): Ranged[] =>
  lines.map((line) => ({ line, end: line, kind: "statement" }));

describe("the label of a result of an earlier run", () => {
  it("says when the run began, in the engine's words for a day", () => {
    expect(ranLabel("31 December at 14:03:22")).toBe("ran 31 December at 14:03:22");
    expect(ranLabel("31 December 2025 at 09:00:01")).toBe("ran 31 December 2025 at 09:00:01");
  });

  it("says no more than it knows of a run with no clock", () => {
    expect(ranLabel(undefined)).toBe("ran in an earlier visit");
  });

  it("stands on every block of the output laid out again", () => {
    const run = restoredRun("scripts/main.zeff", kept(), ranges([1, 2, 3, 4]));
    expect(run).not.toBeNull();
    const made = blocks(run!);
    expect(made.map((one) => one.line)).toEqual([2, 4]);
    expect(made.map((one) => one.ranAt)).toEqual([
      "ran 31 December at 14:03:22",
      "ran 31 December at 14:03:22",
    ]);
  });

  it("is of the run each statement is from, where the engine took one from an earlier run", () => {
    const output = kept();
    output.last!.statements[1]!.run = "2026-12-30T09-00-00";
    output.began["2026-12-30T09-00-00"] = "30 December at 09:00:00";
    const run = restoredRun("scripts/main.zeff", output, ranges([1, 2, 3, 4]))!;
    expect(blocks(run).map((one) => one.ranAt)).toEqual([
      "ran 30 December at 09:00:00",
      "ran 31 December at 14:03:22",
    ]);
  });
});

describe("the page of a script's last recorded run", () => {
  it("is the run as it was told: its statements, what each printed and said, and how it ended", () => {
    const run = restoredRun("scripts/main.zeff", kept(), ranges([1, 2, 3, 4]))!;
    expect(run.script).toBe("scripts/main.zeff");
    expect(run.text).toBe(TEXT);
    expect(run.state).toBe("done");
    expect(run.earlier).toBe("31 December at 14:03:22");
    expect(run.clock).toBe("14:03:22");
    expect(run.of).toBe(4);
    expect(run.statements.map((one) => [one.statement, one.line, one.state, one.ms])).toEqual([
      [1, 1, "done", 1.5],
      [2, 2, "done", 1.5],
      [3, 3, "done", 2.5],
      [4, 4, "done", 1.5],
    ]);
    expect(run.statements[3]?.printed).toBe("reg: pay ~ years\n");
    expect(run.statements[3]?.saidRaw).toBe("warning[W0201]: few rows (line 4)\n");
    // A frame a `let` binds has its rows and its variables, as a run's outcome gives them.
    expect(run.info[0]?.frame).toEqual({ rows: 4, variables: 3 });
    expect(run.info[2]?.frame).toBeNull();
    expect(run.info[2]?.n).toBe(4);
  });

  it("gives the notes beside the statements, with no way to Data or to Plots", () => {
    const run = restoredRun("scripts/main.zeff", kept(), ranges([1, 2, 3, 4]))!;
    const notes = notesOf(run);
    expect(notes.map((one) => [one.main, one.sub, one.state])).toEqual([
      ["pay", "Frame 4 × 3", "fresh"],
      ["frame", "4 rows × 3 variables", "fresh"],
      ["fit", "RegFit, N 4", "fresh"],
      ["reg", "pay ~ years", "fresh"],
    ]);
    // The engine has neither the frame nor a plot of that run in memory.
    expect(notes.map((one) => one.place)).toEqual([null, null, null, null]);
    expect(notes[3]?.tags).toEqual([{ text: "W0201", kind: "warning" }]);
  });

  it("is of a run that stopped at an error: the statement failed, and those after it did not run", () => {
    const output = kept();
    output.last!.exit_code = 1;
    output.last!.statements[2] = statement(3, {
      stderr: "error[Z0301]: no variable `yrs` (line 3)\n",
      error: { code: "Z0301" },
    });
    output.last!.statements[3] = statement(4, { ran: false, run: null, duration_us: null });
    const run = restoredRun("scripts/main.zeff", output, ranges([1, 2, 3, 4]))!;
    expect(run.state).toBe("failed");
    expect(run.statements.map((one) => one.state)).toEqual(["done", "done", "failed"]);
    expect(notesOf(run).map((one) => one.state)).toEqual(["fresh", "fresh", "failed", "not run"]);
    const failed = blocks(run).find((one) => one.line === 3);
    expect(failed?.state).toBe("failed");
    expect(failed?.error).toEqual({ code: "Z0301" });
  });

  it("says of a statement that drew a plot that its figure is not there", () => {
    const output = kept();
    output.last!.statements[3] = statement(4, { stdout: "plot: w1, pay against years\n" });
    const run = restoredRun("scripts/main.zeff", output, ranges([1, 2, 3, 4]))!;
    const made = blocks(run);
    expect(made.find((one) => one.line === 4)?.noFigure).toBe(true);
    expect(made.find((one) => one.line === 2)?.noFigure).toBeUndefined();
  });

  it("is none where no run is recorded, where none of it ran, or where the text that ran is not to be had", () => {
    const at = ranges([1, 2, 3, 4]);
    expect(restoredRun("scripts/main.zeff", kept({ last: null }), at)).toBeNull();
    expect(restoredRun("scripts/main.zeff", kept({ script_text: null }), at)).toBeNull();
    const refusedByTheCheck = kept();
    for (const one of refusedByTheCheck.last!.statements) one.ran = false;
    expect(restoredRun("scripts/main.zeff", refusedByTheCheck, at)).toBeNull();
  });
});

describe("what is stale against a script changed since the run", () => {
  const run = restoredRun("scripts/main.zeff", kept(), ranges([1, 2, 3, 4]))!;

  it("nothing, while the script stands as it ran", () => {
    const marked = marks(run, TEXT, ranges([1, 2, 3, 4]));
    expect([...marked.values()].map((one) => one.mark)).toEqual([
      "fresh",
      "fresh",
      "fresh",
      "fresh",
    ]);
  });

  it("a statement edited since is marked edited, and every result below it stale", () => {
    const now = TEXT.replace("reg(pay ~ years, pay)", "reg(pay ~ years + id, pay)");
    const marked = marks(run, now, ranges([1, 2, 3, 4]));
    expect([...marked.entries()].map(([line, one]) => [line, one.mark])).toEqual([
      [1, "fresh"],
      [2, "fresh"],
      [3, "edited"],
      [4, "stale"],
    ]);
    expect(notesOf(run, marked).map((one) => one.state)).toEqual([
      "fresh",
      "fresh",
      "edited",
      "stale",
    ]);
  });

  it("a statement edited at the top leaves every result below it stale", () => {
    const now = TEXT.replace("data/pay.csv", "data/pay-2027.csv");
    const marked = marks(run, now, ranges([1, 2, 3, 4]));
    expect([...marked.values()].map((one) => one.mark)).toEqual([
      "edited",
      "stale",
      "stale",
      "stale",
    ]);
  });

  it("a line added above moves each result to where its statement now stands, stale below it", () => {
    const now = `// the pay of the staff\nseed(7)\n${TEXT}`;
    const marked = marks(run, now, ranges([2, 3, 4, 5, 6]));
    expect([...marked.entries()].map(([line, one]) => [line, one.mark, one.line])).toEqual([
      [1, "stale", 3],
      [2, "stale", 4],
      [3, "stale", 5],
      [4, "stale", 6],
    ]);
  });
});

describe("a result laid out from a record, known as one of its run", () => {
  it("names the run it is of and the width it was printed at, where the width was kept", () => {
    // Release 0.5, step 27: the engine is asked whether such a result still stands.
    const run = restoredRun("scripts/main.zeff", kept(), ranges([1, 2, 3, 4]), 96)!;
    expect(run.width).toBe(96);
    expect(run.statements.every((one) => one.of?.width === 96)).toBe(true);
    expect(run.statements.map((one) => one.of?.run)).toEqual(
      kept()
        .last!.statements.filter((one) => one.ran)
        .map((one) => one.run),
    );
    expect(run.statements.map((one) => one.statement)).toEqual(
      kept()
        .last!.statements.map((one, at) => (one.ran ? at + 1 : 0))
        .filter((at) => at > 0),
    );
  });

  it("is not known as one where the width was not kept: the engine cannot be asked of it", () => {
    const run = restoredRun("scripts/main.zeff", kept(), ranges([1, 2, 3, 4]))!;
    expect(run.width).toBe(0);
    expect(run.statements.every((one) => one.of === undefined)).toBe(true);
  });
});

describe("the texts kept of each script's last recorded run", () => {
  it("are kept in the interface's own folder of the project", () => {
    expect(RAN).toBe(".zemp/ran.json");
  });

  it("are read back as they were written, each with the width its run was printed at", () => {
    const ran = {
      "scripts/main.zeff": { text: TEXT, width: 96 },
      "scripts/other.zeff": { text: "print(1)\n", width: 0 },
    };
    expect(readRan(writeRan(ran))).toEqual(ran);
  });

  it("are read with no width from a file that kept the texts alone", () => {
    expect(readRan(JSON.stringify({ "scripts/main.zeff": TEXT }))).toEqual({
      "scripts/main.zeff": { text: TEXT, width: null },
    });
    expect(readRan('{"a.zeff": {"text": "x", "width": -3}, "b.zeff": {"width": 4}}')).toEqual({
      "a.zeff": { text: "x", width: null },
    });
  });

  it("are none where the file is missing, or is not such a file", () => {
    expect(readRan(null)).toEqual({});
    expect(readRan("not json")).toEqual({});
    expect(readRan("[1, 2]")).toEqual({});
    expect(readRan('{"scripts/main.zeff": 3, "scripts/a.zeff": "x"}')).toEqual({
      "scripts/a.zeff": { text: "x", width: null },
    });
  });
});
