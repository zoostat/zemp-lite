// The choices of how the script answers as one types and runs (release 0.4, step 15; open
// decision #300, point 3), kept in this browser for every project, as the code's size and the
// brackets are: where the cursor goes after ⌘↵ (`zemp-after-run`), when the list of names opens
// (`zemp-completion`), and whether the run key stands on the cursor's line (`zemp-run-key`);
// from release 0.4, step 22, whether a paper's long lines wrap (`zemp-paper-wrap`); from
// step 23, whether a paper's misspelt words are underlined (`zemp-paper-spelling`); and from
// release 0.5, step 40, whether the usage of a call is a card in the margin or a strip at the
// foot (`zemp-call-usage`; open decision #404, point 7).
// Where nothing is kept, or what is kept is no answer, each is as it was before Settings.
import type { Kept } from "./theme";

/**
 * When the list of names opens by itself: as one types (after one letter, and after an option
 * with a fixed list of values), after three letters, or only on ⌃Space. At once after a dot,
 * whichever is chosen (#262, #404).
 */
export type Suggest = "typing" | "three" | "key";

export interface Editing {
  /** After ⌘↵, the cursor stays on the statement, where it would move on (#257). */
  stay: boolean;
  suggest: Suggest;
  /** The usage of a call is its card in the margin; off, it is the strip at the foot (#404). */
  card: boolean;
  /** The run key on the cursor's line (#255). */
  runKey: boolean;
  /** A paper's long lines wrap in its source; off, they run on and the source scrolls (#303). */
  wrap: boolean;
  /** The misspelt words of a paper's text are underlined in its source (#303, point 5). */
  spelling: boolean;
}

export const USUAL_EDITING: Editing = {
  stay: false,
  suggest: "typing",
  card: true,
  runKey: true,
  wrap: true,
  spelling: false,
};

/** The name each choice is kept under, and the word kept for each answer. */
export const EDITING_KEYS: {
  readonly [Which in keyof Editing]: {
    readonly key: string;
    readonly words: readonly (readonly [Editing[Which], string])[];
  };
} = {
  stay: {
    key: "zemp-after-run",
    words: [
      [true, "stay"],
      [false, "move-on"],
    ],
  },
  // A browser of 0.4.1 keeps `two-letters` where its reader chose the list as one types, which
  // it is still: of two words for one answer the first is the one written now.
  suggest: {
    key: "zemp-completion",
    words: [
      ["typing", "as-typed"],
      ["typing", "two-letters"],
      ["three", "three-letters"],
      ["key", "on-key"],
    ],
  },
  card: {
    key: "zemp-call-usage",
    words: [
      [true, "card"],
      [false, "strip"],
    ],
  },
  runKey: {
    key: "zemp-run-key",
    words: [
      [true, "on"],
      [false, "off"],
    ],
  },
  wrap: {
    key: "zemp-paper-wrap",
    words: [
      [true, "wrap"],
      [false, "one-line"],
    ],
  },
  spelling: {
    key: "zemp-paper-spelling",
    words: [
      [true, "underlined"],
      [false, "off"],
    ],
  },
};

function readOne<Which extends keyof Editing>(kept: Kept, which: Which): Editing[Which] {
  const { key, words } = EDITING_KEYS[which];
  try {
    const word = kept.getItem(key);
    return (words.find(([, one]) => one === word) ?? [USUAL_EDITING[which]])[0];
  } catch {
    return USUAL_EDITING[which];
  }
}

/** The choices kept, each as usual where nothing is kept for it. */
export function keptEditing(kept: Kept): Editing {
  return {
    stay: readOne(kept, "stay"),
    suggest: readOne(kept, "suggest"),
    card: readOne(kept, "card"),
    runKey: readOne(kept, "runKey"),
    wrap: readOne(kept, "wrap"),
    spelling: readOne(kept, "spelling"),
  };
}

/** Keep one choice. Storage that refuses (a private window) loses it, and nothing else. */
export function keepEditing<Which extends keyof Editing>(
  kept: Kept,
  which: Which,
  value: Editing[Which],
): void {
  const { key, words } = EDITING_KEYS[which];
  const word = words.find(([one]) => one === value)?.[1];
  if (word === undefined) return;
  try {
    kept.setItem(key, word);
  } catch {
    // The choice holds for this visit.
  }
}
