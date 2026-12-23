// Spelling in a paper (release 0.4, step 23; open decision #303, point 5): which word list a
// paper's text is judged by, and the asking. The paper's language is the one it names in
// `#set text(lang: "..", region: "..")`; where it names none, the one its settings file names
// in `lang` (release 0.4.1, step 11; open decision #401); and British English where neither
// names one. The reading
// of the text and the judging of each word are the Paper module's (`paper/src/spelling.rs`,
// `paper/js/spelling.mjs`); a word list is fetched the first time a paper in its language is
// checked, never at the app's start, and given to the module's worker once.
import type { Spelt } from "./messages";

/** The word lists the app carries, each by its name. */
export type List = "en-GB" | "en-US";

/** A word list as it is given to the worker: its two files, and the project's own words. */
export interface ListFiles {
  aff: string;
  dic: string;
  more: string;
}

/** As much of the Paper module as Spelling uses. */
export interface Speller {
  words(name: string, files: ListFiles, british: boolean): Promise<void>;
  spell(text: string, list: string, of?: string): Promise<Spelt>;
}

/** The language a paper's settings file names: its letters, and its region's or `null`. */
export interface Named {
  lang: string;
  region: string | null;
}

/** A language as a line of Typst names it, which is how the module is told of one. */
const ruleOf = (named: Named): string =>
  `#set text(lang: "${named.lang}"${named.region === null ? "" : `, region: "${named.region}"`})`;

/**
 * The word list a paper is judged by, from the language and the region it names: English is
 * British unless the paper says it is of the United States; a paper that names no language
 * is in British English; and a paper in another language has no word list here.
 */
export function listOf(lang: string | null, region: string | null): List | null {
  if (lang !== null && lang !== "en") return null;
  return region === "us" ? "en-US" : "en-GB";
}

/** A language as a reader calls it: "British English", "German". */
export function languageWords(lang: string | null, region: string | null): string {
  const list = listOf(lang, region);
  if (list !== null) return list === "en-US" ? "American English" : "British English";
  try {
    return new Intl.DisplayNames(["en-GB"], { type: "language" }).of(lang ?? "") ?? `${lang}`;
  } catch {
    return `${lang}`;
  }
}

/** A text as Spelling found it: its language, the list it was judged by, its misspelt words. */
export interface Checked {
  lang: string | null;
  region: string | null;
  /** `null` for a paper in a language the app has no word list for: nothing is judged. */
  list: List | null;
  marks: [number, number][];
}

/**
 * The misspelt words of a paper's text. The worker is asked with the list the last paper was
 * judged by; where the paper names another language, or the worker does not hold the list
 * yet, the list is fetched (`fetch`), given, and the text asked of again. Throws where the
 * list cannot be fetched. `named` is the language the paper's settings file names: it is the
 * paper's where the text itself names none, since a rule of the paper has the last word.
 */
export async function check(
  speller: Speller,
  fetch: (list: List) => Promise<ListFiles>,
  text: string,
  guess: List = "en-GB",
  named: Named | null = null,
): Promise<Checked> {
  let spelt = await speller.spell(text, guess);
  // The text names no language: it is in the one its settings name.
  const of =
    named !== null && spelt.lang === null && spelt.region === null ? ruleOf(named) : undefined;
  if (of !== undefined) spelt = await speller.spell(text, guess, of);
  const list = listOf(spelt.lang, spelt.region);
  if (list === null) return { lang: spelt.lang, region: spelt.region, list, marks: [] };
  if (spelt.list !== list) {
    await speller.words(list, await fetch(list), list === "en-GB");
    spelt = await speller.spell(text, list, of);
    if (spelt.list !== list) throw new Error(`the worker does not hold the word list ${list}`);
  }
  return { lang: spelt.lang, region: spelt.region, list, marks: spelt.marks };
}

/**
 * What the control says where it rests: for a text as it was found (`null` before any), or
 * where the word list could not be fetched. `newer` is whether the browser keeps a newer
 * release than this window's (release 0.4, step 24a): the list is then one the host no longer
 * has, and asking again does not bring it.
 */
export function spellingWords(
  on: boolean,
  found: Checked | null,
  failed: boolean,
  newer = false,
): string {
  if (!on) {
    return "Underline the misspelt words of the text. Code, labels, file names and equations are never underlined";
  }
  if (failed && newer) {
    return "Zemp Lite was updated while this window was open, and the server no longer has this window's word list. Load the page again to check spelling";
  }
  if (failed) {
    return "The word list could not be fetched, so nothing is underlined. It is asked for again as you type";
  }
  if (found === null) return "Misspelt words of the text are underlined. Choose to stop";
  const language = languageWords(found.lang, found.region);
  return found.list === null
    ? `Zemp Lite has no word list for ${language}, the language this paper names: nothing is underlined`
    : `Misspelt words of the text are underlined, in ${language}. Choose to stop`;
}

/**
 * What the foot of the window says once, where Spelling is on and can underline nothing;
 * `null` where it is at work.
 */
export function unableWords(found: Checked | null, failed: boolean, newer = false): string | null {
  if (failed && newer) return "load the page again to check spelling: Zemp Lite was updated";
  if (failed) return "the word list could not be fetched: spelling is not checked";
  if (found === null || found.list !== null) return null;
  return `no word list for ${languageWords(found.lang, found.region)}: spelling is not checked`;
}

/**
 * What the foot of the window says when that has passed, in place of the line that no longer
 * holds: Spelling is at work again, or has been put off.
 */
export function ableWords(on: boolean, found: Checked | null): string {
  if (!on) return "spelling is off";
  return found === null || found.list === null
    ? "spelling is checked again"
    : `spelling is checked again, in ${languageWords(found.lang, found.region)}`;
}
