// The methods and the language in the Help place (release 0.4, step 4; open decision #211,
// stage 2, and item 8; the row of 0.2.3, "the methods and the language joining as panels
// when the engine brings them"). The engine gives each index and each page as parts
// (Zeff 0.10.0: `methods`, `method`, `language`, `language_page`), so a page is set from its
// parts, not read back from its print: its title, its line, and its sections in the order
// the print has them, every word the engine's. A page's example is an example of Help like
// any other, run in the page as it opens; its lists are lists of Help like any other.
import type {
  Counterpart,
  EngineExample,
  LanguageIndex,
  LanguagePage,
  MethodPage,
  MethodsIndex,
} from "../engine/messages";
import type { ListPage } from "./pages";
import type { Block, HelpDoc, Section } from "./read";

/** What the methods are called, in the trail and on their page. */
export const METHODS = "Methods";
/** What the pages of the language are called, there too. */
export const LANGUAGE = "The language";

const counted = (count: number, one: string, many: string) =>
  `${count.toLocaleString("en-GB")} ${count === 1 ? one : many}`;

/** How many methods the index has, in all its topics. */
export const methodsIn = (index: MethodsIndex): number =>
  index.topics.reduce((sum, one) => sum + one.methods.length, 0);

/** The topic of a method, by the method's name; none where the index has no such method. */
export function topicOf(index: MethodsIndex | null, name: string): string | null {
  return index?.topics.find((one) => one.methods.some((m) => m.name === name))?.name ?? null;
}

/** A section of a page set from parts: its heading as the print has it, in sentence case too. */
function section(heading: string, title: string, line: number, blocks: Block[]): Section {
  return { heading, title, line, blocks };
}

/** The example of a page: its statements, then what they print, as an example of Help. */
const exampleBlock = (example: EngineExample): Block => ({
  kind: "example",
  examples: [{ caption: null, code: example.code, kept: example.output }],
  chained: true,
});

/** How R and Stata write the same: a table of the three, then what the engine notes under it. */
function counterpartBlocks(rows: Counterpart[], notes: string[]): Block[] {
  return [
    ...(rows.length > 0
      ? [
          {
            kind: "table" as const,
            head: ["Zeff", "R", "Stata"],
            rows: rows.map((row) => [row.zeff, row.r, row.stata]),
          },
        ]
      : []),
    ...notes.map((text) => ({ kind: "paragraph" as const, text })),
  ];
}

/**
 * The sections of a page, those it has, in the order given, each numbered by its place: the
 * number is where the pane On this page goes to.
 */
function sectionsOf(parts: [string, string, Block[]][]): Section[] {
  return parts
    .filter(([, , blocks]) => blocks.length > 0)
    .map(([heading, title, blocks], at) => section(heading, title, at + 1, blocks));
}

/**
 * A method's page: its name, its line and its topic; then, as the engine prints them, its
 * call, what it is, its example, what it uses, how R and Stata write it, and the methods it
 * stands beside.
 */
export function methodDoc(page: MethodPage): HelpDoc {
  return {
    entries: [
      {
        name: page.name,
        of: null,
        does: page.summary,
        facts: [`method, ${page.topic}`],
        line: 0,
        sections: sectionsOf([
          ["CALL", "Call", page.call === "" ? [] : [{ kind: "usage", code: page.call }]],
          ["WHAT IT IS", "What it is", page.about.map((text) => ({ kind: "paragraph", text }))],
          ["EXAMPLE", "Example", page.example === null ? [] : [exampleBlock(page.example)]],
          [
            "WHAT IT USES",
            "What it uses",
            page.uses.length === 0
              ? []
              : [
                  {
                    kind: "uses",
                    rows: page.uses.map((one) => ({
                      name: one.function,
                      on: one.on,
                      text: one.summary,
                      options: one.options,
                    })),
                  },
                ],
          ],
          [
            "COMING FROM R OR STATA",
            "From R and Stata",
            counterpartBlocks(page.counterparts, page.counterparts_note),
          ],
          [
            "SEE ALSO",
            "See also",
            page.see_also.length === 0
              ? []
              : [
                  {
                    kind: "links",
                    items: page.see_also.map((name) => ({
                      label: name,
                      to: { kind: "method", name },
                    })),
                  },
                ],
          ],
        ]),
        notes: [],
      },
    ],
    notes: [],
  };
}

/**
 * A page of the language: its name and its line; then, as the engine prints them, what it
 * is, its example, the rules worth knowing, how R and Stata write it, and the functions it
 * names.
 */
export function languageDoc(page: LanguagePage): HelpDoc {
  return {
    entries: [
      {
        name: page.name,
        of: null,
        does: page.summary,
        facts: ["the language"],
        line: 0,
        sections: sectionsOf([
          ["WHAT IT IS", "What it is", page.about.map((text) => ({ kind: "paragraph", text }))],
          ["EXAMPLE", "Example", page.example === null ? [] : [exampleBlock(page.example)]],
          [
            "RULES WORTH KNOWING",
            "Rules worth knowing",
            page.rules.length === 0 ? [] : [{ kind: "list", items: page.rules }],
          ],
          [
            "COMING FROM R OR STATA",
            "From R and Stata",
            counterpartBlocks(page.counterparts, page.counterparts_note),
          ],
          [
            "FUNCTIONS",
            "Functions",
            page.functions.length === 0
              ? []
              : [
                  {
                    kind: "uses",
                    rows: page.functions.map((one) => ({
                      name: one.name,
                      on: one.on,
                      text: one.summary,
                      options: [],
                    })),
                  },
                ],
          ],
        ]),
        notes: [],
      },
    ],
    notes: [],
  };
}

/** The page of the methods: each topic a heading, its methods under it with their one lines. */
export function methodsList(index: MethodsIndex | null): ListPage | null {
  if (index === null) return null;
  return {
    title: METHODS,
    named: false,
    titles: true,
    facts: [
      `${counted(methodsIn(index), "method", "methods")} in ${counted(index.topics.length, "topic", "topics")}`,
      `Zeff ${index.version}`,
    ],
    groups: index.topics.map((topic) => ({
      key: topic.slug,
      heading: { name: null, words: topic.name },
      rows: topic.methods.map((one) => ({
        name: one.name,
        words: one.summary,
        to: { kind: "method", name: one.name },
      })),
    })),
  };
}

/**
 * The methods of one topic, by the topic's name (release 0.5, step 12): each with its one
 * line. None where the index has no such topic.
 */
export function topicList(index: MethodsIndex | null, name: string): ListPage | null {
  const topic = index?.topics.find((one) => one.name === name);
  if (index === null || topic === undefined) return null;
  return {
    title: topic.name,
    named: false,
    titles: true,
    facts: [counted(topic.methods.length, "method", "methods"), `Zeff ${index.version}`],
    groups: [
      {
        key: topic.slug,
        heading: null,
        rows: topic.methods.map((one) => ({
          name: one.name,
          words: one.summary,
          to: { kind: "method", name: one.name },
        })),
      },
    ],
  };
}

/** The page of the language: each of its pages with its one line. */
export function languageList(index: LanguageIndex | null): ListPage | null {
  if (index === null) return null;
  return {
    title: LANGUAGE,
    named: false,
    titles: true,
    facts: [counted(index.pages.length, "page", "pages"), `Zeff ${index.version}`],
    groups: [
      {
        key: "pages",
        heading: null,
        rows: index.pages.map((one) => ({
          name: one.name,
          words: one.summary,
          to: { kind: "language", name: one.name },
        })),
      },
    ],
  };
}

/** A method's page or a page of the language, as the engine gave it, for the page shown. */
export type PageOfParts =
  { kind: "method"; page: MethodPage } | { kind: "language"; page: LanguagePage };

/** The page shown for a method or a page of the language, set from its parts. */
export const fromParts = (parts: PageOfParts): HelpDoc =>
  parts.kind === "method" ? methodDoc(parts.page) : languageDoc(parts.page);
