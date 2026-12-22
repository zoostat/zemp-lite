// Home of the Help place, in words and numbers (release 0.2.3, step 9f; open decision #211,
// item 14, the owner's choice of 24 November 2026: a landing page of soft panels). The words
// are Zemp's own, as the owner approved them on the mockup, and are held to the engine by the
// rule of item 12; Zeff's version and every count are read from the engine, Zemp Lite's
// version from the app.
import type { CodeFamily, HelpIndex, LanguageIndex, MethodsIndex } from "../engine/messages";
import { LANGUAGE, METHODS, methodsIn } from "./methods";
import { USING, USING_TITLE } from "../using/pages";
import { CODES, type Stop } from "./history";

/** The words of Home's panels. */
export const HOME_WORDS = {
  title: "Help",
  zeff: "A language for statistics. You write a script. The engine reads the data, runs the tests, fits the models and prints tables and plots. The same script gives the same numbers on every computer, and every function is checked against R.",
  zemp: "The editor for Zeff in a browser: a script with a note beside each statement, the data and the plots in places of their own, and this Help. Nothing is installed and nothing is sent. The engine runs on this computer and the projects stay in this browser.",
  stage: "alpha",
  topics: "Topics",
  methods:
    "Each method in a few sentences: the call that runs it, an example on a built-in dataset run in the page, the functions and options it uses, and how R and Stata write the same.",
  language:
    "How a script is written: values and missing values, names, operators, lists and frames, loops and functions of your own, formulas and plots, each with its rules and an example.",
  packages:
    "Every function, grouped by what it does. A package's page lists its functions, each with one line.",
  /** The sentence on the codes, around the code it gives as an example. */
  codes: {
    before: "Every message Zeff gives has a code, such as ",
    code: "Z0103",
    after: ". Its page gives the meaning, the usual causes, an example and the fix.",
  },
  using:
    "How to work in this app: projects and scripts, running a script and reading its notes, the Data and Plots places, shortcuts, and where the work is kept.",
} as const;

/** What the page of the packages is called, in the Topics pane, the trail and on Home. */
export const PACKAGES = "Packages";

const counted = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en-GB")} ${count === 1 ? one : many}`;

/** How many functions the index has: one for each name of each package. */
export const functionsIn = (index: HelpIndex): number =>
  index.packages.reduce((sum, one) => sum + one.functions.length, 0);

/** How many codes the engine explains. */
export const codesIn = (families: CodeFamily[] | null): number =>
  (families ?? []).reduce((sum, one) => sum + one.codes.length, 0);

/** The line of counts under Zeff's words: "282 functions · 14 packages · 154 codes". */
export function countsOf(index: HelpIndex, families: CodeFamily[] | null): string {
  return [
    counted(functionsIn(index), "function", "functions"),
    counted(index.packages.length, "package", "packages"),
    counted(codesIn(families), "code", "codes"),
  ].join(" · ");
}

/**
 * A panel of Home under Topics: its name, its count, the page a click on it opens, and for
 * the methods the line of counts under its sentence ("98 methods in 17 topics").
 */
export interface TopicPanel {
  key: "methods" | "language" | "packages" | "codes" | "using";
  name: string;
  count: number;
  to: Stop;
  counts?: string;
}

/**
 * The panels under Topics, one for each section of the Topics pane, in its order: the
 * methods and the language first, where the engine gives them (release 0.4, step 4; #211,
 * the five sections of the design of 23 November 2026).
 */
export function topicPanels(
  index: HelpIndex,
  families: CodeFamily[] | null,
  methods: MethodsIndex | null = null,
  language: LanguageIndex | null = null,
): TopicPanel[] {
  return [
    ...(methods === null
      ? []
      : [
          {
            key: "methods" as const,
            name: METHODS,
            count: methodsIn(methods),
            to: { kind: "method", name: null } as const,
            counts: `${counted(methodsIn(methods), "method", "methods")} in ${counted(methods.topics.length, "topic", "topics")}`,
          },
        ]),
    ...(language === null
      ? []
      : [
          {
            key: "language" as const,
            name: LANGUAGE,
            count: language.pages.length,
            to: { kind: "language", name: null } as const,
            counts: counted(language.pages.length, "page", "pages"),
          },
        ]),
    { key: "packages", name: PACKAGES, count: index.packages.length, to: { kind: "packages" } },
    { key: "codes", name: CODES, count: codesIn(families), to: { kind: "codes", family: null } },
    { key: "using", name: USING_TITLE, count: USING.length, to: { kind: "using", page: null } },
  ];
}

/** The parts of Home, for the pane On this page: the two panels of what this is, and the topics. */
export function homeParts(
  index: HelpIndex,
  families: CodeFamily[] | null,
  methods: MethodsIndex | null = null,
  language: LanguageIndex | null = null,
): string[] {
  return [
    "Zeff",
    "Zemp Lite",
    ...topicPanels(index, families, methods, language).map((panel) => panel.name),
  ];
}
