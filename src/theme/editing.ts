// The choices of how the script answers as one types and runs (release 0.4, step 15; open
// decision #300, point 3), kept in this browser for every project, as the code's size and the
// brackets are: where the cursor goes after ⌘↵ (`zemp-after-run`), when the list of names opens
// (`zemp-completion`), and whether the run key stands on the cursor's line (`zemp-run-key`);
// from release 0.4, step 22, whether a paper's long lines wrap (`zemp-paper-wrap`); and from
// step 23, whether a paper's misspelt words are underlined (`zemp-paper-spelling`).
// Where nothing is kept, or what is kept is no answer, each is as it was before Settings.
import type { Kept } from "./theme";

export interface Editing {
  /** After ⌘↵, the cursor stays on the statement, where it would move on (#257). */
  stay: boolean;
  /** The list of names opens only on ⌃Space, and at once after a dot (#262). */
  onKey: boolean;
  /** The run key on the cursor's line (#255). */
  runKey: boolean;
  /** A paper's long lines wrap in its source; off, they run on and the source scrolls (#303). */
  wrap: boolean;
  /** The misspelt words of a paper's text are underlined in its source (#303, point 5). */
  spelling: boolean;
}

export const USUAL_EDITING: Editing = {
  stay: false,
  onKey: false,
  runKey: true,
  wrap: true,
  spelling: false,
};

/** The names each choice is kept under, and the word kept for each answer. */
export const EDITING_KEYS = {
  stay: { key: "zemp-after-run", on: "stay", off: "move-on" },
  onKey: { key: "zemp-completion", on: "on-key", off: "two-letters" },
  runKey: { key: "zemp-run-key", on: "on", off: "off" },
  wrap: { key: "zemp-paper-wrap", on: "wrap", off: "one-line" },
  spelling: { key: "zemp-paper-spelling", on: "underlined", off: "off" },
} as const;

function readOne(kept: Kept, which: keyof Editing): boolean {
  const { key, on, off } = EDITING_KEYS[which];
  try {
    const word = kept.getItem(key);
    return word === on ? true : word === off ? false : USUAL_EDITING[which];
  } catch {
    return USUAL_EDITING[which];
  }
}

/** The choices kept, each as usual where nothing is kept for it. */
export function keptEditing(kept: Kept): Editing {
  return {
    stay: readOne(kept, "stay"),
    onKey: readOne(kept, "onKey"),
    runKey: readOne(kept, "runKey"),
    wrap: readOne(kept, "wrap"),
    spelling: readOne(kept, "spelling"),
  };
}

/** Keep one choice. Storage that refuses (a private window) loses it, and nothing else. */
export function keepEditing(kept: Kept, which: keyof Editing, value: boolean): void {
  const { key, on, off } = EDITING_KEYS[which];
  try {
    kept.setItem(key, value ? on : off);
  } catch {
    // The choice holds for this visit.
  }
}
