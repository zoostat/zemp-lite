// The editor's part of the bar over a paper's source (release 0.4, step 22; open decision
// #303): what **Insert ▾** writes, put in at the cursor as an edit like any other (⌘Z takes it
// back) and shaded for a moment; **Find**, CodeMirror's own search with replace, in words of
// the app; and ⌘J, **Show in page** from the keyboard.
import { search, searchKeymap } from "@codemirror/search";
import { EditorState, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap, type DecorationSet } from "@codemirror/view";
import { written, type Piece } from "../paper/bar";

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
  });
  view.focus();
  setTimeout(() => {
    // The editor may be gone, or what is shaded since replaced by a later piece.
    if (view.dom.isConnected) view.dispatch({ effects: shade.of(null) });
  }, SHADED_FOR);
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
