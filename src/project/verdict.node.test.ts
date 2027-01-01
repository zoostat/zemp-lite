// A test that reads files, under Node, so it is named `.node.test.ts`.
//
// What `zeff verify` prints, read to be shown (`verdict.ts`): on every answer the released
// command line gave of the packages kept (`tests/packages/verified/`).
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readVerdict, verdictKind, writeVerdict } from "./verdict";

const KEPT = new URL("../../tests/packages/verified/", import.meta.url);
const answers = readdirSync(KEPT)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => ({
    name,
    ...(JSON.parse(readFileSync(new URL(name, KEPT), "utf8")) as { stdout: string }),
  }))
  .filter((answer) => answer.stdout !== "");

describe("what `zeff verify` prints", () => {
  it("is read into its parts with nothing taken or added, for every answer kept", () => {
    expect(answers).toHaveLength(25);
    for (const answer of answers) {
      const read = readVerdict(answer.stdout);
      expect(writeVerdict(read), answer.name).toBe(answer.stdout);
      // Every line is under a word the engine has, and the first is the package's.
      expect(read.entries[0]?.word, answer.name).toBe("package");
      for (const entry of read.entries) {
        expect(["package", "same", "differs", "not run", "external", "words"]).toContain(
          entry.word,
        );
      }
    }
  });

  it("has the verdict first, then the package, each script and what was not verified", () => {
    const of = (name: string) =>
      readVerdict(answers.find((answer) => answer.name === name)?.stdout ?? "");
    expect(of("sample-panel.json")).toEqual({
      verdict: "identical",
      entries: [
        { word: "package", said: "sample-panel.zip, pinned to Zeff 0.11.0", under: [] },
        {
          word: "same",
          said: "scripts/main.zeff: 25 results, 1 file written and 23 messages, as in the author's run 2026-12-31T20-30-08",
          under: [],
        },
      ],
    });
    const figure = of("panel-figure.json");
    expect(figure.verdict).toBe("differs");
    expect(figure.entries[1]?.word).toBe("differs");
    expect(figure.entries[1]?.under).toHaveLength(5);
    expect(figure.entries[1]?.under[0]).toBe(
      "data/policy.csv changed between the runs: 11.8 kB (blake3:e2c6a1463f63), then 11.8 kB (blake3:ba934d3d2509).",
    );
    const pay = of("pay.json");
    expect(pay.verdict).toBe("partly verified, data not available");
    expect(pay.entries.map((entry) => entry.word)).toEqual([
      "package",
      "not run",
      "not run",
      "same",
    ]);
    const external = of("panel-external.json");
    expect(external.verdict).toBe("identical, external steps not verified");
    expect(external.entries.at(-1)).toEqual({
      word: "external",
      said: "1 step was made outside the engine, which no rerun verifies",
      under: [],
    });
  });

  it("is shown as it is where a line has a form this build does not know", () => {
    const text = "identical\n  package  a.zip\nsomething new\n  a-longer-word here\n";
    expect(readVerdict(text).entries).toEqual([
      { word: "package", said: "a.zip", under: [] },
      { word: "", said: "something new", under: [] },
      { word: "", said: "a-longer-word here", under: [] },
    ]);
    expect(readVerdict("")).toEqual({ verdict: "", entries: [] });
  });

  it("is of three kinds: as the author's, not as the author's, and neither said in full", () => {
    expect(verdictKind("identical")).toBe("same");
    expect(verdictKind("differs")).toBe("differs");
    expect(verdictKind("identical, external steps not verified")).toBe("partly");
    expect(verdictKind("partly verified, data not available")).toBe("partly");
  });
});
