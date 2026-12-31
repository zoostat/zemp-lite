// What makes a zip a replication package, what of the engine's own folder one brings, and the
// note the interface keeps of one it opened (`package.ts`; release 0.5, step 30).
import { describe, expect, it } from "vitest";
import { projectOf } from "./from-zip";
import {
  FIRST_PAGE,
  PACKAGE,
  broughtByPackage,
  isPackage,
  readOpened,
  runsOf,
  writeOpened,
} from "./package";
import { ProjectError, manifest } from "./projects";
import type { ZipHeld } from "./zip";

const text = (said: string) => new TextEncoder().encode(said);
const held = (files: Record<string, string>, folders: string[] = []): ZipHeld => ({
  files: Object.entries(files).map(([path, said]) => ({ path, bytes: text(said) })),
  folders,
});
const RECORD = ".zeff/runs/2026-12-31T20-30-08/run.json";
const SECOND = ".zeff/runs/2026-12-31T20-30-08-2/run.json";
const TOML = manifest("Wages");

describe("a replication package", () => {
  it("is a zip with the first page at its top and the record of a run", () => {
    expect(isPackage([FIRST_PAGE, "zeff.toml", RECORD])).toBe(true);
    expect(isPackage(["zeff.toml", RECORD])).toBe(false);
    expect(isPackage([FIRST_PAGE, "zeff.toml"])).toBe(false);
    expect(isPackage([`docs/${FIRST_PAGE}`, "zeff.toml", RECORD])).toBe(false);
    expect(isPackage(["replication.md", "zeff.toml", RECORD])).toBe(false);
    // What is under the runs' folder and is no record of a run does not make one.
    for (const no of [
      ".zeff/runs/2026-12-31T20-30-08/output.json",
      ".zeff/runs/not-a-run/run.json",
      ".zeff/runs/run.json",
      ".zeff/runs/2026-12-31T20-30-08/deeper/run.json",
      "runs/2026-12-31T20-30-08/run.json",
    ]) {
      expect(isPackage([FIRST_PAGE, "zeff.toml", no]), no).toBe(false);
    }
  });

  it("brings three kinds of file in the engine's own folder, and no other", () => {
    for (const yes of [
      ".zeff/data.json",
      RECORD,
      SECOND,
      ".zeff/roots/survey/2015/wave.csv",
      ".zeff/roots/a",
    ]) {
      expect(broughtByPackage(yes), yes).toBe(true);
    }
    for (const no of [
      ".zeff/cache/results/a.bin",
      ".zeff/lock",
      ".zeff/data.json.bak",
      ".zeff/roots/",
      ".zeff/runs/2026-12-31T20-30-08/output.json",
      ".zeff/runs/not-a-run/run.json",
      ".zemp/views.json",
      PACKAGE,
      "data/wages.csv",
    ]) {
      expect(broughtByPackage(no), no).toBe(false);
    }
  });

  it("names its author's runs, in order", () => {
    expect(runsOf([SECOND, "zeff.toml", RECORD, ".zeff/runs/x/run.json"])).toEqual([
      "2026-12-31T20-30-08",
      "2026-12-31T20-30-08-2",
    ]);
  });

  it("becomes a project with what it brings, and a note of the interface's own", () => {
    const from = projectOf(
      held(
        {
          "pkg/zeff.toml": TOML,
          [`pkg/${FIRST_PAGE}`]: "# Replication package of `Wages`\n",
          "pkg/scripts/main.zeff": "print(1)\n",
          "pkg/data/wages.csv": "wage\n1\n",
          "pkg/.zeff/data.json": "{}",
          [`pkg/${RECORD}`]: "{}",
          "pkg/.zeff/cache/planted.bin": "x",
          "pkg/.zemp/views.json": "{}",
          [`pkg/${PACKAGE}`]: '{"file":"theirs","runs":[],"shown":true}',
        },
        ["pkg/output"],
      ),
      "wages-replication.zip",
    );
    expect(from.package).toBe(true);
    expect(from.name).toBe("Wages");
    expect(from.files.map((file) => file.path).sort()).toEqual(
      [
        ".zeff/data.json",
        RECORD,
        PACKAGE,
        FIRST_PAGE,
        "data/wages.csv",
        "scripts/main.zeff",
        "zeff.toml",
      ].sort(),
    );
    expect(from.folders).toEqual(["output"]);
    const notes = from.files.filter((file) => file.path === PACKAGE);
    expect(notes).toHaveLength(1);
    expect(readOpened(new TextDecoder().decode(notes[0]?.bytes))).toEqual({
      file: "wages-replication.zip",
      runs: ["2026-12-31T20-30-08"],
      shown: false,
    });
  });

  it("with no project file is refused, as any zip without one is", () => {
    expect(() => projectOf(held({ [FIRST_PAGE]: "# A page\n", [RECORD]: "{}" }))).toThrow(
      ProjectError,
    );
  });

  it("without its record is a plain project, with nothing of the engine's folder", () => {
    const from = projectOf(
      held({
        "zeff.toml": TOML,
        [FIRST_PAGE]: "# A page\n",
        "scripts/main.zeff": "",
        ".zeff/data.json": "{}",
        ".zeff/roots/a/b.csv": "x",
      }),
    );
    expect(from.package).toBeUndefined();
    expect(from.files.map((file) => file.path).sort()).toEqual([
      FIRST_PAGE,
      "scripts/main.zeff",
      "zeff.toml",
    ]);
  });
});

describe("the note of a package opened", () => {
  it("is read back as it was written", () => {
    const opened = { file: "a.zip", runs: ["2026-12-31T20-30-08"], shown: false };
    expect(readOpened(writeOpened(opened))).toEqual(opened);
    expect(readOpened(writeOpened({ ...opened, shown: true }))?.shown).toBe(true);
    expect(writeOpened(opened).endsWith("}\n")).toBe(true);
  });

  it("is none where the project has none, or one that cannot be read", () => {
    for (const no of [null, "", "not json", "[]", "null", '{"runs":[]}', '{"file":"a","runs":1}']) {
      expect(readOpened(no), String(no)).toBeNull();
    }
  });

  it("keeps of its runs only the names that are runs' names", () => {
    expect(
      readOpened('{"file":"a.zip","runs":["2026-12-31T20-30-08","../x",7],"shown":"yes"}'),
    ).toEqual({ file: "a.zip", runs: ["2026-12-31T20-30-08"], shown: false });
  });
});
