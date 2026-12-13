// When the Paper module's files are fetched ahead (release 0.4, step 19; open decision #384,
// point 1): once the app has started and the browser has done keeping it; never where the
// browser is saving data or on a metered connection.
import { describe, expect, it } from "vitest";
import { aheadOf, lineOf } from "./ahead";

describe("when the Paper module is fetched ahead", () => {
  it("not before the app has started, nor while the browser is keeping the app", () => {
    expect(aheadOf(false, "cannot", undefined)).toBe("wait");
    expect(aheadOf(false, "kept", undefined)).toBe("wait");
    expect(aheadOf(true, "keeping", undefined)).toBe("wait");
  });

  it("once the app has started and the keeping is done, kept or not, and in a browser with no keeper", () => {
    expect(aheadOf(true, "kept", undefined)).toBe("fetch");
    expect(aheadOf(true, "not", undefined)).toBe("fetch");
    expect(aheadOf(true, "cannot", undefined)).toBe("fetch");
    // A browser that says something of its connection, and nothing that holds it back.
    expect(aheadOf(true, "kept", { saveData: false, type: "wifi" })).toBe("fetch");
    expect(aheadOf(true, "kept", { type: "ethernet" })).toBe("fetch");
  });

  it("never where the browser is saving data, or the connection is a mobile network's", () => {
    for (const kept of ["kept", "keeping", "not", "cannot"] as const) {
      expect(aheadOf(true, kept, { saveData: true })).toBe("never");
      expect(aheadOf(true, kept, { saveData: false, type: "cellular" })).toBe("never");
      expect(aheadOf(false, kept, { saveData: true })).toBe("never");
    }
  });

  it("reads what the browser says of its connection, where it says anything", () => {
    expect(lineOf({} as Navigator)).toBeUndefined();
    const said = { saveData: true };
    expect(lineOf({ connection: said } as unknown as Navigator)).toBe(said);
  });
});
