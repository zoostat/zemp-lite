import { describe, expect, it } from "vitest";
import { chosen, keep, keepChoice, keptChoice, type Kept } from "./theme";

function storage(start: Record<string, string> = {}): Kept & { held: Record<string, string> } {
  const held = { ...start };
  return {
    held,
    getItem: (key) => held[key] ?? null,
    setItem: (key, value) => {
      held[key] = value;
    },
    removeItem: (key) => {
      Reflect.deleteProperty(held, key);
    },
  };
}

describe("the theme", () => {
  it("is the system's until a choice is made", () => {
    expect(chosen(storage(), false)).toBe("light");
    expect(chosen(storage(), true)).toBe("dark");
  });

  it("is the choice once made, kept under the key the website uses", () => {
    const kept = storage();
    keep(kept, "dark");
    expect(kept.held).toEqual({ "zeff-theme": "dark" });
    expect(chosen(kept, false)).toBe("dark");
    keep(kept, "light");
    expect(chosen(kept, true)).toBe("light");
  });

  it("passes over a value it does not know, and storage that refuses", () => {
    expect(chosen(storage({ "zeff-theme": "sepia" }), true)).toBe("dark");
    const refusing: Kept = {
      getItem: () => {
        throw new Error("no storage");
      },
      setItem: () => {
        throw new Error("no storage");
      },
    };
    expect(chosen(refusing, false)).toBe("light");
    expect(() => keep(refusing, "dark")).not.toThrow();
  });
});

describe("the theme's three choices (release 0.4, step 15)", () => {
  it("keeps light and dark under the website's key, and the computer's as no key at all", () => {
    const kept = storage();
    expect(keptChoice(kept)).toBe("computer");
    keepChoice(kept, "dark");
    expect(kept.held).toEqual({ "zeff-theme": "dark" });
    expect(keptChoice(kept)).toBe("dark");
    keepChoice(kept, "light");
    expect(keptChoice(kept)).toBe("light");
    keepChoice(kept, "computer");
    expect(kept.held).toEqual({});
    expect(keptChoice(kept)).toBe("computer");
    // The computer's, chosen, shows the computer's theme, as before any choice was made.
    expect(chosen(kept, true)).toBe("dark");
  });

  it("reads a choice kept before Settings existed as it was", () => {
    expect(keptChoice(storage({ "zeff-theme": "dark" }))).toBe("dark");
    expect(keptChoice(storage({ "zeff-theme": "sepia" }))).toBe("computer");
  });
});
