import { describe, expect, it } from "vitest";
import { keepClosing, keptClosing } from "./brackets";
import type { Kept } from "./theme";

function storage(held: Record<string, string> = {}): Kept & { held: Record<string, string> } {
  return {
    held,
    getItem: (key) => held[key] ?? null,
    setItem: (key, value) => {
      held[key] = value;
    },
  };
}

describe("whether brackets and quotes are closed as typed", () => {
  it("is on where nothing is kept, and where what is kept is no answer", () => {
    expect(keptClosing(storage())).toBe(true);
    expect(keptClosing(storage({ "zemp-close-brackets": "perhaps" }))).toBe(true);
  });

  it("is as the reader left it", () => {
    const kept = storage();
    keepClosing(kept, false);
    expect(kept.held["zemp-close-brackets"]).toBe("off");
    expect(keptClosing(kept)).toBe(false);
    keepClosing(kept, true);
    expect(keptClosing(kept)).toBe(true);
  });

  it("is on, and the choice holds for the visit, in a browser that keeps nothing", () => {
    const refusing: Kept = {
      getItem: () => {
        throw new Error("no storage");
      },
      setItem: () => {
        throw new Error("no storage");
      },
    };
    expect(keptClosing(refusing)).toBe(true);
    expect(() => keepClosing(refusing, false)).not.toThrow();
  });
});
