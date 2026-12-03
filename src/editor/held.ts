// What stands at the end of a line, held to that line through an edit (release 0.3.2, step 2;
// open decision #257): a statement's result under it, and its note beside it. A result and
// its note belong to the statement that made them, wherever lines are added or removed around
// it. At 0.3.1 each was carried forward by a line typed at the end of the statement's last
// line, so that Return there put the new line between the statement and its result, and the
// note went with it. Here what is typed at the line's end stays before them: Return opens the
// new line under the result, and a letter typed there leaves them at the end of the line.
import type { ChangeDesc, Text } from "@codemirror/state";
import { MapMode } from "@codemirror/state";
import { Decoration, type DecorationSet } from "@codemirror/view";

/**
 * Where a place at a line's end stands after an edit: at the end of the line it is then on,
 * what was typed at it counted as before it. `null` where the text around it was deleted.
 */
export function heldAt(at: number, changes: ChangeDesc, doc: Text): number | null {
  const moved = changes.mapPos(at, -1, MapMode.TrackDel);
  return moved === null ? null : doc.lineAt(moved).to;
}

/** A set of things at lines' ends, each held to its line through an edit (`heldAt`). */
export function heldToLines(set: DecorationSet, changes: ChangeDesc, doc: Text): DecorationSet {
  if (changes.empty) return set;
  const held = [];
  for (const at = set.iter(); at.value !== null; at.next()) {
    const now = heldAt(at.from, changes, doc);
    if (now !== null) held.push(at.value.range(now));
  }
  return Decoration.set(held, true);
}
