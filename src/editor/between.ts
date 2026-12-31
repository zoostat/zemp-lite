// The one change that makes a text of another: what the two share at their beginnings and at
// their ends is left, and only what lies between is replaced (release 0.5, step 35). A text
// changed from outside the editor is put in so, and the cursor and the view stay where they
// were where the change is elsewhere.

/** Where `was` is replaced, and by what, to give `now`. */
export function between(was: string, now: string): { from: number; to: number; insert: string } {
  const most = Math.min(was.length, now.length);
  let from = 0;
  while (from < most && was.charCodeAt(from) === now.charCodeAt(from)) from += 1;
  let end = 0;
  while (
    end < most - from &&
    was.charCodeAt(was.length - 1 - end) === now.charCodeAt(now.length - 1 - end)
  ) {
    end += 1;
  }
  return { from, to: was.length - end, insert: now.slice(from, now.length - end) };
}
