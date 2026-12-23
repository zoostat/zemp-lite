// What is said of a line of the text, standing under the line (release 0.3, step 13): where
// Typst refuses a paper's source, or warns of it, its words stand at the line they are of, in
// the editor, and stay there until the text is set again. The words are given from outside
// (`showSaid`); the editor only places them.
//
// Where what is said is of a name that is not there (a citation's key or a label mistyped in
// a paper; release 0.4, step 21), the name is underlined on its line, and the nearest name
// there is stands in the words as a button: one press, or ⌘. with the cursor on the line,
// writes it in the name's place, as an edit like any other, which ⌘Z takes back.
import { StateEffect, StateField, type Extension, type Text } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  WidgetType,
  keymap,
  type Command,
  type DecorationSet,
} from "@codemirror/view";

/** A name that is not there, and the nearest name there is; `null` where none is near. */
export interface Mend {
  was: string;
  now: string | null;
  /**
   * `"setting"` for the name of a setting at the beginning of its line of a settings file
   * (release 0.4.1, step 12). Absent for a name the writing cites or refers to.
   */
  as?: "setting";
}

/** One thing said of a line, counted from 1. */
export interface SaidAt {
  line: number;
  severity: "error" | "warning";
  text: string;
  mend?: Mend;
}

/** What is said of the text now: it takes the place of what was said before. */
export const showSaid = StateEffect.define<readonly SaidAt[]>();

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Where a name stands in a line as Typst reads one: after `@` (`@card1999`), or between
 * `<` and `>` (`#cite(<card1999>)`), and no part of a longer name. Each as the place of the
 * name itself in the line, from 0.
 */
export function namedIn(
  line: string,
  name: string,
  as?: "setting",
): { from: number; to: number }[] {
  if (as === "setting") {
    // A setting's name: at the beginning of its line, after the dash of a list where it is
    // the first of an author's, and before its colon.
    const before = new RegExp(`^(\\s*(?:-\\s+)?)${escaped(name)}(?=\\s*:)`).exec(line)?.[1];
    return before === undefined ? [] : [{ from: before.length, to: before.length + name.length }];
  }
  const part = "[A-Za-z0-9_-]";
  const found: { from: number; to: number }[] = [];
  const shapes = [
    new RegExp(`@${escaped(name)}(?!${part})(?![.:]${part})`, "g"),
    new RegExp(`<${escaped(name)}>`, "g"),
  ];
  for (const shape of shapes) {
    for (const one of line.matchAll(shape)) {
      found.push({ from: one.index + 1, to: one.index + 1 + name.length });
    }
  }
  return found.sort((a, b) => a.from - b.from);
}

/** Write the nearest name in the place of the one that is not there, on the line at `at`. */
function mendAt(view: EditorView, at: number, mend: Mend): boolean {
  if (mend.now === null) return false;
  const now = mend.now;
  const line = view.state.doc.lineAt(Math.min(Math.max(at, 0), view.state.doc.length));
  const places = namedIn(line.text, mend.was, mend.as);
  const first = places[0];
  if (first === undefined) return false;
  view.dispatch({
    changes: places.map((place) => ({
      from: line.from + place.from,
      to: line.from + place.to,
      insert: now,
    })),
    selection: { anchor: line.from + first.from + now.length },
    userEvent: "input.mend",
    scrollIntoView: true,
  });
  view.focus();
  return true;
}

class SaidWidget extends WidgetType {
  constructor(
    readonly severity: SaidAt["severity"],
    readonly text: string,
    readonly mend: Mend | undefined,
  ) {
    super();
  }

  override eq(other: SaidWidget): boolean {
    return (
      other.severity === this.severity &&
      other.text === this.text &&
      other.mend?.was === this.mend?.was &&
      other.mend?.now === this.mend?.now &&
      other.mend?.as === this.mend?.as
    );
  }

  override toDOM(view: EditorView): HTMLElement {
    const box = document.createElement("div");
    box.className = `cm-zemp-said ${this.severity}`;
    box.dataset["testid"] = "said";
    box.setAttribute("role", "note");
    const kind = document.createElement("strong");
    kind.textContent = this.severity === "error" ? "error" : "warning";
    box.append(kind, ` ${this.text}`);
    const mend = this.mend;
    if (mend !== undefined && mend.now !== null) {
      const use = document.createElement("button");
      use.type = "button";
      use.className = "cm-zemp-use";
      // A form button, drawn by the sheet of the controls (release 0.4.1, step 2; #425).
      use.dataset["kind"] = "form";
      use.dataset["testid"] = "said-use";
      use.textContent = `Use ${mend.now}`;
      use.title = `Write ${mend.now} in the place of ${mend.was} on this line (${
        /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘." : "Ctrl ."
      } with the cursor on the line)`;
      // The words stand under their line: the place of the widget is the line's end.
      use.addEventListener("click", () => mendAt(view, view.posAtDOM(box), mend));
      box.append(" ", use);
    }
    return box;
  }

  // The words are read, and may be selected; a press on them is not the editor's.
  override ignoreEvent(): boolean {
    return true;
  }
}

/** The mark of a name that is not there, on its line. */
const unknown = Decoration.mark({ class: "cm-zemp-unknown" });

function placed(doc: Text, said: readonly SaidAt[]): DecorationSet {
  const ranges = said
    .filter((one) => Number.isInteger(one.line) && one.line >= 1)
    .map((one) => ({ ...one, at: doc.line(Math.min(one.line, doc.lines)) }))
    // In the order of their lines; of one line, in the order said.
    .sort((a, b) => a.at.to - b.at.to)
    .flatMap((one) => [
      ...(one.mend === undefined
        ? []
        : namedIn(one.at.text, one.mend.was, one.mend.as).map((place) =>
            unknown.range(one.at.from + place.from, one.at.from + place.to),
          )),
      Decoration.widget({
        widget: new SaidWidget(one.severity, one.text, one.mend),
        block: true,
        side: 1,
      }).range(one.at.to),
    ]);
  return Decoration.set(ranges, true);
}

const field = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(showSaid)) return placed(transaction.state.doc, effect.value);
    }
    // While the text is typed, what was said stays with its line.
    return transaction.docChanged ? value.map(transaction.changes) : value;
  },
  provide: (own) => EditorView.decorations.from(own),
});

/** ⌘.: the nearest name written in the place of the one that is not there, on the cursor's line. */
export const useNearest: Command = (view) => {
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  let mend: Mend | undefined;
  view.state.field(field).between(line.from, line.to, (_from, _to, value) => {
    const widget = value.spec.widget as unknown;
    if (widget instanceof SaidWidget && widget.mend !== undefined && widget.mend.now !== null) {
      mend = widget.mend;
      return false;
    }
    return undefined;
  });
  return mend === undefined ? false : mendAt(view, line.from, mend);
};

/**
 * The same at a line named (from 1), for a press outside the editor: the bar of a paper's
 * problems (release 0.4.1, step 14). Whether a name was written.
 */
export function useNearestAt(view: EditorView, number: number): boolean {
  if (!Number.isInteger(number) || number < 1 || number > view.state.doc.lines) return false;
  const line = view.state.doc.line(number);
  view.dispatch({ selection: { anchor: line.from } });
  return useNearest(view);
}

/** The words said of the text's lines, under their lines. */
export function saidAtLines(): Extension {
  return [field, keymap.of([{ key: "Mod-.", run: useNearest }])];
}
