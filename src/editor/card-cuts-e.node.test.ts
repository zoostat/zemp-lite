// A half-written call on every cut of the sample and study scripts, part 5 of six
// (release 0.5, step 39; see `card-held.ts`).
import { describe, expect, it } from "vitest";
import { cutsHeld, PARTS, placesHeld } from "./card-held";

const PART = PARTS[4]!;

describe("a half-written call, on every cut of the scripts of part 5", () => {
  it("is the call the engine reads, with the argument being written the one the engine names", () => {
    const held = cutsHeld(PART);
    expect(held.wrong).toEqual([]);
    // Enough was met for the comparison to mean something.
    expect(held.cuts).toBeGreaterThan(25_000);
    expect(held.inArgument).toBeGreaterThan(6_000);
    expect(held.afterNamed).toBeGreaterThan(200);
  }, 900_000);

  it("is read as the engine reads it with the cursor at each place of the whole scripts", () => {
    const placed = placesHeld(PART);
    expect(placed.wrong).toEqual([]);
    expect(placed.places).toBeGreaterThan(25_000);
    expect(placed.same).toBeGreaterThan(6_000);
    expect(placed.onName).toBeGreaterThan(900);
  }, 900_000);
});
