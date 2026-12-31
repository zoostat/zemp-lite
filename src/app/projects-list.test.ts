import { describe, expect, it } from "vitest";
import { megabytes } from "./facts";
import {
  filtered,
  lastRun,
  scriptNames,
  scriptsCount,
  sizeOf,
  clearedWords,
  pastRunsWords,
  spaceWords,
  usedOf,
} from "./projects-list";

describe("how a project's last run went, from its record", () => {
  it("is not run where this browser remembers none", () => {
    expect(lastRun(null)).toEqual({ tone: "none", words: "not run" });
  });

  it("is clean where it gave neither a warning nor an error", () => {
    expect(lastRun({ at: 1, errors: 0, warnings: 0 })).toEqual({ tone: "ok", words: "clean" });
  });

  it("counts its warnings, one or several", () => {
    expect(lastRun({ at: 1, errors: 0, warnings: 1 })).toEqual({
      tone: "warning",
      words: "1 warning",
    });
    expect(lastRun({ at: 1, errors: 0, warnings: 12 }).words).toBe("12 warnings");
  });

  it("says its errors before its warnings: the run did not go through", () => {
    expect(lastRun({ at: 1, errors: 1, warnings: 4 })).toEqual({ tone: "error", words: "1 error" });
    expect(lastRun({ at: 1, errors: 3, warnings: 0 }).words).toBe("3 errors");
  });
});

describe("a size, as a row writes it", () => {
  it("is in megabytes from a million bytes, as the other screens write them", () => {
    expect(sizeOf(1_900_000)).toBe("1.9 MB");
    expect(sizeOf(1_900_000)).toBe(megabytes(1_900_000));
    expect(sizeOf(1_000_000)).toBe("1.0 MB");
    expect(sizeOf(48_250_000)).toBe("48.3 MB");
    expect(sizeOf(2_400_000_000)).toBe("2.4 GB");
  });

  it("is in whole kilobytes under that, and in bytes under a thousand", () => {
    expect(sizeOf(412_300)).toBe("412 kB");
    expect(sizeOf(1_000)).toBe("1 kB");
    expect(sizeOf(999)).toBe("999 bytes");
    expect(sizeOf(1)).toBe("1 byte");
    expect(sizeOf(0)).toBe("0 bytes");
    // What would round to a thousand kilobytes is a megabyte.
    expect(sizeOf(999_700)).toBe("1.0 MB");
    expect(sizeOf(999_400)).toBe("999 kB");
  });
});

describe("a project's scripts, as its row says them", () => {
  const five = ["a", "b", "c", "d", "e"].map((name) => `scripts/${name}.zeff`);

  it("are counted, one or several, and said to be none where there is none", () => {
    expect(scriptsCount(five.slice(0, 1))).toBe("1 Zeff script");
    expect(scriptsCount(five.slice(0, 3))).toBe("3 Zeff scripts");
    expect(scriptsCount(five)).toBe("5 Zeff scripts");
    expect(scriptsCount([])).toBe("no script");
  });

  it("are named without their folders, every one of them", () => {
    expect(scriptNames(["scripts/main.zeff", "extra.zeff"])).toBe("main.zeff, extra.zeff");
    expect(scriptNames(five)).toBe("a.zeff, b.zeff, c.zeff, d.zeff, e.zeff");
    expect(scriptNames([])).toBe("");
  });
});

describe("the rows a filter keeps", () => {
  const rows = [
    { name: "Scratch", scripts: ["scripts/main.zeff", "scripts/instruments.zeff"] },
    { name: "Returns to schooling", scripts: ["scripts/main.zeff", "scripts/robustness.zeff"] },
    { name: "Engagement survey", scripts: ["scripts/scales.zeff"] },
  ];
  const names = (typed: string) => filtered(rows, typed).map((row) => row.name);

  it("are all of them where nothing is typed", () => {
    expect(filtered(rows, "")).toBe(rows);
    expect(names("   ")).toEqual(rows.map((row) => row.name));
  });

  it("are those whose name holds what was typed, whatever the capitals, in their order", () => {
    expect(names("s")).toEqual(rows.map((row) => row.name));
    expect(names("SCHOOL")).toEqual(["Returns to schooling"]);
    expect(names(" survey ")).toEqual(["Engagement survey"]);
  });

  it("are those with a script of that name too, and none where nothing matches", () => {
    expect(names("robust")).toEqual(["Returns to schooling"]);
    expect(names("main")).toEqual(["Scratch", "Returns to schooling"]);
    // A folder above a script is not its name.
    expect(names("scripts")).toEqual([]);
    expect(names("zzz")).toEqual([]);
  });
});

describe("the space the browser says the site uses", () => {
  it("is said with its share of what the browser allows", () => {
    expect(usedOf({ usage: 4_600_000, quota: 2_000_000_000 })).toEqual({
      words: "4.6 MB used",
      share: 0.0023,
    });
    expect(usedOf({ usage: 3_000, quota: 2_000 })).toEqual({ words: "3 kB used", share: 1 });
  });

  it("is said without a share where the browser gives no limit", () => {
    expect(usedOf({ usage: 4_600_000 })).toEqual({ words: "4.6 MB used", share: null });
    expect(usedOf({ usage: 0, quota: 0 })).toEqual({ words: "0 bytes used", share: null });
  });

  it("is left out where the browser gives no number", () => {
    expect(usedOf(undefined)).toBeNull();
    expect(usedOf(null)).toBeNull();
    expect(usedOf({})).toBeNull();
    expect(usedOf({ quota: 5 })).toBeNull();
    expect(usedOf({ usage: Number.NaN })).toBeNull();
    expect(usedOf({ usage: -1 })).toBeNull();
  });
});

describe("the row Past runs of Settings, in words", () => {
  it("says that they are being counted, then none, then how many in how many projects and their room", () => {
    expect(pastRunsWords(undefined)).toBe("being counted");
    expect(pastRunsWords(null)).toBe("none");
    expect(pastRunsWords({ runs: 0, projects: 0, bytes: 0 })).toBe("none");
    expect(pastRunsWords({ runs: 1, projects: 1, bytes: 16_590 })).toBe(
      "the records of 1 run in 1 project, 17 kB",
    );
    expect(pastRunsWords({ runs: 25, projects: 7, bytes: 1_586_145 })).toBe(
      "the records of 25 runs in 7 projects, 1.6 MB",
    );
  });

  it("says what was cleared", () => {
    expect(clearedWords(0)).toBe("There was no record to clear.");
    expect(clearedWords(1)).toBe("The record of 1 run was cleared.");
    expect(clearedWords(12)).toBe("The records of 12 runs were cleared.");
  });
});

describe("the row Space used of Settings, in words", () => {
  it("says that it is being measured until the browser has answered", () => {
    expect(spaceWords(undefined)).toBe("being measured");
  });

  it("says that the browser does not say where it gives no figure", () => {
    expect(spaceWords(usedOf({ quota: 5 }))).toBe("this browser does not say");
    expect(spaceWords(usedOf(undefined))).toBe("this browser does not say");
  });

  it("gives the figure, and its share of what the browser allows where that is said", () => {
    expect(spaceWords(usedOf({ usage: 4_600_000 }))).toBe("4.6 MB");
    expect(spaceWords(usedOf({ usage: 500, quota: 1000 }))).toBe(
      "500 bytes, 50 per cent of what this browser allows the site",
    );
    // Never none of it: a share under one per cent is said as one.
    expect(spaceWords(usedOf({ usage: 4_600_000, quota: 2_000_000_000 }))).toBe(
      "4.6 MB, 1 per cent of what this browser allows the site",
    );
  });
});
