// Recently deleted, in words (release 0.5, step 34; open decision #394, point 7).
import { describe, expect, it } from "vitest";
import type { Deleted } from "../project/deleted";
import {
  besideWords,
  deletedStatus,
  emptiedWords,
  noteOf,
  roomWords,
  settingsWords,
  things,
  whatOf,
  whenOf,
} from "./deleted-words";

const DAY = 86_400_000;
/** Noon of 1 January 2027, by the clock of the computer the test runs on. */
const NOON = new Date(2027, 0, 1, 12, 5).getTime();
const file: Deleted = {
  id: "1",
  path: "data/pay.csv",
  kind: "file",
  at: NOON,
  files: 1,
  bytes: 1_240,
};
const folder: Deleted = {
  ...file,
  id: "2",
  path: "drafts",
  kind: "folder",
  files: 3,
  bytes: 4_100,
};

describe("the note after a delete", () => {
  it("names the one thing by its name, and counts several", () => {
    expect(noteOf([])).toBe("");
    expect(noteOf([file])).toBe("`pay.csv` is in Recently deleted for 30 days.");
    expect(noteOf([folder])).toBe("`drafts` is in Recently deleted for 30 days.");
    expect(noteOf([file, folder])).toBe("2 files and folders are in Recently deleted for 30 days.");
    expect(things(1)).toBe("1 file or folder");
    expect(things(5)).toBe("5 files and folders");
  });
});

describe("a row of the list", () => {
  it("says what the thing was", () => {
    expect(whatOf(file)).toBe("file, 1 kB");
    expect(whatOf({ ...file, bytes: 0 })).toBe("file, 0 bytes");
    expect(whatOf(folder)).toBe("folder with 3 files, 4 kB");
    expect(whatOf({ ...folder, files: 1, bytes: 12 })).toBe("folder with 1 file, 12 bytes");
    expect(whatOf({ ...folder, files: 0, bytes: 0 })).toBe("empty folder");
  });

  it("says when it was deleted and the days it still has", () => {
    expect(whenOf(file, NOON + 60_000)).toBe("deleted at 12:05, 30 days left");
    expect(whenOf(file, NOON + DAY)).toBe("deleted yesterday, 29 days left");
    expect(whenOf(file, NOON + 10 * DAY)).toBe("deleted on 1 Jan, 20 days left");
    expect(whenOf(file, NOON + 30 * DAY - 1)).toBe("deleted on 1 Jan, 1 day left");
    // Deleted in another year than the one it is looked at in.
    const old = { ...file, at: new Date(2026, 11, 20, 9).getTime() };
    expect(whenOf(old, NOON)).toBe("deleted on 20 Dec 2026, 18 days left");
  });
});

describe("the room", () => {
  it("is said at the list's head", () => {
    expect(roomWords([])).toBe("Nothing is in Recently deleted.");
    expect(roomWords([file])).toBe(
      "1 file or folder, 1 kB. Each stays for 30 days from the day it was deleted.",
    );
    expect(roomWords([file, folder])).toBe(
      "2 files and folders, 5 kB. Each stays for 30 days from the day it was deleted.",
    );
  });

  it("is said in Settings for every project together", () => {
    expect(settingsWords(undefined)).toBe("being counted");
    expect(settingsWords(null)).toBe("nothing");
    expect(settingsWords({ items: 0, projects: 0, bytes: 0 })).toBe("nothing");
    expect(settingsWords({ items: 1, projects: 1, bytes: 256 })).toBe(
      "1 file or folder in 1 project, 256 bytes",
    );
    expect(settingsWords({ items: 7, projects: 3, bytes: 2_400_000 })).toBe(
      "7 files and folders in 3 projects, 2.4 MB",
    );
    expect(emptiedWords(0)).toBe("There was nothing to empty.");
    expect(emptiedWords(1)).toBe("1 file or folder was deleted for good.");
    expect(emptiedWords(4)).toBe("4 files and folders were deleted for good.");
  });
});

describe("what is said once a thing is put back", () => {
  it("names the place, and that it is beside what has its name", () => {
    const back = {
      path: "data/pay.csv",
      beside: false,
      was: "data/pay.csv",
      kind: "file" as const,
    };
    expect(besideWords(back)).toBe("`data/pay.csv` was put back.");
    expect(deletedStatus(back)).toBe("put back pay.csv");
    const beside = { ...back, path: "data/pay restored.csv", beside: true };
    expect(besideWords(beside)).toBe(
      "`data/pay.csv` was put back as `data/pay restored.csv`, beside what has its name now.",
    );
    expect(deletedStatus(beside)).toBe("put back as data/pay restored.csv");
    // Its folder is now written with other capitals.
    const moved = { ...back, path: "Data/pay.csv" };
    expect(besideWords(moved)).toBe("`data/pay.csv` was put back as `Data/pay.csv`.");
  });
});
