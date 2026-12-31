// The foot of the window as a status bar (release 0.3.2, step 11; open decision #263, as
// amended, option A): the run's sentence in each state, the buttons beside it, the export.
import { describe, expect, it } from "vitest";
import { begin, end, hear, type Run } from "../output/run";
import { RANGES, TEXT, ran } from "../paper/script-fixture";
import {
  drawnStatus,
  footCount,
  footExport,
  footedOf,
  footRun,
  runSentence,
  toRun,
  type Footed,
} from "./foot";

/** The fixture's run, as the tenth of a window, begun at 23:39: four statements, one note. */
function tenth(): Run {
  const run = ran();
  run.number = 10;
  run.clock = "23:39";
  run.ms = 14;
  return run;
}

/** A run of the text whose statements say what is given, the last of them failing where asked. */
function saying(messages: Record<number, string>, fails: number | null, clock = "23:41"): Run {
  const run = begin("scripts/main.zeff", TEXT, 0, clock);
  run.number = 11;
  hear(run, { type: "ranges", statements: RANGES }, 0);
  RANGES.forEach((range, index) => {
    if (fails !== null && range.line > fails) return;
    hear(run, { type: "started", statement: index + 1, of: RANGES.length, line: range.line }, 1);
    const stderr = messages[range.line] ?? "";
    if (stderr !== "") hear(run, { type: "output", stdout: "", stderr }, 2);
    hear(
      run,
      {
        type: "finished",
        statement: index + 1,
        of: RANGES.length,
        line: range.line,
        failed: range.line === fails,
      },
      3,
    );
  });
  const stderr = Object.values(messages).join("");
  end(
    run,
    {
      exitCode: fails === null ? 0 : 1,
      stdout: "",
      stderr,
      statements: [],
      frames: [],
      written: [],
      stopped: false,
    },
    30,
  );
  return run;
}

/** A script the check refuses: nothing ran, and the engine named an error before the first statement. */
function refusedRun(): Run {
  const run = begin("scripts/main.zeff", TEXT, 0, "23:45");
  hear(run, { type: "ranges", statements: RANGES }, 0);
  hear(
    run,
    {
      type: "output",
      stdout: "",
      stderr:
        "error[Z0102]: unknown name `wagez` (line 4)\nerror[Z0102]: unknown name `educz` (line 7)\n",
    },
    1,
  );
  end(
    run,
    {
      exitCode: 1,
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

const at = (more: Partial<Footed> = {}): Footed => ({
  run: tenth(),
  running: false,
  checking: false,
  edited: false,
  refusal: null,
  checked: null,
  ...more,
});

describe("the run's sentence, in each of the four states", () => {
  it("in sync: the run's number, when it began, its statements and its length", () => {
    expect(footRun(at())).toEqual({
      state: "in sync",
      head: "Run 10",
      rest: " at 23:39, 4 statements in 14 ms",
    });
  });

  it("edited and not run: that the results are out of date", () => {
    expect(footRun(at({ edited: true }))).toEqual({
      state: "edited",
      head: "Edited since run 10",
      rest: " at 23:39, results out of date",
    });
  });

  it("running: the statement it is at", () => {
    const run = begin("scripts/main.zeff", TEXT, 0, "23:40");
    hear(run, { type: "ranges", statements: RANGES }, 0);
    // Before the engine has said how many statements there are.
    expect(footRun(at({ run, running: true }))).toEqual({
      state: "running",
      head: "Running",
      rest: "",
    });
    hear(run, { type: "started", statement: 1, of: 4, line: 2 }, 1);
    hear(run, { type: "finished", statement: 1, of: 4, line: 2, failed: false }, 2);
    hear(run, { type: "started", statement: 2, of: 4, line: 4 }, 3);
    expect(footRun(at({ run, running: true }))).toEqual({
      state: "running",
      head: "Running",
      rest: ", statement 2 of 4",
    });
  });

  it("running, and waiting for a file of the engine's build: what is fetched and why, in the statement's place", () => {
    const fetching = "fetching the sample datasets, which this script uses (0.3 MB, once)";
    const run = begin("scripts/main.zeff", TEXT, 0, "23:40");
    hear(run, { type: "ranges", statements: RANGES }, 0);
    hear(run, { type: "started", statement: 1, of: 4, line: 2 }, 1);
    expect(footRun(at({ run, running: true, fetching }))).toEqual({
      state: "running",
      head: "Running",
      rest: `, ${fetching}`,
    });
    // Nothing is said of a fetching once nothing runs, nor while there is none.
    expect(footRun(at({ fetching })).state).toBe("in sync");
    expect(footRun(at({ run, running: true, fetching: "" })).rest).toBe(", statement 1 of 4");
  });

  it("stopped at an error: the line it stopped at", () => {
    const run = saying({ 5: "error[Z0001]: no variable `wagez` in the frame (line 5)\n" }, 5);
    expect(footRun(at({ run }))).toEqual({
      state: "failed",
      head: "Run 11",
      rest: " at 23:41, stopped at line 5",
    });
  });
});

describe("whether there is something for Run to run (release 0.4.1, step 2; open decision #425)", () => {
  it("a script not run yet: Run is the filled button", () => {
    expect(toRun(footRun(at({ run: null })).state)).toBe(true);
  });

  it("a script edited since its run: filled", () => {
    expect(toRun(footRun(at({ edited: true })).state)).toBe(true);
  });

  it("a run that stopped at an error: filled", () => {
    const run = saying({ 5: "error[Z0001]: no variable `wagez` in the frame (line 5)\n" }, 5);
    expect(toRun(footRun(at({ run })).state)).toBe(true);
  });

  it("a script run to its end and not edited since: quiet, the only state in which it is", () => {
    expect(toRun(footRun(at()).state)).toBe(false);
    for (const state of [
      "running",
      "checking",
      "not run",
      "refused",
      "checked",
      "edited",
      "failed",
      "stopped",
    ] as const) {
      expect(toRun(state), state).toBe(true);
    }
  });

  it("is read from the workspace as the bar reads it", () => {
    const workspace = {
      lastRun: tenth(),
      running: false,
      status: "done",
      edited: false,
      refusedErrors: 0,
      refusedRun: null,
      checkedSummary: null,
    };
    expect(footRun(footedOf(workspace)).state).toBe("in sync");
    expect(footRun(footedOf({ ...workspace, edited: true })).state).toBe("edited");
    expect(footRun(footedOf({ ...workspace, lastRun: null })).state).toBe("not run");
    // What an earlier visit left of the script shown, where nothing has run in this one.
    const earlierShown = { began: "31 December at 14:03:22", edited: false };
    expect(footRun(footedOf({ ...workspace, lastRun: null, earlierShown })).state).toBe("earlier");
    // A run that waits for a file before its first statement, over the results of the run
    // before: the bar says the wait, not the earlier run.
    const fetching = "fetching the sample datasets, which this script uses (0.3 MB, once)";
    expect(footRun(footedOf({ ...workspace, running: true, fetching }))).toEqual({
      state: "running",
      head: "Running",
      rest: `, ${fetching}`,
    });
    expect(footRun(footedOf({ ...workspace, running: true })).state).toBe("in sync");
  });
});

describe("the states the four leave unsaid", () => {
  it("a script not run yet", () => {
    expect(footRun(at({ run: null }))).toEqual({
      state: "not run",
      head: "Not run yet",
      rest: "",
    });
  });

  it("a script with its last output from an earlier visit: when that run began, and Run filled", () => {
    // Release 0.5, step 26 (open decision #179): nothing has run in this visit.
    const earlier = { began: "31 December at 14:03:22", edited: false };
    const said = footRun(at({ run: null, earlier }));
    expect(said).toEqual({
      state: "earlier",
      head: "Last run on 31 December at 14:03:22",
      rest: ", shown from its record",
    });
    expect(toRun(said.state)).toBe(true);
  });

  it("a file or a function changed under the results, the script as it ran: out of date, and Run filled", () => {
    // Release 0.5, step 27: the engine says a result no longer stands.
    const said = footRun(at({ changed: true }));
    expect(said).toEqual({
      state: "edited",
      head: "Out of date since run 10",
      rest: " at 23:39, a file or a function has changed",
    });
    expect(toRun(said.state)).toBe(true);
    // An edit says more: the script itself is not what ran.
    expect(footRun(at({ changed: true, edited: true })).head).toBe("Edited since run 10");
    expect(footRun(at({ changed: false })).state).toBe("in sync");
  });

  it("such a script edited since that run: that the results are out of date", () => {
    const earlier = { began: "31 December at 14:03:22", edited: true };
    expect(footRun(at({ run: null, earlier }))).toEqual({
      state: "edited",
      head: "Edited since the run of 31 December at 14:03:22",
      rest: ", results out of date",
    });
  });

  it("a run of this visit is what the bar speaks of, whatever an earlier visit left", () => {
    const earlier = { began: "31 December at 14:03:22", edited: true };
    expect(footRun(at({ earlier })).head).toBe("Run 10");
  });

  it("a script the check refuses: red, and how many errors it found", () => {
    const refusal = refusedRun();
    expect(footRun(at({ refusal }))).toEqual({
      state: "refused",
      head: "Not run",
      rest: ", 2 errors found by the check",
    });
  });

  it("a script just checked: what the check said", () => {
    expect(footRun(at({ checked: "checked scripts/main.zeff: no problems" }))).toEqual({
      state: "checked",
      head: "Checked",
      rest: ", scripts/main.zeff: no problems",
    });
    // What it found is in its words: the count of errors and of warnings, as the engine says.
    expect(footRun(at({ checked: "checked scripts/main.zeff: 0 errors, 2 warnings" })).rest).toBe(
      ", scripts/main.zeff: 0 errors, 2 warnings",
    );
    expect(footRun(at({ checked: "checked scripts/main.zeff: 1 error, 0 warnings" })).rest).toBe(
      ", scripts/main.zeff: 1 error, 0 warnings",
    );
  });

  it("checking, while the engine checks", () => {
    expect(footRun(at({ running: true, checking: true }))).toEqual({
      state: "checking",
      head: "Checking",
      rest: "",
    });
  });

  it("a run the reader stopped: amber, and how far it came", () => {
    const run = saying({ 4: "error[Z0705]: the run was cancelled (line 4)\n" }, 4);
    expect(run.state).toBe("cancelled");
    expect(footRun(at({ run }))).toEqual({
      state: "stopped",
      head: "Run 11",
      rest: " at 23:41, cancelled after 2 statements",
    });
  });

  it("the sentence of a run at rest is the same wherever it is written", () => {
    expect(runSentence(tenth())).toEqual({
      head: "Run 10",
      rest: " at 23:39, 4 statements in 14 ms",
    });
  });
});

describe("the count beside the run (release 0.4, step 13; open decision #377, rule 7)", () => {
  it("counts the errors and warnings on the script's lines in a few words, red where any is an error", () => {
    expect(footCount({ errors: 1, warnings: 0 }, false)).toEqual({
      words: "1 error",
      kind: "error",
    });
    expect(footCount({ errors: 2, warnings: 1 }, false)).toEqual({
      words: "2 errors, 1 warning",
      kind: "error",
    });
    expect(footCount({ errors: 0, warnings: 3 }, false)).toEqual({
      words: "3 warnings",
      kind: "warning",
    });
    expect(footCount({ errors: 0, warnings: 1_204 }, false)?.words).toBe("1,204 warnings");
  });

  it("has none where there is nothing to count, and none while anything runs", () => {
    expect(footCount({ errors: 0, warnings: 0 }, false)).toBeNull();
    expect(footCount({ errors: 1, warnings: 2 }, true)).toBeNull();
  });
});

describe("the export, and what was last done", () => {
  it("says Not exported, in amber, where the project has not been", () => {
    expect(footExport("the browser may clear this project, not exported yet")).toEqual({
      words: "Not exported",
      amber: true,
    });
    expect(footExport("not exported for 31 days")).toEqual({ words: "Not exported", amber: true });
    expect(footExport("not exported yet, 40 days after it was made")).toEqual({
      words: "Not exported",
      amber: true,
    });
  });

  it("says when it was exported, quietly, once it has been", () => {
    expect(footExport("the browser may clear this project, exported today")).toEqual({
      words: "Exported today",
      amber: false,
    });
    expect(
      footExport("this browser keeps no project after the tab is closed, exported 3 days ago"),
    ).toEqual({
      words: "Exported 3 days ago",
      amber: false,
    });
    expect(footExport(null)).toBeNull();
  });

  it("draws what was last done only where no part of the bar says it", () => {
    for (const said of [
      "done",
      "running",
      "checking",
      "engine Zeff 0.9.0 ready",
      "ended with exit code 1",
      "",
    ]) {
      expect(drawnStatus(said), said).toBe(false);
    }
    for (const said of [
      "saved as main.pdf",
      "formatted",
      "fetching Typst, 9.1 MB: 40%",
      "nothing to run there",
    ]) {
      expect(drawnStatus(said), said).toBe(true);
    }
  });
});
