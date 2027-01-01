import { describe, expect, it } from "vitest";
import { PANEL, beside, roomFor } from "./list-place";

const space = { left: 0, top: 0, right: 1280, bottom: 800 };
const box = (left: number, top: number, wide: number, high: number) => ({
  left,
  top,
  right: left + wide,
  bottom: top + high,
});
const place = (
  list: ReturnType<typeof box>,
  above = false,
  high = 120,
  row = 0,
  card: number | null = null,
) =>
  beside({
    list,
    row: box(list.left, list.top + row, 300, 26),
    panel: box(0, 0, PANEL, high),
    space,
    above,
    card,
  });

describe("the panel beside the list of names", () => {
  it("stands at the list's right, level with the row marked", () => {
    expect(place(box(200, 300, 300, 235), false, 120, 52)).toEqual({
      style: "top: 52px; max-height: 442px; overflow: auto",
      class: "cm-completionInfo-right",
    });
  });

  it("stands at the right no lower than the window reaches, and never over the line", () => {
    expect(place(box(200, 560, 300, 235), false, 200, 182).style).toMatch(/^top: 34px; /);
    // The list under the line begins where the line ends: so does the panel, cut to the window.
    expect(place(box(200, 660, 300, 130), false, 200).style).toBe(
      "top: 0px; max-height: 134px; overflow: auto",
    );
    // The list over the line ends where the line begins: so does the panel.
    expect(place(box(200, 500, 300, 79), true, 104).style).toBe(
      "top: -25px; max-height: 104px; overflow: auto",
    );
    expect(place(box(200, 300, 300, 235), true, 104, 52).style).toMatch(/^top: 52px; /);
  });

  it("stands under the list where the window has no room at the right, and never at the left", () => {
    const at = place(box(700, 300, 300, 235));
    expect(at.class).toBe("cm-zemp-under");
    expect(at.style).toContain("top: 241px; left: 0px");
    // Near the window's edge it reaches as far to the left as it must to be whole.
    expect(place(box(980, 300, 300, 235)).style).toContain(`left: ${1280 - 980 - PANEL}px`);
  });

  it("stands over a list that is over the line, where under it the line would be hidden", () => {
    const at = place(box(700, 300, 300, 235), true);
    expect(at.class).toBe("cm-zemp-over");
    expect(at.style).toContain("bottom: 241px");
  });

  it("keeps clear of a call's card: under the list, where it is whole there", () => {
    // Room at the right up to the card: it stays at the right.
    expect(place(box(100, 300, 300, 235), false, 120, 0, 970).class).toBe(
      "cm-completionInfo-right",
    );
    // Room in the window and not before the card: under the list, and no further than the card.
    const at = place(box(420, 126, 300, 130), false, 160, 0, 970);
    expect(at.class).toBe("cm-zemp-under");
    expect(at.style).toContain("left: 0px");
    expect(place(box(700, 126, 300, 130), false, 160, 0, 970).style).toContain(
      `left: ${970 - 6 - 700 - PANEL}px`,
    );
    // Cut short under the list, it stands whole at the right, over the card.
    expect(place(box(420, 560, 300, 130), false, 160, 0, 970).class).toBe(
      "cm-completionInfo-right",
    );
  });

  it("is cut to the room there is, and not shown where that would say nothing", () => {
    expect(place(box(700, 450, 300, 235)).style).toContain("max-height: 103px");
    expect(place(box(700, 540, 300, 235)).class).toBe("cm-zemp-nowhere");
  });
});

describe("the room the list is placed in", () => {
  const line = (top: number) => ({ top, bottom: top + 22 });
  const under = (top: number) => {
    const room = roomFor(space, line(top));
    return room.bottom - line(top).bottom > line(top).top - room.top;
  };

  it("is more under the line than over it, while a few rows fit there", () => {
    expect(under(100)).toBe(true);
    expect(under(600)).toBe(true);
    expect(under(660)).toBe(true);
    expect(under(680)).toBe(false);
    expect(roomFor(space, line(740))).toEqual(space);
  });

  it("is the window where there is no list", () => {
    expect(roomFor(space, null)).toEqual(space);
  });
});
