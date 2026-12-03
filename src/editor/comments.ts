// A comment that wraps (release 0.3.2, step 12; open decision #232, P2). A long comment of the
// script wrapped back to the line's left edge, and could leave one word alone on its last
// row. Here a line that is a comment alone is continued under its own text, after its two
// strokes and their space; and its last two words are kept together, so that the last row
// never holds one word. Nothing of the script changes: these are how the line is drawn.
import { RangeSetBuilder, type Extension } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

/** A line that is a comment alone: its indent, its strokes and the space after them. */
const COMMENT = /^([ \t]*)\/\/( ?)/;

/**
 * How far in a comment's own text begins, in characters, a tab counted as `tab` of them: where
 * its wrapped rows are continued. `null` for a line that is not a comment alone.
 */
export function hangOf(line: string, tab = 4): number | null {
  const found = COMMENT.exec(line);
  if (found === null) return null;
  const indent = [...(found[1] as string)].reduce((sum, c) => sum + (c === "\t" ? tab : 1), 0);
  return indent + 2 + (found[2] as string).length;
}

/**
 * The stretch of a comment's line that holds its last two words, by where it begins and ends
 * in the line: kept on one row. `null` where the comment has fewer than three words, which
 * leaves nothing to carry a word down with.
 */
export function lastTwo(line: string): { from: number; to: number } | null {
  const found = COMMENT.exec(line);
  if (found === null) return null;
  const text = line.slice(found[0].length);
  const words = [...text.matchAll(/\S+/g)];
  if (words.length < 3) return null;
  const second = words[words.length - 2] as RegExpMatchArray;
  const last = words[words.length - 1] as RegExpMatchArray;
  return {
    from: found[0].length + (second.index as number),
    to: found[0].length + (last.index as number) + last[0].length,
  };
}

const kept = Decoration.mark({ class: "cm-zemp-kept" });

function drawn(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const tab = view.state.tabSize;
  for (const { from, to } of view.visibleRanges) {
    for (let at = from; at <= to;) {
      const line = view.state.doc.lineAt(at);
      const hang = hangOf(line.text, tab);
      if (hang !== null) {
        builder.add(
          line.from,
          line.from,
          Decoration.line({
            class: "cm-zemp-comment",
            attributes: { style: `--zemp-hang: ${hang}ch` },
          }),
        );
        const two = lastTwo(line.text);
        if (two !== null) builder.add(line.from + two.from, line.from + two.to, kept);
      }
      at = line.to + 1;
    }
  }
  return builder.finish();
}

const look = EditorView.baseTheme({
  // Continued under its own text: the rows after the first begin where the comment's words do.
  ".cm-line.cm-zemp-comment": {
    paddingLeft: "calc(16px + var(--zemp-hang, 0ch))",
    textIndent: "calc(-1 * var(--zemp-hang, 0ch))",
  },
  // (Nothing drawn inside the line is set back with its first row.)
  ".cm-line.cm-zemp-comment > *": { textIndent: "0" },
  // Its last two words stand on one row.
  ".cm-zemp-kept": { whiteSpace: "pre" },
});

/** Comments drawn so that a wrapped one is continued under its text, its last word never alone. */
export function wrappedComments(): Extension {
  return [
    ViewPlugin.fromClass(
      class {
        decorations: DecorationSet;
        constructor(view: EditorView) {
          this.decorations = drawn(view);
        }
        update(update: ViewUpdate) {
          if (update.docChanged || update.viewportChanged) this.decorations = drawn(update.view);
        }
      },
      { decorations: (plugin) => plugin.decorations },
    ),
    look,
  ];
}
