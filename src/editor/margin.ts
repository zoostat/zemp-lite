// The margin of the margin editor (open decision #174; its design, sections 7.1 to 7.5): a
// note on the first row of each statement, in a column at the right of the code. A note is a
// widget of the editor, never text of the script, so it scrolls with its line and the script
// stays a plain `.zeff` file. A note with something to unfold is a button that unfolds or
// folds the statement's output; one with nothing to unfold is a line of text. From release
// 0.3.1 (open decision #245) a note also leads to the place that shows what its statement
// made at length: a frame's note opens the frame in Data, and a plot's has a small arrow
// beside it that opens the plot in Plots.
import type { Rect } from "@codemirror/view";
import { textEnd } from "./apart";
import { StateEffect, StateField, type EditorState, type Extension } from "@codemirror/state";
import { RangeSet } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  GutterMarker,
  WidgetType,
  gutter,
  type DecorationSet,
} from "@codemirror/view";
import type { Note } from "../margin/notes";
import { heldToLines } from "./held";

export interface MarginNotes {
  /**
   * What the notes were worked out from: while it stays the same the notes keep the places
   * they have, which follow the script as it is edited; when it changes they are placed
   * afresh on their lines.
   */
  basis: string;
  notes: Note[];
  /** The lines of the statements whose output is unfolded. */
  unfolded: number[];
  /** A note was pressed: unfold or fold the output of the statement on `line`. */
  onnote: (line: number) => void;
  /**
   * A note was asked for the place that shows what its statement made at length: its frame
   * in Data, its plot in Plots (release 0.3.1, step 6c; open decision #245).
   */
  onplace?: (note: Note) => void;
}

/** Show these notes, in place of those shown; `null` hides the margin's notes. */
export const showNotes = StateEffect.define<MarginNotes | null>();

/** A note's words, in the order they are shown. */
function words(note: Note): string[] {
  return [note.main, note.sub, ...note.tags.map((tag) => tag.text)].filter((word) => word !== "");
}

/** Where a note's place is, in words. */
const PLACE = { data: "Data", plots: "Plots" } as const;

/** A note's element, with the way to take away what it shows of its whole label. */
type Tipped = HTMLElement & { zempHide?: () => void };

class NoteWidget extends WidgetType {
  readonly #note: Note;
  readonly #open: boolean;
  readonly #onnote: (line: number) => void;
  readonly #onplace: ((note: Note) => void) | undefined;
  readonly #shows: string;

  constructor(
    note: Note,
    open: boolean,
    onnote: (line: number) => void,
    onplace: ((note: Note) => void) | undefined,
  ) {
    super();
    this.#note = note;
    this.#open = open;
    this.#onnote = onnote;
    this.#onplace = onplace;
    this.#shows = JSON.stringify([note, open, onplace !== undefined]);
  }

  override eq(other: NoteWidget): boolean {
    return other.#shows === this.#shows;
  }

  /** A place asked at the line's end is where its text ends, not where this is drawn. */
  override coordsAt(dom: HTMLElement): Rect | null {
    return textEnd(dom);
  }

  override toDOM(): HTMLElement {
    const note = this.#note;
    // The place that shows what the statement made, where the window can go to it.
    const place = this.#onplace === undefined ? null : note.place;
    // A note with something to unfold folds and unfolds it; one with nothing to unfold whose
    // statement made a frame or a plot goes to its place; any other is words alone.
    const goes = !note.opens && place !== null;
    const dom = document.createElement(note.opens || goes ? "button" : "span");
    dom.className = `cm-zemp-note cm-zemp-note-${note.state.replace(" ", "-")}`;
    dom.dataset["testid"] = "note";
    dom.dataset["line"] = String(note.line);
    const part = (text: string, name: string) => {
      const span = document.createElement("span");
      span.className = name;
      span.textContent = text;
      dom.append(span);
    };
    // A small dot in the colour of its kind (open decision #247, K5), before the words, which
    // still say the kind: the dot is for the eye alone.
    if (note.kind !== null) {
      const dot = document.createElement("span");
      dot.className = `cm-zemp-note-dot cm-zemp-note-dot-${note.kind}`;
      dot.dataset["testid"] = "note-dot";
      dot.dataset["kind"] = note.kind;
      dot.setAttribute("aria-hidden", "true");
      dom.append(dot);
    }
    if (note.main !== "") part(note.main, "cm-zemp-note-main");
    if (note.sub !== "") part(note.sub, "cm-zemp-note-sub");
    for (const tag of note.tags) part(tag.text, `cm-zemp-note-tag cm-zemp-note-${tag.kind}`);
    if (note.opens) {
      const button = dom as HTMLButtonElement;
      button.type = "button";
      // A note that is pressed is a row of the notes' column to the sheet of the controls
      // (release 0.4.1, step 2; #425).
      button.dataset["kind"] = "row";
      part(this.#open ? "⌄" : "›", "cm-zemp-note-open");
      button.setAttribute("aria-expanded", String(this.#open));
      button.setAttribute(
        "aria-label",
        `${words(note).join(", ")}; ${this.#open ? "fold" : "unfold"} the output of line ${note.line}`,
      );
      button.addEventListener("click", () => this.#onnote(note.line));
    } else if (goes) {
      const button = dom as HTMLButtonElement;
      button.type = "button";
      button.dataset["kind"] = "row";
      part("↗", "cm-zemp-note-open");
      button.dataset["place"] = place;
      button.title = `Open ${note.main} in ${PLACE[place]}`;
      button.setAttribute("aria-label", `${words(note).join(", ")}; open in ${PLACE[place]}`);
      button.addEventListener("click", () => this.#onplace?.(note));
    } else {
      dom.setAttribute("aria-label", `line ${note.line}: ${words(note).join(", ")}`);
    }
    this.#whole(dom, note);
    if (!note.opens || place === null) return dom;
    // Something to unfold and a place of its own: the note folds and unfolds, and a small
    // arrow at its end goes to the place.
    const both = document.createElement("span");
    both.className = "cm-zemp-note-with";
    const go = document.createElement("button");
    go.type = "button";
    go.className = "cm-zemp-note-go";
    go.dataset["kind"] = "tool";
    go.dataset["sign"] = "";
    // It stands inside a line of the notes, and is as high as its line.
    go.dataset["fit"] = "";
    go.dataset["testid"] = "note-go";
    go.dataset["line"] = String(note.line);
    go.dataset["place"] = place;
    go.textContent = "↗";
    go.title = `Open ${note.main} in ${PLACE[place]}`;
    go.setAttribute("aria-label", `${note.main}: open in ${PLACE[place]}`);
    go.addEventListener("click", () => this.#onplace?.(note));
    both.append(dom, go);
    return both;
  }

  /**
   * The whole label of a note that is cut short, shown while the pointer rests on it or the
   * keyboard is on it (open decision #232, P10): its words as the note has them, on the page
   * and not in the script's line, under the note and inside the window.
   */
  #whole(dom: HTMLElement, note: Note): void {
    let tip: HTMLElement | null = null;
    const cut = () =>
      dom.scrollWidth > dom.clientWidth + 1 ||
      [...dom.children].some((part) => part.scrollWidth > part.clientWidth + 1);
    const hide = () => {
      tip?.remove();
      tip = null;
    };
    const show = () => {
      if (tip !== null || !cut()) return;
      const box = document.createElement("span");
      box.className = "zemp-note-tip";
      box.setAttribute("role", "tooltip");
      box.dataset["testid"] = "note-tip";
      if (note.main !== "") {
        const main = document.createElement("b");
        main.className = "mono";
        main.textContent = note.main;
        box.append(main, " ");
      }
      box.append(
        [note.sub, ...note.tags.map((tag) => tag.text)].filter((one) => one !== "").join(" "),
      );
      const at = dom.getBoundingClientRect();
      box.style.top = `${Math.round(at.bottom + 4)}px`;
      box.style.right = `${Math.max(8, Math.round(window.innerWidth - at.right))}px`;
      document.body.append(box);
      tip = box;
    };
    dom.addEventListener("pointerenter", show);
    dom.addEventListener("pointerleave", hide);
    dom.addEventListener("focus", show);
    dom.addEventListener("blur", hide);
    dom.addEventListener("click", hide);
    (dom as Tipped).zempHide = hide;
  }

  /** A note taken off the page takes what it showed with it. */
  override destroy(dom: HTMLElement): void {
    const note = dom.matches(".cm-zemp-note") ? dom : dom.querySelector(".cm-zemp-note");
    (note as Tipped | null)?.zempHide?.();
  }

  // A press on a note is the note's, not the editor's.
  override ignoreEvent(): boolean {
    return true;
  }
}

interface Shown {
  basis: string;
  notes: DecorationSet;
  /** Whether the notes' column is shown at all. */
  on: boolean;
}

function placed(
  doc: EditorState["doc"],
  margin: MarginNotes,
  was: DecorationSet | null,
): DecorationSet {
  const kept: number[] = [];
  if (was !== null) {
    for (const at = was.iter(); at.value !== null; at.next()) kept.push(at.from);
  }
  const open = new Set(margin.unfolded);
  return Decoration.set(
    margin.notes
      .filter((note) => note.line <= doc.lines)
      .map((note, index, all) =>
        Decoration.widget({
          widget: new NoteWidget(note, open.has(note.line), margin.onnote, margin.onplace),
          side: 1,
        }).range(kept.length === all.length ? (kept[index] as number) : doc.line(note.line).to),
      ),
    true,
  );
}

const field = StateField.define<Shown>({
  create: () => ({ basis: "", notes: Decoration.none, on: false }),
  update(shown, transaction) {
    // A note stays on its statement's line: Return at the line's end leaves it there.
    let now: Shown = {
      ...shown,
      notes: heldToLines(shown.notes, transaction.changes, transaction.state.doc),
    };
    for (const effect of transaction.effects) {
      if (!effect.is(showNotes)) continue;
      const margin = effect.value;
      now =
        margin === null
          ? { basis: "", notes: Decoration.none, on: false }
          : {
              on: true,
              basis: margin.basis,
              notes: placed(
                transaction.state.doc,
                margin,
                margin.basis === now.basis && margin.basis !== "" ? now.notes : null,
              ),
            };
    }
    return now;
  },
  provide: (self) => [
    EditorView.decorations.from(self, (shown) => shown.notes),
    // With the column closed, what would stand in it stands at the line's end (`errorlines.ts`).
    EditorView.editorAttributes.from(self, (shown) => ({
      class: shown.on ? "" : "cm-zemp-nonotes",
    })),
  ],
});

/**
 * The margin's look. The column of notes is the code's right padding, as wide as the window
 * gives it (`--zemp-margin`, 300 pixels, or none when the notes are hidden); a note stands in
 * it on its line's first row, whatever the line wraps to.
 */
const look = EditorView.theme({
  // The code may be narrower than the widest thing it holds: an unfolded table must not keep
  // the column from narrowing with the window, or the engine is never asked to print it again
  // at the new width.
  ".cm-content": { paddingRight: "var(--zemp-margin, 0px)", minWidth: "0" },
  ".cm-line": { position: "relative" },
  ".cm-zemp-note": {
    position: "absolute",
    left: "100%",
    top: "0",
    width: "var(--zemp-margin, 0px)",
    boxSizing: "border-box",
    padding: "0 10px 0 14px",
    display: "flex",
    alignItems: "baseline",
    gap: "8px",
    overflow: "hidden",
    whiteSpace: "nowrap",
    // The hairline at its left is the notes' column's, not an edge of the note.
    border: "none",
    borderLeftStyle: "solid",
    borderLeftWidth: "1px",
    borderLeftColor: "var(--line)",
    fontSize: "calc(var(--code-size, 14px) - 1.5px)",
    color: "var(--ink-2)",
    textAlign: "left",
    cursor: "default",
    // A note is as high as its line: a row of the sheet of the controls, with no least height.
    minHeight: "0",
  },
  "button.cm-zemp-note": { cursor: "pointer" },
  // A note with the arrow to its place beside it: the two share the notes' column, the note
  // giving way to the arrow.
  ".cm-zemp-note-with": {
    position: "absolute",
    left: "100%",
    top: "0",
    width: "var(--zemp-margin, 0px)",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "stretch",
  },
  ".cm-zemp-note-with > .cm-zemp-note": {
    position: "static",
    width: "auto",
    flex: "1 1 0",
    minWidth: "0",
  },
  // The arrow to the place: a toolbar sign of the sheet of the controls, quiet until the
  // pointer is on it, as high as its line and as wide as its sign.
  "button.cm-zemp-note-go": {
    flex: "none",
    color: "var(--ink-3)",
    fontSize: "calc(var(--code-size, 14px) - 1.5px)",
    height: "auto",
    padding: "0 8px",
    width: "auto",
  },
  "button.cm-zemp-note-go:hover": { color: "var(--ink)" },
  "button.cm-zemp-note[data-place] .cm-zemp-note-open": { color: "var(--accent)" },
  ".cm-zemp-note-dot": {
    alignSelf: "center",
    borderRadius: "50%",
    flex: "none",
    height: "7px",
    marginRight: "-1px",
    width: "7px",
  },
  ".cm-zemp-note-dot-frame": { background: "var(--dot-frame)" },
  ".cm-zemp-note-dot-table": { background: "var(--dot-table)" },
  ".cm-zemp-note-dot-fit": { background: "var(--dot-fit)" },
  ".cm-zemp-note-dot-plot": { background: "var(--dot-plot)" },
  ".cm-zemp-note-main": { color: "var(--ink)", fontWeight: "500" },
  ".cm-zemp-note-sub": {
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    overflow: "hidden",
    textOverflow: "ellipsis",
    minWidth: "0",
    flexShrink: "1",
  },
  ".cm-zemp-note-tag": { flexShrink: "0" },
  ".cm-zemp-note-warning": { color: "var(--warning)" },
  ".cm-zemp-note-error": { color: "var(--error)" },
  ".cm-zemp-note-state": { color: "var(--ink-3)" },
  ".cm-zemp-note-open": { marginLeft: "auto", flexShrink: "0", color: "var(--ink-3)" },
  ".cm-zemp-note-failed .cm-zemp-note-state": { color: "var(--error)" },
  ".cm-zemp-note-edited": {
    backgroundImage:
      "repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, var(--ink-3) 10%, transparent) 6px 7px)",
  },
});

/**
 * **Run to here** on a statement's line number (#76, R15): the lines statements begin on, and
 * what to do when the words are pressed on one of them.
 */
export interface RunTo {
  lines: number[];
  onrun: (line: number) => void;
}

/** Offer Run to here on these statements' line numbers; `null` offers it nowhere. */
export const showRunTo = StateEffect.define<RunTo | null>();

class RunToMarker extends GutterMarker {
  readonly #line: number;
  readonly #onrun: (line: number) => void;
  constructor(line: number, onrun: (line: number) => void) {
    super();
    this.#line = line;
    this.#onrun = onrun;
  }
  override eq(other: RunToMarker): boolean {
    return other.#line === this.#line && other.#onrun === this.#onrun;
  }
  override toDOM(): Node {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cm-zemp-runto";
    button.dataset["kind"] = "tool";
    button.dataset["testid"] = "run-to-here";
    button.dataset["line"] = String(this.#line);
    // Reached by the pointer over the line number; the keyboard has the command in ⌘K.
    button.tabIndex = -1;
    button.setAttribute("aria-label", `Run to here: the statements before line ${this.#line}`);
    const words = document.createElement("span");
    words.textContent = "Run to here";
    button.append(words);
    button.addEventListener("click", () => this.#onrun(this.#line));
    return button;
  }
}

const runTo = StateField.define<RunTo | null>({
  create: () => null,
  update(value, transaction) {
    for (const effect of transaction.effects) if (effect.is(showRunTo)) value = effect.value;
    return value;
  },
});

/**
 * A gutter of no width of its own, before the line numbers: on each statement's first line a
 * button laid over the line number, which shows the words **Run to here** when the pointer
 * rests on it.
 */
const runToGutter = gutter({
  class: "cm-zemp-runto-gutter",
  markers: (view) => {
    const offered = view.state.field(runTo);
    if (offered === null) return RangeSet.empty;
    const doc = view.state.doc;
    return RangeSet.of(
      offered.lines
        .filter((line) => line >= 1 && line <= doc.lines)
        .sort((a, b) => a - b)
        .map((line) => new RunToMarker(line, offered.onrun).range(doc.line(line).from)),
    );
  },
});

const runToLook = EditorView.theme({
  ".cm-zemp-runto-gutter": { width: "0", overflow: "visible" },
  ".cm-zemp-runto-gutter .cm-gutterElement": { position: "relative", overflow: "visible" },
  // A toolbar button of the sheet of the controls that lies over the line's number: it takes
  // no ground of its own under the pointer, which would hide the number, and shows its words
  // beside the number on the ground the pointer gives a toolbar button.
  ".cm-zemp-runto": {
    height: "100%",
    padding: "0",
    position: "absolute",
    right: "0",
    top: "0",
    width: "52px",
    zIndex: "2",
  },
  "button.cm-zemp-runto:hover": { background: "transparent" },
  ".cm-zemp-runto span": {
    background: "var(--hover)",
    borderRadius: "var(--corner)",
    color: "var(--ink)",
    fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    fontSize: "calc(12.5px * var(--ui-scale, 1))",
    left: "52px",
    padding: "1px 8px",
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    visibility: "hidden",
    whiteSpace: "nowrap",
  },
  ".cm-zemp-runto:hover span, .cm-zemp-runto:focus-visible span": { visibility: "visible" },
});

/** The editor's part of the margin: the notes, the room they stand in, and Run to here. */
export function marginNotes(): Extension {
  return [field, look, runTo, runToGutter, runToLook];
}
