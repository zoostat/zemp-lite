// The interface's text size (release 0.4, step 16; open decision #300, point 2).
import { describe, expect, it } from "vitest";
import { TEXT_SIZES, keepTextSize, keptTextSize, scaleOf } from "./textsize";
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

describe("the interface's text size", () => {
  it("is Standard, 13.5 pixels, Large, 15, or Larger, 16.5, and never smaller", () => {
    expect(TEXT_SIZES).toEqual({ standard: 13.5, large: 15, larger: 16.5 });
    expect(scaleOf("standard")).toBe(1);
    expect(13.5 * scaleOf("large")).toBeCloseTo(15, 10);
    expect(13.5 * scaleOf("larger")).toBeCloseTo(16.5, 10);
    // The smallest text of the interface, 12.5 pixels at Standard, only grows.
    expect(12.5 * scaleOf("larger")).toBeGreaterThan(12.5);
  });

  it("is kept and read under its own name, the standard where nothing is kept", () => {
    const kept = storage();
    expect(keptTextSize(kept)).toBe("standard");
    keepTextSize(kept, "larger");
    expect(kept.held).toEqual({ "zemp-text-size": "larger" });
    expect(keptTextSize(kept)).toBe("larger");
    expect(keptTextSize(storage({ "zemp-text-size": "smaller" }))).toBe("standard");
  });
});
