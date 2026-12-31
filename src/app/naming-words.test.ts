import { describe, expect, it } from "vitest";
import {
  WHY,
  changeName,
  changedStatus,
  changedWords,
  filesOf,
  leftWords,
  linesWords,
  pieces,
  sinceWords,
  undoneStatus,
  wouldWords,
} from "./naming-words";

describe("the words of the lines that name a path", () => {
  it("count the lines, one or several", () => {
    expect(linesWords(1)).toBe("a line");
    expect(linesWords(3)).toBe("3 lines");
    expect(wouldWords(1)).toBe("This line would be changed, the path and nothing else on it:");
    expect(wouldWords(3)).toBe(
      "These 3 lines would be changed, the path and nothing else on each:",
    );
    expect(leftWords(1)).toBe("A line is left as it is:");
    expect(leftWords(2)).toBe("2 lines are left as they are:");
    expect(changeName(1)).toBe("Change the line");
    expect(changeName(12)).toBe("Change 12 lines");
  });

  it("say what was changed, and that each file's change is one step of undo", () => {
    expect(changedWords(1, ["scripts/a.zeff"])).toBe(
      "A line was changed in `scripts/a.zeff`. The change is one step of the file's undo.",
    );
    expect(changedWords(2, ["scripts/a.zeff"])).toBe(
      "2 lines were changed in `scripts/a.zeff`. The change is one step of the file's undo.",
    );
    expect(changedWords(3, ["scripts/a.zeff", "paper/p.typ", "paper/p.yml"])).toBe(
      "3 lines were changed in 3 files. Each file's change is one step of its undo.",
    );
    expect(changedStatus(1, 1)).toBe("changed a line in a file");
    expect(changedStatus(3, 2)).toBe("changed 3 lines in 2 files");
    expect(undoneStatus(1)).toBe("the line is as it was");
    expect(undoneStatus(3)).toBe("the 3 lines are as they were");
  });

  it("say which files were edited meanwhile, and nothing where none was", () => {
    expect(sinceWords([])).toBe("");
    expect(sinceWords(["a.zeff"])).toBe("`a.zeff` was edited meanwhile, and is left as it is.");
    expect(sinceWords(["a.zeff", "b.zeff"])).toBe(
      "`a.zeff` and `b.zeff` were edited meanwhile, and are left as they are.",
    );
    expect(sinceWords(["a.zeff", "b.zeff", "c.typ"])).toBe(
      "`a.zeff`, `b.zeff` and `c.typ` were edited meanwhile, and are left as they are.",
    );
  });

  it("give a reason for every line that is left, in a few words with no full stop", () => {
    for (const why of Object.values(WHY)) {
      expect(why).toMatch(/^[a-z`]/);
      expect(why).not.toMatch(/[.;:]$/);
      expect(why.split(" ").length).toBeGreaterThanOrEqual(4);
    }
    expect(Object.keys(WHY).sort()).toEqual(
      ["comment", "loose", "manifest", "name", "setting", "use", "within", "word", "write"].sort(),
    );
  });

  it("name each file of some lines once, in the order met", () => {
    expect(filesOf([{ file: "b" }, { file: "a" }, { file: "b" }])).toEqual(["b", "a"]);
  });
});

describe("a line cut where it is marked", () => {
  it("is what stands before, in and after each mark", () => {
    expect(pieces('import("data/x.csv")', [[8, 18]])).toEqual([
      { text: 'import("', marked: false },
      { text: "data/x.csv", marked: true },
      { text: '")', marked: false },
    ]);
    expect(
      pieces("ab", [
        [0, 1],
        [1, 2],
      ]),
    ).toEqual([
      { text: "a", marked: true },
      { text: "b", marked: true },
    ]);
    expect(pieces("plain", [])).toEqual([{ text: "plain", marked: false }]);
    expect(pieces("", [])).toEqual([]);
  });
});
