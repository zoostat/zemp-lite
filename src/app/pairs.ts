// Brackets and quotes closed as they are typed, in the console line (release 0.3.2, step 3;
// open decision #254). The console's field is a plain field of the page, not the editor, so
// what the editor's own library does in the script is written here for the field, to the
// same table:
//
//   `(`, `[`, `{`, `"` or a backtick      its closing half is put in after the cursor
//   the closing half, where it stands      the cursor steps over it; nothing is doubled
//   Backspace in an empty pair             both halves are deleted
//   an opening character on a selection    the selection is wrapped
//   `"` or a backtick after a letter       one character only, so a word can be typed into
//
// As in the script, a bracket is closed only where the closing half would not run into what
// follows: at the end of the field, before a space, or before `)`, `]`, `}`, `:`, `;` or `>`.

/** Each opening half, and its closing half. */
export const PAIRS: Readonly<Record<string, string>> = {
  "(": ")",
  "[": "]",
  "{": "}",
  '"': '"',
  "`": "`",
};

/** A field as a key meets it: what it holds, and where its selection begins and ends. */
export interface Field {
  value: string;
  from: number;
  to: number;
}

const CLOSERS = new Set(Object.values(PAIRS));
/** What a closing half may stand before, besides a space and the field's end. */
const BEFORE = ")]}:;>";
const wordLike = (character: string) => /[\p{L}\p{N}_]/u.test(character);

/**
 * What a key does in the field, or `null` where the key is left to the field itself: the
 * field as it then holds, with the cursor (or the selection) where it then stands.
 */
export function typedIn(field: Field, key: string): Field | null {
  const { value, from, to } = field;
  const before = value.slice(0, from);
  const after = value.slice(to);
  const next = after[0] ?? "";
  const last = before.at(-1) ?? "";
  if (key === "Backspace") {
    // In an empty pair, both halves go.
    if (from !== to || PAIRS[last] === undefined || PAIRS[last] !== next) return null;
    return { value: before.slice(0, -1) + after.slice(1), from: from - 1, to: from - 1 };
  }
  const close = PAIRS[key];
  if (close !== undefined) {
    if (from !== to) {
      // A selection is wrapped, and stays selected inside its pair.
      return {
        value: `${before}${key}${value.slice(from, to)}${close}${after}`,
        from: from + 1,
        to: to + 1,
      };
    }
    if (key === close) {
      // A quote: stepped over where it stands; one character after a letter or a digit.
      if (next === key) return { value, from: from + 1, to: from + 1 };
      if (wordLike(last) || wordLike(next)) return null;
    } else if (!(next === "" || /\s/.test(next) || BEFORE.includes(next))) {
      return null;
    }
    return { value: `${before}${key}${close}${after}`, from: from + 1, to: from + 1 };
  }
  // A closing bracket typed where the same one stands: the cursor steps over it.
  if (CLOSERS.has(key) && from === to && next === key) {
    return { value, from: from + 1, to: from + 1 };
  }
  return null;
}
