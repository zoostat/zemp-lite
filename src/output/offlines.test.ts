// Errors and warnings on the line (release 0.4, steps 12 and 13; open decision #377, rules 3
// and 4; the owner's answer of 13 December 2026): what the check finds on a line, the error
// that stopped a run and a run's warnings are shown on their lines, and no longer in a block
// under them; what is said of no line, or of another file, stays in its block.
import { describe, expect, it } from "vitest";
import { offLines, placed } from "./place";
import { trailOf } from "../margin/trail";
import { runProblems } from "./problems";
import { begin, end, hear, type Run } from "./run";
import type { StatementInfo } from "../engine/messages";

const SCRIPT = "scripts/main.zeff";
const OUTCOME = { stdout: "", stderr: "", statements: [], frames: [], written: [], stopped: false };

/** What the check found, as `zeff check` prints it. */
const error = (code: string, sentence: string, file: string, line: number) =>
  `error[${code}]: ${sentence}\n  --> ${file}:${line}:3\n   |\n${line}  | the line\n   |   ^^^^ here\n   |\n`;

function checked(found: string) {
  const run = begin(SCRIPT, "let d = dataset(wages)\nd.discribe()\nprint(1)\n", 0, "10:00");
  run.checkOnly = true;
  hear(run, { type: "output", stdout: "", stderr: found }, 0);
  end(run, { ...OUTCOME, exitCode: 2, stderr: found }, 1);
  return run;
}

describe("the check's findings under the lines (#377, rule 3)", () => {
  it("draws no block for an error on a line of the script: the line shows it", () => {
    const run = checked(error("Z0103", "no function is called `discribe`", SCRIPT, 2));
    expect(placed(run)).toHaveLength(1);
    expect(offLines(placed(run), SCRIPT, run)).toEqual([]);
  });

  it("keeps what is said of no line, or of another file; a warning of the check on a line is on its line", () => {
    const run = checked(
      error("Z0103", "no function is called `discribe`", SCRIPT, 2) +
        "warning[W0204]: a division by zero gives NA (line 2)\n" +
        error("Z0103", "no function is called `nosuch`", "scripts/lib.zeff", 3) +
        "error[Z0001]: the project has no script\n",
    );
    const kept = offLines(placed(run), SCRIPT, run);
    expect(kept.map((one) => [one.block.state, one.block.said.map((said) => said.code)])).toEqual([
      ["failed", ["Z0001"]],
      ["failed", ["Z0103"]],
    ]);
    expect(kept.flatMap((one) => one.block.said).map((said) => said.file)).toEqual([
      null,
      "scripts/lib.zeff",
    ]);
  });
});

/** How many links the trail of the run's error has. */
const trailCount = (run: Run) => trailOf(run.info.find((one) => one.error !== null)?.error).length;

/** The record the engine gives of a statement that ran: its place, what it said, its error. */
const info = (line: number, end: number, error: Record<string, unknown> | null = null) =>
  ({
    line,
    end,
    kind: "statement",
    name: null,
    type: null,
    ran: true,
    stdout: "",
    stderr: "",
    frame: null,
    memory: null,
    rows: null,
    columns: null,
    length: null,
    n: null,
    error,
  }) as StatementInfo;

/** The error Zeff 0.10.0 records for `let w = import("data/none.csv")` on line 4. */
const NONE = {
  code: "Z0715",
  severity: "error",
  message: "no file `data/none.csv` in the project",
  file: SCRIPT,
  span: { line: 4, column: 16, end_line: 4, end_column: 31 },
  labels: [
    {
      text: "the file is not there",
      primary: true,
      line: 4,
      column: 16,
      end_line: 4,
      end_column: 31,
    },
  ],
  help: [
    "put the file in the project and write its path from the project folder, as in `data/none.csv`",
  ],
  mark: null,
  fixes: [],
};

const TEXT =
  'let d = dataset(wages)\nprint(1 / 0)\nlet r = d.reg(wage ~ educ,\n    cluster: worker)\nlet w = import("data/none.csv")\nprint(2)\n';

/**
 * A run of TEXT as the engine of Zeff 0.10.0 makes it: line 2 prints Inf and warns, line 3
 * notes its clusters, line 5 (`import`, written on line 4 of the engine's record here) fails.
 */
function runOf(
  failing: Record<string, unknown> | null = {
    ...NONE,
    span: { ...NONE.span, line: 5, end_line: 5 },
  },
): Run {
  const run = begin(SCRIPT, TEXT, 0, "10:00");
  const said: Record<number, [string, string]> = {
    1: ["", ""],
    2: [
      "Inf\n",
      "warning[W0204]: division by zero gave Inf (line 2)\n  = help: test the divisor first\n",
    ],
    3: ["", "note: 30 of the 3,911 clusters hold one observation (line 3)\n"],
    5: [
      "",
      'error[Z0715]: no file `data/none.csv` in the project\n --> scripts/main.zeff:5:16\n  |\n5 | let w = import("data/none.csv")\n  |                ^^^^^^^^^^^^^^^ the file is not there\n  |\n  = help: put the file in the project\n',
    ],
  };
  for (const [number, line] of [1, 2, 3, 5].entries()) {
    hear(run, { type: "started", statement: number + 1, of: 5, line }, number);
    const [stdout, stderr] = said[line] as [string, string];
    hear(run, { type: "output", stdout, stderr }, number);
    hear(
      run,
      {
        type: "finished",
        statement: number + 1,
        of: 5,
        line,
        failed: line === 5 && failing !== null,
      },
      number,
    );
  }
  end(
    run,
    {
      ...OUTCOME,
      exitCode: 1,
      statements: [info(1, 1), info(2, 2), info(3, 4), info(5, 5, failing), info(6, 6)],
    },
    9,
  );
  return run;
}

describe("a run's error and warnings on their lines (release 0.4, step 13)", () => {
  it("places the error that stopped the run at the engine's place, and each warning on its line", () => {
    const found = runProblems(runOf(), SCRIPT);
    expect(found.map((one) => [one.kind, one.code, one.line, one.from, one.to])).toEqual([
      ["warning", "W0204", 2, 0, 0],
      ["error", "Z0715", 5, 15, 30],
    ]);
    const [warning, error] = found;
    expect(warning).toMatchObject({
      message: "division by zero gave Inf",
      label: "",
      help: ["test the divisor first"],
    });
    expect(error).toMatchObject({
      message: "no file `data/none.csv` in the project",
      label: "the file is not there",
    });
    // Two warnings of one statement stand on its line, in their order.
    const two = runOf();
    two.statements[1]!.saidRaw += "warning[W0201]: 3 rows with NA in wage were skipped (line 2)\n";
    expect(runProblems(two, SCRIPT).map((one) => [one.code, one.line])).toEqual([
      ["W0204", 2],
      ["W0201", 2],
      ["Z0715", 5],
    ]);
  });

  it("places a warning that names a line outside its statement on the statement's first line, and passes over one of another file", () => {
    const run = runOf();
    run.statements[2]!.saidRaw += "warning[W0201]: raised in a module (line 40)\n";
    run.statements[1]!.saidRaw +=
      "warning[W0204]: in the module\n --> functions/robustness.zeff:3:5\n  |\n";
    expect(runProblems(run, SCRIPT).map((one) => [one.code, one.line, one.message])).toEqual([
      ["W0204", 2, "division by zero gave Inf"],
      ["W0201", 3, "raised in a module"],
      ["Z0715", 5, "no file `data/none.csv` in the project"],
    ]);
  });

  it("leaves the run's error and warnings out of the blocks, keeps what was printed and the notes, and opens nothing for the statement that failed", () => {
    const run = runOf();
    const shown = offLines(placed(run), SCRIPT, run);
    expect(
      shown.map((one) => [
        one.block.line,
        one.block.state,
        one.block.printed,
        one.block.said.map((said) => said.kind),
      ]),
    ).toEqual([
      // Line 2 keeps what it printed; its warning is on the line.
      [2, "done", "Inf\n", []],
      // A note is no warning: it stays with its statement.
      [3, "done", "", ["note"]],
      // The statement that failed printed nothing: its block is gone, the error on its line.
    ]);
  });

  it("keeps the block of a statement whose error the engine places in another file", () => {
    const run = runOf({ ...NONE, file: "functions/robustness.zeff" });
    expect(runProblems(run, SCRIPT).map((one) => one.code)).toEqual(["W0204"]);
    const failed = offLines(placed(run), SCRIPT, run).find((one) => one.block.line === 5);
    expect(failed?.block.state).toBe("failed");
    expect(failed?.block.said.map((said) => said.code)).toEqual(["Z0715"]);
  });

  it("keeps the block of a statement that said nothing to place, as it was", () => {
    const run = runOf(null);
    const all = placed(run);
    expect(offLines(all, SCRIPT, run).find((one) => one.block.line === 5)).toEqual(
      all.find((one) => one.block.line === 5),
    );
  });

  it("keeps on its block an error raised inside a function or a pass, an error placed off the statement's lines, and a cancel", () => {
    const at = { ...NONE.span, line: 5, end_line: 5 };
    // Raised inside a function: the engine's chain of calls leads there.
    const inside = runOf({
      ...NONE,
      span: at,
      chain: [{ function: "in_year", file: SCRIPT, line: 5, column: 9, arguments: [] }],
    });
    // Placed on line 2, which is not the failing statement's.
    const off = runOf({ ...NONE, span: { ...NONE.span, line: 2, end_line: 2 } });
    // The reader stopped the run.
    const cancelled = runOf({ ...NONE, code: "Z0705", span: at });
    for (const run of [off, cancelled]) {
      expect(runProblems(run, SCRIPT).map((one) => one.code)).toEqual(["W0204"]);
      expect(
        offLines(placed(run), SCRIPT, run).find((one) => one.block.line === 5)?.block.state,
      ).toBe("failed");
    }
    expect(trailCount(inside)).toBeGreaterThan(0);
    expect(runProblems(inside, SCRIPT).map((one) => one.code)).toEqual(["W0204"]);
  });
});
