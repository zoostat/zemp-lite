// The editor's part of the bar over a paper's source (release 0.4, step 22; open decision
// #303): what **Insert ▾** writes, put in at the cursor as an edit like any other (⌘Z takes it
// back) and shaded for a moment; **Find**, CodeMirror's own search with replace, in words of
// the app; and ⌘J, **Show in page** from the keyboard. From step 23, the marks under the
// misspelt words of the text (**Spelling**). From release 0.4.1, step 16b, a change worked
// out from the text and what is chosen in it (a piece of notation, an equation, its number),
// made as one edit and tried on the page as a piece of Insert's is.
import { isolateHistory } from "@codemirror/commands";
import { search, searchKeymap } from "@codemirror/search";
import { EditorState, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap, type DecorationSet } from "@codemirror/view";
import { written, type Piece } from "../paper/bar";
import { applied, type Change } from "../paper/math/write";

/** How long what Insert wrote stays shaded, in milliseconds. */
export const SHADED_FOR = 1600;

const shade = StateEffect.define<{ from: number; to: number } | null>();
const shaded = Decoration.mark({ class: "cm-zemp-written" });

const field = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(shade)) {
        const part = effect.value;
        return part === null || part.to <= part.from
          ? Decoration.none
          : Decoration.set([shaded.range(part.from, part.to)]);
      }
    }
    return transaction.docChanged ? value.map(transaction.changes) : value;
  },
  provide: (own) => EditorView.decorations.from(own),
});

/** A text as it would be with a piece written, and the part of it that is the piece. */
export interface TriedText {
  text: string;
  from: number;
  to: number;
}

/**
 * The text as it would be with a piece of Insert's written, for a change tried on the page
 * (release 0.4.1, step 16a; open decision #437, point 8): the very text `writePiece` would
 * make, and where the piece stands in it. It is read from the editor's state and nothing is
 * written: the text, the cursor and the undo are as they were.
 */
export function triedPiece(state: EditorState, one: Piece): TriedText {
  const { from, to } = state.selection.main;
  const text = state.doc.toString();
  const change = written(text, from, to, one);
  return {
    text: `${text.slice(0, change.from)}${change.insert}${text.slice(change.to)}`,
    from: change.written.from,
    to: change.written.to,
  };
}

/**
 * Write a piece Insert chose: at the cursor, or as a block of its own after the cursor's
 * paragraph (`written` says where). What it chooses afterwards is chosen, the editor has the
 * focus, and what was written is shaded for a moment.
 */
export function writePiece(view: EditorView, one: Piece): void {
  const { from, to } = view.state.selection.main;
  const change = written(view.state.doc.toString(), from, to, one);
  view.dispatch({
    changes: { from: change.from, to: change.to, insert: change.insert },
    selection: { anchor: change.anchor, head: change.head },
    effects: [shade.of(change.written), EditorView.scrollIntoView(change.anchor, { y: "center" })],
    userEvent: "input.insert",
    // A step of its own for ⌘Z, whatever is typed straight after it.
    annotations: isolateHistory.of("full"),
  });
  view.focus();
  unshadeLater(view);
}

/** What is shaded is shaded no more, once its moment has passed. */
function unshadeLater(view: EditorView): void {
  setTimeout(() => {
    // The editor may be gone, or what is shaded since replaced by a later piece.
    if (view.dom.isConnected) view.dispatch({ effects: shade.of(null) });
  }, SHADED_FOR);
}

/**
 * A change to the text, worked out from the text as it stands and from what is chosen in it:
 * `null` where there is nothing to change there.
 */
export type Makes = (text: string, from: number, to: number) => Change | null;

/** The change `makes` would make of the editor's text as it stands. Nothing is written. */
export function changeOf(state: EditorState, makes: Makes): Change | null {
  const { from, to } = state.selection.main;
  return makes(state.doc.toString(), from, to);
}

/**
 * The text as it would be with a change made, and where the change stands in it, for a change
 * tried on the page (release 0.4.1, step 16b): the very text `writeChange` would make.
 */
export function triedChange(state: EditorState, makes: Makes): TriedText | null {
  const change = changeOf(state, makes);
  if (change === null) return null;
  return {
    text: applied(state.doc.toString(), change),
    from: change.written.from,
    to: change.written.to,
  };
}

/**
 * Make a change: its edits as one, which ⌘Z takes back as one; what it chooses is chosen, the
 * editor has the focus, and what was written is shaded for a moment. The view moves only
 * where the cursor would otherwise be out of it.
 */
export function writeChange(view: EditorView, change: Change, how = "input.insert"): void {
  view.dispatch({
    changes: change.edits.map((edit) => ({ from: edit.from, to: edit.to, insert: edit.insert })),
    selection: { anchor: change.anchor, head: change.head },
    effects: [
      shade.of(change.written),
      EditorView.scrollIntoView(change.head, { y: "nearest", yMargin: 40 }),
    ],
    userEvent: how,
    // A step of its own for ⌘Z, whatever is typed straight after it.
    annotations: isolateHistory.of("full"),
  });
  view.focus();
  unshadeLater(view);
}

/** The words of the search panel, as the app says them. */
const PHRASES = {
  Find: "Find",
  Replace: "Replace",
  next: "Next",
  previous: "Previous",
  all: "All",
  "match case": "Match case",
  regexp: "Pattern",
  "by word": "Whole words",
  replace: "Replace",
  "replace all": "Replace all",
  close: "Close",
  "current match": "this one",
  "on line": "on line",
  "replaced $ matches": "replaced $",
  "replaced match on line $": "replaced on line $",
  "Go to line": "Go to line",
  go: "Go",
};

/**
 * The keys of the search the source is given: ⌘F, and Escape to close the panel. The library
 * brings more (⌘G, ⌘D, ⇧⌘L, ⌥⌘G); they are left out, so that the source answers only to the
 * keys Help lists. In the panel, Enter finds the next and ⇧Enter the one before.
 */
export const FIND_KEYS = ["Mod-f", "Escape"];

/**
 * Find in the source, with replace (⌘F, and the bar's **Find**): CodeMirror's search panel,
 * at the top of the editor, in the app's words.
 */
export function finding(): Extension {
  return [
    search({ top: true }),
    keymap.of(searchKeymap.filter((binding) => FIND_KEYS.includes(binding.key ?? ""))),
    EditorState.phrases.of(PHRASES),
  ];
}

/** ⌘J (Ctrl J elsewhere): show where the cursor's line is set on the page. */
export function showKey(onshow: (line: number, column: number) => void): Extension {
  return keymap.of([
    {
      key: "Mod-j",
      run: (view) => {
        const head = view.state.selection.main.head;
        const line = view.state.doc.lineAt(head);
        onshow(line.number, head - line.from + 1);
        return true;
      },
    },
  ]);
}

/** The shading of what Insert wrote. */
export function writtenShade(): Extension {
  return field;
}

/** A misspelt word of the text: from where to where in the source. */
export type Misspelt = readonly [number, number];

const misspell = StateEffect.define<readonly Misspelt[]>();
const underlined = Decoration.mark({ class: "cm-zemp-misspelt" });

/**
 * The misspelt words, as Spelling last found them (release 0.4, step 23; open decision #303,
 * point 5). Each moves with the text as it is typed; one that is typed in is no longer known
 * to be misspelt, and loses its mark until the text is read again.
 */
const misspelt = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    let marks = value;
    if (transaction.docChanged) {
      const changed: [number, number][] = [];
      transaction.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
        changed.push([fromB, toB]);
      });
      marks = marks.map(transaction.changes).update({
        filter: (from, to) => !changed.some(([start, end]) => start <= to && end >= from),
      });
    }
    for (const effect of transaction.effects) {
      if (effect.is(misspell)) {
        const length = transaction.state.doc.length;
        marks = Decoration.set(
          effect.value
            .filter(([from, to]) => from >= 0 && from < to && to <= length)
            .map(([from, to]) => underlined.range(from, to)),
          true,
        );
      }
    }
    return marks;
  },
});

/**
 * The marks as they are drawn: not the word the cursor stands at the end of, which is being
 * typed and is not yet a word to be judged.
 */
const drawn = EditorView.decorations.compute([misspelt, "selection"], (state) => {
  const marks = state.field(misspelt);
  const { main } = state.selection;
  return main.empty ? marks.update({ filter: (_from, to) => to !== main.head }) : marks;
});

/** The marks under misspelt words, set by `markMisspelt`. */
export function spellingMarks(): Extension {
  return [misspelt, drawn];
}

/** Mark the misspelt words of the text as it stands: each from where to where. */
export function markMisspelt(view: EditorView, words: readonly Misspelt[]): void {
  if (words.length === 0 && view.state.field(misspelt, false)?.size === 0) return;
  view.dispatch({ effects: misspell.of(words) });
}
