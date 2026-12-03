// What stands on a line apart from its text: the run key and the note beside a statement are
// drawn at the right end of the line's row, though they belong to the end of the line's text.
// A place asked at the end of such a line (where a list opens under the cursor) is where the
// text ends, not where the key or the note is drawn: found at release 0.3.2, where the list
// of completions opened under the run key straight after a dot typed at a line's end.
import type { Rect } from "@codemirror/view";

/**
 * Where the text of the line that holds `apart` ends, as a place of no width: after its last
 * character, or where its text would begin on an empty line. `null` where the line cannot be
 * measured, which leaves the editor to its own answer.
 */
export function textEnd(apart: HTMLElement): Rect | null {
  const line = apart.closest<HTMLElement>(".cm-line");
  if (line === null) return null;
  // The line's own text: every text of it that is not inside something drawn apart.
  const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest('[contenteditable="false"]') === null &&
      (node.textContent ?? "") !== ""
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  });
  let last: Node | null = null;
  while (walk.nextNode()) last = walk.currentNode;
  if (last !== null) {
    const range = document.createRange();
    range.selectNodeContents(last);
    const rects = range.getClientRects();
    const end = rects[rects.length - 1];
    if (end !== undefined)
      return { left: end.right, right: end.right, top: end.top, bottom: end.bottom };
  }
  // An empty line: where its text would begin, on its one row.
  const box = line.getBoundingClientRect();
  const style = getComputedStyle(line);
  const left = box.left + (parseFloat(style.paddingLeft) || 0);
  const height = parseFloat(style.lineHeight) || box.height;
  return { left, right: left, top: box.top, bottom: box.top + height };
}
