// Text typed over a selection of several lines (found on 14 December 2026, in a test of the
// indenting that failed now and then in WebKit on a slow machine and never on a quick one).
//
// The editor's library lets the browser put typed text into the page, and then reads the page
// to learn what was typed. Where the text replaces a selection that crosses the end of a line,
// and the selection's last line carries something that is no text of the script (a note, the
// link to an error, the key that runs a statement), the browsers move what is left of that
// line about; the library then takes the text the browser announced in place of its reading,
// but only if it reads within 50 milliseconds of the announcement. Reading later, on a slow or
// a busy machine, it took from WebKit's page one empty line too many: all selected and one
// letter typed, the script was the letter and an empty line under it.
//
// So here the editor does not wait to read the page: text typed over a selection of several
// lines is put into the script from the browser's announcement itself, at once, and the
// browser is told to leave the page as it is. The text goes the way all typed text goes:
// first to whatever handles typed text (a bracket typed over a selection wraps it), then into
// the script as one step of typing, which one undo takes back.
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

/** The editor's part: text typed over a selection of several lines, whenever the page is read. */
export function typedOverLines(): Extension {
  return EditorView.domEventHandlers({
    beforeinput(event, view) {
      if (event.inputType !== "insertText" || !event.cancelable) return false;
      const text = event.data;
      if (text === null || text === "") return false;
      // Text being composed (an input method, a dead key) is the browser's until it is done.
      if (event.isComposing || view.composing || view.compositionStarted) return false;
      if (view.state.readOnly) return false;
      const { selection, doc } = view.state;
      if (selection.ranges.length !== 1) return false;
      const { from, to } = selection.main;
      // Within one line the page is read rightly, however late: that is left as it is.
      if (doc.lineAt(from).to >= to) return false;
      const typed = () =>
        view.state.update(view.state.replaceSelection(view.state.toText(text)), {
          userEvent: "input.type",
          scrollIntoView: true,
        });
      const taken = view.state
        .facet(EditorView.inputHandler)
        .some((handler) => handler(view, from, to, text, typed));
      if (!taken) view.dispatch(typed());
      // Handled: the library tells the browser to put nothing into the page itself.
      return true;
    },
  });
}
