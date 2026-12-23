// The keys of Export project (release 0.3.2, step 10; open decision #247, K4).
import { describe, expect, it } from "vitest";
import {
  exportKeys,
  findKeys,
  isExportKey,
  isFindKey,
  isOpenKey,
  keepsExportKey,
  openKeys,
} from "./keys";

const CHROME_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const FIREFOX_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:144.0) Gecko/20100101 Firefox/144.0";
const FIREFOX_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:144.0) Gecko/20100101 Firefox/144.0";
const CHROME_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
const EDGE =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0";

describe("the keys of Export project", () => {
  it("are ⇧⌘E on a Mac and Ctrl ⇧ E elsewhere", () => {
    expect(exportKeys(CHROME_MAC, true)).toBe("⇧⌘E");
    expect(exportKeys(SAFARI, true)).toBe("⇧⌘E");
    expect(exportKeys(FIREFOX_MAC, true)).toBe("⇧⌘E");
    expect(exportKeys(CHROME_WINDOWS, false)).toBe("Ctrl ⇧ E");
  });

  it("are not given where the browser keeps them for itself", () => {
    // Firefox off the Mac opens its network tool with them; Edge its search in the sidebar.
    expect(exportKeys(FIREFOX_WINDOWS, false)).toBeNull();
    expect(exportKeys(EDGE, false)).toBeNull();
    expect(exportKeys(EDGE.replace("Windows NT 10.0; Win64; x64", "Macintosh"), true)).toBeNull();
    expect(keepsExportKey(CHROME_WINDOWS, false)).toBe(false);
    expect(keepsExportKey(FIREFOX_MAC, true)).toBe(false);
  });

  it("are E with Shift and the key for commands, and nothing else", () => {
    const pressed = (more: Partial<Parameters<typeof isExportKey>[0]>) =>
      isExportKey({
        key: "E",
        shiftKey: true,
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        ...more,
      });
    expect(pressed({})).toBe(true);
    expect(pressed({ key: "e" })).toBe(true);
    expect(pressed({ metaKey: false, ctrlKey: true })).toBe(true);
    expect(pressed({ shiftKey: false })).toBe(false);
    expect(pressed({ metaKey: false })).toBe(false);
    expect(pressed({ altKey: true })).toBe(false);
    expect(pressed({ key: "k" })).toBe(false);
  });
});

describe("the keys of the window of all the files", () => {
  // (Release 0.4.1, step 6; open decision #403, point 3.)
  const pressed = (key: string, held: string[] = ["meta"]) => ({
    key,
    shiftKey: held.includes("shift"),
    metaKey: held.includes("meta"),
    ctrlKey: held.includes("ctrl"),
    altKey: held.includes("alt"),
  });

  it("are ⌘O on a Mac and Ctrl O elsewhere", () => {
    expect(openKeys(true)).toBe("⌘O");
    expect(openKeys(false)).toBe("Ctrl O");
  });

  it("are O with the computer's key for commands, in either case of the letter", () => {
    expect(isOpenKey(pressed("o"), true)).toBe(true);
    expect(isOpenKey(pressed("O"), true)).toBe(true);
    expect(isOpenKey(pressed("o", ["ctrl"]), false)).toBe(true);
    expect(isOpenKey(pressed("O", ["ctrl"]), false)).toBe(true);
  });

  it("are not the other computer's key: ⌃O on a Mac is the editor's, which opens a line", () => {
    expect(isOpenKey(pressed("o", ["ctrl"]), true)).toBe(false);
    expect(isOpenKey(pressed("o", ["meta"]), false)).toBe(false);
    expect(isOpenKey(pressed("o", ["meta", "ctrl"]), true)).toBe(false);
    expect(isOpenKey(pressed("o", ["meta", "ctrl"]), false)).toBe(false);
  });

  it("are not O alone, nor with Shift or Alt, nor another letter", () => {
    for (const mac of [true, false]) {
      const command = mac ? "meta" : "ctrl";
      expect(isOpenKey(pressed("o", []), mac)).toBe(false);
      expect(isOpenKey(pressed("o", [command, "shift"]), mac)).toBe(false);
      expect(isOpenKey(pressed("o", [command, "alt"]), mac)).toBe(false);
      expect(isOpenKey(pressed("p", [command]), mac)).toBe(false);
    }
  });
});

describe("the keys of Find in project", () => {
  // (Release 0.4.1, step 9; open decision #399, the finding.)
  const pressed = (key: string, held: string[]) => ({
    key,
    shiftKey: held.includes("shift"),
    metaKey: held.includes("meta"),
    ctrlKey: held.includes("ctrl"),
    altKey: held.includes("alt"),
  });

  it("are ⇧⌘F on a Mac and Ctrl ⇧ F elsewhere", () => {
    expect(findKeys(true)).toBe("⇧⌘F");
    expect(findKeys(false)).toBe("Ctrl ⇧ F");
  });

  it("are F with Shift and the computer's key for commands, and no other", () => {
    expect(isFindKey(pressed("F", ["meta", "shift"]), true)).toBe(true);
    expect(isFindKey(pressed("f", ["meta", "shift"]), true)).toBe(true);
    expect(isFindKey(pressed("F", ["ctrl", "shift"]), false)).toBe(true);
    // ⌘F alone is the browser's own Find, and a paper's.
    expect(isFindKey(pressed("f", ["meta"]), true)).toBe(false);
    expect(isFindKey(pressed("f", ["ctrl"]), false)).toBe(false);
    // The other computer's key, both keys, and Alt are not these keys.
    expect(isFindKey(pressed("F", ["ctrl", "shift"]), true)).toBe(false);
    expect(isFindKey(pressed("F", ["meta", "shift"]), false)).toBe(false);
    expect(isFindKey(pressed("F", ["meta", "ctrl", "shift"]), true)).toBe(false);
    expect(isFindKey(pressed("F", ["meta", "shift", "alt"]), true)).toBe(false);
    expect(isFindKey(pressed("G", ["meta", "shift"]), true)).toBe(false);
  });
});
