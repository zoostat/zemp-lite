// The script and the run that the tests of a script with its output are written on, for the
// PDF's document (`script-document.test.ts`) and for the HTML page (`script-html.test.ts`):
// a script of four statements, of which one prints a table and says a note, one draws a
// figure and one prints a count.
import type { Ranged } from "../engine/messages";
import { begin, end, hear, type Run } from "../output/run";
import type { Scripted } from "./script-document";

export const TEXT = [
  "// Wages, briefly.",
  "let w = dataset(wages)",
  "",
  "w.summary([wage])",
  "let p = w.plot(x: wage)",
  "    .histogram(bins: 30)",
  "print(w.n_rows())",
  "",
].join("\n");

export const RANGES: Ranged[] = [
  { line: 2, end: 2, kind: "statement" },
  { line: 4, end: 4, kind: "statement" },
  { line: 5, end: 6, kind: "statement" },
  { line: 7, end: 7, kind: "statement" },
];

export const TABLE = '  variable   mean   "sd"\n  wage       27.37  12.9\\\n';
export const NOTE = "note: 26 rows with NA in wage dropped (line 4)\n";

/** A run of the text: the summary printed and said, the plot printed nothing, the count printed. */
export function ran(text = TEXT, ranges = RANGES): Run {
  const run = begin("scripts/main.zeff", text, 0, "9:05");
  hear(run, { type: "ranges", statements: ranges }, 0);
  const statement = (number: number, line: number, printed: string, said: string) => {
    hear(run, { type: "started", statement: number, of: ranges.length, line }, 1);
    if (printed !== "" || said !== "") {
      hear(run, { type: "output", stdout: printed, stderr: said }, 2);
    }
    hear(run, { type: "finished", statement: number, of: ranges.length, line, failed: false }, 3);
  };
  statement(1, 2, "", "");
  statement(2, 4, TABLE, NOTE);
  statement(3, 5, "", "");
  statement(4, 7, "15571\n", "");
  end(
    run,
    {
      exitCode: 0,
      stdout: `${TABLE}15571\n`,
      stderr: NOTE,
      statements: ranges.map((range, index) => ({
        ...range,
        name: [null, null, "p", null][index] ?? null,
        type: ["Frame", "Summary", "Plot", "Int"][index] ?? null,
        ran: true,
        stdout: "",
        stderr: "",
        frame: null,
        memory: null,
        rows: null,
        columns: null,
        length: null,
        n: null,
        error: null,
      })),
      frames: [],
      written: [],
      stopped: false,
    },
    4,
  );
  return run;
}

export const input = (more: Partial<Scripted> = {}): Scripted => ({
  project: "Scratch",
  script: "scripts/main.zeff",
  engine: "0.10.0",
  text: TEXT,
  ranges: RANGES,
  run: ran(),
  figures: { 5: "<svg>the histogram</svg>" },
  ...more,
});
