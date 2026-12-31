// Several rows chosen at once, and rows dragged (release 0.4.1, step 8; open decision #394,
// points 4 and 6): the rows a ⇧-click and a ⌘-click choose, the question that counts what is
// deleted, and what a drag carries and a folder takes.
import { describe, expect, it } from "vitest";
import { ROWS, carried, dropped, question, rangeOf, takes, toggled } from "./several";

const ORDER = [
  "data",
  "data/pay.csv",
  "scripts",
  "scripts/clean.zeff",
  "scripts/main.zeff",
  "zeff.toml",
];

describe("the rows a press chooses", () => {
  it("a ⇧-click chooses from where the choosing began to the row pressed, downwards or upwards", () => {
    expect(rangeOf(ORDER, "data/pay.csv", "scripts/clean.zeff")).toEqual([
      "data/pay.csv",
      "scripts",
      "scripts/clean.zeff",
    ]);
    expect(rangeOf(ORDER, "scripts/main.zeff", "scripts")).toEqual([
      "scripts",
      "scripts/clean.zeff",
      "scripts/main.zeff",
    ]);
    expect(rangeOf(ORDER, "zeff.toml", "zeff.toml")).toEqual(["zeff.toml"]);
  });

  it("with nowhere to begin from, or a beginning no longer drawn, it chooses the row pressed alone", () => {
    expect(rangeOf(ORDER, null, "scripts")).toEqual(["scripts"]);
    expect(rangeOf(ORDER, "gone.csv", "scripts")).toEqual(["scripts"]);
    expect(rangeOf(ORDER, "data", "gone.csv")).toEqual([]);
  });

  it("a ⌘-click adds a row, and takes out one that was chosen", () => {
    expect(toggled([], "zeff.toml")).toEqual(["zeff.toml"]);
    expect(toggled(["data", "zeff.toml"], "scripts")).toEqual(["data", "zeff.toml", "scripts"]);
    expect(toggled(["data", "zeff.toml", "scripts"], "zeff.toml")).toEqual(["data", "scripts"]);
  });
});

describe("the one question before several are deleted", () => {
  const file = { kind: "file" as const, files: 1 };
  const folder = (files: number) => ({ kind: "folder" as const, files });

  it("counts the files", () => {
    expect(question([file, file])).toBe("Delete 2 files? They go to Recently deleted for 30 days.");
    expect(question([file, file, file])).toBe(
      "Delete 3 files? They go to Recently deleted for 30 days.",
    );
  });

  it("counts the folders, and the files in them", () => {
    expect(question([file, folder(4)])).toBe(
      "Delete 1 file and 1 folder with the 4 files in it? They go to Recently deleted for 30 days.",
    );
    expect(question([file, file, folder(1)])).toBe(
      "Delete 2 files and 1 folder with the file in it? They go to Recently deleted for 30 days.",
    );
    expect(question([folder(2), folder(3)])).toBe(
      "Delete 2 folders with the 5 files in them? They go to Recently deleted for 30 days.",
    );
    expect(question([file, folder(0)])).toBe(
      "Delete 1 file and 1 folder, which is empty? They go to Recently deleted for 30 days.",
    );
    expect(question([folder(0), folder(0)])).toBe(
      "Delete 2 folders, which are empty? They go to Recently deleted for 30 days.",
    );
  });

  it("says It of one", () => {
    expect(question([file])).toBe("Delete 1 file? It goes to Recently deleted for 30 days.");
  });
});

describe("what a drag carries, and which folder takes it", () => {
  it("carries the paths as text, read back as they were", () => {
    expect(ROWS).toBe("application/x-zemp-rows");
    const paths = ["data/pay.csv", 'scripts/a "b".zeff', "été/x.csv"];
    expect(dropped(carried(paths))).toEqual(paths);
  });

  it("reads nothing from what is not a list of paths", () => {
    for (const text of ["", "x", "{}", "[]", "[1]", '["a", 2]', '[""]', "null"]) {
      expect(dropped(text), text).toBeNull();
    }
  });

  it("a folder takes what is not in it already, and never itself, what it lies in, or what is Zemp's own", () => {
    expect(takes("data", ["scripts/clean.zeff"])).toBe(true);
    expect(takes("", ["scripts/clean.zeff"])).toBe(true);
    expect(takes("scripts/old", ["scripts/clean.zeff", "data/pay.csv"])).toBe(true);
    // Where it is already.
    expect(takes("scripts", ["scripts/clean.zeff"])).toBe(false);
    expect(takes("", ["zeff.toml"])).toBe(false);
    // One of several is elsewhere: the folder takes the drag.
    expect(takes("scripts", ["scripts/clean.zeff", "data/pay.csv"])).toBe(true);
    // Itself, and what lies in it.
    expect(takes("output", ["output"])).toBe(false);
    expect(takes("output/figures", ["output"])).toBe(false);
    expect(takes("output2", ["output"])).toBe(true);
    // Zemp's own and the engine's; and nothing dragged.
    expect(takes(".zemp", ["data/pay.csv"])).toBe(false);
    expect(takes(".zeff/cache", ["data/pay.csv"])).toBe(false);
    expect(takes("data", [])).toBe(false);
  });
});
