// What each key does and to what, the items of a row's menu, and the names that are protected
// (release 0.4.1, step 7; open decision #394, points 1 to 3, 5 and 9).
import { describe, expect, it } from "vitest";
import {
  deedOfKey,
  itemsOf,
  keysOf,
  pasteInto,
  refusal,
  type Pressed,
  type Row,
} from "./file-actions";

const key = (name: string, held: Partial<Pressed> = {}): Pressed => ({
  key: name,
  shiftKey: false,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  ...held,
});
const file = (path: string): Row => ({ path, kind: "file" });
const folder = (path: string): Row => ({ path, kind: "folder" });
const names = (row: Row, copied: string | null = null, opens = true): string[] =>
  itemsOf(row, { opens, copied }, true).map((item) => item.name);

describe("the keys of a row of the project's files", () => {
  it("Return opens, F2 renames and Delete deletes, with no other key held", () => {
    for (const mac of [true, false]) {
      expect(deedOfKey(key("Enter"), mac)).toBe("open");
      expect(deedOfKey(key("F2"), mac)).toBe("rename");
      expect(deedOfKey(key("Delete"), mac)).toBe("delete");
      for (const held of [{ shiftKey: true }, { altKey: true }]) {
        expect(deedOfKey(key("Enter", held), mac)).toBeNull();
        expect(deedOfKey(key("F2", held), mac)).toBeNull();
        expect(deedOfKey(key("Delete", held), mac)).toBeNull();
      }
    }
  });

  it("D, C and V with the computer's key for commands duplicate, copy and paste", () => {
    for (const [letter, deed] of [
      ["d", "duplicate"],
      ["c", "copy"],
      ["v", "paste"],
    ] as const) {
      expect(deedOfKey(key(letter, { metaKey: true }), true)).toBe(deed);
      expect(deedOfKey(key(letter.toUpperCase(), { metaKey: true }), true)).toBe(deed);
      expect(deedOfKey(key(letter, { ctrlKey: true }), false)).toBe(deed);
      // The other computer's key is not this one's, and both together are neither's.
      expect(deedOfKey(key(letter, { ctrlKey: true }), true)).toBeNull();
      expect(deedOfKey(key(letter, { metaKey: true }), false)).toBeNull();
      expect(deedOfKey(key(letter, { metaKey: true, ctrlKey: true }), true)).toBeNull();
      // With Shift or Alt held it is another key, and the letter alone is a letter.
      expect(deedOfKey(key(letter, { metaKey: true, shiftKey: true }), true)).toBeNull();
      expect(deedOfKey(key(letter, { ctrlKey: true, altKey: true }), false)).toBeNull();
      expect(deedOfKey(key(letter), true)).toBeNull();
    }
  });

  it("on a Mac ⌘⌫ deletes too, and nowhere does Backspace alone", () => {
    expect(deedOfKey(key("Backspace", { metaKey: true }), true)).toBe("delete");
    expect(deedOfKey(key("Backspace"), true)).toBeNull();
    expect(deedOfKey(key("Backspace"), false)).toBeNull();
    expect(deedOfKey(key("Backspace", { ctrlKey: true }), false)).toBeNull();
  });

  it("no other key is a row's", () => {
    for (const other of ["a", "ArrowDown", "Escape", "Tab", " ", "F3"]) {
      expect(deedOfKey(key(other), true), other).toBeNull();
      expect(deedOfKey(key(other, { metaKey: true }), true), other).toBeNull();
    }
  });

  it("writes each key as the computer does", () => {
    expect(keysOf("open", true)).toBe("↵");
    expect(keysOf("rename", false)).toBe("F2");
    expect([keysOf("delete", true), keysOf("delete", false)]).toEqual(["⌘⌫", "Delete"]);
    expect([keysOf("duplicate", true), keysOf("duplicate", false)]).toEqual(["⌘D", "Ctrl D"]);
    expect([keysOf("copy", true), keysOf("copy", false)]).toEqual(["⌘C", "Ctrl C"]);
    expect([keysOf("paste", true), keysOf("paste", false)]).toEqual(["⌘V", "Ctrl V"]);
    for (const none of ["move", "save", "add", "new-script", "new-paper"] as const) {
      expect(keysOf(none, true)).toBeUndefined();
    }
  });
});

describe("the menu of a row", () => {
  it("has Import after Open for a text the import preview can read (release 0.5, step 22)", () => {
    const has = { opens: true, imports: true, copied: null };
    const items = itemsOf(file("data/census.txt"), has, true);
    expect(items.slice(0, 3).map((item) => [item.name, item.rule === true])).toEqual([
      ["Open", false],
      ["Import", false],
      ["Rename", true],
    ]);
  });

  it("begins with Open for a file, then what changes it, then Save a copy, then Versions", () => {
    expect(names(file("scripts/clean.zeff"))).toEqual([
      "Open",
      "Rename",
      "Move to",
      "Duplicate",
      "Copy",
      "Delete",
      "Save a copy",
      "Versions",
    ]);
    const items = itemsOf(file("scripts/clean.zeff"), { opens: true, copied: null }, true);
    expect(items.map((item) => item.keys)).toEqual([
      "↵",
      "F2",
      undefined,
      "⌘D",
      "⌘C",
      "⌘⌫",
      undefined,
      undefined,
    ]);
    // A thin rule after Open, and one before Versions.
    expect(items.map((item) => item.rule === true)).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
  });

  it("greys Open, with the reason, for a file the app does not open", () => {
    const [open] = itemsOf(
      file("data/raw.bin"),
      { opens: false, closed: "Not a text file, so it does not open.", copied: null },
      false,
    );
    expect(open).toEqual({
      deed: "open",
      name: "Open",
      keys: "↵",
      why: "Not a text file, so it does not open.",
    });
    expect(itemsOf(file("data/raw.bin"), { opens: false, copied: null })[0]?.why).toBe(
      "It is not a file the app opens.",
    );
  });

  it("lists for a folder what is made in it, then what changes it", () => {
    expect(names(folder("drafts"))).toEqual([
      "New script",
      "New text file",
      "New folder",
      "Add files",
      "Rename",
      "Move to",
      "Duplicate",
      "Copy",
      "Delete",
      "Save as a zip",
    ]);
    // Paste is there once something is copied, after what is made.
    expect(names(folder("drafts"), "data/pay.csv").slice(3, 6)).toEqual([
      "Add files",
      "Paste",
      "Rename",
    ]);
    // A paper is made in the folder of papers, and in no other.
    expect(names(folder("paper"))).toContain("New paper");
    expect(names(folder("paper/figures"))).not.toContain("New paper");
  });

  it("lists for the project itself what is made at its top, and Paste once something is copied", () => {
    expect(names(folder(""))).toEqual([
      "New script",
      "New paper",
      "New text file",
      "New folder",
      "Add files",
    ]);
    expect(names(folder(""), "data/pay.csv").at(-1)).toBe("Paste");
  });

  it("has no Rename, Move to or Delete for what the engine and Zemp open by name", () => {
    for (const path of ["zeff.toml", "scripts/main.zeff"]) {
      expect(names(file(path)), path).toEqual([
        "Open",
        "Duplicate",
        "Copy",
        "Save a copy",
        "Versions",
      ]);
    }
    for (const path of ["scripts", "data", "functions"]) {
      expect(names(folder(path)), path).toEqual([
        "New script",
        "New text file",
        "New folder",
        "Add files",
        "Duplicate",
        "Copy",
        "Save as a zip",
      ]);
    }
  });

  it("has Versions for the files the editor changes, and for no other (step 36; #400)", () => {
    for (const path of ["paper/paper.typ", "paper/paper.yml", "paper/refs.bib", "notes.txt"]) {
      expect(names(file(path)).at(-1), path).toBe("Versions");
    }
    for (const path of ["data/pay.csv", "output/figure.svg", "data/raw.bin"]) {
      expect(names(file(path)), path).not.toContain("Versions");
      expect(refusal("versions", file(path)), path).toBe(
        "Earlier versions are kept of scripts, papers and the plain text beside them.",
      );
    }
    expect(names(folder("scripts"))).not.toContain("Versions");
    expect(refusal("versions", folder("scripts"))).not.toBeNull();
    expect(refusal("versions", file("scripts/clean.zeff"))).toBeNull();
  });

  it("has only the saving for what is Zemp's or the engine's own", () => {
    expect(names(folder(".zeff"))).toEqual(["Save as a zip"]);
    expect(names(folder(".zeff/cache"), "data/pay.csv")).toEqual(["Save as a zip"]);
    expect(names(file(".zeff/cache/run.json"), null, false)).toEqual(["Open", "Save a copy"]);
  });
});

describe("what a deed is refused for", () => {
  it("is nothing for a file or a folder of the reader's own", () => {
    for (const deed of ["open", "rename", "move", "duplicate", "copy", "delete", "save"] as const) {
      expect(refusal(deed, file("scripts/clean.zeff")), deed).toBeNull();
      expect(refusal(deed, folder("drafts")), deed).toBeNull();
    }
    expect(refusal("paste", file("scripts/clean.zeff"))).toBeNull();
    expect(refusal("paste", folder("drafts"))).toBeNull();
  });

  it("is said, in the words of the refusals, for what is protected", () => {
    expect(refusal("rename", file("zeff.toml"))).toBe(
      "`zeff.toml` is not renamed or moved: without it this is no project.",
    );
    expect(refusal("delete", file("zeff.toml"))).toBe(
      "`zeff.toml` is not deleted: without it this is no project.",
    );
    expect(refusal("move", folder("scripts"))).toBe(
      "`scripts` is not renamed or moved: the engine and Zemp open it by this name.",
    );
    expect(refusal("delete", file("scripts/main.zeff"))).toBe(
      "`scripts/main.zeff` is not deleted: the engine and Zemp open it by this name.",
    );
    expect(refusal("delete", folder(".zemp"))).toBe(
      "`.zemp` is not deleted: the engine and Zemp open it by this name.",
    );
    // They are copied, as they are duplicated: the copy is not protected.
    expect(refusal("copy", file("zeff.toml"))).toBeNull();
    expect(refusal("duplicate", folder("scripts"))).toBeNull();
    // What is Zemp's or the engine's own is not copied, and nothing is put into it.
    expect(refusal("copy", file(".zeff/cache/run.json"))).toBe(
      "`.zeff/cache/run.json` is kept by Zemp and the engine, and is not copied.",
    );
    expect(refusal("paste", folder(".zeff"))).toBe(
      "`.zeff` is kept by Zemp and the engine. Choose another place.",
    );
    expect(refusal("new-folder", folder(".zemp"))).toBe(
      "`.zemp` is kept by Zemp and the engine. Choose another place.",
    );
  });

  it("pastes into a folder itself, and into the folder a file lies in", () => {
    expect(pasteInto(folder("data"))).toBe("data");
    expect(pasteInto(file("data/pay.csv"))).toBe("data");
    expect(pasteInto(file("zeff.toml"))).toBe("");
    expect(pasteInto(folder(""))).toBe("");
  });

  it("makes a paper in the folder of papers alone, and nothing in a file", () => {
    expect(refusal("new-paper", folder("paper"))).toBeNull();
    expect(refusal("new-paper", folder("data"))).toBe("A paper is made in the folder `paper`.");
    expect(refusal("new-script", file("zeff.toml"))).toBe("That is made in a folder.");
    expect(refusal("rename", folder(""))).toBe(
      "That is done with a file or a folder, not with the project itself.",
    );
  });
});
