// The usage of the call being written, for the strip at the foot of the script (release 0.5,
// step 38; open decision #404, points 6 and 8): which call the cursor is in, when its usage is
// shown, and what Escape and ⌃⇧Space do. What is shown is the engine's word, asked of its
// language server at each move; the strip itself is the place's to draw (`CallStrip.svelte`).
//
// The usage comes when something is written inside a call: its bracket opened, a name taken
// from the list with its brackets, an argument changed. It stays while the cursor is in the
// call, on whichever of its lines, and is that of a call inside it while the cursor is there.
// It goes when the call is closed or left, when a run begins, and on Escape; after Escape it
// stays away from that call until ⌃⇧Space. Only moving the cursor through a script that is
// written shows nothing. (Until this step it stood in a box under the line, which hid the
// lines under it: open decision #262.)
import { currentCompletions } from "@codemirror/autocomplete";
import { Prec, type Extension } from "@codemirror/state";
import { EditorView, ViewPlugin, keymap, type ViewUpdate } from "@codemirror/view";
import { openAt } from "./calls";

export interface Usage {
  /** The usage as the engine writes it: `data.reg(formula, fe: Terms, …)`. */
  usage: string;
  /** Where each of its arguments stands in it, as offsets. */
  parts: [number, number][];
  /** Which of them the cursor is at, or `null`. */
  active: number | null;
  summary: string;
}

/**
 * How many lines are kept clear between the line being written and the strip. Two are asked
 * for (#404, point 6); with five the list of names, and most panels, have their room under it.
 */
const KEPT = 5;

class Calls {
  /** The brackets round the cursor when the usage was last asked for. */
  private open: number[] = [];
  private shown = false;
  /** The calls Escape was pressed in, by where their brackets stand. */
  private away: number[] = [];
  private asked = 0;

  constructor(
    private readonly view: EditorView,
    private readonly ask: (line: number, character: number) => Promise<Usage | null>,
    private readonly tell: (usage: Usage | null) => void,
  ) {}

  update(update: ViewUpdate): void {
    if (!update.docChanged && !update.selectionSet) return;
    if (update.docChanged) {
      const moved = (at: number) => update.changes.mapPos(at, 1);
      this.away = this.away.map(moved);
      this.open = this.open.map(moved);
    }
    const wrote = update.transactions.some(
      (one) => one.docChanged && (one.isUserEvent("input") || one.isUserEvent("delete")),
    );
    if (!this.shown && !wrote) return;
    const before = this.open;
    this.read();
    // Left: the cursor has gone to a place that is not inside the same brackets.
    if (this.open.length === 0 || (!wrote && this.open[0] !== before[0])) this.clear();
    else this.look();
  }

  /** The brackets round the cursor, and of the calls sent away those that still stand. */
  private read(): void {
    const { state } = this.view;
    this.open = openAt(state.doc.toString(), state.selection.main.head);
    this.away = this.away.filter((at) => state.sliceDoc(at, at + 1) === "(");
  }

  /** The usage at the cursor asked for, where the call was not sent away. */
  private look(): void {
    const inside = this.open[this.open.length - 1];
    if (inside === undefined || this.away.includes(inside)) {
      this.clear();
      return;
    }
    this.asked += 1;
    const asked = this.asked;
    // Asked once this change has been passed on, so that the server reads the text with it.
    setTimeout(() => {
      if (asked !== this.asked) return;
      const { state } = this.view;
      const { head } = state.selection.main;
      const line = state.doc.lineAt(head);
      void this.ask(line.number - 1, head - line.from).then((usage) => {
        if (asked !== this.asked) return;
        if (usage === null) this.clear();
        else {
          this.shown = true;
          this.tell(usage);
        }
      });
    }, 0);
  }

  /** Nothing shown, and an answer still on its way not waited for. */
  clear(): void {
    this.asked += 1;
    if (!this.shown) return;
    this.shown = false;
    this.tell(null);
  }

  /** Escape: the usage goes, and stays away from this call. */
  sendAway(): boolean {
    if (!this.shown) return false;
    const inside = this.open[this.open.length - 1];
    if (inside !== undefined) this.away.push(inside);
    this.clear();
    return true;
  }

  /** ⌃⇧Space: the usage of the call the cursor is in, sent away or not yet shown. */
  bring(): boolean {
    this.read();
    const inside = this.open[this.open.length - 1];
    if (inside === undefined) return false;
    this.away = this.away.filter((at) => at !== inside);
    this.look();
    return true;
  }

  destroy(): void {
    this.clear();
  }
}

/**
 * The usage of calls: `ask` is told the cursor's place and gives the usage there, or none;
 * `tell` is given what to show. `covered` is how many pixels of the view's foot the strip lies
 * over: the line being written is kept clear of it (`KEPT`).
 */
export function usageOfCalls(
  ask: (line: number, character: number) => Promise<Usage | null>,
  tell: (usage: Usage | null) => void,
  covered: () => number,
): { extension: Extension; clear: (view: EditorView) => void } {
  const plugin = ViewPlugin.define((view) => new Calls(view, ask, tell));
  return {
    extension: [
      plugin,
      // Escape closes the list first and the strip next (point 8), and then goes on to do what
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
        { key: "Ctrl-Shift-Space", run: (view) => view.plugin(plugin)?.bring() ?? false },
      ]),
      EditorView.scrollMargins.of((view) => {
        const over = covered();
        return over === 0 ? null : { bottom: over + KEPT * view.defaultLineHeight };
      }),
    ],
    clear: (view) => view.plugin(plugin)?.clear(),
  };
}
