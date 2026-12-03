import { describe, expect, it } from "vitest";
import { MARGIN, followBy } from "./follow";

/** A place 600 pixels high, showing the page from `top`. */
const view = (top: number) => ({ top, bottom: top + 600 });

describe("where the view goes after a statement is run alone (open decision #257, amended)", () => {
  it("does not move when the result is already in view", () => {
    expect(followBy({ view: view(0), statement: 100, result: { top: 124, bottom: 300 } })).toBe(0);
    expect(followBy({ view: view(0), statement: 0, result: { top: 24, bottom: 600 } })).toBe(0);
  });

  it("scrolls just enough to show the last line of a result that fits", () => {
    // The owner's case of 30 November: the statement at the foot of the window, its result
    // running 250 pixels below it.
    const by = followBy({ view: view(0), statement: 560, result: { top: 584, bottom: 850 } });
    expect(by).toBe(850 + MARGIN - 600);
    // After the move the result's last line is in view, and the statement still is.
    expect(560 - by).toBeGreaterThanOrEqual(0);
  });

  it("puts the statement near the top when the result is taller than the place", () => {
    const by = followBy({ view: view(200), statement: 700, result: { top: 724, bottom: 1700 } });
    expect(by).toBe(700 - MARGIN - 200);
    // A result that would just not fit with the room above and below it is treated the same.
    expect(
      followBy({ view: view(0), statement: 500, result: { top: 524, bottom: 500 + 590 } }),
    ).toBe(500 - MARGIN);
  });

  it("goes up to a statement that is above what the place shows", () => {
    expect(followBy({ view: view(900), statement: 300, result: { top: 324, bottom: 400 } })).toBe(
      300 - MARGIN - 900,
    );
  });

  it("keeps a statement that printed nothing in view, and is still where it is seen", () => {
    expect(followBy({ view: view(0), statement: 300, result: null })).toBe(0);
    expect(followBy({ view: view(0), statement: 700, result: null })).toBe(700 + MARGIN - 600);
  });
});
