<script lang="ts">
  // The editor of a script: CodeMirror 6, with line numbers, the current line marked, and the
  // code coloured. It is given a file's text and tells each change of it; it keeps no file.
  // The language server's part (completion, hover, live diagnostics, formatting) comes with
  // the alpha.
  import {
    defaultKeymap,
    history,
    historyKeymap,
    indentWithTab,
    isolateHistory,
    undo,
  } from "@codemirror/commands";
  import { bracketMatching, indentUnit } from "@codemirror/language";
  import {
    closeBrackets,
    closeBracketsKeymap,
    closeCompletion,
    startCompletion,
  } from "@codemirror/autocomplete";
  import { setDiagnostics, type Diagnostic as Marked } from "@codemirror/lint";
  import { Compartment, EditorState, type Extension } from "@codemirror/state";
  import {
    EditorView,
    drawSelection,
    hoverTooltip,
    highlightActiveLine,
    highlightActiveLineGutter,
    keymap,
    lineNumbers,
  } from "@codemirror/view";
  import { onMount, untrack, type Snippet } from "svelte";
  import { closing } from "../theme/brackets.svelte";
  import { editing } from "../theme/editing.svelte";
  import type { Place } from "../app/steady";
  import type { CompletionItem } from "../app/workspace-state.svelte";
  import type { Diagnostic } from "../engine/language";
  import type { Colours } from "../project/file-kinds";
  import type { Shown } from "../help/hover";
  import { usageOfCalls, type Calling, type Usage } from "./signature";
  import { functionAt, wordAt } from "./at";
  import { between } from "./between";
  import { wrappedComments } from "./comments";
  import type { Writing } from "./card-write";
  import { completionOf } from "./completion";
  import { nothingDone, type EditorDone } from "./done";
  import { listLook } from "./list-look";
  import { errorLines, openLine, showErrors, showRan, type ErrorLines } from "./errorlines";
  import { carried, fixed, type Fix } from "./errors";
  import { indentAsEngine, type AskIndent } from "./indent";
  import { chosenIn, type Change as Laid, type Chosen } from "./formatting";
  import { inlineOutput, showOutput, type InlineOutput } from "./inline";
  import { marginNotes, showNotes, showRunTo, type MarginNotes, type RunTo } from "./margin";
  import { zeffLanguage } from "./language";
  import { typstLanguage } from "./typst-language";
  import { yamlLanguage } from "./yaml-language";
  import { runKey, showRunKey, type RunKey } from "./runkey";
  import { saidAtLines, showSaid, useNearestAt, type SaidAt } from "./said";
  import { openSearchPanel } from "@codemirror/search";
  import type { Piece } from "../paper/bar";
  import type { Change } from "../paper/math/write";
  import { notationOf } from "./notation";
  import {
    changeOf,
    finding,
    markMisspelt,
    showKey,
    spellingMarks,
    triedChange,
    triedPiece,
    writeChange,
    writePiece,
    writtenShade,
    type Makes,
    type Misspelt,
    type TriedText,
  } from "./paper";
  import { afterLast, nextStatement } from "./statement-at";
  import { typedOverLines } from "./typed-over";

  let {
    text,
    label,
    onchange,
    onrun,
    inline = null,
    notes = null,
    onask,
    onunfold,
    onstatement,
    runto = null,
    runkey = null,
    advance = null,
    oncursor,
    reveal = null,
    inserting = null,
    takingback = null,
    undoable = null,
    laid = null,
    oninserted,
    diagnostics = [],
    errors = null,
    runLines = null,
    opening = null,
    onhover,
    oncomplete,
    onlater,
    onusage,
    onshowusage,
    covered = 0,
    onentercard,
    oncardleft,
    over,
    done = nothingDone(),
    left = null,
    onleave,
    onhelp,
    onbeside,
    onplace,
    onchosen,
    onindent,
    language = "zeff",
    wrap = false,
    said = [],
    readOnly = false,
    findable = false,
    onshow,
    notation = false,
    onselect,
    onequation,
    added,
  }: {
    /** The text of the file. A change made elsewhere is taken into the editor. */
    text: string;
    /** What the editor holds, for a screen reader. */
    label: string;
    onchange: (text: string) => void;
    /** Run was asked for from the keyboard. */
    onrun: () => void;
    /**
     * The Inline layout: the editor is as tall as its script, the page scrolling it, and
     * these blocks of the last run are drawn under their statements.
     */
    inline?: InlineOutput | null;
    /** The margin editor's notes, beside their statements; `null` where none are shown. */
    notes?: MarginNotes | null;
    /** ⌥↵ (Alt ↵): ask the console the text selected, or, with none, what the line's statement makes. */
    onask?: (line: number, selected: string) => void;
    /** ⌥⇧↵ (Alt Shift ↵): unfold or fold the output of the statement on this line. */
    onunfold?: (line: number) => void;
    /** ⌘↵: run the statement on this line with what it needs; without it, ⌘↵ runs the script. */
    onstatement?: (line: number) => void;
    /** Run to here, offered on these statements' line numbers. */
    runto?: RunTo | null;
    /** The run key on the cursor's line (#255); `null` where the file is no script to run. */
    runkey?: RunKey | null;
    /**
     * The statement on the line `from` was run alone: the cursor moves on to the start of the
     * next statement, past blank lines and comments, and stays on the last (#257). A new
     * `count` asks again.
     */
    advance?: { from: number; count: number } | null;
    /** The cursor moved to this line. */
    oncursor?: (line: number) => void;
    /**
     * A line to bring into view with the cursor on it, at a column of it (from 1) where one is
     * given; a new `count` asks again.
     */
    reveal?: { line: number; count: number; top?: boolean; column?: number } | null;
    /**
     * A statement to put into the script at the cursor (⌘↵ on the console line): on the
     * cursor's line where it is blank, else on a line of its own after it, as one edit that
     * undo takes back. Each asking is told apart by its count, and `oninserted` is told once
     * it is made, so that a request is carried out once.
     */
    inserting?: { text: string; count: number; after?: number; on?: number } | null;
    /** **Undo** in the console: the last edit is taken back, to the text that was there before. */
    takingback?: { count: number; before: string } | null;
    /**
     * A change made to the file while it was not open here (**Change these lines too**, release
     * 0.5, step 35): where the text is still as that change left it, the editor begins with the
     * change as the one step of its undo, so that undo puts back the text that was there before
     * and redo makes the change again.
     */
    undoable?: { before: string; after: string } | null;
    /**
     * The script laid out anew by **Format the script** (release 0.5, step 37): the text before
     * and after, and the changes between the two. They are made each at its place, and the
     * cursor stays at the same piece of code.
     */
    laid?: { before: string; after: string; changes: readonly Laid[] } | null;
    oninserted?: (count: number) => void;
    /** What the language server says of the text, as it says it: underlined where it says. */
    diagnostics?: Diagnostic[];
    /**
     * The errors of the engine's check, shown on their lines (open decision #377): the line
     * red, the place underlined, **Show error** in the notes' column. They are shown only
     * while the text is the one the check read; `null` where none are shown.
     */
    errors?: ErrorLines | null;
    /**
     * What the last run said of the script's lines (release 0.4, step 13): the error that
     * stopped it and the warnings its statements gave, with the text that ran and the run's
     * `basis`. Where the script has been edited since, they are carried to the lines as they
     * now stand, and a line edited since keeps none. `null` while a run goes, or where none
     * has run.
     */
    runLines?: ErrorLines | null;
    /** The line whose block F8 opens, asked anew each time `count` changes. */
    opening?: { line: number; count: number } | null;
    /** What the language server knows of the word at a place (lines and columns from 0). */
    onhover?: (line: number, character: number) => Promise<Shown | null>;
    /** What the language server offers at a place (lines and columns from 0). */
    oncomplete?: (line: number, character: number) => Promise<CompletionItem[]>;
    /** What may follow a name bound further down, read at the script's end without a line. */
    onlater?: (name: string, line: number) => Promise<CompletionItem[]>;
    /** The usage of the call at a place, from the language server. */
    onusage?: (line: number, character: number) => Promise<Usage | null>;
    /** The call the cursor is in, for its card and the strip at the foot; `null` for none. */
    onshowusage?: (calling: Calling | null) => void;
    /** ⌃⇧Space: the keyboard into the card, where one is drawn; whether it went. */
    onentercard?: () => boolean;
    /** Where that card begins, from the window's left; `null` while none is drawn. */
    oncardleft?: () => number | null;
    /** How many pixels of the view's foot what shows it lies over. */
    covered?: number;
    /** What is drawn over the script, placed from the editor's corner: the call's card. */
    over?: Snippet;
    /** The last of each thing asked of an editor that was done, kept where editors come and go. */
    done?: EditorDone;
    /** What was selected when this file was last shown. */
    left?: { anchor: number; head: number } | null;
    /** The editor goes: what was selected in it. */
    onleave?: (anchor: number, head: number) => void;
    /**
     * ⇧F1, and **Open its page** of the card: the help page of what the cursor is on, with the
     * name there ("" where the cursor is on none) and where it begins (lines and columns from
     * 0). Until release 0.5, step 13, this was F1 (open decision #387, point 3).
     */
    onhelp?: (name: string, line: number, character: number) => void;
    /** F1: the column of Help beside the script is opened, or closed (release 0.5, step 13). */
    onbeside?: () => void;
    /** Where the cursor is, told as it moves and as the text changes (lines and columns from 0). */
    onplace?: (line: number, character: number) => void;
    /** What is chosen in the script changed: its code and where it stands, or `null` for none. */
    onchosen?: (chosen: Chosen | null) => void;
    /** The engine's indentation of the line being typed (`indent.ts`). */
    onindent?: AskIndent;
    /**
     * What the text is read and coloured as: a script of Zeff, the source of a paper, a
     * settings file (YAML), or nothing.
     */
    language?: Colours;
    /** Whether the text is shown to be read and cannot be changed here. */
    readOnly?: boolean;
    /** Whether a long line wraps where the editor scrolls itself (a paper's paragraphs do). */
    wrap?: boolean;
    /** What is said of lines of the text (Typst, of a paper): its words stand under each line. */
    said?: readonly SaidAt[];
    /**
     * Whether the text can be searched, with replace: ⌘F and `find()` (a paper's source,
     * release 0.4, step 22). The script has the browser's own.
     */
    findable?: boolean;
    /** ⌘J: show where this line and column (from 1) are set on the page (a paper's source). */
    onshow?: (line: number, column: number) => void;
    /**
     * Whether notation is suggested as one types in an equation (a paper's writing, release
     * 0.4.1, step 16b): a list under the cursor of what the letters typed may begin.
     */
    notation?: boolean;
    /** What is chosen changed: from where to where in the text (the cursor, where the two are one). */
    onselect?: (from: number, to: number) => void;
    /** ⌃= (Alt = off a Mac): an equation is asked for where the cursor is. */
    onequation?: () => void;
    /**
     * What the app around the editor adds to it (release 0.5, step 7): a key, a hook for a
     * character typed (`typed.ts`), or any other extension. It comes before the editor's own,
     * so that a key it takes is not the editor's. It is read once, when the editor is made;
     * Zemp Lite gives none.
     */
    added?: Extension;
  } = $props();

  /** Open the search panel, with replace (the bar's **Find**). */
  export function find(): void {
    if (view !== null) openSearchPanel(view);
  }

  /** Write what **Insert ▾** chose, at the cursor or after its paragraph (`paper.ts`). */
  export function write(piece: Piece): void {
    if (view !== null) writePiece(view, piece);
  }

  /**
   * The text as it would be with a piece written, and where the piece stands in it, for a
   * change tried on the page (release 0.4.1, step 16a). Nothing is written. `null` before the
   * editor is made.
   */
  export function tried(piece: Piece): TriedText | null {
    return view === null ? null : triedPiece(view.state, piece);
  }

  /**
   * Make a change worked out from the text as it stands and from what is chosen in it (a
   * piece of notation, an equation, its number; `paper/math/write.ts`): one edit, which ⌘Z
   * takes back. The change made and the text it left; `null` where there was none to make.
   */
  export function change(makes: Makes): { change: Change; text: string } | null {
    if (view === null) return null;
    const made = changeOf(view.state, makes);
    if (made === null) return null;
    writeChange(view, made);
    return { change: made, text: view.state.doc.toString() };
  }

  /**
   * The text as it would be with such a change made, and where the change stands in it, for a
   * change tried on the page. Nothing is written. `null` where there is none to make.
   */
  export function triedOf(makes: Makes): TriedText | null {
    return view === null ? null : triedChange(view.state, makes);
  }

  /**
   * Mark the misspelt words of a paper's text (**Spelling**): each from where to where in
   * `text`, which is the text they were found in. Where the editor's text is no longer that
   * one, nothing is marked: the words are found again for the text as it stands.
   */
  export function misspelt(text: string, words: readonly Misspelt[]): void {
    if (view === null || !findable) return;
    if (words.length > 0 && view.state.doc.toString() !== text) return;
    markMisspelt(view, words);
  }

  /**
   * Write the engine's one sure replacement into the script (release 0.5, step 13; open
   * decision #377, the fix link): the press of **Change to …** in the column of Help. It is
   * written as typing is, so that undo takes it back, and only over what it replaces: where
   * that no longer stands at its place nothing is written. Whether it was written.
   */
  export function fix(change: Fix): boolean {
    if (view === null) return false;
    const done = fixed(view.state.doc.toString(), change);
    if (done === null) return false;
    view.dispatch({
      changes: { from: done.from, to: done.to, insert: change.replacement },
      selection: { anchor: done.from + change.replacement.length },
      scrollIntoView: true,
      userEvent: "input.fix",
    });
    view.focus();
    return true;
  }

  /**
   * Write what a press on the call's card writes (release 0.5, step 40; open decision #404,
   * point 5), as typing it does, so that undo takes it back. `what` is asked of the script as
   * it stands and the cursor in it. With `list`, and the list of names opening by itself, what
   * may stand after a name just written is offered at once.
   */
  export function writeCall(
    what: (text: string, at: number) => Writing | null,
    list: boolean,
  ): void {
    if (view === null) return;
    const made = what(view.state.doc.toString(), view.state.selection.main.head);
    if (made === null) return;
    closeCompletion(view);
    if (made.insert !== "" || made.from !== made.to) {
      // The cursor first before what is written, and then where it goes. Written straight
      // before the letter the cursor is at, it leaves the page's own cursor at that letter,
      // which is where it goes, so the editor sets nothing; and Safari, whose cursor was
      // placed by the letter before, then types in front of what was written.
      view.dispatch({
        changes: { from: made.from, to: made.to, insert: made.insert },
        selection: { anchor: made.from },
        userEvent: "input.card",
      });
    }
    view.dispatch({
      selection: { anchor: made.anchor, head: made.head },
      scrollIntoView: true,
      userEvent: "select",
    });
    view.focus();
    if (list && made.insert !== "" && editing.suggest !== "key") startCompletion(view);
  }

  /**
   * Write the nearest name in the place of one that is not there, on a line (from 1): the
   * press of **Use …** in the bar of a paper's problems. Whether a name was written.
   */
  export function mend(line: number): boolean {
    return view !== null && useNearestAt(view, line);
  }

  /**
   * Put the cursor at a place of the text; with `keep`, choose from where what is chosen
   * began to that place, as a click with Shift does. For a cell of a table pressed on the
   * page (release 0.4.1, step 17b). The place is brought into view, and the editor takes the
   * focus.
   */
  export function select(head: number, keep = false): void {
    if (view === null) return;
    const to = Math.max(0, Math.min(head, view.state.doc.length));
    view.dispatch({
      selection: { anchor: keep ? view.state.selection.main.anchor : to, head: to },
      effects: EditorView.scrollIntoView(to, { y: "nearest", yMargin: 40 }),
      userEvent: "select",
    });
    view.focus();
  }

  /**
   * The editor's top edge has moved: a bar over it, now `by` pixels high, came, went or
   * went on to another line, `moved` pixels of it just now. The text keeps its place on the
   * screen, so that a click, a double click and a drag land where they were aimed: the
   * editor scrolls by as much, a short text being given the room to. Where the bar would
   * then stand over the line of the cursor, that line is brought back under it.
   */
  export function pushed(by: number, moved: number): void {
    if (view === null) return;
    host.style.setProperty("--pushed", `${by}px`);
    const scroller = view.scrollDOM;
    scroller.scrollTop += moved;
    if (moved > 0) {
      const head = view.state.selection.main.head;
      const line = view.documentTop + view.lineBlockAt(head).top;
      const edge = scroller.getBoundingClientRect().top;
      if (line < edge && line >= edge - moved) scroller.scrollTop -= Math.ceil(edge - line) + 2;
    }
    view.requestMeasure();
  }

  /** Give the editor the focus, its cursor where it was. */
  export function focus(): void {
    view?.focus();
  }

  /** The cursor's line and column, from 1; `null` before the editor is made. */
  export function where(): { line: number; column: number } | null {
    if (view === null) return null;
    const head = view.state.selection.main.head;
    const line = view.state.doc.lineAt(head);
    return { line: line.number, column: head - line.from + 1 };
  }

  let host: HTMLDivElement;
  let view: EditorView | null = null;

  /**
   * A reader's place in the script, for a page that scrolls the editor: the statement, with
   * the output under it, that holds a height of the window, by the number of its line. The
   * editor draws only what is near the window, so the place is asked of what it knows of the
   * whole script, never of what happens to be drawn.
   */
  export function place(): Place {
    return {
      at(edge) {
        if (view === null) return null;
        const height = edge - view.documentTop;
        const block = view.lineBlockAtHeight(height);
        const line = view.state.doc.lineAt(block.from).number;
        return { name: String(line), offset: block.top - height };
      },
      from(name, edge) {
        const line = Number(name);
        if (view === null || !(line >= 1 && line <= view.state.doc.lines)) return null;
        const block = view.lineBlockAt(view.state.doc.line(line).from);
        return view.documentTop + block.top - edge;
      },
    };
  }

  /**
   * The card of the word at a place of the script (release 0.3.1, step 7; open decision #245):
   * for a function, its name and what it does, its usage, what it matches in R and Stata, and
   * the way to its page; for anything else, what the language server says of it, as it says it.
   */
  function card(shown: Shown, line: number, character: number): HTMLElement {
    const dom = document.createElement("div");
    dom.className = "cm-zemp-hover";
    dom.dataset["testid"] = "hover";
    const add = (tag: string, name: string, text: string) => {
      const part = document.createElement(tag);
      part.className = name;
      part.dataset["testid"] = name;
      part.textContent = text;
      dom.append(part);
      return part;
    };
    if (shown.kind === "words") {
      add("pre", "hover-words", shown.text);
      return dom;
    }
    dom.classList.add("cm-zemp-card");
    const head = add("p", "hover-head", "");
    const name = document.createElement("b");
    name.className = "hover-name";
    name.dataset["testid"] = "hover-name";
    name.textContent = shown.card.name;
    const does = document.createElement("span");
    does.dataset["testid"] = "hover-does";
    does.textContent = shown.card.does;
    head.append(name, ", ", does);
    add("pre", "hover-usage", shown.card.usage);
    if (shown.card.equivalents !== null) add("p", "hover-equivalents", shown.card.equivalents);
    const more = add("p", "hover-more", "");
    const page = document.createElement("button");
    page.type = "button";
    page.dataset["testid"] = "hover-page";
    page.textContent = "Open its page";
    page.title = "The page of this function in Help: ⇧F1 with the cursor on its name";
    page.addEventListener("click", () => onhelp?.(shown.card.name, line, character));
    more.append(page);
    if (onhelp === undefined) more.remove();
    return dom;
  }

  const look = EditorView.theme({
    "&": {
      backgroundColor: "var(--window)",
      color: "var(--code-variable)",
      fontSize: "var(--code-size, 14px)",
      height: "100%",
    },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": {
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
      // Lines at 1.6 times the size of code text (open decision #245; 1.75 until release 0.3.1).
      lineHeight: "1.6",
      overflow: "auto",
    },
    // The space above and below only: the right padding is the margin's (`margin.ts`), which a
    // shorthand here would set to nothing, leaving the notes outside the sheet.
    // (The least height is the editor's own and what a bar over it has taken, `pushed`: a
    // short text can then be scrolled by as much, and keeps its place when the bar comes.)
    ".cm-content": {
      caretColor: "var(--ink)",
      minHeight: "calc(100% + var(--pushed, 0px))",
      paddingTop: "10px",
      paddingBottom: "24px",
    },
    ".cm-line": { padding: "0 18px 0 16px" },
    ".cm-gutters": {
      backgroundColor: "var(--window)",
      border: "none",
      color: "var(--ink-3)",
      // Line numbers are a pixel and a half smaller than the code (the design guide).
      fontSize: "calc(var(--code-size, 14px) - 1.5px)",
    },
    ".cm-lineNumbers .cm-gutterElement": { minWidth: "44px", padding: "0 2px 0 8px" },
    // The current line: a faint ground, its number in the accent, a bar at the left edge.
    // The cursor's line: the tint, on which every colour of code keeps 4.5 to 1 (the colours'
    // own test holds that). Until 0.3.2 it was the accent at 7 per cent, on which a function's
    // name in teal measured 4.45 in the light theme.
    ".cm-activeLine": { backgroundColor: "var(--tint)" },
    ".cm-activeLineGutter": {
      backgroundColor: "var(--tint)",
      boxShadow: "inset 3px 0 0 var(--accent)",
      color: "var(--accent)",
      fontWeight: "600",
    },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--ink)" },
    // What is said of a line, under it: words of the interface, not code. A note has a thin
    // border on all four sides, and no coloured bar down its side (release 0.4.1, step 4;
    // open decision #386, point 2).
    ".cm-zemp-said": {
      backgroundColor: "var(--error-soft)",
      border: "1px solid var(--error)",
      borderRadius: "var(--corner)",
      color: "var(--error)",
      fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
      fontSize: "13px",
      lineHeight: "1.45",
      margin: "2px 0 4px",
      padding: "3px 12px 4px",
      whiteSpace: "normal",
    },
    ".cm-zemp-said.warning": {
      backgroundColor: "var(--warning-soft)",
      borderColor: "var(--warning)",
      color: "var(--warning)",
    },
    ".cm-zemp-said strong": { fontWeight: "600" },
    // The nearest name to one that is not there, to be written in its place by one press.
    // It is a form button of the sheet of the controls (release 0.4.1, step 2; open decision
    // #425), as high as the words it stands among and no higher.
    ".cm-zemp-said .cm-zemp-use": {
      fontSize: "inherit",
      height: "auto",
      marginLeft: "4px",
      padding: "1px 8px",
    },
    // A misspelt word of a paper's text (release 0.4, step 23).
    ".cm-zemp-misspelt": {
      textDecoration: "underline wavy var(--error)",
      textDecorationSkipInk: "none",
      textUnderlineOffset: "3px",
    },
    // What Insert wrote, for a moment (release 0.4, step 22).
    ".cm-zemp-written": {
      backgroundColor: "var(--ok-soft)",
      transition: "background-color 0.4s",
    },
    // Find, with replace: CodeMirror's panel, in the app's look.
    ".cm-panels": {
      backgroundColor: "var(--softer)",
      color: "var(--ink)",
    },
    ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--line)" },
    ".cm-search": {
      alignItems: "center",
      display: "flex",
      flexWrap: "wrap",
      fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
      fontSize: "13px",
      gap: "4px 6px",
      padding: "6px 34px 6px 10px",
    },
    ".cm-search br": { flexBasis: "100%", height: "0" },
    ".cm-search .cm-textfield": {
      background: "var(--window)",
      border: "1px solid var(--line-strong)",
      borderRadius: "var(--corner)",
      color: "var(--ink)",
      font: "inherit",
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
      fontSize: "12.5px",
      margin: "0",
      padding: "3px 7px",
      width: "16em",
    },
    ".cm-search .cm-button": {
      backgroundImage: "none",
      background: "var(--window)",
      border: "1px solid var(--line-strong)",
      borderRadius: "var(--corner)",
      color: "var(--ink)",
      cursor: "pointer",
      font: "inherit",
      margin: "0",
      padding: "2px 9px",
    },
    ".cm-search label": {
      alignItems: "center",
      color: "var(--ink-2)",
      display: "inline-flex",
      font: "inherit",
      gap: "3px",
    },
    ".cm-search button[name=close]": {
      color: "var(--ink-3)",
      fontSize: "18px",
      right: "8px",
      top: "4px",
    },
    ".cm-searchMatch": {
      backgroundColor: "var(--warning-soft)",
      outline: "1px solid var(--warning)",
    },
    ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: "var(--accent-soft)" },
    // A name that is not there, on its line.
    ".cm-zemp-unknown": {
      textDecoration: "underline wavy var(--error)",
      textDecorationSkipInk: "none",
      textUnderlineOffset: "3px",
    },
    ".cm-zemp-hover pre": {
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
      fontSize: "12.5px",
      margin: "0",
      maxHeight: "320px",
      maxWidth: "640px",
      overflow: "auto",
      padding: "8px 10px",
      whiteSpace: "pre-wrap",
    },
    // The card of a function: its name and what it does, its usage on a soft ground, what it
    // matches in R and Stata, and the way to its page.
    ".cm-zemp-card": {
      boxSizing: "border-box",
      fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
      fontSize: "13px",
      lineHeight: "1.5",
      maxWidth: "440px",
      padding: "10px 12px",
      whiteSpace: "normal",
    },
    ".cm-zemp-card p": { margin: "0" },
    ".cm-zemp-card .hover-name": {
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
      fontSize: "12.5px",
    },
    ".cm-zemp-card pre": {
      background: "var(--soft)",
      borderRadius: "var(--corner)",
      fontWeight: "500",
      lineHeight: "1.5",
      margin: "6px 0",
      maxWidth: "none",
      padding: "6px 8px",
    },
    ".cm-zemp-card .hover-equivalents": { color: "var(--ink-3)" },
    ".cm-zemp-card .hover-more": { marginTop: "8px" },
    ".cm-zemp-card button": {
      background: "none",
      border: "0",
      borderRadius: "var(--corner)",
      color: "var(--accent)",
      cursor: "pointer",
      font: "inherit",
      fontWeight: "600",
      padding: "0",
    },
    ".cm-zemp-card button:hover": { textDecoration: "underline" },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
      { backgroundColor: "color-mix(in srgb, var(--accent) 22%, transparent)" },
    "&.cm-focused .cm-matchingBracket": {
      backgroundColor: "var(--accent-soft)",
      outline: "1px solid var(--line-strong)",
    },
  });

  // In the Inline layout the editor does not scroll: it is as tall as what it holds.
  const tall = EditorView.theme({
    "&": { height: "auto" },
    ".cm-scroller": { overflow: "visible" },
    // Under the last line, room for the strip of a call's usage and the lines kept over it. It is
    // the editor's own: the list of names is hidden where the line being written is nearer to
    // the editor's foot than what the strip asks to be kept clear (`signature.ts`).
    // (Named inside its scroller, since the look of every editor sets the same room above.)
    ".cm-scroller > .cm-content": { paddingBottom: "calc(70px + 10em)" },
    // A block of output is not code: its sentences wrap. Its space above and below is
    // padding, not margin, so that the editor measures it and the line numbers stay in step.
    ".cm-zemp-output": { padding: "4px 0 14px", whiteSpace: "normal" },
  });

  // Brackets and quotes closed as they are typed, in a script (release 0.3.2, step 3; open
  // decision #254): the closing half put in after the cursor and stepped over when typed, an
  // empty pair deleted whole, a selection wrapped. It is the editor's own library's doing, by
  // the characters the language names; switched off and on from ⌘K without the editor being
  // made again.
  const pairs = new Compartment();
  const closes = (on: boolean) =>
    on && language === "zeff" ? [closeBrackets(), keymap.of(closeBracketsKeymap)] : [];
  $effect(() => {
    const on = closing.on;
    view?.dispatch({ effects: pairs.reconfigure(closes(on)) });
  });

  // Whether long lines wrap: switched by the bar's **Wrap** without the editor being made
  // again (release 0.4, step 22).
  const wrapping = new Compartment();
  $effect(() => {
    const on = wrap;
    if (inline === null) {
      view?.dispatch({ effects: wrapping.reconfigure(on ? EditorView.lineWrapping : []) });
    }
  });

  // The call the cursor is in, shown by its card and in the strip at the script's foot.
  const calls = usageOfCalls(
    async (line, character) => onusage?.(line, character) ?? null,
    (calling) => onshowusage?.(calling),
    () => covered,
    () => onentercard?.() ?? false,
  );
  // Where the strip comes over the cursor's line, or the two under it, the script gives way.
  let under = false;
  $effect(() => {
    const over = covered > 0;
    if (over === under) return;
    under = over;
    if (!over || view === null || !view.hasFocus) return;
    view.dispatch({
      effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: "nearest" }),
    });
  });

  /** Where the part of the page that scrolls the script ends, down the window. */
  function viewFoot(): number {
    for (let at = host.parentElement; at !== null; at = at.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(at).overflowY)) {
        return at.getBoundingClientRect().bottom;
      }
    }
    return Infinity;
  }

  /** Whether something is chosen, as last told. */
  let chose = false;

  onMount(() => {
    const run = () => {
      onrun();
      return true;
    };
    // A change made while the file was not open is this editor's first step of undo.
    const first = !readOnly && undoable !== null && undoable.after === text ? undoable : null;
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: first?.before ?? text,
        extensions: [
          added ?? [],
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          history(),
          drawSelection(),
          bracketMatching(),
          indentUnit.of("    "),
          EditorState.tabSize.of(4),
          language === "typst"
            ? typstLanguage()
            : language === "yaml"
              ? yamlLanguage()
              : language === "plain"
                ? []
                : zeffLanguage(),
          pairs.of(closes(closing.on)),
          // Text typed over a selection of several lines goes into the script at once, without
          // the page being read for it (`typed-over.ts`).
          typedOverLines(),
          // A file shown to be read: the cursor moves through it and it can be copied from,
          // and nothing typed changes it.
          readOnly ? [EditorState.readOnly.of(true)] : [],
          saidAtLines(),
          // A paper's source: Find with replace, what Insert writes shaded a moment, and ⌘J.
          findable ? [finding(), writtenShade(), spellingMarks()] : [],
          onshow === undefined ? [] : showKey(onshow),
          look,
          listLook,
          // The strip of a call's usage, before the list: of two keys of one rank the first
          // given is asked first, and Escape must reach the strip while a list is on its way.
          onusage === undefined ? [] : calls.extension,
          // Completion: the engine's names for the place, in the list's own order. In a
          // paper's writing the list is of notation, inside an equation (`notation.ts`).
          notation
            ? notationOf()
            : completionOf(() =>
                oncomplete === undefined
                  ? undefined
                  : {
                      at: oncomplete,
                      ...(onlater === undefined ? {} : { later: onlater }),
                      // What the note beside the statement that binds a frame says of it, after a
                      // run: its type, its rows and its variables.
                      note: (name) => {
                        const all = notes?.notes ?? [];
                        for (let at = all.length - 1; at >= 0; at -= 1) {
                          const one = all[at];
                          if (one?.main === name && one.place === "data") return one.sub;
                        }
                        return null;
                      },
                      foot: viewFoot,
                      card: () => oncardleft?.() ?? null,
                      closing: () => closing.on,
                      suggest: () => editing.suggest,
                    },
              ),
          // The word under the pointer: a function's usage, or what the language server says of
          // anything else, in its own words (the workspace reads the one out of the other).
          hoverTooltip(async (target, pos) => {
            if (onhover === undefined) return null;
            const line = target.state.doc.lineAt(pos);
            const shown = await onhover(line.number - 1, pos - line.from);
            if (shown === null) return null;
            return {
              pos,
              above: true,
              create: () => ({ dom: card(shown, line.number - 1, pos - line.from) }),
            };
          }),
          // (Until release 0.5, step 13, ⇧F1 showed the same card at the cursor. The column of
          // Help beside the script, which F1 opens, now says as much and more for the keyboard.)
          // In the margin editor a long line wraps, so that nothing reaches past it.
          inline === null
            ? wrapping.of(wrap ? EditorView.lineWrapping : [])
            : [
                tall,
                inlineOutput(),
                marginNotes(),
                errorLines(),
                runKey(),
                EditorView.lineWrapping,
                // A wrapped comment is continued under its own text (open decision #232, P2).
                language === "zeff" ? wrappedComments() : [],
              ],
          // Run from the keyboard: ⌘↵ and ⌘⇧↵ (Ctrl on Windows and Linux). Tab indents;
          // Escape and then Tab moves on to the next control, for those who use the keyboard alone.
          keymap.of([
            {
              key: "Mod-Enter",
              run: (target) => {
                if (onstatement === undefined) return run();
                onstatement(target.state.doc.lineAt(target.state.selection.main.head).number);
                return true;
              },
            },
            {
              // ⇧F1: the whole page of what the cursor is on, in the Help place.
              key: "Shift-F1",
              run: (target) => {
                if (onhelp === undefined) return false;
                const head = target.state.selection.main.head;
                const line = target.state.doc.lineAt(head);
                const name =
                  functionAt(line.text, head - line.from) ?? wordAt(line.text, head - line.from);
                // The name holds the cursor: it begins at or before it.
                const from =
                  name === null
                    ? head - line.from
                    : Math.max(0, line.text.lastIndexOf(name, head - line.from));
                onhelp(name ?? "", line.number - 1, from);
                return true;
              },
            },
            {
              // F1: Help beside the script, opened or closed. Where the editor has no column
              // (a file read only), the page of the name at the cursor, as before.
              key: "F1",
              run: (target) => {
                if (onbeside !== undefined) {
                  onbeside();
                  return true;
                }
                if (onhelp === undefined) return false;
                const head = target.state.selection.main.head;
                const line = target.state.doc.lineAt(head);
                const name =
                  functionAt(line.text, head - line.from) ?? wordAt(line.text, head - line.from);
                if (name !== null) {
                  const from = Math.max(0, line.text.lastIndexOf(name, head - line.from));
                  onhelp(name, line.number - 1, from);
                }
                return true;
              },
            },
            {
              // ⌥↵: the selection asked in the console, or the statement's name (#435, point 9).
              key: "Alt-Enter",
              run: (target) => {
                if (onask === undefined) return false;
                const { from, to, head } = target.state.selection.main;
                onask(target.state.doc.lineAt(head).number, target.state.sliceDoc(from, to));
                return true;
              },
            },
            {
              key: "Shift-Alt-Enter",
              run: (target) => {
                if (onunfold === undefined) return false;
                onunfold(target.state.doc.lineAt(target.state.selection.main.head).number);
                return true;
              },
            },
            { key: "Shift-Mod-Enter", run },
            // An equation where the cursor is: ⌃= on a Mac, where ⌥= types a sign, and Alt =
            // elsewhere, where Ctrl = is the browser's own key to draw the page larger.
            ...(onequation === undefined
              ? []
              : [
                  {
                    key: "Alt-=",
                    mac: "Ctrl-=",
                    run: () => {
                      onequation();
                      return true;
                    },
                  },
                ]),
            ...defaultKeymap,
            ...historyKeymap,
            indentWithTab,
          ]),
          EditorView.contentAttributes.of({
            ...(readOnly ? { "aria-readonly": "true" } : {}),
            "aria-label": label,
            "aria-description": "Press Escape and then Tab to leave the editor.",
            spellcheck: "false",
            autocapitalize: "off",
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onchange(update.state.doc.toString());
            if (update.selectionSet || update.docChanged) {
              const { main } = update.state.selection;
              const line = update.state.doc.lineAt(main.head);
              oncursor?.(line.number);
              onplace?.(line.number - 1, main.head - line.from);
              onselect?.(main.from, main.to);
              if (onchosen !== undefined && (!main.empty || chose)) {
                chose = !main.empty;
                onchosen(chose ? chosenIn(update.state.doc.toString(), main.from, main.to) : null);
              }
            }
          }),
          // After the script as typed is given on, so that the engine is asked about that text.
          language === "zeff" && !readOnly ? indentAsEngine(() => onindent) : [],
        ],
      }),
    });
    if (first !== null) {
      view.dispatch({
        changes: between(first.before, first.after),
        annotations: isolateHistory.of("full"),
      });
    }
    // The cursor begins at the top of the text.
    onselect?.(0, 0);
    onplace?.(0, 0);
    // Or stands where the reader left it, when this file was last shown.
    if (left !== null) {
      const within = (at: number) => Math.min(at, view?.state.doc.length ?? 0);
      view.dispatch({ selection: { anchor: within(left.anchor), head: within(left.head) } });
    }
    return () => {
      if (chose) onchosen?.(null);
      if (view !== null)
        onleave?.(view.state.selection.main.anchor, view.state.selection.main.head);
      view?.destroy();
      view = null;
    };
  });

  // The file's text changed from outside the editor (it was read, or another tab wrote it).
  $effect(() => {
    const now = text;
    // Only what differs is replaced, so that the cursor and the view stay where they were.
    const was = view?.state.doc.toString();
    if (view !== null && was !== undefined && was !== now) {
      const anew = untrack(() => laid);
      if (anew !== null && anew.before === was && anew.after === now) {
        view.dispatch({
          changes: [...anew.changes],
          annotations: isolateHistory.of("full"),
        });
        view.focus();
        return;
      }
      // A step of undo of its own (release 0.5, step 36): a restore, its undo and a change of
      // lines are not joined with what was typed just before, nor with one another.
      view.dispatch({
        changes: between(was, now),
        annotations: isolateHistory.of("full"),
      });
    }
  });

  // The notes of the margin, beside their statements, each time they change.
  $effect(() => {
    const shown = notes;
    if (view !== null && inline !== null) {
      view.dispatch({ effects: showNotes.of(shown) });
    }
  });

  // The language server's diagnostics, underlined where it places them, each with its code.
  $effect(() => {
    const told = diagnostics;
    if (view === null) return;
    const doc = view.state.doc;
    const at = (line: number, character: number) =>
      line + 1 > doc.lines
        ? doc.length
        : Math.min(doc.line(line + 1).from + character, doc.line(line + 1).to);
    const marked: Marked[] = told.map((one) => {
      const from = at(one.range.start.line, one.range.start.character);
      const to = Math.max(at(one.range.end.line, one.range.end.character), from);
      return {
        from,
        to: to === from ? Math.min(from + 1, doc.length) : to,
        severity: one.severity === 1 ? "error" : one.severity === 2 ? "warning" : "info",
        message: one.code === undefined ? one.message : `${one.code}: ${one.message}`,
      };
    });
    view.dispatch(setDiagnostics(view.state, marked));
  });

  // The errors of the engine's check, on their lines: taken when the text is the one that was
  // checked. A check of an earlier text is passed over, and the lines shown follow the
  // script as it is edited until the check of the text as it stands comes.
  $effect(() => {
    const told = errors;
    if (view === null) return;
    if (told !== null && told.text !== view.state.doc.toString()) return;
    view.dispatch({ effects: showErrors.of(told) });
  });

  // What the last run said of the lines: told once for each run, carried to the text as it
  // stands where the script has been edited since it ran.
  let ranBasis: string | null = null;
  $effect(() => {
    const told = runLines;
    if (view === null) return;
    const basis = told === null ? null : (told.basis ?? told.text);
    if (basis === ranBasis) return;
    ranBasis = basis;
    if (told === null) {
      view.dispatch({ effects: showRan.of(null) });
      return;
    }
    const now = view.state.doc.toString();
    view.dispatch({
      effects: showRan.of(
        told.text === now
          ? told
          : { ...told, text: now, errors: carried(told.errors, told.text, now) },
      ),
    });
  });

  // F8: the block of the line asked for opened, the one F8 opened before folded (#377, rule 7).
  $effect(() => {
    const asked = opening;
    if (view === null || asked === null || asked.count <= done.opening) return;
    done.opening = asked.count;
    const doc = view.state.doc;
    if (asked.line < 1 || asked.line > doc.lines) return;
    view.dispatch({ effects: openLine.of(doc.line(asked.line).from) });
  });

  // What is said of the text's lines, each time it changes.
  $effect(() => {
    const told = said;
    if (view !== null) view.dispatch({ effects: showSaid.of(told) });
  });

  // A line asked for (the error's trail, a section of the outline): the cursor put on it, and
  // it brought into view, a section's heading to the top.
  $effect(() => {
    const asked = reveal;
    if (view === null || asked === null || asked.count <= done.reveal) return;
    done.reveal = asked.count;
    const line = view.state.doc.line(Math.min(Math.max(asked.line, 1), view.state.doc.lines));
    const at = Math.min(line.from + Math.max((asked.column ?? 1) - 1, 0), line.to);
    view.dispatch({
      selection: { anchor: at },
      effects: EditorView.scrollIntoView(at, { y: asked.top ? "start" : "center" }),
    });
    view.focus();
  });

  // A statement from the console line, put in at the cursor.
  let inserted = 0;
  $effect(() => {
    const asked = inserting;
    if (view === null || asked === null || asked.count === inserted) return;
    inserted = asked.count;
    const state = view.state;
    // An edit made in Variables names the line it goes after (release 0.4, step 9): it is
    // written on a line of its own under that one, wherever the cursor is.
    if (asked.after !== undefined) {
      const under = state.doc.line(Math.max(1, Math.min(asked.after, state.doc.lines)));
      const written = `\n${asked.text}`;
      view.dispatch({
        changes: { from: under.to, insert: written },
        selection: { anchor: under.to + written.length },
        scrollIntoView: true,
        userEvent: "input.paste",
      });
      view.focus();
      oninserted?.(asked.count);
      return;
    }
    const line =
      asked.on === undefined
        ? state.doc.lineAt(state.selection.main.head)
        : state.doc.line(Math.max(1, Math.min(asked.on, state.doc.lines)));
    const blank = line.text.trim() === "";
    const from = blank ? line.from : line.to;
    const insert = blank ? asked.text : `\n${asked.text}`;
    view.dispatch({
      changes: { from, to: blank ? line.to : line.to, insert },
      selection: { anchor: from + insert.length },
      scrollIntoView: true,
      userEvent: "input.paste",
    });
    view.focus();
    oninserted?.(asked.count);
  });

  $effect(() => {
    const asked = takingback;
    if (view === null || asked === null || asked.count <= done.takingback) return;
    done.takingback = asked.count;
    undo(view);
    // An editor made anew since has nothing to undo: the text is put back.
    const now = view.state.doc.toString();
    if (now !== asked.before) {
      view.dispatch({ changes: { from: 0, to: now.length, insert: asked.before } });
    }
  });

  // Run to here on the statements' line numbers, each time they change.
  $effect(() => {
    const offered = runto;
    if (view !== null && inline !== null) {
      view.dispatch({ effects: showRunTo.of(offered) });
    }
  });

  // After a statement is run alone the cursor moves on to the next one. The view is not
  // moved with it: it follows the statement's result (`MarginPane.svelte`). After the last
  // statement the cursor goes to an empty line under it, which is added where there is none
  // (open decision #257, as amended on 3 December 2026): an edit as typing is, undone by ⌘Z.
  $effect(() => {
    const asked = advance;
    if (asked === null || view === null || asked.count <= done.advance) return;
    done.advance = asked.count;
    const doc = view.state.doc;
    const statements = runkey?.statements ?? null;
    const lines = doc.toString().split("\n");
    const from = Math.min(asked.from, doc.lines);
    const next = nextStatement(statements, lines, from);
    if (next !== null) {
      if (next <= doc.lines) view.dispatch({ selection: { anchor: doc.line(next).from } });
      return;
    }
    const under = afterLast(statements, lines, from);
    if (under === null) return;
    if (!under.add) {
      view.dispatch({ selection: { anchor: doc.line(under.line).from } });
      return;
    }
    // A line added at the end of the statement's last line, as Return there adds one: the
    // statement's result stays with the statement, and the new line is under it.
    const at = doc.line(Math.min(under.line - 1, doc.lines)).to;
    view.dispatch({
      changes: { from: at, insert: "\n" },
      selection: { anchor: at + 1 },
      userEvent: "input",
    });
  });

  // A run takes away the list of names and the usage of the call (found in use on 3 December
  // 2026: after ⌘↵ inside a call's brackets the usage stayed, over the head of the new
  // result). Once, as the run begins: what is opened while it goes is left.
  let ran = false;
  $effect(() => {
    const running = runkey?.running ?? false;
    if (running === ran) return;
    ran = running;
    if (!running || view === null) return;
    closeCompletion(view);
    calls.clear(view);
  });

  // The run key on the cursor's line, each time what it stands on changes.
  $effect(() => {
    const offered = runkey;
    if (inline === null) return;
    view?.dispatch({ effects: showRunKey.of(offered) });
  });

  // The blocks of the last run, drawn under their statements each time they change.
  $effect(() => {
    const output = inline;
    if (view !== null && output !== null) {
      view.dispatch({ effects: showOutput.of(output) });
    }
  });
</script>

<div class="editor" bind:this={host}>{@render over?.()}</div>

<style>
  .editor {
    flex: 1;
    min-height: 0;
    min-width: 0;
    /* What is drawn over the script (the call's card) is placed from its corner. */
    position: relative;
  }
</style>
