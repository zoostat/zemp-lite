// Errors on the line (release 0.4, step 12; open decision #377, rules 1 to 3, 5, 6 and 8). A
// line with an error of the engine's check is tinted faint red across its width, with a red
// dot to the left of its number and a wavy underline under the place the engine names; in the
// notes column, where a statement's note stands, the link **Show error** takes the note's
// place. The link opens a block under the line with the engine's message and its help, and
// reads **Fold** while the block is open. Nothing opens by itself. While a red line is being
// edited its tint fades nearly to white and its dot, underline and link step aside; the
// script is checked again when typing pauses (the window does that), and the line turns red
// again only if it is still wrong. None of it is text of the script.
import { completionStatus } from "@codemirror/autocomplete";
import {
  RangeSet,
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
  type Range,
  type Transaction,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  GutterMarker,
  WidgetType,
  gutterLineClass,
  type DecorationSet,
  type Rect,
} from "@codemirror/view";
import { textEnd } from "./apart";
import { pieces, sentenceOf, type LineError } from "./errors";

/** What the editor is given to show the errors of a script. */
export interface ErrorLines {
  /** The text the check read: the errors are shown only on that text. */
  text: string;
  errors: readonly LineError[];
  /** Open the page of an error's code in Help, from its line. */
  onpage?: (code: string, line: number) => void;
}

/** Show these errors, in place of those shown; `null` shows none. */
export const showErrors = StateEffect.define<ErrorLines | null>();
/** Open or fold the block of the line that begins at this place. */
const toggle = StateEffect.define<number>();

/** An error with its place in the script as it now stands. */
interface Item {
  error: LineError;
  from: number;
  to: number;
}

/** A line with errors. */
interface Row {
  /** Where the line begins. */
  at: number;
  items: Item[];
  /** Its block is open under it. */
  open: boolean;
  /** It is being edited: faded, with no dot, underline or link, until it is checked again. */
  editing: boolean;
  /** Faded only while the list of names is open on it; red again when the list closes. */
  held: boolean;
}

interface Held {
  onpage: ((code: string, line: number) => void) | undefined;
  rows: Row[];
  drawn: DecorationSet;
  gutter: RangeSet<GutterMarker>;
}

class LinkWidget extends WidgetType {
  readonly #line: number;
  readonly #open: boolean;

  constructor(line: number, open: boolean) {
    super();
    this.#line = line;
    this.#open = open;
  }

  override eq(other: LinkWidget): boolean {
    return other.#line === this.#line && other.#open === this.#open;
  }

  /** A place asked at the line's end is where its text ends, not where this is drawn. */
  override coordsAt(dom: HTMLElement): Rect | null {
    return textEnd(dom);
  }

  override toDOM(view: EditorView): HTMLElement {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "cm-zemp-error-link";
    link.dataset["testid"] = "show-error";
    link.dataset["line"] = String(this.#line);
    link.textContent = this.#open ? "Fold" : "Show error";
    link.setAttribute("aria-expanded", String(this.#open));
    link.setAttribute(
      "aria-label",
      this.#open ? `Fold the error on line ${this.#line}` : `Show the error on line ${this.#line}`,
    );
    // A press is the link's alone: the cursor stays where it is.
    link.addEventListener("mousedown", (event) => event.preventDefault());
    link.addEventListener("click", () => {
      // The line the link stands on now, wherever the script has moved it.
      const at = view.state.doc.lineAt(view.posAtDOM(link)).from;
      view.dispatch({ effects: toggle.of(at) });
    });
    return link;
  }

  override ignoreEvent(): boolean {
    return true;
  }
}

/** The engine's sentence, its code set as code. */
function sentence(into: HTMLElement, text: string): void {
  for (const piece of pieces(text)) {
    if (!piece.code) {
      into.append(piece.text);
      continue;
    }
    const code = document.createElement("span");
    code.className = "cm-zemp-error-code";
    code.textContent = piece.text;
    into.append(code);
  }
}

class BlockWidget extends WidgetType {
  readonly #line: number;
  readonly #errors: LineError[];
  readonly #onpage: ((code: string, line: number) => void) | undefined;
  readonly #shows: string;

  constructor(
    line: number,
    errors: LineError[],
    onpage: ((code: string, line: number) => void) | undefined,
  ) {
    super();
    this.#line = line;
    this.#errors = errors;
    this.#onpage = onpage;
    this.#shows = JSON.stringify([line, errors, onpage !== undefined]);
  }

  override eq(other: BlockWidget): boolean {
    return other.#shows === this.#shows && other.#onpage === this.#onpage;
  }

  override toDOM(): HTMLElement {
    // The space under the block is the outer element's padding, not a margin, so that the
    // editor measures it and the line numbers stay in step with the lines.
    const dom = document.createElement("div");
    dom.className = "cm-zemp-error-under";
    const block = document.createElement("div");
    block.className = "cm-zemp-error-block";
    block.dataset["testid"] = "error-block";
    block.dataset["line"] = String(this.#line);
    block.setAttribute("role", "group");
    block.setAttribute("aria-label", `The error on line ${this.#line}`);
    for (const error of this.#errors) {
      const one = document.createElement("div");
      one.className = "cm-zemp-error-one";
      const first = document.createElement("p");
      first.dataset["testid"] = "error-message";
      const what = document.createElement("b");
      what.textContent = error.code === null ? "error" : `error[${error.code}]`;
      first.append(what, " ");
      sentence(first, sentenceOf(error));
      one.append(first);
      for (const advice of error.help) {
        const help = document.createElement("p");
        help.className = "cm-zemp-error-help";
        help.dataset["testid"] = "error-help";
        help.append("help: ");
        sentence(help, advice);
        one.append(help);
      }
      const code = error.code;
      const onpage = this.#onpage;
      if (code !== null && onpage !== undefined) {
        // A link, never a button (#377, rule 2): the error's page in Help.
        const links = document.createElement("p");
        links.className = "cm-zemp-error-links";
        const page = document.createElement("a");
        page.setAttribute("role", "link");
        page.tabIndex = 0;
        page.dataset["testid"] = "error-page";
        page.textContent = `Page of ${code}`;
        const go = () => onpage(code, this.#line);
        page.addEventListener("click", go);
        page.addEventListener("keydown", (event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          go();
        });
        links.append(page);
        one.append(links);
      }
      block.append(one);
    }
    dom.append(block);
    return dom;
  }

  // A press on the page's link, or a selection of the message, is the block's own.
  override ignoreEvent(): boolean {
    return true;
  }
}

class LineMark extends GutterMarker {
  readonly #editing: boolean;

  constructor(editing: boolean) {
    super();
    this.#editing = editing;
    this.elementClass = editing
      ? "cm-zemp-error-gutter cm-zemp-error-gutter-editing"
      : "cm-zemp-error-gutter";
  }

  override eq(other: LineMark): boolean {
    return other.#editing === this.#editing;
  }
}

const RED = new LineMark(false);
const FADED = new LineMark(true);
const UNDERLINE = Decoration.mark({ class: "cm-zemp-error-span" });

/** What is drawn for the rows, in the script as it stands. */
function draw(
  state: EditorState,
  held: Pick<Held, "rows" | "onpage">,
): Pick<Held, "drawn" | "gutter"> {
  const doc = state.doc;
  const drawn: Range<Decoration>[] = [];
  const gutter: Range<GutterMarker>[] = [];
  const lines = new Set<number>();
  for (const row of held.rows) {
    // Two rows can come to stand on one line, where lines were joined: the first is drawn.
    if (lines.has(row.at)) continue;
    lines.add(row.at);
    const line = doc.lineAt(row.at);
    const classes = ["cm-zemp-error-line"];
    if (row.editing) classes.push("cm-zemp-error-editing");
    drawn.push(Decoration.line({ class: classes.join(" ") }).range(line.from));
    gutter.push((row.editing ? FADED : RED).range(line.from));
    if (row.editing) continue;
    for (const item of row.items) {
      if (item.to > item.from) drawn.push(UNDERLINE.range(item.from, item.to));
    }
    drawn.push(
      Decoration.widget({ widget: new LinkWidget(line.number, row.open), side: 1 }).range(line.to),
    );
    if (row.open) {
      drawn.push(
        Decoration.widget({
          widget: new BlockWidget(
            line.number,
            row.items.map((item) => item.error),
            held.onpage,
          ),
          block: true,
          side: 1,
        }).range(line.to),
      );
    }
  }
  return { drawn: Decoration.set(drawn, true), gutter: RangeSet.of(gutter, true) };
}

/** The rows of the errors given, on the script as it stands; a block open before stays open. */
function rowsOf(state: EditorState, errors: readonly LineError[], was: readonly Row[]): Row[] {
  const doc = state.doc;
  const rows = new Map<number, Row>();
  for (const error of errors) {
    if (error.line > doc.lines) continue;
    const line = doc.line(error.line);
    const last = doc.line(Math.min(Math.max(error.endLine, error.line), doc.lines));
    const from = Math.min(line.from + error.from, line.to);
    const to = Math.max(from, Math.min(last.from + error.to, last.to));
    const row = rows.get(line.from) ?? {
      at: line.from,
      items: [],
      open: was.some((one) => one.at === line.from && one.open && !one.editing),
      editing: false,
      held: false,
    };
    row.items.push({ error, from, to });
    rows.set(line.from, row);
  }
  // The list of names is open: the line it is on stays quiet until the list closes (rule 5).
  if (completionStatus(state) !== null) {
    const row = rows.get(doc.lineAt(state.selection.main.head).from);
    if (row !== undefined) {
      row.editing = true;
      row.held = true;
      row.open = false;
    }
  }
  return [...rows.values()];
}

/** The rows after an edit: each follows its line, and a line that was changed is being edited. */
function moved(rows: readonly Row[], transaction: Transaction): Row[] {
  const before = transaction.startState.doc;
  const after = transaction.state.doc;
  return rows.map((row) => {
    const line = before.lineAt(Math.min(row.at, before.length));
    let touched = false;
    transaction.changes.iterChangedRanges((from, to) => {
      if (from <= line.to && to >= line.from) touched = true;
    });
    const at = after.lineAt(transaction.changes.mapPos(Math.min(row.at, before.length), 1)).from;
    const items = row.items.map((item) => {
      const from = transaction.changes.mapPos(item.from, 1);
      return { ...item, from, to: Math.max(from, transaction.changes.mapPos(item.to, -1)) };
    });
    return touched ? { at, items, open: false, editing: true, held: false } : { ...row, at, items };
  });
}

const field = StateField.define<Held>({
  create: () => ({ onpage: undefined, rows: [], drawn: Decoration.none, gutter: RangeSet.empty }),
  update(held, transaction) {
    let { rows, onpage } = held;
    let changed = false;
    if (transaction.docChanged && rows.length > 0) {
      rows = moved(rows, transaction);
      changed = true;
    }
    for (const effect of transaction.effects) {
      if (effect.is(showErrors)) {
        onpage = effect.value?.onpage;
        rows = effect.value === null ? [] : rowsOf(transaction.state, effect.value.errors, rows);
        changed = true;
      } else if (effect.is(toggle)) {
        rows = rows.map((row) =>
          row.at === effect.value && !row.editing ? { ...row, open: !row.open } : row,
        );
        changed = true;
      }
    }
    // The list of names has closed: a line that was only waiting for it is red again.
    if (rows.some((row) => row.held) && completionStatus(transaction.state) === null) {
      rows = rows.map((row) => (row.held ? { ...row, editing: false, held: false } : row));
      changed = true;
    }
    if (!changed) return held;
    return { onpage, rows, ...draw(transaction.state, { rows, onpage }) };
  },
  provide: (self) => [
    EditorView.decorations.from(self, (held) => held.drawn),
    gutterLineClass.from(self, (held) => held.gutter),
  ],
});

/**
 * Whether the line at a place has an error, red or faded: the run key is not shown there,
 * since its statement cannot run (#377, rule 6).
 */
export function errorOn(state: EditorState, pos: number): boolean {
  const held = state.field(field, false);
  if (held === undefined || held.rows.length === 0) return false;
  const at = state.doc.lineAt(pos).from;
  return held.rows.some((row) => row.at === at);
}

/** Whether a transaction may have changed which lines have errors. */
export function errorsTold(transaction: Transaction): boolean {
  return transaction.effects.some((effect) => effect.is(showErrors));
}

const FADE = "color-mix(in srgb, var(--error-line) 30%, var(--window))";
const EDGE = "color-mix(in srgb, var(--error) 22%, var(--error-line))";

const look = EditorView.theme({
  // The tint, across the line's width: the code's column, the notes' beside it (drawn before
  // the line's own words, so that the link stands on it), and the line's number.
  ".cm-line.cm-zemp-error-line": { backgroundColor: "var(--error-line)" },
  ".cm-line.cm-zemp-error-line::before": {
    backgroundColor: "var(--error-line)",
    bottom: "0",
    content: '""',
    left: "100%",
    pointerEvents: "none",
    position: "absolute",
    top: "0",
    width: "var(--zemp-margin, 0px)",
  },
  ".cm-gutterElement.cm-zemp-error-gutter": {
    backgroundColor: "var(--error-line)",
    position: "relative",
  },
  // The dot, to the left of the number, on the line's first row.
  ".cm-lineNumbers .cm-gutterElement.cm-zemp-error-gutter::before": {
    backgroundColor: "var(--error)",
    borderRadius: "50%",
    content: '""',
    height: "7px",
    left: "9px",
    position: "absolute",
    top: "calc(var(--code-size, 14px) * 0.8 - 3.5px)",
    width: "7px",
  },
  // A line being edited: nearly white, with no dot (rule 5).
  ".cm-line.cm-zemp-error-line.cm-zemp-error-editing": { backgroundColor: FADE },
  ".cm-line.cm-zemp-error-line.cm-zemp-error-editing::before": { backgroundColor: FADE },
  ".cm-gutterElement.cm-zemp-error-gutter.cm-zemp-error-gutter-editing": {
    backgroundColor: FADE,
  },
  ".cm-lineNumbers .cm-gutterElement.cm-zemp-error-gutter-editing::before": { display: "none" },
  ".cm-zemp-error-span": {
    textDecoration: "underline wavy var(--error)",
    textDecorationSkipInk: "none",
    textUnderlineOffset: "4px",
  },
  // The link takes the note's place; while the line is edited the place is empty.
  ".cm-zemp-error-line .cm-zemp-note, .cm-zemp-error-line .cm-zemp-note-with": {
    display: "none",
  },
  ".cm-zemp-error-link": {
    background: "none",
    border: "none",
    boxSizing: "border-box",
    color: "var(--error)",
    cursor: "pointer",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "calc(var(--code-size, 14px) - 1px)",
    fontWeight: "500",
    left: "100%",
    overflow: "hidden",
    padding: "0 10px 0 15px",
    position: "absolute",
    textAlign: "left",
    top: "0",
    whiteSpace: "nowrap",
    width: "var(--zemp-margin, 0px)",
  },
  ".cm-zemp-error-link:hover": { textDecoration: "underline", textUnderlineOffset: "2px" },
  ".cm-zemp-error-link:focus-visible": {
    boxShadow: "inset 0 0 0 2px var(--error)",
    outline: "none",
  },
  // With the notes' column closed, the link stands at the line's right end, where the run key
  // would be; a red line has no key, and leaves room for the link's words.
  "&.cm-zemp-nonotes .cm-line.cm-zemp-error-line": { paddingRight: "104px" },
  "&.cm-zemp-nonotes .cm-zemp-error-link": {
    left: "auto",
    padding: "0 6px",
    right: "0",
    width: "auto",
  },
  // The block under the line: words of the interface, not code, across both columns.
  ".cm-zemp-error-under": { padding: "0 0 2px" },
  ".cm-zemp-error-block": {
    backgroundColor: "var(--error-line)",
    borderBottom: `1px solid ${EDGE}`,
    borderTop: `1px solid ${EDGE}`,
    color: "var(--ink)",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "var(--code-size, 14px)",
    lineHeight: "1.5",
    marginRight: "calc(-1 * var(--zemp-margin, 0px))",
    padding: "8px 16px 9px",
    whiteSpace: "normal",
  },
  ".cm-zemp-error-block p": { margin: "0" },
  ".cm-zemp-error-one + .cm-zemp-error-one": { marginTop: "8px" },
  ".cm-zemp-error-block b": { color: "var(--error)", fontWeight: "700" },
  ".cm-zemp-error-code": {
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "0.9em",
  },
  ".cm-zemp-error-block .cm-zemp-error-help": { color: "var(--ink-2)", marginTop: "2px" },
  ".cm-zemp-error-block .cm-zemp-error-links": {
    display: "flex",
    fontSize: "0.96em",
    gap: "18px",
    marginTop: "5px",
  },
  ".cm-zemp-error-links a": {
    color: "var(--accent)",
    cursor: "pointer",
    textDecoration: "underline",
    textUnderlineOffset: "2px",
  },
  ".cm-zemp-error-links a:focus-visible": {
    borderRadius: "3px",
    boxShadow: "0 0 0 2px var(--accent)",
    outline: "none",
  },
});

/** The editor's part of the errors on the line. */
export function errorLines(): Extension {
  return [field, look];
}
