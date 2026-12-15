// Which words of a paper's text are misspelt (Zemp Lite 0.4, step 23; open decision #303,
// point 5). The Paper module gives the words of the text, by Typst's own reading of the
// source (`src/spelling.rs`): never a word of code, a label, a file's name or an equation.
// This file holds the rules by which a word is judged against a word list, and nothing of the
// list itself: a list is anything that says whether it knows a word (`correct`).
//
// The rules, each for a paper as a statistician writes one:
//
// - A word the list knows is right, as it is written or with the capital of a sentence's
//   first word. In British English a word in `-ize` is right where the list knows it in
//   `-ise` (organize, standardized): both are British spellings, and the list holds one.
//   Not so the words that are in `-ise` in every English (advise, exercise, surprise,
//   otherwise): `surprize` is misspelt.
//   A word written with an accent (café, naïve) is right where the list knows it without:
//   the English lists hold such words unaccented.
// - A word in capitals (OLS, GDP, RCTs) is a short form, and a single letter (the t of a
//   t-test) a symbol: neither is judged.
// - A word with a capital that the list does not know is taken for a name (Hausman,
//   Pischke), which no word list can spell, unless it begins a sentence, where the capital
//   says nothing: there it is judged like any other word. A word with a capital inside it
//   (McFadden, LaTeX) is a name wherever it stands.
// - Words joined by hyphens are right together where the list knows them so, and otherwise
//   judged part by part; a part that is a prefix (non-, semi-, quasi-) is right before its
//   hyphen.

/** What may stand before a hyphen without being a word by itself. */
const BEFORE = new Set(
  (
    "anti bi co counter cross de ex hyper hypo infra inter intra macro meta micro mid mis " +
    "multi neo non out over pan post pre proto pseudo quasi re self semi socio sub super " +
    "supra trans tri ultra un under uni"
  ).split(" "),
);

/**
 * The words of a list of more words (`words/statistics.txt`), one to a line as a word list
 * takes them: the file's notes left out.
 */
export function termsOf(text) {
  return text
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .flatMap((line) => line.split(/\s+/))
    .filter((word) => word !== "")
    .join("\n");
}

/**
 * The words whose `-ise` is no ending that British English also writes `-ize`: each by what
 * stands before its `is`, alone or after a prefix. And the ending itself, as a verb takes it.
 */
const ALWAYS_ISE = new RegExp(
  "^(?:un|re|mis|pre|dis|over|under|non)?(?:" +
    "advert|adv|appr|ar|chast|circumc|compr|comprom|dem|desp|dev|disfranch|disgu|enfranch|" +
    "enterpr|exc|exerc|franch|improv|inc|merchand|prem|pr|repr|rev|superv|surm|surpr|telev|" +
    "r|upr|sunr|ra|pra|appra|no|po|bru|cru|gu|prec|conc|parad|treat|an|bra|lia|expert|prom|" +
    "val|chem|mala|cer|turquo|torto|porpo|mayonna|.*w" +
    ")$",
);
const ISE = /^(.+)is(?:e|ed|es|ing|ingly|er|ers|able|ation|ations|ational|ationally)$/;

/**
 * A word in `-ize` as British English also writes it in `-ise`; `null` where it is no such
 * word (it has no `-ize`, or its `-ise` is one of those that are never `-ize`).
 */
function ised(word) {
  if (!/iz[aei]/.test(word)) return null;
  const other = word.replace(/iz(?=(?:e|ed|es|ing|ingly|er|ers|able|ation\w*)$)/, "is");
  const stem = ISE.exec(other.toLowerCase())?.[1];
  return other === word || stem === undefined || ALWAYS_ISE.test(stem) ? null : other;
}

/** A word without its accents. */
const bare = (word) => word.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * What says whether a word is known, from a word list: with the `-ize` of British English
 * where `british`, without its accents where it has any, and remembering each word once
 * asked.
 */
export function knowing(list, british) {
  const asked = new Map();
  const held = (word) => {
    if (list.correct(word)) return true;
    const other = british ? ised(word) : null;
    return other !== null && list.correct(other);
  };
  return (word) => {
    let known = asked.get(word);
    if (known === undefined) {
      known = held(word) || (bare(word) !== word && held(bare(word)));
      asked.set(word, known);
    }
    return known;
  };
}

/** Whether one word is right: `first` where it begins a sentence, `before` a hyphen. */
function right(word, first, before, knows) {
  if (word.length < 2) return true;
  const plain = word.replace(/['’]s$/, "");
  if (/^\p{Lu}{2,}s?$/u.test(plain)) return true;
  if (knows(word)) return true;
  if (before && BEFORE.has(word.toLowerCase())) return true;
  if (/\p{Lu}/u.test(word.slice(1))) return true;
  if (/^\p{Lu}/u.test(word)) return !first;
  return false;
}

/**
 * The misspelt words of a text: `words` as the module gives them, each `[from, to, first]`
 * in the text; the answer each `[from, to]`, in the order of the text.
 */
export function misspelt(text, words, knows) {
  const marks = [];
  for (const [from, to, first] of words) {
    const word = text.slice(from, to);
    if (!word.includes("-")) {
      if (!right(word, first === 1, false, knows)) marks.push([from, to]);
      continue;
    }
    if (knows(word)) continue;
    const parts = word.split("-");
    let at = from;
    parts.forEach((part, index) => {
      if (!right(part, first === 1 && index === 0, index < parts.length - 1, knows)) {
        marks.push([at, at + part.length]);
      }
      at += part.length + 1;
    });
  }
  return marks;
}
