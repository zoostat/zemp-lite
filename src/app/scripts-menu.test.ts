import { describe, expect, it } from "vitest";
import { ranWords, scriptsHead, scriptsOf } from "./scripts-menu";

/** 27 December 2026, 15:20, by the reader's own clock. */
const NOW = new Date(2026, 11, 27, 15, 20).getTime();

describe("Open script ▾", () => {
  it("says when a script last ran: the time today, the day before, and that it has not", () => {
    expect(ranWords(new Date(2026, 11, 27, 13, 7).getTime(), NOW)).toBe("run at 13:07");
    expect(ranWords(new Date(2026, 11, 26, 23, 59).getTime(), NOW)).toBe("run yesterday");
    expect(ranWords(new Date(2026, 10, 3, 9, 0).getTime(), NOW)).toBe("run 3 November");
    expect(ranWords(undefined, NOW)).toBe("not run yet");
  });

  it("lists the scripts in the order of the tree, each by its name", () => {
    const at = new Date(2026, 11, 27, 13, 37).getTime();
    expect(scriptsOf(["scripts/1_a.zeff", "extra.zeff"], { "extra.zeff": at }, NOW)).toEqual([
      { path: "scripts/1_a.zeff", name: "1_a.zeff", ran: "not run yet" },
      { path: "extra.zeff", name: "extra.zeff", ran: "run at 13:37" },
    ]);
  });

  it("gives the folder too of two scripts of one name", () => {
    const paths = ["scripts/old/a.zeff", "scripts/a.zeff", "scripts/b.zeff"];
    expect(scriptsOf(paths, {}, NOW).map((one) => one.name)).toEqual([
      "scripts/old/a.zeff",
      "scripts/a.zeff",
      "b.zeff",
    ]);
  });

  it("is headed by how many there are", () => {
    expect(scriptsHead([])).toBe("No script in the project");
    expect(scriptsHead(["a.zeff"])).toBe("1 script in the project");
    expect(scriptsHead(["a.zeff", "b.zeff", "c.zeff"])).toBe("3 scripts in the project");
  });
});
