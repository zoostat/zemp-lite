import { describe, expect, it } from "vitest";
import {
  clearAsked,
  clearedWords,
  comparedWords,
  daysLeft,
  headOf,
  listWords,
  momentOf,
  restoredStatus,
  restoredWords,
  rowOf,
  sameWords,
  settingsWords,
  sinceWords,
  undoneWords,
  versionsCount,
} from "./versions-words";

const DAY = 86_400_000;
const NOW = new Date(2027, 0, 1, 12, 30).getTime();
const at = (day: number, hour: number, minute: number) =>
  new Date(2027, 0, day, hour, minute).getTime();

describe("the moment a version is of", () => {
  it("is said with its time, today, yesterday and on a day before", () => {
    expect(momentOf(at(1, 9, 5), NOW)).toBe("today at 9:05");
    expect(momentOf(at(1, 0, 0), NOW)).toBe("today at 0:00");
    expect(momentOf(at(0, 23, 59), NOW)).toBe("yesterday at 23:59");
    expect(momentOf(at(-1, 14, 3), NOW)).toBe("on 30 Dec 2026 at 14:03");
    expect(momentOf(new Date(2027, 1, 3, 8, 0).getTime(), new Date(2027, 1, 20).getTime())).toBe(
      "on 3 Feb at 8:00",
    );
  });
});

describe("the row of a version", () => {
  it("is named by its moment", () => {
    expect(headOf(at(1, 9, 5), NOW)).toBe("Today at 9:05");
    expect(headOf(at(0, 23, 59), NOW)).toBe("Yesterday at 23:59");
    expect(headOf(at(-1, 14, 3), NOW)).toBe("30 Dec 2026 at 14:03");
  });

  it("says its size and the days it still has", () => {
    expect(rowOf({ path: "a.zeff", at: NOW, bytes: 1_234 }, NOW)).toBe("1 kB, 30 days left");
    expect(rowOf({ path: "a.zeff", at: NOW - 29 * DAY - 1, bytes: 12 }, NOW)).toBe(
      "12 bytes, 1 day left",
    );
  });

  it("counts the days down from 30 to 1", () => {
    expect(daysLeft(NOW, NOW)).toBe(30);
    expect(daysLeft(NOW, NOW + DAY)).toBe(29);
    expect(daysLeft(NOW, NOW + 30 * DAY - 1)).toBe(1);
    expect(daysLeft(NOW, NOW + 31 * DAY)).toBe(1);
  });
});

describe("what the list of versions says", () => {
  it("says what the rows are, or when a version is kept where there is none", () => {
    expect(listWords("scripts/main.zeff", [{ path: "scripts/main.zeff", at: NOW, bytes: 1 }])).toBe(
      "`scripts/main.zeff` as it was, the latest first. Each version stays for 30 days.",
    );
    expect(listWords("scripts/main.zeff", [])).toBe(
      "No earlier version of `scripts/main.zeff` is kept. One is kept when the file is saved with changes, at most one every five minutes, and stays for 30 days.",
    );
  });

  it("counts versions", () => {
    expect(versionsCount(1)).toBe("1 version");
    expect(versionsCount(12)).toBe("12 versions");
  });
});

describe("what is said of two texts compared, and of a restore", () => {
  it("says which version stands beside the file, and how many lines differ", () => {
    expect(comparedWords("a.zeff", at(1, 9, 5), NOW, 3)).toBe(
      "`a.zeff` as it was today at 9:05, beside the file as it is. 3 lines differ, and are marked.",
    );
    expect(comparedWords("a.zeff", at(1, 9, 5), NOW, 1)).toBe(
      "`a.zeff` as it was today at 9:05, beside the file as it is. A line differs, and is marked.",
    );
    expect(comparedWords("a.zeff", at(0, 9, 5), NOW, 0)).toBe(
      "`a.zeff` as it was yesterday at 9:05, beside the file as it is. The two are the same.",
    );
  });

  it("says what a restore did, that it is kept, and what its undo did", () => {
    expect(restoredWords("scripts/main.zeff", at(1, 9, 5), NOW)).toBe(
      "`scripts/main.zeff` is as it was today at 9:05. What it was until now is kept as a version.",
    );
    expect(restoredStatus("scripts/main.zeff", at(1, 9, 5), NOW)).toBe(
      "restored main.zeff as it was today at 9:05",
    );
    expect(undoneWords("scripts/main.zeff")).toBe(
      "`scripts/main.zeff` is as it was before the restore.",
    );
    expect(sameWords("scripts/main.zeff", at(1, 9, 5), NOW)).toBe(
      "`scripts/main.zeff` is now as it was today at 9:05. Nothing was changed.",
    );
    expect(sinceWords("scripts/main.zeff")).toBe(
      "`scripts/main.zeff` was edited since the restore, and is left as it is.",
    );
  });
});

describe("what Settings says of the versions", () => {
  it("says the room they take, or that there is none", () => {
    expect(settingsWords(undefined)).toBe("being counted");
    expect(settingsWords(null)).toBe("none");
    expect(settingsWords({ versions: 0, projects: 0, bytes: 0 })).toBe("none");
    expect(settingsWords({ versions: 1, projects: 1, bytes: 90 })).toBe(
      "1 version in 1 project, 90 bytes",
    );
    expect(settingsWords({ versions: 12, projects: 2, bytes: 34_000 })).toBe(
      "12 versions in 2 projects, 34 kB",
    );
  });

  it("asks before they are cleared, and says what went", () => {
    expect(clearAsked({ versions: 12, projects: 2, bytes: 1 })).toBe(
      "Clear the 12 earlier versions of files, in every project? They cannot be brought back. The files stay as they are.",
    );
    expect(clearAsked({ versions: 1, projects: 1, bytes: 1 })).toBe(
      "Clear the one earlier version of a file? It cannot be brought back. The file stays as it is.",
    );
    expect(clearedWords(0)).toBe("There was no version to clear.");
    expect(clearedWords(1)).toBe("1 version was cleared. The files are as they were.");
    expect(clearedWords(12)).toBe("12 versions were cleared. The files are as they were.");
  });
});
