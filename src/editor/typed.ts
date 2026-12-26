// A hook for a character as it is typed (release 0.5, step 7; Zemp Desktop's point 3): the
// app around the editor is told of a `?` typed, with where it was typed, and may take it,
// so that `?xx` on an empty line and `?` inside a call are caught in the editor itself and
// not by watching its text from outside. Zemp Lite gives the editor no such hook of its own:
// the editor takes whatever it is given (`added`, in `Editor.svelte`), and this is one thing
// to give it.
import { EditorState, type Extension } from "@codemirror/state";

/** One character typed, as the hook is told it, before it is put into the text. */
export interface Typed {
  /** The character. */
  character: string;
  /** Where in the whole text it would stand, from 0. */
  at: number;
  /** The line it was typed in, from 1. */
  line: number;
  /** Where in that line, from 0. */
  column: number;
  /** The line as it stands without the character: what is before the cursor, and what is after. */
  before: string;
  after: string;
}

/**
 * What is done with the character: `true` where the hook has taken it, and it is not put
 * into the text. The hook is asked while the editor makes its change, so whatever it opens
 * or writes into the editor it does afterwards, never inside the call.
 */
export type TypedHook = (typed: Typed) => boolean;

/**
 * Tell `hook` of each `character` typed at a cursor with nothing chosen. What is pasted,
 * dropped, completed or written by the app is not typed, and is not told; nor is a character
 * typed at several cursors at once, or over a choice.
 */
export function typed(character: string, hook: TypedHook): Extension {
  return EditorState.transactionFilter.of((change) => {
    if (!change.docChanged || !change.isUserEvent("input.type")) return change;
    let changes = 0;
    let at = -1;
    let plain = false;
    change.changes.iterChanges((from, to, _from, _to, inserted) => {
      changes += 1;
      at = from;
      plain = from === to && inserted.toString() === character;
    });
    if (changes !== 1 || !plain) return change;
    const line = change.startState.doc.lineAt(at);
    const column = at - line.from;
    const taken = hook({
      character,
      at,
      line: line.number,
      column,
      before: line.text.slice(0, column),
      after: line.text.slice(column),
    });
    return taken ? [] : change;
  });
}
