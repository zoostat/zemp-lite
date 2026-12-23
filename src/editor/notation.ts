// The list under the cursor as one types in an equation of a paper (release 0.4.1, step 16b;
// open decision #437, point 4 of the revamp): two letters, or a backslash and a letter, open
// a short list of what they may begin, each piece as Typst sets it beside its name, the Typst
// it writes and its LaTeX. ↑ and ↓ choose, Return or Tab writes the one chosen in place of
// the letters typed, Escape closes, and any other key goes on typing. Nothing is converted
// unseen: what will be written stands in the list before it is written.
//
// Which pieces answer what is typed, and in what order, is `find.ts`'s; what one writes, with
// a space where Typst needs one and the part to type over chosen, is `write.ts`'s.
import {
  acceptCompletion,
  autocompletion,
  completionStatus,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { Prec, type Extension } from "@codemirror/state";
import { EditorView, ViewPlugin, keymap, type ViewUpdate } from "@codemirror/view";
import { suggestedAt } from "../paper/math/find";
import { drawn } from "../paper/math/pictures";
import { pictures } from "../paper/math/pictures.svelte";
import { onOneLine, pictureOf, type Notation } from "../paper/math/pieces";
import { typedAt } from "../paper/math/write";
import { writeChange } from "./paper";

/** The piece each row of the list is of. */
const pieces = new WeakMap<Completion, Notation>();

/** The keys of the list, said at its foot. */
export const KEYS = "↑ ↓ choose · Return or Tab writes it · Esc closes";

/** The room a piece is drawn in, in a row of the list: pixels. */
const ROOM = { letters: 14, high: 21, wide: 60 };

/**
 * A piece as Typst sets it, for a row of the list: drawn in the colour of the row's words.
 * It is empty until the pictures of the notation have been fetched.
 */
function set(one: Notation): HTMLElement {
  const cell = document.createElement("span");
  cell.className = "cm-zemp-set";
  const wanted = pictureOf(one);
  const picture = pictures.of(wanted.apart, wanted.text);
  if (picture === null) return cell;
  const how = drawn(picture, pictures.size, ROOM);
  const shape = document.createElement("span");
  shape.className = "cm-zemp-shape";
  shape.setAttribute("aria-hidden", "true");
  shape.style.fontSize = `${how.letters}px`;
  shape.style.width = how.width;
  shape.style.height = how.height;
  shape.style.setProperty("--shape", how.shape);
  cell.append(shape);
  return cell;
}

/** A word of Typst or of LaTeX, for a row of the list. */
function word(text: string, name: string): HTMLElement {
  const code = document.createElement("code");
  code.className = name;
  code.textContent = text;
  return code;
}

/** What is offered where the cursor stands: asked again at each letter typed. */
function source(context: CompletionContext): CompletionResult | null {
  const state = context.state;
  if (!state.selection.main.empty) return null;
  const offered = suggestedAt(state.doc.toString(), context.pos);
  if (offered === null) return null;
  return {
    from: offered.from,
    options: offered.rows.map((one) => {
      const option: Completion = {
        label: one.name,
        apply: (view, _completion, from, to) =>
          writeChange(view, typedAt(view.state.doc.toString(), from, to, one), "input.complete"),
      };
      pieces.set(option, one);
      return option;
    }),
    // The pieces found and their order are decided here, not by the list.
    filter: false,
  };
}

/**
 * The foot of the list: its keys. It is drawn in the room the list leaves for it (its
 * padding), as the foot of a script's list is.
 */
const foot = ViewPlugin.fromClass(
  class {
    constructor(readonly view: EditorView) {}

    update(update: ViewUpdate) {
      if (completionStatus(update.state) === null) return;
      this.view.requestMeasure({
        key: this,
        read: () => this.view.dom.ownerDocument.querySelector(".cm-tooltip-autocomplete"),
        write: (list) => {
          if (list === null || list.querySelector(":scope > .cm-zemp-foot") !== null) return;
          const line = document.createElement("div");
          line.className = "cm-zemp-foot";
          line.dataset["testid"] = "notation-foot";
          const keys = document.createElement("span");
          keys.textContent = KEYS;
          line.append(keys);
          list.append(line);
        },
      });
    }
  },
);

/** The suggestions of notation, for the editor of a paper's writing. */
export function notationOf(): Extension {
  return [
    autocompletion({
      activateOnTyping: true,
      override: [source],
      icons: false,
      tooltipClass: () => "cm-zemp-notation",
      // A row: the piece as Typst sets it, its name, the Typst it writes, its LaTeX.
      addToOptions: [
        {
          render: (completion) => {
            const one = pieces.get(completion);
            return one === undefined ? null : set(one);
          },
          position: 20,
        },
        {
          render: (completion) => {
            const one = pieces.get(completion);
            return one === undefined ? null : word(onOneLine(one.writes), "cm-zemp-writes");
          },
          position: 60,
        },
        {
          render: (completion) => {
            const one = pieces.get(completion);
            return one === undefined ? null : word(one.latex, "cm-zemp-latex");
          },
          position: 70,
        },
      ],
    }),
    // Tab writes the row that is marked, as Return does; with no list open it indents.
    Prec.highest(keymap.of([{ key: "Tab", run: acceptCompletion }])),
    foot,
  ];
}
