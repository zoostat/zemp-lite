// The list of completions in the script's editor (release 0.3.2, step 6; open decision #262):
// when it opens, and what it shows. The names are asked of the engine's language server for
// the place the word begins at, so that the answer is everything that may stand there; which
// of them are found by what was typed, and in what order, is `complete.ts`'s.
import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import type { Extension } from "@codemirror/state";
import type { CompletionItem } from "../app/workspace-state.svelte";
import { calledIn, inCall, opens, ordered, type Kind, type Place, type Uses } from "./complete";

/** What the editor asks of the language server. */
export interface Asks {
  /** What may stand at a place of the script. */
  at: (line: number, character: number) => Promise<CompletionItem[]>;
  /**
   * What may follow a name, read at the end of the script with one line left out: for a
   * name bound further down than the line being written.
   */
  later?: (name: string, line: number) => Promise<CompletionItem[]>;
}

/** The names taken from the list in this visit, the latest first. */
const accepted: string[] = [];

function taken(name: string): void {
  const at = accepted.indexOf(name);
  if (at >= 0) accepted.splice(at, 1);
  accepted.unshift(name);
  accepted.length = Math.min(accepted.length, 50);
}

/** Forget what was taken: for the tests, each of which begins as a visit does. */
export function forgetTaken(): void {
  accepted.length = 0;
}

const WORD = /[\p{L}\p{N}_]*/u;
const ONLY_WORD = /^[\p{L}\p{N}_]*$/u;
const NUMBER = /^\p{N}/u;
/** A name that stands alone before a dot: not after another dot, a word or a closing bracket. */
const NAME_AND_DOT = /(?:^|[^.\p{L}\p{N}_)\]])([\p{L}_][\p{L}\p{N}_]*)\.$/u;

// The drawings the list has for each kind, until the rows are redrawn (step 7).
const DRAWN: Record<Kind, string> = {
  variable: "property",
  binding: "variable",
  function: "function",
  method: "method",
  option: "property",
  value: "keyword",
  field: "property",
  dataset: "constant",
  template: "text",
};

/** Whether a script binds a name by `let` in a stretch of its text. */
function binds(text: string, name: string): boolean {
  return new RegExp(`(?:^|\\n)[ \\t]*let\\s+${name}(?![\\p{L}\\p{N}_])`, "u").test(text);
}

/** The completion of a script, asking through `asks` (none while there is no engine to ask). */
export function completionOf(asks: () => Asks | undefined): Extension {
  return autocompletion({
    activateOnTyping: true,
    override: [
      async (context: CompletionContext): Promise<CompletionResult | null> => {
        const asked = asks();
        if (asked === undefined) return null;
        const state = context.state;
        const from = context.matchBefore(WORD)?.from ?? context.pos;
        const typed = state.sliceDoc(from, context.pos);
        // A number being typed is no name.
        if (NUMBER.test(typed)) return null;
        // What stands before the word, spaces and line ends passed over: a dot, or a
        // character after which a call's argument begins.
        const lead = state.sliceDoc(Math.max(0, from - 400), from).trimEnd();
        const dot = lead.endsWith(".");
        const opener = /[(,:[]$/.test(lead);
        // Asked for by ⌃Space, the list always opens. By itself it opens after two
        // characters of a name, and sooner only after a dot or where an argument begins.
        if (!context.explicit && typed.length < 2 && !dot && !opener) return null;
        const line = state.doc.lineAt(from);
        let items = await asked.at(line.number - 1, from - line.from);
        if (context.aborted) return null;
        // After a name bound further down the script, which the engine cannot type where
        // it stands, it offers every function that takes a first argument, a plot's methods
        // among a frame's. The name is asked about again where the script has bound it.
        const name = dot ? NAME_AND_DOT.exec(lead)?.[1] : undefined;
        if (
          name !== undefined &&
          asked.later !== undefined &&
          !binds(state.sliceDoc(0, line.from), name) &&
          binds(state.sliceDoc(line.to), name)
        ) {
          const later = await asked.later(name, line.number - 1);
          if (context.aborted) return null;
          if (later.length > 0 && later.length < items.length) items = later;
        }
        const place: Place = dot ? "dot" : inCall(items) ? "call" : "start";
        if (!context.explicit && !opens(typed, place, opener)) return null;
        const called = calledIn(state.doc.toString());
        const uses: Uses = {
          accepted: accepted.slice(),
          called: place === "dot" ? called.methods : called.all,
        };
        const explicit = context.explicit;

        const build = (typed: string, from: number): CompletionResult | null => {
          const rows = ordered(items, typed, place, uses);
          if (rows.length === 0) return null;
          // The one name there is, already written whole: there is nothing to offer.
          if (!explicit && rows.length === 1 && rows[0]?.name === typed) return null;
          const marks = new Map<Completion, number[]>();
          const options = rows.map((row) => {
            const option: Completion = {
              label: row.name,
              ...(row.item.detail === undefined ? {} : { detail: row.item.detail }),
              ...(row.item.documentation === undefined ? {} : { info: row.item.documentation }),
              type: DRAWN[row.kind],
              apply: (target, _completion, start, end) => {
                // The whole word is replaced, with the letters of it after the cursor.
                const after = target.state.sliceDoc(end, target.state.doc.lineAt(end).to);
                const rest = WORD.exec(after)?.[0].length ?? 0;
                const insert = row.item.textEdit?.newText ?? row.name;
                target.dispatch({
                  changes: { from: start, to: end + rest, insert },
                  selection: { anchor: start + insert.length },
                  scrollIntoView: true,
                });
                taken(row.name);
              },
            };
            marks.set(option, row.match);
            return option;
          });
          return {
            from,
            options,
            // The order and the names found are decided here, not by the list.
            filter: false,
            getMatch: (option) => marks.get(option) ?? [],
            // As the word is written on, the same answer is put in order again: the place
            // is the same, and nothing is asked a second time.
            update: (_current, start, _to, now) => {
              const written = now.state.sliceDoc(start, now.pos);
              if (!ONLY_WORD.test(written) || NUMBER.test(written)) return null;
              // Deleted back to where the list would not have opened, it goes.
              if (!explicit && !opens(written, place, opener)) return null;
              return build(written, start);
            },
          };
        };
        return build(typed, from);
      },
    ],
  });
}
