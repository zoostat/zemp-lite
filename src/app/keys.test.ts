// The keys of Export project (release 0.3.2, step 10; open decision #247, K4).
import { describe, expect, it } from "vitest";
import { exportKeys, isExportKey, keepsExportKey } from "./keys";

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
