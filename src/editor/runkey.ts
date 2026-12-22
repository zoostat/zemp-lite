// The run key (release 0.3.2, step 4; open decision #255): on the line the cursor is on, and
// on no other, at the right end of the code's column just before the notes, the key itself,
// ⌘↵ (Ctrl+↵ on Windows and Linux), in the accent, in a small outlined box. It stands in the
// same place on every line, whatever the line's length; a blank line or a comment shows none.
// Resting on it says **Run this statement**, its key, and what it runs; a click does exactly
// what ⌘↵ does there. While a statement runs, the key gives way to the running sign of its note.
import type { Rect } from "@codemirror/view";
import { textEnd } from "./apart";
import { StateEffect, StateField, type EditorState, type Extension } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";
import { errorOn, errorsTold } from "./errorlines";
import { runs, statementAt, type Lines } from "./statement-at";

/** What the editor needs to offer the key. */
export interface RunKey {
  /** The statements of the script as the engine reads it, or `null` until it has read it. */
  statements: readonly Lines[] | null;
  /** Whether something is running: there is no key meanwhile. */
  running: boolean;
  /** Whether the keyboard is a Mac's, whose key is ⌘. */
  mac: boolean;
  /** The lines of the statements the one beginning on `line` reads, which run first. */
  needs: (line: number) => Promise<number[] | null>;
  /** Run the statement the line is in, as ⌘↵ does. */
  onrun: (line: number) => void;
  /**
   * Whether the reader has chosen not to see the key (release 0.4, step 15; open decision #300,
   * point 3): nothing is drawn, and every line keeps its room, so that nothing else moves.
   */
  hidden?: boolean;
}

/** Offer the key; `null` offers none (a paper, a file shown to be read). */
export const showRunKey = StateEffect.define<RunKey | null>();

/** The key as it is written on the page. */
export const keyOf = (mac: boolean) => (mac ? "⌘↵" : "Ctrl+↵");

let tips = 0;

/** The key as it is drawn, with what lets it be kept when the engine reads the script afresh. */
interface Drawn extends HTMLElement {
  zempKey?: {
    at: number;
    key: RunKey;
    /** The statement it stands on is now this one: what it says is said afresh. */
    stands: (statement: Lines) => void;
    /** Take away what the key says, where it is on the page. */
    hide: () => void;
  };
}

class KeyWidget extends WidgetType {
  readonly #statement: Lines;
  readonly #at: number;
  readonly #key: RunKey;

  constructor(statement: Lines, at: number, key: RunKey) {
    super();
    this.#statement = statement;
    this.#at = at;
    this.#key = key;
  }

  /** Whether the key is on the same line, asking and running by the same means. */
  #same(at: number, key: RunKey): boolean {
    return (
      at === this.#at &&
      key.mac === this.#key.mac &&
      key.needs === this.#key.needs &&
      key.onrun === this.#key.onrun
    );
  }

  override eq(other: KeyWidget): boolean {
    return (
      other.#statement.line === this.#statement.line &&
      other.#statement.end === this.#statement.end &&
      this.#same(other.#at, other.#key)
    );
  }

  /** A place asked at the line's end is where its text ends, not where this is drawn. */
  override coordsAt(dom: HTMLElement): Rect | null {
    return textEnd(dom);
  }

  override toDOM(): HTMLElement {
    const config = this.#key;
    const line = this.#at;
    const key = keyOf(config.mac);
    const both: Drawn = document.createElement("span");
    both.className = "cm-zemp-runkey";
    const button = document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.dataset["testid"] = "run-key";
    // A toolbar sign to the sheet of the controls (release 0.4.1, step 2; #425).
    button.dataset["kind"] = "tool";
    button.dataset["sign"] = "";
    // It stands in the gutter beside a line of the script, and is as high as that line.
    button.dataset["fit"] = "";
    button.dataset["line"] = String(line);
    button.setAttribute("aria-label", `Run this statement, ${key}`);
    // The key is drawn from an attribute, and what it says is put on the page only while the
    // pointer rests on it: so the line holds no word that is not the script's own, for a
    // reader of the script and for anything that copies it.
    const drawn = document.createElement("kbd");
    drawn.dataset["key"] = key;
    drawn.setAttribute("aria-hidden", "true");
    button.append(drawn);
    let statement = this.#statement;
    let tip: HTMLElement | null = null;
    let what: HTMLElement | null = null;
    /** The lines it reads: not yet asked, asked and not yet said, or said. */
    let first: number[] | null | undefined;
    const say = () => {
      if (what !== null) what.textContent = runs(statement, first ?? null);
    };
    // The statements it reads are asked of the engine, and named when it answers.
    const ask = () => {
      const of = statement;
      first = null;
      void config.needs(of.line).then((lines) => {
        if (statement !== of) return;
        first = lines;
        say();
      });
    };
    const hide = () => {
      tip?.remove();
      tip = null;
      what = null;
      button.removeAttribute("aria-describedby");
    };
    const show = () => {
      if (tip !== null) return;
      tips += 1;
      const box = document.createElement("span");
      box.id = `zemp-run-key-${tips}`;
      box.className = "zemp-runkey-tip";
      box.setAttribute("role", "tooltip");
      box.dataset["testid"] = "run-key-tip";
      const head = document.createElement("span");
      head.className = "head";
      const name = document.createElement("b");
      name.textContent = "Run this statement";
      head.append(name, ` · ${key}`);
      what = document.createElement("span");
      what.className = "what";
      box.append(head, what);
      say();
      // Under the key, its right edge on the key's, and inside the window.
      const at = button.getBoundingClientRect();
      box.style.top = `${Math.round(at.bottom + 6)}px`;
      box.style.right = `${Math.max(8, Math.round(window.innerWidth - at.right))}px`;
      document.body.append(box);
      button.setAttribute("aria-describedby", box.id);
      tip = box;
      if (first === undefined) ask();
    };
    button.addEventListener("pointerenter", show);
    button.addEventListener("pointerleave", hide);
    button.addEventListener("focus", show);
    button.addEventListener("blur", hide);
    // A press is the key's alone: the cursor stays where it is, and the statement runs.
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => {
      hide();
      config.onrun(line);
    });
    both.append(button);
    both.zempKey = {
      at: line,
      key: config,
      // The engine has read the script afresh and the line is of another statement, or of
      // more lines: the key stays as drawn, and what it is saying is said again.
      stands: (now) => {
        statement = now;
        first = undefined;
        say();
        if (tip !== null) ask();
      },
      hide,
    };
    return both;
  }

  /** The key on the same line is kept as it is drawn; only the statement it names changes. */
  override updateDOM(dom: Drawn): boolean {
    const was = dom.zempKey;
    if (was === undefined || !this.#same(was.at, was.key)) return false;
    was.stands(this.#statement);
    return true;
  }

  override destroy(dom: Drawn): void {
    dom.zempKey?.hide();
  }

  override ignoreEvent(): boolean {
    return true;
  }
}

interface Shown {
  key: RunKey | null;
  drawn: DecorationSet;
}

function drawn(state: EditorState, key: RunKey | null): DecorationSet {
  if (key === null || key.running || key.hidden === true) return Decoration.none;
  const line = state.doc.lineAt(state.selection.main.head);
  // A line with an error has no key: its statement cannot run (open decision #377, rule 6).
  if (errorOn(state, line.from)) return Decoration.none;
  const statement = statementAt(key.statements, state.doc.toString().split("\n"), line.number);
  if (statement === null) return Decoration.none;
  return Decoration.set([
    Decoration.widget({ widget: new KeyWidget(statement, line.number, key), side: 1 }).range(
      line.to,
    ),
  ]);
}

const field = StateField.define<Shown>({
  create: () => ({ key: null, drawn: Decoration.none }),
  update(shown, transaction) {
    let key = shown.key;
    let told = false;
    for (const effect of transaction.effects) {
      if (!effect.is(showRunKey)) continue;
      key = effect.value;
      told = true;
    }
    if (
      !told &&
      !transaction.docChanged &&
      transaction.selection === undefined &&
      !errorsTold(transaction)
    ) {
      return shown;
    }
    return { key, drawn: drawn(transaction.state, key) };
  },
  provide: (self) => [
    EditorView.decorations.from(self, (shown) => shown.drawn),
    // Every line leaves room for the key at its right end, so that the key is in the same
    // place on every line and never over a line's last words.
    EditorView.editorAttributes.from(self, (shown) => ({
      class: shown.key === null ? "" : "cm-zemp-keyed",
    })),
  ],
});

const look = EditorView.theme({
  "&.cm-zemp-keyed .cm-line": { paddingRight: "62px" },
  ".cm-zemp-runkey": {
    position: "absolute",
    right: "6px",
    top: "0",
    height: "1.6em",
    display: "flex",
    alignItems: "center",
  },
  // The key is quiet until the pointer is on it, and as wide as its signs and no higher than
  // its line; the sheet of the controls draws the rest.
  ".cm-zemp-runkey button": {
    color: "var(--ink-3)",
    height: "auto",
    padding: "2px 6px",
    width: "auto",
  },
  ".cm-zemp-runkey kbd": {
    font: "inherit",
    fontFamily: '"Atkinson Hyperlegible Next", sans-serif',
    fontSize: "calc(12.5px * var(--ui-scale, 1))",
    fontWeight: "600",
    whiteSpace: "nowrap",
  },
  ".cm-zemp-runkey button:hover": { color: "var(--ink)" },
  ".cm-zemp-runkey kbd::before": { content: "attr(data-key)" },
});

/** The editor's part of the run key. */
export function runKey(): Extension {
  return [field, look];
}
