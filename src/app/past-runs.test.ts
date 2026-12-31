import { describe, expect, it } from "vitest";
import type { RunListed, RunShown, RunsListed } from "../engine/messages";
import { compareWhy, outputWhy, pastRunsOf, printedParts } from "./past-runs";

/** A run as `zeff runs list --format json` gives it. */
const run = (over: Partial<RunListed>): RunListed => ({
  run: "2026-12-31T14-03-22",
  script: "scripts/main.zeff",
  on: "2026-12-31",
  at: "14:03:22",
  engine: "0.11.0",
  exit_code: 0,
  ended: "at its end",
  statements: 7,
  ran: 7,
  duration_us: 1_240_000,
  ...over,
});

const listed: RunsListed = {
  text: "",
  list: {
    runs: [
      run({
        run: "2026-12-31T14-05-00",
        script: "scripts/other.zeff",
        exit_code: 1,
        ended: "stopped at line 3 (Z0101)",
        statements: 5,
        ran: 2,
        duration_us: 31_000,
      }),
      run({ run: "2026-12-31T14-04-27", statements: 1, ran: 1, duration_us: 75_000_000 }),
      run({ run: "undated", on: null, at: null, duration_us: null }),
      run({}),
    ],
  },
  more: [
    {
      run: "2026-12-31T14-05-00",
      began: "31 December at 14:05:00",
      warnings: 0,
      errors: 1,
      output: true,
    },
    {
      run: "2026-12-31T14-04-27",
      began: "31 December at 14:04:27",
      warnings: 2,
      errors: 0,
      output: true,
    },
    { run: "undated", began: null, warnings: 0, errors: 0, output: false },
    {
      run: "2026-12-31T14-03-22",
      began: "31 December at 14:03:22",
      warnings: 1,
      errors: 0,
      output: false,
    },
  ],
};

describe("the rows of Past runs", () => {
  const rows = pastRunsOf(listed);

  it("say when a run began, how it went, how long it took and the engine", () => {
    expect(rows.map((row) => [row.began, row.went, row.took, row.engine])).toEqual([
      [
        "31 December at 14:05:00",
        "2 of 5 statements, 1 error, stopped at line 3 (Z0101)",
        "31 ms",
        "Zeff 0.11.0",
      ],
      ["31 December at 14:04:27", "1 statement, 2 warnings", "1 min 15 s", "Zeff 0.11.0"],
      ["with no clock", "7 statements", "", "Zeff 0.11.0"],
      ["31 December at 14:03:22", "7 statements, 1 warning", "1.24 s", "Zeff 0.11.0"],
    ]);
  });

  it("name for each run the run before it of the same script, wherever it stands", () => {
    expect(rows.map((row) => row.before)).toEqual([null, "undated", "2026-12-31T14-03-22", null]);
  });

  it("say why a run is not compared and why its output is not opened", () => {
    expect(compareWhy(null)).toBe("Choose a run first");
    expect(outputWhy(null)).toBe("Choose a run first");
    expect(compareWhy(rows[1]!)).toBe("");
    expect(compareWhy(rows[0]!)).toBe(
      "There is no earlier run of scripts/other.zeff to compare with",
    );
    expect(outputWhy(rows[0]!)).toBe("");
    expect(outputWhy(rows[3]!)).toBe(
      "A later run of scripts/main.zeff took its place, and the engine keeps what the last run printed",
    );
  });
});

describe("what a run printed", () => {
  const statements = [
    { line: 1, end_line: 1, ran: true, stdout: "", stderr: "" },
    { line: 3, end_line: 5, ran: true, stdout: "6\n", stderr: "warning: take care (line 4)\n" },
    { line: 6, end_line: 6, ran: false, stdout: "", stderr: "" },
  ];

  it("is laid under each statement's own lines where the script stands as it stood", () => {
    const shown: RunShown = {
      ok: true,
      run: "r",
      text: "",
      output: { statements },
      script_text: "seed(1)\n\nprint(\n  1 + 5\n)\nprint(2)\n",
    };
    expect(printedParts(shown)).toEqual([
      { at: "line 1", source: "seed(1)", printed: "", said: "", ran: true },
      {
        at: "lines 3 to 5",
        source: "print(\n  1 + 5\n)",
        printed: "6\n",
        said: "warning: take care (line 4)\n",
        ran: true,
      },
      { at: "line 6", source: "print(2)", printed: "", said: "", ran: false },
    ]);
  });

  it("is given by the lines the statements had where the script has changed, the silent ones left out", () => {
    const shown: RunShown = {
      ok: true,
      run: "r",
      text: "",
      output: { statements },
      script_text: null,
    };
    expect(printedParts(shown)).toEqual([
      {
        at: "lines 3 to 5",
        source: null,
        printed: "6\n",
        said: "warning: take care (line 4)\n",
        ran: true,
      },
    ]);
  });

  it("is nothing where the engine has let it go, or there is no such run", () => {
    expect(printedParts({ ok: true, run: "r", text: "", output: null, script_text: null })).toEqual(
      [],
    );
    expect(printedParts({ ok: false, message: "no run is named `r`" })).toEqual([]);
  });
});
