// Errors on the line (release 0.4, step 12; open decision #377, rules 1 to 3, 5, 6 and 8). A
// line with an error of the engine's check is tinted faint red across its width, with a red
// dot to the left of its number and a wavy underline under the place the engine names; in the
// notes column, where a statement's note stands, the link **Show error** takes the note's
// place. The link opens a block under the line with the engine's message and its help, and
// reads **Fold** while the block is open. Nothing opens by itself. While a red line is being
// edited its tint fades nearly to white and its dot, underline and link step aside; the
// script is checked again when typing pauses (the window does that), and the line turns red
// again only if it is still wrong. None of it is text of the script.
//
// From step 13 (rules 4 and 7; the owner's answer of 13 December 2026), what a run says of a
// line is shown the same way: the error that stopped it, red, and a warning, amber with **Show
// warning**. The check's lines and the run's are kept apart, since each is told anew on its
// own; a line edited since the run is the run's no longer once the typing pauses.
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
import { FIX_WORDS, fixed, pieces, sentenceOf, type LineError } from "./errors";

/** What the editor is given to show the errors and warnings of a script. */
export interface ErrorLines {
  /** The text they were found in: they are shown only on that text. */
  text: string;
  errors: readonly LineError[];
  /** Open the page of a code in Help, from its line. */
  onpage?: (code: string, line: number) => void;
  /** Which run or check they are of, where it matters that a new one is told apart. */
  basis?: string;
}

/** Show these errors and warnings of the check, in place of those shown; `null` shows none. */
export const showErrors = StateEffect.define<ErrorLines | null>();
/**
 * Show these of a run (release 0.4, step 13): the error that stopped it and the warnings its
 * statements gave, in place of the last run's; `null` shows none.
 */
export const showRan = StateEffect.define<ErrorLines | null>();
/**
 * Open the block of the line that begins at this place, as F8 does (#377, rule 7): the block
 * F8 opened before is folded, and any the reader opened stay open.
 */
export const openLine = StateEffect.define<number>();
/** Open or fold the block of the line that begins at this place. */
const toggle = StateEffect.define<number>();

/** An error or a warning with its place in the script as it now stands. */
interface Item {
  error: LineError;
  from: number;
  to: number;
}

/** A line with errors or warnings, of the check or of a run. */
interface Row {
  /** Where the line begins. */
  at: number;
  items: Item[];
  /** It is being edited: faded, with no dot, underline or link, until it is checked again. */
  editing: boolean;
  /** Faded only while the list of names is open on it; red again when the list closes. */
  held: boolean;
}

interface Held {
  onpage: ((code: string, line: number) => void) | undefined;
  /** The check's rows, and the last run's. */
  check: Row[];
  run: Row[];
  /** The lines whose blocks are open, by where they begin; and the one F8 opened. */
  open: number[];
  keyed: number | null;
  drawn: DecorationSet;
  gutter: RangeSet<GutterMarker>;
}

/** A line as it is drawn: what is said of it, of both sources, and how. */
interface Shown {
  at: number;
  items: Item[];
  kind: "error" | "warning";
  editing: boolean;
}

type Kind = Shown["kind"];
const WORD: Record<Kind, string> = { error: "error", warning: "warning" };

class LinkWidget extends WidgetType {
  readonly #line: number;
  readonly #open: boolean;
  readonly #kind: Kind;

  constructor(line: number, open: boolean, kind: Kind) {
    super();
    this.#line = line;
    this.#open = open;
    this.#kind = kind;
  }

  override eq(other: LinkWidget): boolean {
    return other.#line === this.#line && other.#open === this.#open && other.#kind === this.#kind;
  }

  /** A place asked at the line's end is where its text ends, not where this is drawn. */
  override coordsAt(dom: HTMLElement): Rect | null {
    return textEnd(dom);
  }

  override toDOM(view: EditorView): HTMLElement {
    const word = WORD[this.#kind];
    const link = document.createElement("button");
    link.type = "button";
    link.className = `cm-zemp-error-link cm-zemp-${word}-link`;
    // It stands in the notes' column where the line's note would, and like a note it is a row
    // of that column to the sheet of the controls (release 0.4.1, step 2; #425).
    link.dataset["kind"] = "row";
    link.dataset["testid"] = `show-${word}`;
    link.dataset["line"] = String(this.#line);
    link.textContent = this.#open ? "Fold" : `Show ${word}`;
    link.setAttribute("aria-expanded", String(this.#open));
    link.setAttribute(
      "aria-label",
      this.#open
        ? `Fold the ${word} on line ${this.#line}`
        : `Show the ${word} on line ${this.#line}`,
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
  readonly #kind: Kind;
  readonly #onpage: ((code: string, line: number) => void) | undefined;
  readonly #shows: string;

  constructor(
    line: number,
    errors: LineError[],
    kind: Kind,
    onpage: ((code: string, line: number) => void) | undefined,
  ) {
    super();
    this.#line = line;
    this.#errors = errors;
    this.#kind = kind;
    this.#onpage = onpage;
    this.#shows = JSON.stringify([line, errors, kind, onpage !== undefined]);
  }

  override eq(other: BlockWidget): boolean {
    return other.#shows === this.#shows && other.#onpage === this.#onpage;
  }

  override toDOM(view: EditorView): HTMLElement {
    // The space under the block is the outer element's padding, not a margin, so that the
    // editor measures it and the line numbers stay in step with the lines.
    const dom = document.createElement("div");
    dom.className = "cm-zemp-error-under";
    const word = WORD[this.#kind];
    const block = document.createElement("div");
    block.className = `cm-zemp-error-block cm-zemp-${word}-block`;
    block.dataset["testid"] = `${word}-block`;
    block.dataset["line"] = String(this.#line);
    block.setAttribute("role", "group");
    block.setAttribute(
      "aria-label",
      `The ${this.#errors.length === 1 ? word : `${word}s`} on line ${this.#line}`,
    );
    for (const error of this.#errors) {
      const one = document.createElement("div");
      one.className = `cm-zemp-error-one cm-zemp-${error.kind}-one`;
      const first = document.createElement("p");
      first.dataset["testid"] = "error-message";
      const what = document.createElement("b");
      what.textContent = error.code === null ? error.kind : `${error.kind}[${error.code}]`;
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
      const fix = error.fix;
      const links = document.createElement("p");
      links.className = "cm-zemp-error-links";
      if (fix !== undefined && !view.state.readOnly) {
        // The engine's one sure replacement (#377, rule 2 and the fix link; release 0.5, step
        // 13): a link, never a button, that writes it over the name it replaces, as typing
        // would, so that undo takes it back. Nothing is written where the name is gone.
        const change = document.createElement("a");
        change.setAttribute("role", "link");
        change.dataset["kind"] = "link";
        change.tabIndex = 0;
        change.dataset["testid"] = "error-fix";
        const what = document.createElement("code");
        what.textContent = fix.replacement;
        change.append(`${FIX_WORDS} `, what);
        const go = () => {
          const done = fixed(view.state.doc.toString(), fix);
          if (done === null) return;
          view.dispatch({
            changes: { from: done.from, to: done.to, insert: fix.replacement },
            selection: { anchor: done.from + fix.replacement.length },
            userEvent: "input.fix",
          });
          view.focus();
        };
        change.addEventListener("click", go);
        change.addEventListener("keydown", (event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          go();
        });
        links.append(change);
        one.append(links);
      }
      if (code !== null && onpage !== undefined) {
        // A link, never a button (#377, rule 2): the code's page in Help.
        const page = document.createElement("a");
        page.setAttribute("role", "link");
        page.dataset["kind"] = "link";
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
  readonly #name: string;

  constructor(kind: Kind, editing: boolean) {
    super();
    const word = WORD[kind];
    this.#name = editing
      ? `cm-zemp-${word}-gutter cm-zemp-${word}-gutter-editing`
      : `cm-zemp-${word}-gutter`;
    this.elementClass = this.#name;
  }

  override eq(other: LineMark): boolean {
    return other.#name === this.#name;
  }
}

const MARKS = {
  error: [new LineMark("error", false), new LineMark("error", true)],
  warning: [new LineMark("warning", false), new LineMark("warning", true)],
} as const;
const UNDERLINE = {
  error: Decoration.mark({ class: "cm-zemp-error-span" }),
  warning: Decoration.mark({ class: "cm-zemp-warning-span" }),
} as const;

/**
 * The lines as they are drawn: the check's rows and the run's, one line each. A line is red
 * where anything said of it is an error, amber where all of it is warnings; it is faded where
 * all that is said of it is being edited, and otherwise shows what is not.
 */
function shownOf(held: Pick<Held, "check" | "run">): Shown[] {
  const lines = new Map<number, Row[]>();
  for (const row of [...held.check, ...held.run]) {
    lines.set(row.at, [...(lines.get(row.at) ?? []), row]);
  }
  return [...lines.entries()]
    .sort(([a], [b]) => a - b)
    .map(([at, rows]) => {
      const fresh = rows.filter((row) => !row.editing);
      const items: Item[] = [];
      for (const item of (fresh.length > 0 ? fresh : rows).flatMap((row) => row.items)) {
        const same = items.some(
          (one) =>
            one.error.code === item.error.code &&
            one.error.message === item.error.message &&
            one.from === item.from &&
            one.to === item.to,
        );
        if (!same) items.push(item);
      }
      const kind: Kind = items.some((item) => item.error.kind === "error") ? "error" : "warning";
      return { at, items, kind, editing: fresh.length === 0 };
    });
}

/** What is drawn for the lines, in the script as it stands. */
function draw(
  state: EditorState,
  held: Pick<Held, "check" | "run" | "open" | "onpage">,
): Pick<Held, "drawn" | "gutter"> {
  const doc = state.doc;
  const drawn: Range<Decoration>[] = [];
  const gutter: Range<GutterMarker>[] = [];
  for (const shown of shownOf(held)) {
    const line = doc.lineAt(shown.at);
    const word = WORD[shown.kind];
    const classes = [`cm-zemp-problem-line`, `cm-zemp-${word}-line`];
    if (shown.editing) classes.push(`cm-zemp-${word}-editing`);
    drawn.push(Decoration.line({ class: classes.join(" ") }).range(line.from));
    gutter.push(MARKS[shown.kind][shown.editing ? 1 : 0].range(line.from));
    if (shown.editing) continue;
    for (const item of shown.items) {
      if (item.to > item.from) drawn.push(UNDERLINE[item.error.kind].range(item.from, item.to));
    }
    const open = held.open.includes(line.from);
    drawn.push(
      Decoration.widget({
        widget: new LinkWidget(line.number, open, shown.kind),
        side: 1,
      }).range(line.to),
    );
    if (open) {
      drawn.push(
        Decoration.widget({
          widget: new BlockWidget(
            line.number,
            // The errors first, then the warnings, each in the order of their places.
            [
              ...shown.items.filter((item) => item.error.kind === "error"),
              ...shown.items.filter((item) => item.error.kind !== "error"),
            ].map((item) => item.error),
            shown.kind,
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

/** The rows of the errors and warnings given, on the script as it stands. */
function rowsOf(state: EditorState, errors: readonly LineError[]): Row[] {
  const doc = state.doc;
  const rows = new Map<number, Row>();
  for (const error of errors) {
    if (error.line > doc.lines) continue;
    const line = doc.line(error.line);
    const last = doc.line(Math.min(Math.max(error.endLine, error.line), doc.lines));
    const from = Math.min(line.from + error.from, line.to);
    const to = Math.max(from, Math.min(last.from + error.to, last.to));
    const row = rows.get(line.from) ?? { at: line.from, items: [], editing: false, held: false };
    row.items.push({ error, from, to });
    rows.set(line.from, row);
  }
  return [...rows.values()];
}

/** The lines a transaction changed, by where they began before it. */
function touchedBy(transaction: Transaction, starts: Iterable<number>): Set<number> {
  const before = transaction.startState.doc;
  const touched = new Set<number>();
  for (const start of starts) {
    const line = before.lineAt(Math.min(start, before.length));
    transaction.changes.iterChangedRanges((from, to) => {
      if (from <= line.to && to >= line.from) touched.add(start);
    });
  }
  return touched;
}

/** Where a line that began at `start` begins after the transaction. */
const lineAfter = (transaction: Transaction, start: number): number =>
  transaction.state.doc.lineAt(
    transaction.changes.mapPos(Math.min(start, transaction.startState.doc.length), 1),
  ).from;

/** The rows after an edit: each follows its line, and a line that was changed is being edited. */
function moved(rows: readonly Row[], transaction: Transaction, touched: Set<number>): Row[] {
  return rows.map((row) => {
    const at = lineAfter(transaction, row.at);
    const items = row.items.map((item) => {
      const from = transaction.changes.mapPos(item.from, 1);
      return { ...item, from, to: Math.max(from, transaction.changes.mapPos(item.to, -1)) };
    });
    return touched.has(row.at) ? { at, items, editing: true, held: false } : { ...row, at, items };
  });
}

const field = StateField.define<Held>({
  create: () => ({
    onpage: undefined,
    check: [],
    run: [],
    open: [],
    keyed: null,
    drawn: Decoration.none,
    gutter: RangeSet.empty,
  }),
  update(held, transaction) {
    let { check, run, open, keyed, onpage } = held;
    let changed = false;
    if (transaction.docChanged && (check.length > 0 || run.length > 0 || open.length > 0)) {
      const touched = touchedBy(transaction, [
        ...check.map((row) => row.at),
        ...run.map((row) => row.at),
        ...open,
      ]);
      check = moved(check, transaction, touched);
      run = moved(run, transaction, touched);
      // A block closes when its line is typed in, and stays folded when it turns red again.
      open = open.filter((at) => !touched.has(at)).map((at) => lineAfter(transaction, at));
      keyed = keyed === null || touched.has(keyed) ? null : lineAfter(transaction, keyed);
      changed = true;
    }
    for (const effect of transaction.effects) {
      if (effect.is(showErrors)) {
        onpage = effect.value?.onpage ?? onpage;
        check = effect.value === null ? [] : rowsOf(transaction.state, effect.value.errors);
        // The typing has paused: a run's line that was edited is the run's no longer, since
        // only a run can say whether it is still wrong.
        run = run.filter((row) => !row.editing);
        // The list of names is open: the line it is on stays quiet until it closes (rule 5).
        if (completionStatus(transaction.state) !== null) {
          const at = transaction.state.doc.lineAt(transaction.state.selection.main.head).from;
          check = check.map((row) => (row.at === at ? { ...row, editing: true, held: true } : row));
        }
        changed = true;
      } else if (effect.is(showRan)) {
        onpage = effect.value?.onpage ?? onpage;
        run = effect.value === null ? [] : rowsOf(transaction.state, effect.value.errors);
        changed = true;
      } else if (effect.is(toggle)) {
        open = open.includes(effect.value)
          ? open.filter((at) => at !== effect.value)
          : [...open, effect.value];
        changed = true;
      } else if (effect.is(openLine)) {
        open = [...open.filter((at) => at !== effect.value && at !== keyed), effect.value];
        keyed = effect.value;
        changed = true;
      }
    }
    // The list of names has closed: a line that was only waiting for it is red again.
    if (check.some((row) => row.held) && completionStatus(transaction.state) === null) {
      check = check.map((row) => (row.held ? { ...row, editing: false, held: false } : row));
      changed = true;
    }
    if (!changed) return held;
    // A block is open only on a line that has something to show, and is not being edited.
    const live = new Set(
      shownOf({ check, run })
        .filter((one) => !one.editing)
        .map((one) => one.at),
    );
    open = open.filter((at) => live.has(at));
    if (keyed !== null && !live.has(keyed)) keyed = null;
    return {
      onpage,
      check,
      run,
      open,
      keyed,
      ...draw(transaction.state, { check, run, open, onpage }),
    };
  },
  provide: (self) => [
    EditorView.decorations.from(self, (held) => held.drawn),
    gutterLineClass.from(self, (held) => held.gutter),
  ],
});

/**
 * Whether the line at a place has an error, red or faded: the run key is not shown there,
 * since its statement cannot run (#377, rule 6). A line with warnings alone keeps its key.
 */
export function errorOn(state: EditorState, pos: number): boolean {
  const held = state.field(field, false);
  if (held === undefined || (held.check.length === 0 && held.run.length === 0)) return false;
  const at = state.doc.lineAt(pos).from;
  return [...held.check, ...held.run].some(
    (row) => row.at === at && row.items.some((item) => item.error.kind === "error"),
  );
}

/** Whether a transaction may have changed which lines have errors. */
export function errorsTold(transaction: Transaction): boolean {
  return transaction.effects.some((effect) => effect.is(showErrors) || effect.is(showRan));
}

const FADE = "color-mix(in srgb, var(--error-line) 30%, var(--window))";
const EDGE = "color-mix(in srgb, var(--error) 22%, var(--error-line))";
const FADE_AMBER = "color-mix(in srgb, var(--warning-soft) 30%, var(--window))";
const EDGE_AMBER = "color-mix(in srgb, var(--warning) 22%, var(--warning-soft))";

const look = EditorView.theme({
  // The tint, across the line's width: the code's column, the notes' beside it (drawn before
  // the line's own words, so that the link stands on it), and the line's number. Red for an
  // error, amber for warnings alone (rule 4).
  ".cm-line.cm-zemp-error-line": { backgroundColor: "var(--error-line)" },
  ".cm-line.cm-zemp-warning-line": { backgroundColor: "var(--warning-soft)" },
  ".cm-line.cm-zemp-problem-line::before": {
    bottom: "0",
    content: '""',
    left: "100%",
    pointerEvents: "none",
    position: "absolute",
    top: "0",
    width: "var(--zemp-margin, 0px)",
  },
  ".cm-line.cm-zemp-error-line::before": { backgroundColor: "var(--error-line)" },
  ".cm-line.cm-zemp-warning-line::before": { backgroundColor: "var(--warning-soft)" },
  ".cm-gutterElement.cm-zemp-error-gutter": {
    backgroundColor: "var(--error-line)",
    position: "relative",
  },
  ".cm-gutterElement.cm-zemp-warning-gutter": {
    backgroundColor: "var(--warning-soft)",
    position: "relative",
  },
  // The dot, to the left of the number, on the line's first row.
  ".cm-lineNumbers .cm-gutterElement.cm-zemp-error-gutter::before, .cm-lineNumbers .cm-gutterElement.cm-zemp-warning-gutter::before":
    {
      borderRadius: "50%",
      content: '""',
      height: "7px",
      left: "9px",
      position: "absolute",
      top: "calc(var(--code-size, 14px) * 0.8 - 3.5px)",
      width: "7px",
    },
  ".cm-lineNumbers .cm-gutterElement.cm-zemp-error-gutter::before": {
    backgroundColor: "var(--error)",
  },
  ".cm-lineNumbers .cm-gutterElement.cm-zemp-warning-gutter::before": {
    backgroundColor: "var(--warning)",
  },
  // A line being edited: nearly white, with no dot (rule 5).
  ".cm-line.cm-zemp-error-line.cm-zemp-error-editing": { backgroundColor: FADE },
  ".cm-line.cm-zemp-error-line.cm-zemp-error-editing::before": { backgroundColor: FADE },
  ".cm-gutterElement.cm-zemp-error-gutter.cm-zemp-error-gutter-editing": {
    backgroundColor: FADE,
  },
  ".cm-line.cm-zemp-warning-line.cm-zemp-warning-editing": { backgroundColor: FADE_AMBER },
  ".cm-line.cm-zemp-warning-line.cm-zemp-warning-editing::before": {
    backgroundColor: FADE_AMBER,
  },
  ".cm-gutterElement.cm-zemp-warning-gutter.cm-zemp-warning-gutter-editing": {
    backgroundColor: FADE_AMBER,
  },
  ".cm-lineNumbers .cm-gutterElement.cm-zemp-error-gutter-editing::before, .cm-lineNumbers .cm-gutterElement.cm-zemp-warning-gutter-editing::before":
    { display: "none" },
  ".cm-zemp-error-span": {
    textDecoration: "underline wavy var(--error)",
    textDecorationSkipInk: "none",
    textUnderlineOffset: "4px",
  },
  ".cm-zemp-warning-span": {
    textDecoration: "underline wavy var(--warning)",
    textDecorationSkipInk: "none",
    textUnderlineOffset: "4px",
  },
  // The link takes the note's place; while the line is edited the place is empty.
  ".cm-zemp-problem-line .cm-zemp-note, .cm-zemp-problem-line .cm-zemp-note-with": {
    display: "none",
  },
  // The sheet of the controls gives it the ground under the pointer and shows its focus on
  // its own edge; it is as high as its line, in the colour of what it shows.
  ".cm-zemp-error-link": {
    boxSizing: "border-box",
    color: "var(--error)",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "calc(var(--code-size, 14px) - 1px)",
    fontWeight: "500",
    left: "100%",
    minHeight: "0",
    overflow: "hidden",
    padding: "0 10px 0 15px",
    position: "absolute",
    textAlign: "left",
    top: "0",
    whiteSpace: "nowrap",
    width: "var(--zemp-margin, 0px)",
  },
  ".cm-zemp-error-link.cm-zemp-warning-link": { color: "var(--warning)" },
  // With the notes' column closed, the link stands at the line's right end: where the run key
  // would be on a red line, which has no key; just before the key on an amber line, which
  // keeps it (rule 6). The line leaves room for the link's words.
  "&.cm-zemp-nonotes .cm-line.cm-zemp-error-line": { paddingRight: "104px" },
  "&.cm-zemp-nonotes .cm-line.cm-zemp-warning-line": { paddingRight: "190px" },
  "&.cm-zemp-nonotes .cm-zemp-error-link": {
    left: "auto",
    padding: "0 6px",
    right: "0",
    width: "auto",
  },
  "&.cm-zemp-nonotes .cm-zemp-error-link.cm-zemp-warning-link": { right: "62px" },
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
  ".cm-zemp-error-block.cm-zemp-warning-block": {
    backgroundColor: "var(--warning-soft)",
    borderBottomColor: EDGE_AMBER,
    borderTopColor: EDGE_AMBER,
  },
  ".cm-zemp-error-block p": { margin: "0" },
  ".cm-zemp-error-one + .cm-zemp-error-one": { marginTop: "8px" },
  ".cm-zemp-error-block b": { color: "var(--error)", fontWeight: "700" },
  ".cm-zemp-error-block .cm-zemp-warning-one b": { color: "var(--warning)" },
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
  // What a fix writes is code, set as code within its link.
  ".cm-zemp-error-block .cm-zemp-error-links code": {
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: "0.94em",
  },
});

/** The editor's part of the errors and warnings on the line. */
export function errorLines(): Extension {
  return [field, look];
}
