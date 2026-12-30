// The parts of the plot viewer's cards that need no engine (release 0.5, step 15): where a
// value stands on an axis, how a date and a category are written, which mark is under the
// pointer, and where the arrow keys go.
import { describe, expect, it } from "vitest";
import { stepFrom, under, type Hot } from "./cards";
import { dateShown, onScale, placeOf, share, shown, type Frame, type SceneScale } from "./scene";

const card = { title: "", rows: [], hint: "" };
const round = (id: string, left: number, top: number, panel = 0): Hot => ({
  id,
  kind: "point",
  at: { left, top },
  radius: 5,
  panel,
  card,
  row: null,
});
const sided = (id: string, left: number, top: number, width: number, height: number): Hot => ({
  id,
  kind: "bar",
  at: { left: left + width / 2, top: top + height / 2 },
  box: { left, top, width, height },
  panel: 0,
  card,
  row: null,
});

describe("where a value stands on an axis", () => {
  it("is in proportion to the value, to its logarithm, or to its square root", () => {
    expect(share({ scale: "x", kind: "linear", limits: [0, 10] }, 2.5)).toBe(0.25);
    expect(share({ scale: "x", kind: "category", limits: [0.4, 4.6] }, 2.5)).toBeCloseTo(0.5);
    expect(share({ scale: "y", kind: "log", limits: [1, 100] }, 10)).toBeCloseTo(0.5);
    expect(share({ scale: "y", kind: "sqrt", limits: [0, 100] }, 25)).toBeCloseTo(0.5);
    expect(share({ scale: "y", kind: "log", limits: [1, 100] }, 0)).toBe(-Infinity);
  });

  it("gives a mark its place on the page, upward from the foot, and turned where the plot is flipped", () => {
    const panel = {
      panel: 0,
      left: 20,
      top: 10,
      width: 200,
      height: 100,
      across: { scale: "x", kind: "linear" as const, limits: [0, 10] as [number, number] },
      up: { scale: "y", kind: "linear" as const, limits: [0, 50] as [number, number] },
    };
    const frame: Frame = {
      coord: "cartesian",
      panels: [panel],
      keys: [],
      limits: { x: null, y: null },
    };
    expect(placeOf(frame, panel, 5, 50)).toEqual({ left: 120, top: 10 });
    expect(placeOf(frame, panel, 0, 0)).toEqual({ left: 20, top: 110 });
    // Flipped, `x` runs up the side: the panel's `across` is then the scale of `y`.
    const turned = {
      ...panel,
      across: { ...panel.up, scale: "y" },
      up: { ...panel.across, scale: "x" },
    };
    expect(placeOf({ ...frame, coord: "flip" }, turned, 10, 25)).toEqual({ left: 120, top: 10 });
    // A value with no place on a log axis has none on the page.
    const log = {
      ...panel,
      up: { scale: "y", kind: "log" as const, limits: [1, 100] as [number, number] },
    };
    expect(placeOf(frame, log, 5, 0)).toBeNull();
    expect(placeOf(frame, { ...panel, up: null }, 5, 5)).toBeNull();
  });
});

describe("a value in words", () => {
  const industry: SceneScale = {
    id: "x",
    kind: "category",
    title: "Industry",
    limits: [0.4, 2.6],
    breaks: [1, 2],
    labels: ["Agriculture", "Mining"],
  };
  it("is a category's label, a date as the engine writes one, or a number", () => {
    expect(onScale(industry, 2)).toBe("Mining");
    expect(onScale(industry, 7)).toBe("7");
    expect(onScale(undefined, 0.5)).toBe("0.5");
    expect(onScale(undefined, null)).toBe("NA");
    const dates = { ...industry, kind: "date" as const };
    expect(onScale(dates, Date.UTC(2019, 2, 1) * 1000)).toBe("2019-03-01");
    expect(dateShown(Date.UTC(2019, 2, 1, 14, 5, 9) * 1000)).toBe("2019-03-01 14:05:09");
    expect(dateShown(Number.NaN)).toBe("NA");
  });

  it("writes what is no number as the engine does", () => {
    expect(shown(null)).toBe("NA");
    expect(shown(Number.NaN)).toBe("NA");
    expect(shown(Infinity)).toBe("inf");
    expect(shown(-Infinity)).toBe("-inf");
    expect(shown(0)).toBe("0");
    expect(shown(-0.11071966083840112)).toBe("-0.1107197");
    expect(shown(2.971034413939592e-28)).toBe("2.971034e-28");
  });
});

describe("the mark under the pointer", () => {
  const hots = [
    round("a", 50, 50),
    round("b", 56, 50),
    sided("bar", 0, 0, 100, 100),
    sided("thin", 40, 40, 30, 30),
  ];
  it("is the nearest round mark within its ring, before any mark with sides", () => {
    expect(under(hots, 52, 50)?.id).toBe("a");
    expect(under(hots, 55, 51)?.id).toBe("b");
  });
  it("is else the smallest mark with sides the place is inside, and none outside them all", () => {
    expect(under(hots, 65, 65)?.id).toBe("thin");
    expect(under(hots, 10, 90)?.id).toBe("bar");
    expect(under(hots, 150, 150)).toBeNull();
    // A thin mark has two points of room to either side.
    expect(under([sided("line", 10, 0, 0.5, 80)], 11.5, 40)?.id).toBe("line");
  });
});

describe("the arrow keys", () => {
  const hots = [round("c", 30, 40), round("a", 10, 40), round("b", 10, 20), round("d", 5, 5, 1)];
  it("go from left to right through a panel, a column from its foot upward, then to the next panel", () => {
    const order: string[] = [];
    let at = stepFrom(hots, null, "ArrowRight");
    while (at !== null) {
      order.push(at.id);
      at = stepFrom(hots, at, "ArrowRight");
    }
    expect(order).toEqual(["a", "b", "c", "d"]);
    expect(stepFrom(hots, hots[0]!, "ArrowLeft")?.id).toBe("b");
    expect(stepFrom(hots, hots[1]!, "ArrowLeft")).toBeNull();
  });
  it("go up and down to the nearest mark above and below in the same panel", () => {
    expect(stepFrom(hots, hots[1]!, "ArrowUp")?.id).toBe("b");
    expect(stepFrom(hots, hots[2]!, "ArrowDown")?.id).toBe("a");
    expect(stepFrom(hots, hots[2]!, "ArrowUp")).toBeNull();
    expect(stepFrom([], null, "ArrowRight")).toBeNull();
  });
});
