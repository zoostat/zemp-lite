// The editing choices of Settings (release 0.4, step 15; open decision #300, point 3): each kept
// and read under its own name, as usual where nothing is kept.
import { describe, expect, it } from "vitest";
import { EDITING_KEYS, USUAL_EDITING, keepEditing, keptEditing } from "./editing";
import type { Kept } from "./theme";

function storage(start: Record<string, string> = {}): Kept & { held: Record<string, string> } {
  const held = { ...start };
  return {
    held,
    getItem: (key) => held[key] ?? null,
    setItem: (key, value) => {
      held[key] = value;
    },
  };
}

describe("the editing choices", () => {
  it("are as Zemp Lite starts where nothing is kept: move on, as one types, the card, the key shown", () => {
    expect(keptEditing(storage())).toEqual({
      stay: false,
      suggest: "typing",
      card: true,
      runKey: true,
      wrap: true,
      spelling: false,
    });
    expect(USUAL_EDITING).toEqual({
      stay: false,
      suggest: "typing",
      card: true,
      runKey: true,
      wrap: true,
      spelling: false,
    });
  });

  it("are each kept and read under its own name", () => {
    const kept = storage();
    keepEditing(kept, "stay", true);
    keepEditing(kept, "suggest", "key");
    keepEditing(kept, "card", false);
    keepEditing(kept, "runKey", false);
    keepEditing(kept, "wrap", false);
    keepEditing(kept, "spelling", true);
    expect(kept.held).toEqual({
      "zemp-after-run": "stay",
      "zemp-completion": "on-key",
      "zemp-call-usage": "strip",
      "zemp-run-key": "off",
      "zemp-paper-wrap": "one-line",
      "zemp-paper-spelling": "underlined",
    });
    expect(keptEditing(kept)).toEqual({
      stay: true,
      suggest: "key",
      card: false,
      runKey: false,
      wrap: false,
      spelling: true,
    });
    keepEditing(kept, "stay", false);
    keepEditing(kept, "suggest", "three");
    expect(keptEditing(kept).suggest).toBe("three");
    expect(kept.held["zemp-completion"]).toBe("three-letters");
    keepEditing(kept, "suggest", "typing");
    keepEditing(kept, "card", true);
    keepEditing(kept, "runKey", true);
    keepEditing(kept, "wrap", true);
    keepEditing(kept, "spelling", false);
    expect(kept.held).toEqual({
      "zemp-after-run": "move-on",
      "zemp-completion": "as-typed",
      "zemp-call-usage": "card",
      "zemp-run-key": "on",
      "zemp-paper-wrap": "wrap",
      "zemp-paper-spelling": "off",
    });
    expect(keptEditing(kept)).toEqual(USUAL_EDITING);
  });

  it("are read from what a browser of 0.4.1 keeps: the list as one types, or only on its key", () => {
    // (0.4.1 opened the list after two letters, and kept that answer by the word for it.)
    expect(keptEditing(storage({ "zemp-completion": "two-letters" })).suggest).toBe("typing");
    expect(keptEditing(storage({ "zemp-completion": "on-key" })).suggest).toBe("key");
    // It keeps nothing of the usage of a call: the card, as Zemp Lite starts.
    expect(
      keptEditing(
        storage({
          "zemp-after-run": "stay",
          "zemp-completion": "on-key",
          "zemp-run-key": "off",
          "zemp-paper-wrap": "one-line",
          "zemp-paper-spelling": "underlined",
        }),
      ),
    ).toEqual({
      stay: true,
      suggest: "key",
      card: true,
      runKey: false,
      wrap: false,
      spelling: true,
    });
  });

  it("names none of the names the app kept before, so nothing chosen is lost", () => {
    const names = Object.values(EDITING_KEYS).map((one) => one.key);
    for (const before of ["zeff-theme", "zemp-code-size", "zemp-close-brackets"]) {
      expect(names).not.toContain(before);
    }
  });

  it("passes over a word it does not know, and storage that refuses", () => {
    expect(keptEditing(storage({ "zemp-after-run": "sideways" }))).toEqual(USUAL_EDITING);
    const refusing: Kept = {
      getItem: () => {
        throw new Error("no storage");
      },
      setItem: () => {
        throw new Error("no storage");
      },
    };
    expect(keptEditing(refusing)).toEqual(USUAL_EDITING);
    expect(() => keepEditing(refusing, "stay", true)).not.toThrow();
  });
});
