// The usage of the call the cursor is in, for the call's card in the notes' column and the
// strip at the foot of the script (release 0.5, steps 38 and 39; open decision #404, points
// 4, 6 and 8): which call it is, when each of the two is shown, where the card stands, the
// faint bar along the call's lines, and what Escape and ⌃⇧Space do. The usage is the engine's
// word, asked of its language server at each move; which arguments the call writes, and which
// is being written, is read from the text (`card.ts`), so that the card and the strip say the
// same. Both are the place's to draw (`CallCard.svelte`, `CallStrip.svelte`).
//
// The card is there while the cursor is inside a call's brackets, on whichever of its lines,
// and is that of a call inside it while the cursor is there. The strip comes when something
// is written inside a call and stays while the cursor is in it: only moving the cursor
// through a script that is written brings no strip. Both go when the call is closed or left,
// when a run begins, and on Escape; after Escape they stay away from that call until ⌃⇧Space.
// Which of the two is drawn is the reader's choice in Settings (step 40; point 7), and where
// the card is drawn ⌃⇧Space moves the keyboard into it.
//
// The engine is asked just inside the call's own bracket, where it answers for that call
// whatever stands between the bracket and the cursor: between plain brackets or the braces of
// a record inside a call it gives no usage at the cursor itself. Where it has no usage for
// the innermost call (a function of the script's own), the call round it is shown.
// (Until step 38 the usage stood in a box under the line, which hid the lines under it: open
// decision #262.)
import { currentCompletions } from "@codemirror/autocomplete";
import { Prec, RangeSet, StateEffect, StateField, type Extension } from "@codemirror/state";
import { EditorView, GutterMarker, ViewPlugin, gutterLineClass, keymap } from "@codemirror/view";
import type { ViewUpdate } from "@codemirror/view";
import { callsAround, type Call } from "../help/call";
import { functionOf, listed, nowOf, paramsOf, type Param } from "./card";
import { noteAt } from "./margin";
import type { Usage } from "./usage";

export type { Usage } from "./usage";

/** The call the cursor is in, as the card and the strip are given it. */
export interface Calling {
  /** The engine's usage of the call, with the argument the reading says is being written. */
  usage: Usage;
  /** The call as it stands in `text`, and where the cursor is. */
  call: Call;
  at: number;
  text: string;
  /** Whether the strip shows it: something was written inside the call. */
  strip: boolean;
  /**
   * Where the card begins, in pixels from the editor's top: at the line the call begins on,
   * or one row lower where that line has the statement's own note, which stays in view.
   */
  top: number;
}

/**
 * How many lines are kept clear between the line being written and the strip. Two are asked
 * for (#404, point 6); with five the list of names, and most panels, have their room under it.
 */
const KEPT = 5;

/** The lines of the call shown, for the bar along them: set from the call's first and last place. */
const setBar = StateEffect.define<{ from: number; to: number } | null>();

class CallLine extends GutterMarker {
  override elementClass = "cm-zemp-call-gutter";
}
const callLine = new CallLine();

const bar = StateField.define<RangeSet<GutterMarker>>({
  create: () => RangeSet.empty,
  update(lines, transaction) {
    let now = lines.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(setBar)) continue;
      const { doc } = transaction.state;
      if (effect.value === null) now = RangeSet.empty;
      else {
        const first = doc.lineAt(Math.min(effect.value.from, doc.length)).number;
        const last = doc.lineAt(Math.min(effect.value.to, doc.length)).number;
        const marks = [];
        for (let line = first; line <= last; line += 1) {
          marks.push(callLine.range(doc.line(line).from));
        }
        now = RangeSet.of(marks);
      }
    }
    return now;
  },
  provide: (field) => gutterLineClass.from(field),
});

const look = EditorView.theme({
  // A faint bar along the lines of the call whose card is shown, at the left edge where the
  // cursor's line has its own in full colour. Its colour is the place's to give, while the
  // card is drawn: the bar says which lines the card is of.
  ".cm-lineNumbers .cm-zemp-call-gutter:not(.cm-activeLineGutter)": {
    boxShadow: "inset 3px 0 0 var(--zemp-call-bar, transparent)",
  },
});

class Calls {
  /** What is shown, as it was last told, and the call asked for that is not yet placed. */
  private shown: Calling | null = null;
  private next: Calling | null = null;
  /** Whether something was written in the call shown, and the outermost call then round it. */
  private strip = false;
  private outer: number | null = null;
  /** The calls Escape was pressed in, by where their brackets stand. */
  private away: number[] = [];
  private asked = 0;
  private gone = false;

  constructor(
    private readonly view: EditorView,
    private readonly ask: (line: number, character: number) => Promise<Usage | null>,
    private readonly tell: (calling: Calling | null) => void,
  ) {}

  update(update: ViewUpdate): void {
    if (update.docChanged) {
      this.away = this.away.map((at) => update.changes.mapPos(at, 1));
      if (this.outer !== null) this.outer = update.changes.mapPos(this.outer, 1);
    }
    if (update.docChanged || update.selectionSet) {
      const wrote = update.transactions.some(
        (one) => one.docChanged && (one.isUserEvent("input") || one.isUserEvent("delete")),
      );
      this.look(wrote);
    } else if (update.geometryChanged || update.viewportChanged) {
      this.measure();
    }
  }

  /** The call the cursor is in asked for, where it was not sent away. */
  private look(wrote: boolean): void {
    const { state } = this.view;
    const text = state.doc.toString();
    const at = state.selection.main.head;
    this.away = this.away.filter((open) => text[open] === "(");
    const around = callsAround(text, at);
    const outer = around.at(-1)?.open ?? null;
    // The strip: on writing, and then while the cursor stays inside the same call.
    if (wrote) this.strip = outer !== null;
    else if (outer === null || outer !== this.outer) this.strip = false;
    this.outer = outer;
    if (around.length === 0) {
      this.clear();
      return;
    }
    this.asked += 1;
    const asked = this.asked;
    // Asked once this change has been passed on, so that the server reads the text with it.
    setTimeout(() => {
      void (async () => {
        for (const call of around) {
          if (asked !== this.asked || this.gone) return;
          // A call sent away is not shown, nor is the call round it in its place.
          if (this.away.includes(call.open)) break;
          const line = state.doc.lineAt(call.open + 1);
          const usage = await this.ask(line.number - 1, call.open + 1 - line.from);
          if (asked !== this.asked || this.gone) return;
          if (usage === null || functionOf(usage.usage) !== call.name) continue;
          let active: number | null = null;
          if (listed(usage)) {
            const params = paramsOf(usage, call.dotted);
            const now = nowOf(params, call, at);
            active = now === null ? null : (params[now] as Param).part;
          }
          this.next = { usage: { ...usage, active }, call, at, text, strip: this.strip, top: 0 };
          this.measure();
          return;
        }
        this.put(null);
      })();
    }, 0);
  }

  /**
   * Where the card stands measured, and the call told with it: the call just asked for, or
   * the one shown, where only the lines have moved. One measuring at a time: a later one
   * takes the place of one not yet made, and is of the newest call.
   */
  private measure(): void {
    const asked = this.asked;
    this.view.requestMeasure({
      key: this,
      read: (view) => {
        const calling = this.next ?? this.shown;
        if (calling === null) return null;
        const from = Math.min(calling.call.from, view.state.doc.length);
        const block = view.lineBlockAt(from);
        const top = block.top + view.documentTop - view.dom.getBoundingClientRect().top;
        const under = noteAt(view.state, from) ? view.defaultLineHeight : 0;
        return { calling, top: Math.round(top + under) };
      },
      write: (found) => {
        // Cleared, or asked anew, while it was measured: what was measured is not shown.
        if (found === null || this.gone || asked !== this.asked) return;
        if (this.next === found.calling) this.next = null;
        this.put({ ...found.calling, top: found.top });
      },
    });
  }

  /** What is shown told, and the bar set along its lines, once no update is going. */
  private put(calling: Calling | null): void {
    const was = this.shown;
    this.shown = calling;
    if (
      was === calling ||
      (was !== null &&
        calling !== null &&
        was.top === calling.top &&
        was.at === calling.at &&
        was.text === calling.text &&
        was.strip === calling.strip &&
        was.usage.usage === calling.usage.usage &&
        was.usage.active === calling.usage.active)
    ) {
      return;
    }
    this.tell(calling);
    const lines = calling === null ? null : { from: calling.call.from, to: calling.call.end };
    if (
      lines?.from === was?.call.from &&
      lines?.to === was?.call.end &&
      was?.text === calling?.text
    ) {
      return;
    }
    // Set apart from this turn: an update of the editor may be going.
    void Promise.resolve().then(() => {
      if (!this.gone) this.view.dispatch({ effects: setBar.of(lines) });
    });
  }

  /** Nothing shown, and an answer still on its way not waited for. */
  clear(): void {
    this.asked += 1;
    this.strip = false;
    this.next = null;
    if (this.shown !== null) this.put(null);
  }

  /** Escape: the card and the strip go, and stay away from this call. */
  sendAway(): boolean {
    if (this.shown === null) return false;
    this.away.push(this.shown.call.open);
    this.clear();
    return true;
  }

  /** ⌃⇧Space: the card and the strip of the call the cursor is in, sent away or not yet shown. */
  bring(): boolean {
    const { state } = this.view;
    const around = callsAround(state.doc.toString(), state.selection.main.head);
    if (around.length === 0) return false;
    this.away = this.away.filter((open) => !around.some((call) => call.open === open));
    this.look(true);
    return true;
  }

  destroy(): void {
    this.gone = true;
    this.asked += 1;
    if (this.shown !== null) {
      this.shown = null;
      this.tell(null);
    }
  }
}

/**
 * The usage of calls: `ask` is told a place and gives the usage there, or none; `tell` is
 * given the call to show. `covered` is how many pixels of the view's foot the strip lies
 * over: the line being written is kept clear of it (`KEPT`). `enter` moves the keyboard into
 * the card where one is drawn, and says whether it did.
 */
export function usageOfCalls(
  ask: (line: number, character: number) => Promise<Usage | null>,
  tell: (calling: Calling | null) => void,
  covered: () => number,
  enter: () => boolean,
): { extension: Extension; clear: (view: EditorView) => void } {
  const plugin = ViewPlugin.define((view) => new Calls(view, ask, tell));
  return {
    extension: [
      plugin,
      bar,
      look,
      // Escape closes the list first and the card or the strip next (point 8), and then goes on to do what
      // it does in the editor. It is asked here before the list's own keys: a list the library
      // is still waiting for takes the key as an open one does, though none is seen.
      Prec.highest(
        keymap.of([
          {
            key: "Escape",
            run: (view) => {
              if (currentCompletions(view.state).length === 0) view.plugin(plugin)?.sendAway();
              return false;
            },
          },
        ]),
      ),
      keymap.of([
        {
          key: "Ctrl-Shift-Space",
          run: (view) => enter() || (view.plugin(plugin)?.bring() ?? false),
        },
      ]),
      EditorView.scrollMargins.of((view) => {
        const over = covered();
        return over === 0 ? null : { bottom: over + KEPT * view.defaultLineHeight };
      }),
    ],
    clear: (view) => view.plugin(plugin)?.clear(),
  };
}
