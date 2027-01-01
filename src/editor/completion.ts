// The list of completions in the script's editor (release 0.3.2, steps 6 and 7; open decision
// #262, as amended from the mockup; release 0.5, step 38; open decision #404): when it opens, what it shows, how it looks, and what
// taking a name writes. The names are asked of the engine's language server for the place the
// word begins at, so that the answer is everything that may stand there; which of them are
// found by what was typed, in what order, and what is said of each is `complete.ts`'s.
import {
  acceptCompletion,
  autocompletion,
  closeCompletion,
  completionStatus,
  currentCompletions,
  insertBracket,
  selectedCompletion,
  startCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { Prec, type EditorState, type Extension } from "@codemirror/state";
import { EditorView, ViewPlugin, keymap, tooltips, type ViewUpdate } from "@codemirror/view";
import type { CompletionItem } from "../app/workspace-state.svelte";
import type { Suggest } from "../theme/editing";
import {
  atValues,
  calledIn,
  footOf,
  graphItems,
  inCall,
  isNewName,
  labelOf,
  opens,
  ordered,
  toldOf,
  wordOf,
  written,
  writtenBy,
  type About,
  type Place,
  type Row,
  type Uses,
} from "./complete";
import { beside, roomFor } from "./list-place";
import { graphAt } from "./zeff";

/** What the editor asks of the language server, and what it knows of the script's names. */
export interface Asks {
  /** What may stand at a place of the script. */
  at: (line: number, character: number) => Promise<CompletionItem[]>;
  /**
   * What may follow a name, read at the end of the script with one line left out: for a
   * name bound further down than the line being written.
   */
  later?: (name: string, line: number) => Promise<CompletionItem[]>;
  /** What the note beside the statement that binds a name says after a run. */
  note?: (name: string) => string | null;
  /**
   * Where the view that holds the editor ends, down the window: the list ends there too. One
   * browser draws nothing of the list past it, and the window's foot is under it.
   */
  foot?: () => number;
  /** Where the call's card begins, from the window's left; `null` while none is shown. */
  card?: () => number | null;
  /** Whether brackets are closed as they are typed (release 0.3.2, step 3). */
  closing?: () => boolean;
  /**
   * When the list opens by itself, which the reader chooses in Settings (release 0.4, step
   * 15; open decisions #300, point 3, and #404, point 7).
   */
  suggest?: () => Suggest;
}

/** The names taken from the list in this visit, the latest first. */
const accepted: string[] = [];

function taken(name: string): void {
  const at = accepted.indexOf(name);
  if (at >= 0) accepted.splice(at, 1);
  accepted.unshift(name);
  accepted.length = Math.min(accepted.length, 50);
}

const WORD = /[\p{L}\p{N}_]*/u;
const ONLY_WORD = /^[\p{L}\p{N}_]*$/u;
const NUMBER = /^\p{N}/u;
/** A name that stands alone before a dot: not after another dot, a word or a closing bracket. */
const NAME_AND_DOT = /(?:^|[^.\p{L}\p{N}_)\]])([\p{L}_][\p{L}\p{N}_]*)\.$/u;
/** A name that stands alone before a method and its bracket: `wages.mean`. */
const NAME_AND_METHOD =
  /(?:^|[^.\p{L}\p{N}_)\]])([\p{L}_][\p{L}\p{N}_]*)\s*\.\s*[\p{L}_][\p{L}\p{N}_]*$/u;

/** Whether a script binds a name by `let` in a stretch of its text, and on which line of it. */
function boundIn(text: string, name: string): number | null {
  const all = [
    ...text.matchAll(new RegExp(`(?:^|\\n)[ \\t]*let\\s+${name}(?![\\p{L}\\p{N}_])`, "gu")),
  ];
  const last = all[all.length - 1];
  if (last === undefined) return null;
  const upTo = text.slice(0, last.index + last[0].length);
  return upTo.split("\n").length;
}

/**
 * The frame a call is on, where it is a name of the script: the name before the method whose
 * bracket the place is inside, looked for outwards through the brackets still open. Brackets
 * in a text between quotes are counted as any other, which a line of a script survives.
 */
function frameOf(before: string): string | null {
  let depth = 0;
  for (let at = before.length - 1; at >= 0; at -= 1) {
    const c = before[at];
    if (c === ")" || c === "]" || c === "}") depth += 1;
    else if (c === "[" || c === "{") depth = Math.max(0, depth - 1);
    else if (c === "(") {
      if (depth > 0) depth -= 1;
      else {
        const found = NAME_AND_METHOD.exec(before.slice(Math.max(0, at - 200), at).trimEnd());
        if (found !== null) return found[1] as string;
      }
    }
  }
  return null;
}

/** What is kept of a row for the list to draw it: the row, and the line at the list's foot. */
interface Drawn {
  row: Row;
  foot: string;
  /** Whether it is the only row: the foot then says its label, and it has no panel. */
  alone: boolean;
}
const drawn = new WeakMap<Completion, Drawn>();

/** A text in which a stretch between backticks is code, as nodes. */
function withCode(text: string): Node[] {
  return text.split(/`([^`]+)`/).map((part, at) => {
    if (at % 2 === 0) return document.createTextNode(part);
    const code = document.createElement("code");
    code.textContent = part;
    return code;
  });
}

/** The panel beside the list, for the row that is marked. */
function panel(told: ReturnType<typeof toldOf>, kind: string): HTMLElement {
  const dom = document.createElement("div");
  dom.className = "cm-zemp-told";
  dom.dataset["testid"] = "completion-told";
  dom.dataset["kind"] = kind;
  const head = document.createElement("div");
  head.className = "told-head";
  head.textContent = told.head;
  dom.append(head);
  if (told.says !== "") {
    const says = document.createElement("p");
    says.className = "told-says";
    says.append(...withCode(told.says));
    dom.append(says);
  }
  if (told.facts.length > 0) {
    const facts = document.createElement("dl");
    facts.className = "told-facts";
    for (const [name, value] of told.facts) {
      const term = document.createElement("dt");
      term.textContent = name;
      const is = document.createElement("dd");
      is.textContent = value;
      facts.append(term, is);
    }
    dom.append(facts);
  }
  if (told.code !== "") {
    const code = document.createElement("pre");
    code.className = "told-code";
    code.textContent = told.code.trimEnd();
    dom.append(code);
  }
  return dom;
}

/** The keys that move in the list and take a name, said at its foot. */
const KEYS = "↑↓, Tab or ↵";
/** And those that take the one name there is. */
const KEYS_OF_ONE = "Tab or ↵";

/**
 * The list's foot: how many names are found, and the keys. It is drawn in the room the list
 * leaves for it (its padding), so that the list has its whole height from the moment it opens.
 */
const foot = ViewPlugin.fromClass(
  class {
    constructor(readonly view: EditorView) {}

    update(update: ViewUpdate) {
      if (completionStatus(update.state) === null) return;
      const first = currentCompletions(update.state)[0];
      const of = first === undefined ? undefined : drawn.get(first);
      this.view.requestMeasure({
        key: this,
        read: () => this.view.dom.ownerDocument.querySelector(".cm-tooltip-autocomplete"),
        write: (list) => {
          if (list === null || of === undefined) return;
          let line = list.querySelector<HTMLElement>(":scope > .cm-zemp-foot");
          if (line === null) {
            line = document.createElement("div");
            line.className = "cm-zemp-foot";
            line.dataset["testid"] = "completion-foot";
            const count = document.createElement("span");
            count.className = "foot-count";
            const keys = document.createElement("span");
            keys.className = "foot-keys";
            line.append(count, keys);
            list.append(line);
          }
          const [count, keys] = line.children as unknown as [HTMLElement, HTMLElement];
          const named = of.alone ? KEYS_OF_ONE : KEYS;
          if (count.textContent !== of.foot) count.textContent = of.foot;
          if (keys.textContent !== named) keys.textContent = named;
          line.classList.toggle("of-one", of.alone);
        },
      });
    }
  },
);

/** Take a row: write it in place of the word, as `writtenBy` says. */
function take(target: EditorView, row: Row, start: number, end: number, closing: boolean): void {
  // The whole word is replaced, with the letters of it after the cursor.
  const state: EditorState = target.state;
  const tail = state.sliceDoc(end, state.doc.lineAt(end).to);
  const rest = WORD.exec(tail)?.[0].length ?? 0;
  const written = writtenBy(row, tail.slice(rest));
  const name = state.update({
    changes: { from: start, to: end + rest, insert: written.insert },
    selection: { anchor: start + written.cursor },
  });
  if (!written.pair) {
    target.dispatch({
      changes: name.changes,
      selection: name.newSelection,
      scrollIntoView: true,
      userEvent: "input.complete",
    });
  } else {
    // The brackets of a function, as a bracket typed by hand is closed: the closing one is
    // stepped over when it is typed. Where brackets are not closed as typed, the opening
    // one alone, as the reader would have it.
    const pair = closing ? insertBracket(name.state, "(") : null;
    if (pair !== null) {
      target.dispatch({
        changes: name.changes.compose(pair.changes),
        selection: pair.newSelection,
        effects: pair.effects,
        scrollIntoView: true,
        userEvent: "input.complete",
      });
    } else {
      const at = start + written.insert.length;
      target.dispatch({
        changes: name.changes.compose(name.state.changes({ from: at, insert: "(" })),
        selection: { anchor: at + 1 },
        scrollIntoView: true,
        userEvent: "input.complete",
      });
    }
  }
  taken(row.name);
  // After the name of an argument, `se: `, what it takes is offered at once.
  if (row.kind === "option") setTimeout(() => startCompletion(target), 0);
}

/**
 * Where there is nothing to offer for a place, and more has been typed since the engine was
 * asked about it: an answer with no names, which nothing typed keeps. The list replays what
 * was typed meanwhile on an answer, and asks again where the cursor now is when the answer
 * does not survive it. A plain "nothing" it takes as the end, with the place the cursor has
 * come to never asked about: `recent` typed, the engine asked, the dot typed before it had
 * answered, and no list after the dot until one more letter. Seen as a test failing now and
 * then in WebKit on a slow machine (16 to 24 December 2026), where the answer takes longest.
 */
function typedOn(context: CompletionContext): CompletionResult | null {
  const now = context.view?.state;
  if (context.aborted || now === undefined || now.selection.main.head <= context.pos) return null;
  return { from: context.pos, options: [], filter: false, update: () => null };
}

/**
 * ↵ where the row marked is the word as it stands: taking it would write nothing, and the key
 * would be lost. The list goes, and the key is the editor's: a new line (release 0.5, step 38).
 * The list opens after one letter, so that `let b = a` and ↵ would otherwise stay on its line.
 */
function onward(target: EditorView): boolean {
  if (completionStatus(target.state) !== "active") return false;
  const marked = selectedCompletion(target.state);
  const row = marked === null ? undefined : drawn.get(marked)?.row;
  if (row === undefined) return false;
  const { head, empty } = target.state.selection.main;
  const line = target.state.doc.lineAt(head);
  const typed = /[\p{L}\p{N}_]*$/u.exec(line.text.slice(0, head - line.from))?.[0] ?? "";
  const rest = WORD.exec(line.text.slice(head - line.from))?.[0] ?? "";
  if (empty && rest === "" && written(row, typed)) closeCompletion(target);
  return false;
}

/** The completion of a script, asking through `asks` (none while there is no engine to ask). */
export function completionOf(asks: () => Asks | undefined): Extension {
  /**
   * Where the word began that ⌃Space was pressed at. The library takes every list after it as
   * asked for, until one is closed: a space or a comma typed then brought the list back, and ↵
   * took its first row (release 0.5, step 38). A list is asked for at its own word alone.
   */
  let askedAt = -1;
  const asking = (target: EditorView): boolean => {
    const { head } = target.state.selection.main;
    const line = target.state.doc.lineAt(head);
    const word = /[\p{L}\p{N}_]*$/u.exec(line.text.slice(0, head - line.from))?.[0] ?? "";
    askedAt = head - word.length;
    return false;
  };
  const answer = async (context: CompletionContext): Promise<CompletionResult | null> => {
    const asked = asks();
    if (asked === undefined) return null;
    const state = context.state;
    const from = context.matchBefore(WORD)?.from ?? context.pos;
    const typed = state.sliceDoc(from, context.pos);
    const explicit = context.explicit && from === askedAt;
    // A number being typed is no name.
    if (NUMBER.test(typed)) return null;
    // What stands before the word, spaces and line ends passed over: a dot, or the colon
    // after an argument's name.
    const lead = state.sliceDoc(Math.max(0, from - 400), from).trimEnd();
    const dot = lead.endsWith(".");
    // Asked for by ⌃Space, the list always opens. By itself it opens after one letter of a
    // name, and with none only after a dot, or after a name whose values are a fixed list.
    if (!explicit && typed === "" && !dot && !lead.endsWith(":")) return null;
    // (An argument's name taken from a list that was asked for is followed by its values.)
    const chosen = asked.suggest?.() ?? "typing";
    const suggest = chosen === "key" && context.explicit && lead.endsWith(":") ? "typing" : chosen;
    if (!explicit && suggest === "key" && !dot) return null;
    const line = state.doc.lineAt(from);
    // The name of something new, after `let`, is none of the names there are.
    if (!explicit && isNewName(state.sliceDoc(line.from, from))) return null;
    // Inside a causal graph's block no function may stand: what may, the script says.
    const graph = dot ? null : graphAt(state.doc.toString(), from);
    let items =
      graph !== null ? graphItems(graph) : await asked.at(line.number - 1, from - line.from);
    if (context.aborted) return null;
    // After a name bound further down the script, which the engine cannot type where
    // it stands, it offers every function that takes a first argument, a plot's methods
    // among a frame's. The name is asked about again where the script has bound it.
    const above = state.sliceDoc(0, line.from);
    const name = dot ? NAME_AND_DOT.exec(lead)?.[1] : undefined;
    if (
      graph === null &&
      name !== undefined &&
      asked.later !== undefined &&
      boundIn(above, name) === null &&
      boundIn(state.sliceDoc(line.to), name) !== null
    ) {
      const later = await asked.later(name, line.number - 1);
      if (context.aborted) return null;
      if (later.length > 0 && later.length < items.length) items = later;
    }
    // A row is made once for each name of the answer, and kept as the word is written on:
    // the row the reader has marked stays marked while it is still in the list.
    const options = new Map<CompletionItem, Completion>();
    const place: Place = dot ? "dot" : inCall(items) ? "call" : "start";
    const values = atValues(lead, items);
    if (!explicit && !opens(typed, place, values, suggest)) return null;
    const called = calledIn(state.doc.toString());
    const uses: Uses = {
      accepted: accepted.slice(),
      called: place === "dot" ? called.methods : called.all,
    };
    const about: About = {
      frame: place === "call" ? frameOf(state.sliceDoc(Math.max(0, from - 2000), from)) : null,
      boundOn: (bound) => boundIn(above, bound),
      note: (bound) => asked.note?.(bound) ?? null,
    };
    // How many names the place has, with nothing typed (`3 match "va", 70 methods in all`):
    // after a dot they are the methods, a record's fields being counted apart.
    const whole = ordered(items, "", place, uses);
    const all = place === "dot" ? whole.filter((row) => row.kind !== "field").length : whole.length;

    const build = (typed: string, from: number): CompletionResult | null => {
      const rows = ordered(items, typed, place, uses);
      if (rows.length === 0) return null;
      // The one name there is, already written whole: there is nothing to offer.
      if (!explicit && rows.length === 1 && rows[0]?.name === typed) return null;
      const alone = rows.length === 1;
      const label = alone ? labelOf(toldOf(rows[0] as Row, about)) : "";
      const said = label === "" ? footOf(rows, typed, place, all) : label;
      const shown = rows.map((row) => {
        let option = options.get(row.item);
        if (option === undefined) {
          option = {
            label: row.name,
            // What is said of the row beside the list, while it is the one marked; of the
            // only row, its label stands in the foot.
            info: (shown) =>
              drawn.get(shown)?.alone === true ? null : panel(toldOf(row, about), row.kind),
            apply: (target, _completion, start, end) =>
              take(target, row, start, end, asked.closing?.() ?? true),
          };
          options.set(row.item, option);
        }
        // The letters marked and the foot's line are of this drawing of the list.
        drawn.set(option, { row, foot: said, alone });
        return option;
      });
      return {
        from,
        options: shown,
        // The order and the names found are decided here, not by the list.
        filter: false,
        getMatch: (option) => drawn.get(option)?.row.match ?? [],
        // As the word is written on, the same answer is put in order again: the place
        // is the same, and nothing is asked a second time.
        update: (_current, start, _to, now) => {
          const written = now.state.sliceDoc(start, now.pos);
          if (!ONLY_WORD.test(written) || NUMBER.test(written)) return null;
          // Deleted back to where the list would not have opened, it goes.
          if (!explicit && !opens(written, place, values, suggest)) return null;
          return build(written, start);
        },
      };
    };
    return build(typed, from);
  };
  const source = async (context: CompletionContext): Promise<CompletionResult | null> =>
    (await answer(context)) ?? typedOn(context);
  return [
    Prec.highest(
      keymap.of([
        { key: "Enter", run: onward },
        // The library's own keys that open the list, which then do so.
        { key: "Ctrl-Space", run: asking },
        { mac: "Alt-`", run: asking },
        { mac: "Alt-i", run: asking },
      ]),
    ),
    autocompletion({
      activateOnTyping: true,
      // The pause after a letter, so that the list does not come and go while one types fast.
      activateOnTypingDelay: 100,
      // The panel at the list's right, or under it: never to its left, over the code.
      positionInfo: (view, list, row, panel, space) => {
        const cursor = view.coordsAtPos(view.state.selection.main.head);
        const above = cursor !== null && list.bottom <= (cursor.top + cursor.bottom) / 2;
        return beside({ list, row, panel, space, above, card: asks()?.card?.() ?? null });
      },
      override: [source],
      // A row is the name and one word for its kind: no drawing before it, no usage in it.
      icons: false,
      addToOptions: [
        {
          render: (completion) => {
            const row = drawn.get(completion)?.row;
            if (row === undefined) return null;
            const word = document.createElement("span");
            word.className = "cm-zemp-kind";
            word.textContent = wordOf(row);
            return word;
          },
          position: 80,
        },
      ],
    }),
    // The list stays under the line while a few of its rows fit there.
    tooltips({
      tooltipSpace: (view) => {
        const page = view.dom.ownerDocument.documentElement;
        const foot = Math.min(page.clientHeight, asks()?.foot?.() ?? page.clientHeight);
        const space = { top: 0, left: 0, right: page.clientWidth, bottom: foot };
        const listed = completionStatus(view.state) === "active";
        return roomFor(space, listed ? view.coordsAtPos(view.state.selection.main.head) : null);
      },
    }),
    // Tab takes the row that is marked, as Return does; with no list open it indents.
    Prec.highest(keymap.of([{ key: "Tab", run: acceptCompletion }])),
    foot,
  ];
}
