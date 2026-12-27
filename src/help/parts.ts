// A help page set from its parts (release 0.5, step 11; open decision #388). The engine gives
// a page as a record (`record.ts`), and this sets the page Help draws from it: nothing reads
// the printed text. A function's page stands in the order ruled for it (the release plan's
// question 1, after the page drawn for #387): usage, the example with its output, options,
// result, how it works, messages, from R and Stata, accuracy, next steps, more examples,
// references. In brief, where a page has it, leads them, as the page's summary. Missing
// values and Details follow How it works, each whole (#223), and See also closes the page.
// A function of the project's own follows the same order with the parts it has. A dataset's
// page and a code's keep the engine's order, which no ruling changes.
//
// Every word of a part is the engine's. The headings are Help's own names for the parts,
// as the drawing has them, and so is the word "default" before what an option is when the
// call leaves it out.
import { languageDoc, methodDoc } from "./methods";
import type { Argument, Block, CodeRow, Entry, HelpDoc, PageExample, Section } from "./read";
import type {
  CodeParts,
  DatasetParts,
  FunctionParts,
  HelpRecord,
  OwnFunction,
  Prose,
  RecordExample,
  RecordNote,
} from "./record";

/** What the engine says of a result no function is called on, in its own words. */
export const NO_METHOD = "No method applies to it in this release.";

/** The blocks of a part's prose: a heading inside a part is a sub-heading of the page. */
const prose = (all: Prose[]): Block[] =>
  all.map((one): Block =>
    one.kind === "heading" ? { kind: "subheading", text: one.text } : { ...one },
  );

const exampleOf = (one: RecordExample): PageExample => ({
  caption: one.caption,
  code: one.code,
  kept: one.output,
});

/** A block of examples; none where there is no example. */
const examples = (all: RecordExample[], chained: boolean): Block[] =>
  all.length === 0 ? [] : [{ kind: "example", examples: all.map(exampleOf), chained }];

/** A section still to be numbered: what it is known by, its heading, its blocks. */
type Part = [heading: string, title: string, blocks: Block[]];

/** Gives each part of a page its place, counted on from the page's first. */
class Places {
  #next = 0;
  next(): number {
    this.#next += 1;
    return this.#next - 1;
  }
  /** The sections that have something in them, in the order given. */
  sections(parts: Part[]): Section[] {
    return parts
      .filter(([, , blocks]) => blocks.length > 0)
      .map(([heading, title, blocks]) => ({ heading, title, line: this.next(), blocks }));
  }
  notes(notes: RecordNote[]): { text: string; line: number }[] {
    return notes.map((note) => ({ text: note.text, line: this.next() }));
  }
}

/** A whole number as the engine's pages write it: `18,412`. */
const thousands = (n: number): string => n.toLocaleString("en-GB");

/** The first letter of a text in its capital. */
function capital(text: string): string {
  const [first, ...rest] = [...text];
  return first === undefined ? "" : first.toUpperCase() + rest.join("");
}

/** A warning's or an error's row by its code; a note has none. */
const codeRow = (one: { code: string | null; when: string }): CodeRow =>
  one.code === null
    ? { key: "Note", kind: "note", text: one.when }
    : { key: one.code, kind: one.code.startsWith("W") ? "warning" : "error", text: one.when };

/** The arguments of a function: an option is written with its colon, as a call writes it. */
const argumentsOf = (page: FunctionParts): Argument[] =>
  page.arguments.map((one) => ({
    name: one.option ? `${one.name}:` : one.name,
    type: one.type,
    standing: one.option ? one.default : null,
    text: one.text,
    shared: one.shared,
  }));

/** What a function gives: what its page says of it, then the functions its result answers to. */
function resultOf(page: FunctionParts): Block[] {
  const said = prose(page.value);
  if (page.methods === null) return said;
  if (page.methods.length === 0) return [...said, { kind: "paragraph", text: NO_METHOD }];
  return [
    ...said,
    {
      kind: "answers",
      groups: page.methods.map((group) => ({ label: group.group, names: group.names })),
    },
  ];
}

/** The warnings and notes by code, then the common mistake: what leads to it, the wrong call, the right one. */
function messagesOf(page: FunctionParts): Block[] {
  const rows: Block[] =
    page.messages.length === 0 ? [] : [{ kind: "codes", rows: page.messages.map(codeRow) }];
  if (page.mistake === null) return rows;
  const mistake: Block[] = [
    ...prose(page.mistake.before),
    ...(page.mistake.example === null ? [] : examples([page.mistake.example], false)),
    ...prose(page.mistake.after),
  ];
  // Under the codes it has a heading of its own; alone, it is the section.
  return rows.length === 0
    ? mistake
    : [...rows, { kind: "subheading", text: "A common mistake" }, ...mistake];
}

/** How R and Stata write the same: the names it matches, then the page's table and notes. */
function comingOf(page: FunctionParts): Block[] {
  if (page.coming_from === null) return [];
  return [
    ...(page.coming_from.equivalent === null
      ? []
      : [{ kind: "paragraph" as const, text: `Equivalents: ${page.coming_from.equivalent}.` }]),
    ...prose(page.coming_from.blocks),
  ];
}

/** What the page says of the function's accuracy, in one sentence, as the engine prints it. */
export function accuracyOf(accuracy: FunctionParts["accuracy"]): string {
  let said = capital(accuracy.class);
  if (accuracy.reference !== null) said += `: ${accuracy.reference}`;
  said += ".";
  if (accuracy.last_run !== null) said += ` Last run: ${accuracy.last_run}.`;
  return said;
}

/** The facts under a function's title. */
const factsOf = (page: FunctionParts): string[] => [
  page.package,
  `tier ${page.tier}`,
  `since ${page.since}`,
  page.status,
  page.class,
];

/** A function's page, in the ruled order; without the rest of it while the help file is on its way. */
function functionEntry(page: FunctionParts, notes: RecordNote[], places: Places): Entry {
  const line = places.next();
  const [first, ...more] = page.examples;
  const usage: Part = ["USAGE", "Usage", [{ kind: "usage", code: page.usage }]];
  const options: Part = [
    "OPTIONS",
    "Options",
    page.arguments.length === 0 ? [] : [{ kind: "arguments", rows: argumentsOf(page) }],
  ];
  const sections =
    page.waiting !== null
      ? places.sections([
          usage,
          options,
          [
            "THE REST OF THIS PAGE",
            "The rest of this page",
            [{ kind: "paragraph", text: page.waiting }],
          ],
        ])
      : places.sections([
          ["IN BRIEF", "In brief", prose(page.in_brief)],
          usage,
          ["EXAMPLE", "Example", first === undefined ? [] : examples([first], true)],
          options,
          ["RESULT", "Result", resultOf(page)],
          ["HOW IT WORKS", "How it works", prose(page.description)],
          ["MISSING VALUES", "Missing values", prose(page.missing_values)],
          ["DETAILS", "Details", prose(page.details)],
          ["MESSAGES", "Messages", messagesOf(page)],
          ["FROM R AND STATA", "From R and Stata", comingOf(page)],
          ["ACCURACY", "Accuracy", [{ kind: "paragraph", text: accuracyOf(page.accuracy) }]],
          ["NEXT STEPS", "Next steps", prose(page.related)],
          ["MORE EXAMPLES", "More examples", examples(more, true)],
          [
            "REFERENCES",
            "References",
            page.references.length === 0 ? [] : [{ kind: "references", items: page.references }],
          ],
          [
            "SEE ALSO",
            "See also",
            page.see_also.length === 0 ? [] : [{ kind: "names", names: page.see_also }],
          ],
        ]);
  return {
    name: page.name,
    of: page.on,
    does: page.summary,
    facts: factsOf(page),
    line,
    sections,
    notes: places.notes(notes),
  };
}

/**
 * What a dataset's page says of one variable: its label with its unit, then its values, then
 * how many are missing, each a sentence where there is more than the label.
 */
function variableOf(one: DatasetParts["format"][number]): string {
  const said = [one.unit === "" ? one.label : `${one.label} (${one.unit})`];
  if (one.values !== "") said.push(one.values);
  if (one.missing !== 0) said.push(`${thousands(one.missing)} missing`);
  return said.length === 1 ? (said[0] ?? "") : `${said.join(". ")}.`;
}

/** A shipped dataset's page, in the engine's order. */
function datasetEntry(page: DatasetParts, notes: RecordNote[], places: Places): Entry {
  const line = places.next();
  return {
    name: page.name,
    of: null,
    does: page.summary,
    facts: [
      "datasets",
      page.source_kind,
      `${thousands(page.rows)} rows × ${page.columns} variables`,
      ...(page.panel === null ? [] : [`panel ${page.panel.unit} × ${page.panel.time}`]),
      page.licence,
    ],
    line,
    sections: places.sections([
      ["DESCRIPTION", "Description", prose(page.description)],
      [
        "FORMAT",
        "Format",
        page.format.length === 0
          ? []
          : [
              {
                kind: "arguments",
                rows: page.format.map((one) => ({
                  name: one.name,
                  type: one.type,
                  standing: null,
                  text: variableOf(one),
                  shared: false,
                })),
              },
            ],
      ],
      ["SOURCE", "Source", prose(page.source)],
      ["GENERATION", "Generation", prose(page.generation)],
      ["LICENCE AND CITATION", "Licence and citation", prose(page.licence_and_citation)],
      [
        "REFERENCES",
        "References",
        page.references.length === 0 ? [] : [{ kind: "references", items: page.references }],
      ],
      [
        "SEE ALSO",
        "See also",
        page.see_also.length === 0 ? [] : [{ kind: "names", names: page.see_also }],
      ],
      ["EXAMPLES", "Examples", examples(page.examples, true)],
    ]),
    notes: places.notes(notes),
  };
}

/**
 * The example of a code's page. The engine gives it as its lines, a statement typed after
 * `> `: an example begins at a statement typed after something printed.
 */
export function illustrationOf(lines: string[]): PageExample[] {
  const all: PageExample[] = [];
  let now: PageExample = { caption: null, code: [], kept: [] };
  for (const line of lines) {
    if (line.startsWith("> ")) {
      if (now.kept.length > 0) {
        all.push(now);
        now = { caption: null, code: [], kept: [] };
      }
      now.code.push(line.slice(2));
    } else {
      now.kept.push(line);
    }
  }
  if (now.code.length > 0 || now.kept.length > 0) all.push(now);
  return all;
}

/** A code's explained page: its meaning, its common causes, an example and the fix. */
function codeEntry(page: CodeParts, notes: RecordNote[], places: Places): Entry {
  const line = places.next();
  const shown = illustrationOf(page.example);
  return {
    name: page.code,
    of: null,
    does: page.title,
    facts: [],
    line,
    sections: places.sections([
      ["MEANING", "Meaning", [{ kind: "paragraph", text: page.meaning }]],
      [
        "COMMON CAUSES",
        "Common causes",
        page.causes.length === 0 ? [] : [{ kind: "list", items: page.causes }],
      ],
      [
        "EXAMPLE",
        "Example",
        shown.length === 0 ? [] : [{ kind: "example", examples: shown, chained: true }],
      ],
      ["FIX", "Fix", [{ kind: "paragraph", text: page.fix }]],
    ]),
    notes: places.notes(notes),
  };
}

/** A function of the project's own: the parts its notes give, in the order of a function's page. */
function ownEntry(page: OwnFunction, places: Places): Entry {
  const line = places.next();
  const [first, ...more] = page.examples;
  const paragraphs = (all: string[]): Block[] =>
    all.filter((text) => text !== "").map((text) => ({ kind: "paragraph", text }));
  const written = page.arguments.filter((one) => one.text !== null);
  return {
    name: page.name,
    of: null,
    does: page.summary,
    facts: [page.file, "a function of this project"],
    line,
    sections: places.sections([
      ["USAGE", "Usage", [{ kind: "usage", code: page.usage }]],
      ["EXAMPLE", "Example", first === undefined ? [] : examples([first], true)],
      [
        "OPTIONS",
        "Options",
        written.length === 0
          ? []
          : [
              {
                kind: "arguments",
                rows: written.map((one) => ({
                  name: one.name,
                  type: one.type ?? "",
                  standing: null,
                  text: one.text ?? "",
                  shared: false,
                })),
              },
            ],
      ],
      [
        "RESULT",
        "Result",
        [
          {
            kind: "paragraph",
            text:
              page.value.text === null
                ? `\`${page.value.type}\``
                : `\`${page.value.type}\`: ${page.value.text}`,
          },
        ],
      ],
      ["HOW IT WORKS", "How it works", paragraphs(page.description)],
      ["DETAILS", "Details", paragraphs(page.details)],
      ["MORE EXAMPLES", "More examples", examples(more, true)],
      [
        "REFERENCES",
        "References",
        page.references.length === 0 ? [] : [{ kind: "references", items: page.references }],
      ],
      [
        "SEE ALSO",
        "See also",
        page.see_also.length === 0 ? [] : [{ kind: "names", names: page.see_also }],
      ],
    ]),
    notes: [],
  };
}

/**
 * What Help shows for a record: a page set from its parts; or one of Help's own lists, which
 * are set from the engine's indexes (the chooser of a name with two functions, a package's
 * functions, the methods, the pages of the language).
 */
export type PageSet =
  | {
      kind: "doc";
      doc: HelpDoc;
      /** Whether the page's name is a title in the app's type (a method's, the language's). */
      titled: boolean;
      /** Whether its examples are illustrations, which are not run (a code's). */
      illustrated: boolean;
    }
  | { kind: "chooser"; name: string }
  | { kind: "package"; name: string }
  | { kind: "methods" }
  | { kind: "language" };

/** The page of a record. */
export function setOf(record: HelpRecord): PageSet {
  const places = new Places();
  const doc = (entries: Entry[], notes: RecordNote[] = []): HelpDoc => ({
    entries,
    notes: places.notes(notes),
  });
  const page = (found: HelpDoc, titled = false, illustrated = false): PageSet => ({
    kind: "doc",
    doc: found,
    titled,
    illustrated,
  });
  switch (record.kind) {
    case "function":
      return page(doc([functionEntry(record.page, record.notes, places)]));
    case "dataset":
      return page(doc([datasetEntry(record.page, record.notes, places)]));
    case "code":
      return page(doc([codeEntry(record.page, record.notes, places)]), false, true);
    case "project":
      return page(doc(record.page.functions.map((one) => ownEntry(one, places))));
    case "method":
      return page(methodDoc(record.page), true);
    case "language_page":
      return page(languageDoc(record.page), true);
    case "notice":
      return page(doc([], record.notes));
    case "functions":
      return { kind: "chooser", name: record.page.name };
    case "package":
      return { kind: "package", name: record.page.name };
    case "methods":
      return { kind: "methods" };
    case "language":
      return { kind: "language" };
  }
}

/** The page of a record that is a page of its own; `null` for one of Help's lists. */
export function docOf(record: HelpRecord): HelpDoc | null {
  const found = setOf(record);
  return found.kind === "doc" ? found.doc : null;
}

/** What the engine says of a name it has no page for, as a page of that one sentence. */
export const saidDoc = (message: string): HelpDoc => ({
  entries: [],
  notes: message === "" ? [] : [{ text: message, line: 0 }],
});
