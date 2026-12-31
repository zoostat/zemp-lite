// A test that runs the engine itself, under Node, so it is named `.node.test.ts`; it needs the
// worker built (`npm run build:worker`).
//
// Suggested kinds are the engine's (open decision #305; release 0.5, step 23). For every
// dataset the engine ships, written to a CSV and read back, what the app reads from the print
// of `suggest_kinds()` is the engine's own table, taken as a frame of text; and every
// statement a card would write is one the engine runs, after which it is suggested no more.
import { describe, expect, it } from "vitest";
import {
  UNFOLDED,
  kindsAsked,
  kindsOf,
  noSuggestion,
  statementOf,
  wordsOf,
  type Kinds,
} from "./kinds";
import { wholeEngine } from "../../tools/engine-lib.mjs";

interface Project {
  add_file(path: string, bytes: Uint8Array): boolean;
  run(script: string, text: string, deviceBytes: number, width: number): string;
  rows(
    name: string,
    offset: number,
    limit: number,
    sort: string,
    desc: boolean,
    filtered: boolean,
    search: string,
  ): string;
}
const engine = wholeEngine<{
  Project: new (name: string) => Project;
  helpIndex(): string;
}>();
const bytes = (text: string) => new TextEncoder().encode(text);
const project = new engine.Project("kinds");
project.add_file(
  "zeff.toml",
  bytes('[project]\nname = "kinds"\nzeff = "0.11.0"\nedition = "preview"\n'),
);

interface Page {
  variables: { name: string }[];
  rows: string[][];
}
const page = (name: string, limit: number) =>
  JSON.parse(project.rows(name, 0, limit, "", false, false, "")) as Page;

/** What the app reads of `d` after a text, beside the engine's table as a frame. */
function both(text: string): { read: Kinds; names: string[]; table: string[][] } {
  const asked = [`let as_frame = ${kindsAsked("d")}.to(Frame)`, kindsAsked("d")];
  const whole = `${text}\n${asked.join("\n")}\n`;
  const done = JSON.parse(project.run("scripts/main.zeff", whole, 0, UNFOLDED)) as {
    exit_code: number;
    stderr: string;
    statements: { line: number; stdout: string }[];
  };
  expect(done.exit_code, done.stderr).toBe(0);
  const line = whole.split("\n").length - 1;
  const printed = done.statements.find((one) => one.line === line)?.stdout ?? "";
  const names = page("d", 1).variables.map((one) => one.name);
  return { read: kindsOf(printed, names), names, table: page("as_frame", 5_000).rows };
}
const cellsOf = (read: Kinds) =>
  read.suggestions.map((one) => [one.variable, one.type, one.seen, one.kind, one.statement]);

const DATASETS = (JSON.parse(engine.helpIndex()) as { datasets: { name: string }[] }).datasets.map(
  (one) => one.name,
);

describe("the app's suggestions", () => {
  it("are asked of every dataset the engine ships", () => {
    expect(DATASETS).toEqual(["engagement", "firms", "sleep", "staff", "wages"]);
  });

  it.each(DATASETS)("are the engine's table: %s, read from CSV", (name) => {
    const read = `dataset(${name}).save("output/${name}.csv")\nlet d = import("output/${name}.csv")`;
    const found = both(read);
    expect(cellsOf(found.read)).toEqual(found.table);
    // Every variable is suggested a kind or given the engine's reason, and the card has words.
    const { suggestions, why, cut } = found.read;
    if (!cut) {
      const spoken = [...suggestions.map((one) => one.variable), ...Object.keys(why)];
      expect(spoken.sort()).toEqual([...found.names].sort());
    }
    for (const one of suggestions) expect(wordsOf(one, suggestions).reason).toContain(one.seen);
    for (const [one, words] of Object.entries(why)) {
      expect(noSuggestion(one, words) === "").toBe(words.startsWith("already "));
    }
    // Every statement accepted: the engine runs them, and only the codes are suggested still.
    const statements = new Set(suggestions.map((one) => statementOf("d", one, suggestions)));
    const accepted = [...statements].filter((one) => one !== null);
    const after = both([read, ...accepted].join("\n"));
    expect(after.read.suggestions.filter((one) => one.statement.startsWith("."))).toEqual([]);
  });

  it("are the engine's table where the names are hard and the variables many", () => {
    const names = ["firm code", "wage", "wage, hourly", "a name of many words ".repeat(6).trim()];
    const many = Array.from({ length: 80 }, (_, at) => `v${at}`);
    const lines = Array.from({ length: 60 }, (_, row) =>
      [row + 1, row * 1.5 + 0.25, row % 7, row % 2, ...many.map((_, at) => (row * (at + 3)) % 11)]
        .join(",")
        .trim(),
    );
    const head = [...names.map((name) => `"${name}"`), ...many].join(",");
    project.add_file("data/hard.csv", bytes(`${head}\n${lines.join("\n")}\n`));
    const { read, table } = both('let d = import("data/hard.csv")');
    expect(cellsOf(read)).toEqual(table);
    expect(read.suggestions.map((one) => one.variable)).toEqual([names[0], names[3]]);
    expect(read.why["wage, hourly"]).toBe("read as measurements");
    // The engine names twenty and counts the rest: one of the rest is asked of alone.
    expect(read.cut).toBe(true);
    expect(read.why["v70"]).toBeUndefined();
    const asked = `let d = import("data/hard.csv")\n${kindsAsked("d", "v70")}\n`;
    const done = JSON.parse(project.run("scripts/main.zeff", asked, 0, UNFOLDED)) as {
      statements: { line: number; stdout: string }[];
    };
    const alone = done.statements.find((one) => one.line === 2)?.stdout ?? "";
    expect(kindsOf(alone, ["v70"]).why).toEqual({ v70: "read as measurements" });
  });
});
