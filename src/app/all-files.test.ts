import { describe, expect, it } from "vitest";
import type { TreeNode } from "../project/projects";
import { changedAt, filesOf, find, latestFirst, type FileRow } from "./all-files";

const file = (path: string, size: number, changed?: number): TreeNode => ({
  name: path.split("/").at(-1) as string,
  kind: "file",
  size,
  path,
  children: [],
  ...(changed === undefined ? {} : { changed }),
});
const folder = (path: string, children: TreeNode[]): TreeNode => ({
  name: path.split("/").at(-1) as string,
  kind: "folder",
  size: 0,
  path,
  children,
});

const TREE: TreeNode[] = [
  folder(".zeff", [file(".zeff/session.json", 40, 900)]),
  folder("data", [file("data/Wages.csv", 5600, 100)]),
  folder("paper", [file("paper/paper.typ", 6800, 300), file("paper/paper.yml", 900, 300)]),
  folder("scripts", [
    file("scripts/main.zeff", 2100, 500),
    folder("scripts/old", [file("scripts/old/main.zeff", 80)]),
  ]),
  file("zeff.toml", 60, 100),
];

const paths = (rows: FileRow[]) => rows.map((row) => row.path);

describe("the files the window lists", () => {
  it("are every file of the reader's, in the tree's order, each with its folder", () => {
    const rows = filesOf(TREE);
    expect(paths(rows)).toEqual([
      "data/Wages.csv",
      "paper/paper.typ",
      "paper/paper.yml",
      "scripts/main.zeff",
      "scripts/old/main.zeff",
      "zeff.toml",
    ]);
    expect(rows[0]).toEqual({
      path: "data/Wages.csv",
      name: "Wages.csv",
      folder: "data",
      size: 5600,
      changed: 100,
    });
    expect(rows.at(-1)?.folder).toBe("");
    // A file whose time the browser does not say has none.
    expect(rows[4]?.changed).toBeNull();
  });

  it("leave out what is the engine's own, which is written at every run", () => {
    expect(paths(filesOf(TREE)).some((path) => path.startsWith(".zeff"))).toBe(false);
  });
});

describe("latest first", () => {
  it("has the file changed last at the top", () => {
    expect(paths(latestFirst(filesOf(TREE)))[0]).toBe("scripts/main.zeff");
  });

  it("puts files of one moment by their paths, and a file with no time last", () => {
    expect(paths(latestFirst(filesOf(TREE)))).toEqual([
      "scripts/main.zeff",
      "paper/paper.typ",
      "paper/paper.yml",
      "data/Wages.csv",
      "zeff.toml",
      "scripts/old/main.zeff",
    ]);
  });

  it("does not change the list it is given", () => {
    const rows = filesOf(TREE);
    const before = paths(rows);
    latestFirst(rows);
    expect(paths(rows)).toEqual(before);
  });
});

describe("finding by part of a name", () => {
  const rows = filesOf(TREE);

  it("finds a file by the middle of its name, in any folder", () => {
    expect(paths(find(rows, "ain").map((one) => one.row))).toEqual([
      "scripts/main.zeff",
      "scripts/old/main.zeff",
    ]);
  });

  it("says where in the name the part stands, to be marked", () => {
    expect(find(rows, "per.y")).toEqual([{ row: rows[2], at: 2, length: 5 }]);
  });

  it("takes capitals as small letters, both in the name and in what is typed", () => {
    expect(paths(find(rows, "wAGES").map((one) => one.row))).toEqual(["data/Wages.csv"]);
  });

  it("looks in the name alone, never in the folder", () => {
    expect(find(rows, "scripts")).toEqual([]);
    expect(find(rows, "paper/")).toEqual([]);
  });

  it("does not count the spaces round what is typed", () => {
    expect(paths(find(rows, "  toml ").map((one) => one.row))).toEqual(["zeff.toml"]);
  });

  it("finds every file, with nothing marked, where nothing is typed", () => {
    expect(find(rows, "")).toHaveLength(6);
    expect(find(rows, "   ").every((one) => one.at === 0 && one.length === 0)).toBe(true);
  });

  it("keeps the order it was given, so that what is found can be latest first", () => {
    expect(paths(find(latestFirst(rows), ".").map((one) => one.row))).toEqual(
      paths(latestFirst(rows)),
    );
  });

  it("finds nothing where no name has the part", () => {
    expect(find(rows, "xyz")).toEqual([]);
  });
});

describe("when a file changed", () => {
  const now = new Date(2026, 11, 23, 15, 30).getTime();
  const at = (...when: [number, number, number, number?, number?]) => new Date(...when).getTime();

  it("is the time for today", () => {
    expect(changedAt(at(2026, 11, 23, 9, 5), now)).toBe("9:05");
    expect(changedAt(at(2026, 11, 23, 0, 0), now)).toBe("0:00");
    expect(changedAt(at(2026, 11, 23, 15, 30), now)).toBe("15:30");
  });

  it("is yesterday for the day before, whatever the hour", () => {
    expect(changedAt(at(2026, 11, 22, 23, 59), now)).toBe("yesterday");
    expect(changedAt(at(2026, 11, 22, 0, 0), now)).toBe("yesterday");
  });

  it("is the day for this year, and the day with its year before that", () => {
    expect(changedAt(at(2026, 11, 21, 23, 59), now)).toBe("21 Dec");
    expect(changedAt(at(2026, 0, 3, 12), now)).toBe("3 Jan");
    expect(changedAt(at(2025, 10, 3, 12), now)).toBe("3 Nov 2025");
  });

  it("is nothing where the time is not known", () => {
    expect(changedAt(null, now)).toBe("");
  });
});
