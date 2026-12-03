// Where the view goes after a statement has been run alone (release 0.3.2, step 5; open
// decision #257, amended on 30 November 2026): it follows the result, not the cursor, which
// has moved on to the next statement.
//
//   the result fits below its statement     scroll just enough to show its last line
//   the result is taller than the place     put the statement near the top, so its start shows
//   the result is already in view           do not move
//
// All in pixels down the page being scrolled: the top and bottom of the place in view, of the
// statement, and of its result.

/** What is measured: the place in view, the statement, and its result where it has one. */
export interface Seen {
  /** The top and the bottom of what the place shows. */
  view: { top: number; bottom: number };
  /** The top of the statement's first line. */
  statement: number;
  /** The top and the bottom of the statement's result, or `null` where it printed nothing. */
  result: { top: number; bottom: number } | null;
}

/** The room kept between the statement and the top of the place, and under a result. */
export const MARGIN = 12;

/**
 * How far to scroll, in pixels down the page (negative, up); 0 where the view does not move.
 */
export function followBy(seen: Seen): number {
  const { view, statement, result } = seen;
  const high = view.bottom - view.top;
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
