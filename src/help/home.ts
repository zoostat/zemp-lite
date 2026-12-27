// The front of the Help place, in words and numbers (release 0.5, step 12; open decision
// #387, point 5, after the drawing the owner chose on 13 December 2026): a search field and
// plain lists. **Start here**; **In your script**, the functions the open script calls;
// **Read lately**, the pages of Help read last, kept with the project; **What Zeff does, by
// topic**, the topics of the methods with their counts; and **Reference**. The words are
// Zemp's own. Every count is read from the engine, and so is every name of a function, a
// topic and a code. (Until this step Home was a landing page of soft panels: release 0.2.3,
// step 9f; #211, item 14. Its two panels on Zeff and on Zemp Lite are gone: the foot of
// every screen names both versions.)
import type { CodeFamily, HelpIndex, LanguageIndex, MethodsIndex } from "../engine/messages";
import { USING, USING_TITLE, usingPage } from "../using/pages";
import { COMING_LINE, COMING_TITLE } from "./coming";
import { CODES, FUNCTIONS, called, type Stop } from "./history";
import { LANGUAGE } from "./methods";
import { usedIn } from "./uses";

/** The words of the front. */
export const HOME_WORDS = {
  title: "Help",
  hint: "In a script, F1 opens Help beside it on the name under the cursor.",
  start: "Start here",
  script: "In your script",
  noScript: "The functions your script calls are listed here.",
  lately: "Read lately",
  noLately: "The pages you read are listed here.",
  topics: "What Zeff does, by topic",
  reference: "Reference",
  /** Before the engine has given its index, or where it cannot: how a page is opened. */
  waiting:
    "Press ⇧F1 on a function's name in the script, press Explain on what a run said, or search by a name, to read the engine's page here.",
} as const;

/** How many functions of the script, and how many pages read lately, the front lists. */
export const LISTED = 8;

const counted = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en-GB")} ${count === 1 ? one : many}`;

/** How many functions the index has: one for each name of each package. */
export const functionsIn = (index: HelpIndex): number =>
  index.packages.reduce((sum, one) => sum + one.functions.length, 0);

/** How many codes the engine explains. */
export const codesIn = (families: CodeFamily[] | null): number =>
  (families ?? []).reduce((sum, one) => sum + one.codes.length, 0);

const WORDS = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
];

/** A small count in words, as running text writes it; a larger one in figures. */
export const inWords = (count: number): string => WORDS[count] ?? count.toLocaleString("en-GB");

/**
 * A link of one of the front's lists: its words, the page it opens, whether the words are a
 * name of the engine's, set in the code's face, and what it says on resting over it.
 */
export interface FrontLink {
  words: string;
  to: Stop;
  name: boolean;
  title: string;
}

/**
 * Start here: the first steps in the app, the page of every function beside R and Stata, the
 * language, where the engine gives its pages, and the keys.
 */
export function startHere(language: LanguageIndex | null): FrontLink[] {
  const own = (slug: string): FrontLink[] => {
    const page = usingPage(slug);
    return page === null
      ? []
      : [
          {
            words: page.title,
            to: { kind: "using", page: slug },
            name: false,
            title: page.line,
          },
        ];
  };
  return [
    ...own("getting-started"),
    { words: COMING_TITLE, to: { kind: "coming" }, name: false, title: COMING_LINE },
    ...(language === null
      ? []
      : [
          {
            words: `The language in ${inWords(language.pages.length)} ${language.pages.length === 1 ? "page" : "pages"}`,
            to: { kind: "language", name: null } as const,
            name: false,
            title: "How a script is written: its values, names, operators, loops and functions",
          },
        ]),
    ...own("keyboard-shortcuts"),
  ];
}

/**
 * In your script: the functions the open script calls, first used first, the first `LISTED`
 * of them (`uses.ts`). None where there is no script, or no index yet.
 */
export function inScript(text: string | null, index: HelpIndex | null): FrontLink[] {
  if (text === null) return [];
  return usedIn(text, index)
    .slice(0, LISTED)
    .map((name) => ({
      words: name,
      to: { kind: "name", name },
      name: true,
      title: `Open the page of ${name}`,
    }));
}

/** Read lately: the pages read last, the newest first, each by what it is called. */
export function readLately(lately: readonly Stop[], index: HelpIndex | null): FrontLink[] {
  return lately.slice(0, LISTED).map((to) => {
    const words = called(to, index);
    return {
      words,
      to,
      name: to.kind === "name" || to.kind === "code",
      title: `Open the page of ${words}`,
    };
  });
}

/** A topic of the methods on the front: its name, how many methods it has, and its page. */
export interface FrontTopic {
  name: string;
  count: number;
  to: Stop;
}

/** What Zeff does, by topic: the engine's topics in its order, each with its count. */
export function topicsOf(methods: MethodsIndex | null): FrontTopic[] {
  return (methods?.topics ?? []).map((topic) => ({
    name: topic.name,
    count: topic.methods.length,
    to: { kind: "topic", name: topic.name },
  }));
}

/** A row of Reference: what it is called, a few words on what it holds, and its page. */
export interface FrontReference {
  key: "functions" | "codes" | "language" | "using";
  words: string;
  line: string;
  to: Stop;
}

/**
 * Reference: the functions by package, the codes by family, the pages of the language where
 * the engine gives them, and the app's own pages.
 */
export function referenceOf(
  index: HelpIndex,
  families: CodeFamily[] | null,
  language: LanguageIndex | null = null,
): FrontReference[] {
  return [
    {
      key: "functions",
      words: FUNCTIONS,
      line: `${functionsIn(index).toLocaleString("en-GB")}, in ${counted(index.packages.length, "package", "packages")}`,
      to: { kind: "packages" },
    },
    {
      key: "codes",
      words: CODES,
      line: `${counted(codesIn(families), "code", "codes")}, each with its fix`,
      to: { kind: "codes", family: null },
    },
    ...(language === null
      ? []
      : [
          {
            key: "language" as const,
            words: LANGUAGE,
            line: counted(language.pages.length, "page", "pages"),
            to: { kind: "language", name: null } as const,
          },
        ]),
    {
      key: "using",
      words: USING_TITLE,
      line: `the places, step by step, in ${counted(USING.length, "page", "pages")}`,
      to: { kind: "using", page: null },
    },
  ];
}
