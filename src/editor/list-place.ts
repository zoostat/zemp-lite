// Where the panel stands that says what the marked row of the list of names is (release 0.5,
// step 38; open decision #404, point 3): at the list's right; where the window has no room
// there, under the list; never to its left, over the code being written. Where the list itself
// stands over the cursor's line, for want of room under it, the panel stands over the list and
// not under it, where the line is. Where there is room for it nowhere, it is not shown.
// Beside a call's card it keeps clear of the card, whose values may be what the reader is
// about to press (step 40): under the list, where it is whole there.

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** How wide the panel is, and how far from the list it stands (`list-look.ts`). */
export const PANEL = 360;
const APART = 6;
/** The least height at which a panel cut short still says something: its usage and a line. */
const LEAST = 64;

/** The style of the panel, measured from the list's own box, and its class. */
export function beside(at: {
  list: Box;
  /** The row that is marked. */
  row: Box;
  panel: Box;
  /** The room there is: the window. */
  space: Box;
  /** Whether the list stands over the cursor's line. */
  above: boolean;
  /** Where the call's card begins, at the right of the script; `null` for none. */
  card?: number | null;
}): { style: string; class: string } {
  const { list, row, panel, space, above } = at;
  const edge = Math.min(space.right, (at.card ?? Infinity) - APART);
  const high = panel.bottom - panel.top;
  const room = (above ? list.top - space.top : space.bottom - list.bottom) - 2 * APART;
  const right = (to: number): boolean => to - list.right >= PANEL + APART;
  if (right(edge) || (right(space.right) && room < high)) {
    // Level with the row, as far as the window reaches; and never past the list's own edge on
    // the side of the line being written, which the panel would lie over further along.
    if (above) {
      const low = Math.max(space.top + APART, list.bottom - high);
      const top = Math.min(row.top, low) - list.top;
      return { style: cutTo(top, list.bottom - list.top - top), class: "cm-completionInfo-right" };
    }
    const top = Math.max(list.top, Math.min(row.top, space.bottom - APART - high)) - list.top;
    return {
      style: cutTo(top, space.bottom - APART - list.top - top),
      class: "cm-completionInfo-right",
    };
  }
  if (room < Math.min(high, LEAST)) return { style: "top: -1e6px", class: "cm-zemp-nowhere" };
  // From the list's left edge, or as far to its left as the window's right edge asks, or the
  // card's.
  const left = Math.max(space.left - list.left, Math.min(0, edge - list.left - PANEL));
  const from = list.bottom - list.top + APART;
  return {
    style: `${above ? "bottom" : "top"}: ${from}px; left: ${left}px; ${most(room)}`,
    class: above ? "cm-zemp-over" : "cm-zemp-under",
  };
}

const most = (room: number): string => `max-height: ${room}px; overflow: auto`;
const cutTo = (top: number, room: number): string => `top: ${top}px; ${most(room)}`;

/** The height under the line in which the list still shows three of its rows and its foot. */
const FEW = 110;

/**
 * The room the list is placed in: the window; and where the window holds a few rows of the list
 * under the line, no more above the line than that, so that the list stays under it, shortened,
 * and the lines above, which a call may begin on, stay in view. The list's library turns it
 * over the line wherever it is not whole under it and has more room above.
 */
export function roomFor(space: Box, line: { top: number; bottom: number } | null): Box {
  if (line === null) return space;
  const under = space.bottom - line.bottom;
  if (under < FEW) return space;
  return { ...space, top: Math.max(space.top, line.top - under + 1) };
}
