// Where the view goes after a statement has been run alone (release 0.3.2, step 5; open
// decision #257, amended on 30 November 2026 and again on 3 December 2026). The cursor has
// moved on to the next statement, or to a new line under the last, and that line is never
// left out of view: the next statement is written there.
//
//   the result and the cursor's line both fit     scroll just enough to show the result's
//                                                 last line and the cursor's line under it
//   they do not both fit                          the cursor's line near the foot of the
//                                                 place, as much of the result above it as
//                                                 fits, its end showing
//   both are already in view                      do not move
//
// Where the cursor stayed on the statement (**Run the statement and stay**), the view follows
// the result alone, as it did before the second amendment:
//
//   the result fits below its statement     scroll just enough to show its last line
//   the result is taller than the place     put the statement near the top, so its start shows
//   the result is already in view           do not move
//
// All in pixels down the page being scrolled: the top and bottom of the place in view, of the
// statement, of its result, and of the cursor's line.

/** What is measured: the place in view, the statement, its result, and the cursor's line. */
export interface Seen {
  /** The top and the bottom of what the place shows. */
  view: { top: number; bottom: number };
  /** The top of the statement's first line. */
  statement: number;
  /** The top and the bottom of the statement's result, or `null` where it printed nothing. */
  result: { top: number; bottom: number } | null;
  /**
   * The top and the bottom of the line the cursor went on to, under the statement and its
   * result; `null`, or left out, where the cursor stayed on the statement.
   */
  cursor?: { top: number; bottom: number } | null;
}

/** The room kept between the statement and the top of the place, and under what is shown. */
export const MARGIN = 12;
/** The room kept under the cursor's line where it is put near the foot of the place. */
export const FOOT = 24;

/**
 * How far to scroll, in pixels down the page (negative, up); 0 where the view does not move.
 */
export function followBy(seen: Seen): number {
  const { view, statement, result } = seen;
  const cursor = seen.cursor ?? null;
  const high = view.bottom - view.top;
  if (cursor !== null && cursor.top >= statement) {
    // The cursor has moved on: from the statement's first line to the cursor's line.
    if (statement >= view.top && cursor.bottom <= view.bottom) return 0;
    if (cursor.bottom - statement + 2 * MARGIN <= high) {
      // Both fit. Down, just enough for the cursor's line; or up, to a statement above.
      return cursor.bottom > view.bottom
        ? cursor.bottom + MARGIN - view.bottom
        : statement - MARGIN - view.top;
    }
    // They do not both fit: the cursor's line near the foot, the result's end over it.
    return cursor.bottom + FOOT - view.bottom;
  }
  // What is to be seen: the statement with its result, or the statement alone.
  const bottom = result === null ? statement : result.bottom;
  const inView = statement >= view.top && bottom <= view.bottom;
  if (inView) return 0;
  // Taller than the place, or above it: the statement near the top.
  if (bottom - statement + 2 * MARGIN > high || statement < view.top) {
    return statement - MARGIN - view.top;
  }
  // It fits: just enough to show the result's last line.
  return bottom + MARGIN - view.bottom;
}
