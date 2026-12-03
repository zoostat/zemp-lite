import { describe, expect, it } from "vitest";
import { FOOT, MARGIN, followBy } from "./follow";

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

describe("where the view goes when the cursor has moved on (#257, amended on 3 December 2026)", () => {
  /** A line of the script, 22 pixels high, from `top`. */
  const line = (top: number) => ({ top, bottom: top + 22 });

  it("does not move when the statement, its result and the cursor's line are in view", () => {
    expect(
      followBy({
        view: view(0),
        statement: 100,
        result: { top: 124, bottom: 300 },
        cursor: line(300),
      }),
    ).toBe(0);
    // A binding, which prints nothing: the cursor is on the next line, in view.
    expect(followBy({ view: view(0), statement: 100, result: null, cursor: line(122) })).toBe(0);
  });

  it("scrolls just enough to show the result's last line and the cursor's line under it, where both fit", () => {
    // The result ends in view, but the line the cursor went to is below the window.
    const seen = {
      view: view(0),
      statement: 300,
      result: { top: 322, bottom: 590 },
      cursor: line(590),
    };
    const by = followBy(seen);
    expect(by).toBe(612 + MARGIN - 600);
    // After the move the cursor's line is in view, and the statement still is.
    expect(seen.cursor.bottom - by).toBeLessThanOrEqual(600);
    expect(seen.statement - by).toBeGreaterThanOrEqual(0);
    // The result itself below the window: the same rule, by the cursor's line under it.
    expect(
      followBy({
        view: view(0),
        statement: 560,
        result: { top: 584, bottom: 850 },
        cursor: line(850),
      }),
    ).toBe(872 + MARGIN - 600);
  });

  it("puts the cursor's line near the foot, the result's end over it, where they do not both fit", () => {
    // A result of 976 pixels in a place of 600: its start is read by scrolling up.
    const seen = {
      view: view(200),
      statement: 700,
      result: { top: 724, bottom: 1700 },
      cursor: line(1700),
    };
    const by = followBy(seen);
    expect(by).toBe(1722 + FOOT - 800);
    // The cursor's line is in view near the foot, the result's last line just over it, and
    // the statement above the window.
    expect(seen.cursor.bottom - by).toBe(800 - FOOT);
    expect(seen.result.bottom - by).toBeLessThan(800);
    expect(seen.statement - by).toBeLessThan(200);
  });

  it("puts the cursor's line near the foot though it is in view, where the result above it is cut off", () => {
    // The statement is above the window and its result is taller than the place: the view goes
    // up as far as the cursor's line allows, to show more of the result.
    const by = followBy({
      view: view(1000),
      statement: 300,
      result: { top: 322, bottom: 1200 },
      cursor: line(1200),
    });
    expect(by).toBe(1222 + FOOT - 1600);
    expect(by).toBeLessThan(0);
  });

  it("goes up to a statement above the window where it fits with the cursor's line", () => {
    expect(
      followBy({
        view: view(900),
        statement: 300,
        result: { top: 322, bottom: 400 },
        cursor: line(400),
      }),
    ).toBe(300 - MARGIN - 900);
  });

  it("never leaves the cursor's line out of view, whatever lies between it and the result", () => {
    // Comments and blank lines between the result and the next statement.
    for (const [statement, bottom, at] of [
      [100, 300, 900],
      [560, 850, 1400],
      [0, 2000, 2400],
    ] as const) {
      const cursor = line(at);
      const by = followBy({
        view: view(0),
        statement,
        result: { top: statement + 22, bottom },
        cursor,
      });
      expect(cursor.top - by).toBeGreaterThanOrEqual(0);
      expect(cursor.bottom - by).toBeLessThanOrEqual(600);
    }
  });

  it("follows the result alone, as before, where the cursor stayed on the statement", () => {
    const tall = { view: view(200), statement: 700, result: { top: 724, bottom: 1700 } };
    expect(followBy({ ...tall, cursor: null })).toBe(700 - MARGIN - 200);
    // A cursor that is not under the statement is no line to follow.
    expect(followBy({ ...tall, cursor: line(100) })).toBe(700 - MARGIN - 200);
  });
});
