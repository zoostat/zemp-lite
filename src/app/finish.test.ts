// Finishing on a shared computer (release 0.4, step 17; open decision #304, point 2).
import { describe, expect, it } from "vitest";
import { USUAL_BARS, keepBars } from "../theme/bars";
import { keepClosing } from "../theme/brackets";
import { keepCodeSize } from "../theme/codesize";
import { keepEditing } from "../theme/editing";
import { keepTextSize } from "../theme/textsize";
import { keepChoice, type Kept } from "../theme/theme";
import { forgetSettings, mayRemove, namesOf, toRemove, unsaved, type Pass } from "./finish";

const ORDER = ["week-3", "homework-2", "group", "scratch"];
const pass = (ticked: string[], saved: string[] = []): Pass => ({
  ticked: new Set(ticked),
  saved: new Map(saved.map((folder) => [folder, `${folder}.zip`])),
});

function storage(): Kept & { held: Map<string, string> } {
  const held = new Map<string, string>();
  return {
    held,
    getItem: (key) => held.get(key) ?? null,
    setItem: (key, value) => void held.set(key, value),
    removeItem: (key) => void held.delete(key),
  };
}

describe("finishing on a shared computer", () => {
  it("offers Remove only once every project ticked is saved in this pass", () => {
    expect(mayRemove(pass([]))).toBe(false);
    expect(mayRemove(pass(["week-3", "homework-2"]))).toBe(false);
    expect(mayRemove(pass(["week-3", "homework-2"], ["week-3"]))).toBe(false);
    expect(mayRemove(pass(["week-3", "homework-2"], ["homework-2", "week-3"]))).toBe(true);
    // One ticked after the others were saved withholds it again.
    expect(mayRemove(pass(["week-3", "homework-2", "group"], ["week-3", "homework-2"]))).toBe(
      false,
    );
  });

  it("removes the ticked projects saved, in the table's order, and never one not ticked", () => {
    expect(toRemove(pass(["homework-2", "week-3"], ["week-3", "homework-2"]), ORDER)).toEqual([
      "week-3",
      "homework-2",
    ]);
    // A project saved and then unticked stays.
    expect(toRemove(pass(["week-3"], ["week-3", "homework-2"]), ORDER)).toEqual(["week-3"]);
    expect(toRemove(pass(["week-3", "group"], ["week-3"]), ORDER)).toEqual([]);
  });

  it("saves only the projects ticked and not yet saved", () => {
    expect(unsaved(pass(["group", "week-3"], ["week-3"]), ORDER)).toEqual(["group"]);
    expect(unsaved(pass(["week-3"], ["week-3"]), ORDER)).toEqual([]);
  });

  it("names the projects for a sentence", () => {
    expect(namesOf([])).toBe("");
    expect(namesOf(["Homework 2"])).toBe("Homework 2");
    expect(namesOf(["Week 3: wages", "Homework 2"])).toBe("Week 3: wages and Homework 2");
    expect(namesOf(["A", "B", "C"])).toBe("A, B and C");
  });

  it("forgets every setting of Settings, and nothing else", () => {
    const kept = storage();
    keepChoice(kept, "dark");
    keepCodeSize(kept, 18);
    keepTextSize(kept, "larger");
    keepClosing(kept, false);
    keepEditing(kept, "stay", true);
    keepEditing(kept, "suggest", "key");
    keepEditing(kept, "card", false);
    keepEditing(kept, "runKey", false);
    keepBars(kept, { ...USUAL_BARS, paper: { ...USUAL_BARS.paper, find: false } });
    expect(kept.held.has("zemp-bars")).toBe(true);
    kept.setItem("zemp-opened", "{}");
    forgetSettings(kept);
    expect([...kept.held.keys()]).toEqual(["zemp-opened"]);
  });
});
