// How each piece of code in the pages of Using Zemp Lite is held to the engine and to the app
// (release 0.2.3, step 9d; open decision #211, item 12, the owner's standing rule of 24
// November 2026): at every release the pages Zemp keeps agree with the engine the release
// carries, checked at the build. A page gives code between backticks. Every such piece is
// held in one of the ways below, and the tests go through every page: a piece that is held in
// no way fails the build, so nothing can be written into a page that no test reads.
//
// A piece that is a name of the engine's (a function, a package, a dataset, a code) needs no
// entry here: it is looked for in the engine's own index. The others are listed, by page.

/** How a piece of code is held. */
export type Held =
  /** Typed in the search field of Help: it finds this function, on the engine's own index. */
  | { by: "search"; finds: string }
  /** A command of ⌘K, by its name, or by the words its name begins with. */
  | { by: "command" }
  /** A setting of a paper, by its name or as a line with its value: the Article template reads it. */
  | { by: "setting" }
  /** Looked for among the notation of equations: it finds this piece. */
  | { by: "notation"; finds: string }
  /** Quoted from the screen: in this scene of the app it is there to be read (the browser's test). */
  | { by: "screen"; scene: Scene }
  /** A word of the command line or of a project's files, which the app has no screen to show. */
  | { by: "word"; why: string };

/** The scenes of the app a page quotes from; the browser's test brings the app to each. */
export type Scene =
  | "a run"
  | "a run, its outputs folded"
  | "an edit after a run"
  | "a data file changed after a run"
  | "a run that fails"
  | "a run the check refuses"
  | "a long run"
  | "the files' window"
  | "the Outline pane"
  | "a subsection typed"
  | "the commands, with run typed"
  | "the commands, in a project opened from a package"
  | "the commands, in a study downloaded"
  | "the commands, while a run goes"
  | "the commands, after a run"
  | "the commands, with a paper open"
  | "the Data place, kept to a condition"
  | "the Data place, kept to the missing";

const command: Held = { by: "command" };
const setting: Held = { by: "setting" };
const screen = (scene: Scene): Held => ({ by: "screen", scene });

/** Each page's pieces of code that are not names of the engine's, and how each is held. */
export const HELD: Record<string, Record<string, Held>> = {
  commands: Object.fromEntries([
    ...[
      "Run the script",
      "Check the script",
      "Run the statement at the cursor",
      "Run the statement and stay",
      "Run section",
      "Run to here",
      "Run from here",
      "Run from a fresh session",
      "Place: Data",
      "Open file:",
      "Help: home",
      "Keyboard shortcuts",
      "Find in project",
      "Settings",
      "Settings: Bars",
      "Script: show Outline",
      "Project: all files",
      "Project: recently deleted",
      "Project: new script",
      "Project: new folder",
      "Project: add files",
      "Project: export",
      "Theme: dark",
      "Code text: larger",
      "Close brackets and quotes as typed",
      "Format the script",
      "Output: clear",
      "Past runs",
      "Report a problem",
    ].map((name): [string, Held] => [name, command]),
    // The three that are listed only while a run goes, or once there is one.
    ["Stop the run", screen("the commands, while a run goes")],
    ["Run: what the run said", screen("the commands, after a run")],
    ["Run: the run's facts", screen("the commands, after a run")],
    // And those listed while a paper is open.
    ["Paper: export PDF", screen("the commands, with a paper open")],
    ["Paper: find in the source", screen("the commands, with a paper open")],
    ["Paper: show in page", screen("the commands, with a paper open")],
  ]),
  "exporting-and-opening-a-project": {
    "Project: export": command,
    "zeff run": { by: "word", why: "the command line of Zeff, which the app does not run" },
    "zeff export replication": {
      by: "word",
      why: "the command line of Zeff, which the app does not run (the packages of `tests/packages/` are made by it)",
    },
    "zeff verify": {
      by: "word",
      why: "the command line of Zeff, which the app does not run (the test under Node of Verify holds the app's answer to what it prints)",
    },
    "Open a replication package": command,
    "REPLICATION.md": {
      by: "word",
      why: "the first page of a package, a file of the project it becomes (the test under Node of the packages finds it in each, and the browser's test in the files' window)",
    },
    "Replication package: its first page": screen(
      "the commands, in a project opened from a package",
    ),
  },
  "finding-help": {
    summ: { by: "search", finds: "summary" },
    regression: { by: "search", finds: "reg" },
    lm: { by: "search", finds: "reg" },
    reghdfe: { by: "search", finds: "reg" },
    "zeff help": { by: "word", why: "the command line of Zeff, which the app does not run" },
  },
  "getting-started": {
    "edited, not run": screen("an edit after a run"),
    stale: screen("an edit after a run"),
  },
  "papers-and-pdfs": {
    paper: {
      by: "word",
      why: "the folder of a project its papers are made in, which New paper names",
    },
    ".yml": {
      by: "word",
      why: "the ending of a paper's settings file, which New paper makes beside the paper",
    },
    "bibliography: ../refs.bib": setting,
    "refs.bib": {
      by: "word",
      why: "the file of references that line names, at the top of the project",
    },
    "@mincer1974": {
      by: "word",
      why: "a citation as a paper writes it, by the key of an entry (the browser test of a citation types it)",
    },
    "citation-style: apa": setting,
    "<tbl-main>": {
      by: "word",
      why: "a label as a paper writes it after a table, which Typst reads",
    },
    "@tbl-main": {
      by: "word",
      why: "a reference to that label as a paper writes it (the test with Typst sets it as Table 1)",
    },
  },
  "the-example-projects": {
    output: {
      by: "word",
      why: "the folder of a study its scripts write to (the check of the studies runs each and reads it)",
    },
    "README.md": {
      by: "word",
      why: "the first page of each study, among its files (the unit test of the studies' zips lists it)",
    },
    "Replication package: its first page": screen("the commands, in a study downloaded"),
    "zeff verify": {
      by: "word",
      why: "the command line of Zeff, which the app does not run (the check of the studies holds the app's answer of each study to what it printed of the study's package)",
    },
  },
  "equations-in-a-paper": {
    $x$: {
      by: "word",
      why: "what Equation of Insert writes in a sentence (the browser test of mathematics in Paper reads it)",
    },
    "x_i^2": {
      by: "word",
      why: "what Index and power writes (the browser test of mathematics in Paper reads it on the button)",
    },
    beta: { by: "notation", finds: "beta" },
    variance: { by: "notation", finds: "Variance" },
    hat: { by: "notation", finds: "Hat" },
    "\\frac": { by: "notation", finds: "Fraction" },
    "<eq-1>": {
      by: "word",
      why: "the label Numbered writes (the browser test of Numbered reads it)",
    },
    "@eq-1": {
      by: "word",
      why: "a reference to that label (the browser test of Numbered lists it in Cross-reference)",
    },
  },
  "tables-in-a-paper": {
    "<tbl-1>": {
      by: "word",
      why: "the label Table of Insert writes (the browser test of a typed table reads it)",
    },
    "@tbl-1": {
      by: "word",
      why: "a reference to that label (the browser test of a typed table writes it by Cross-reference)",
    },
  },
  "the-settings-of-a-paper": {
    ".yml": {
      by: "word",
      why: "the ending of a paper's settings file, which New paper makes beside the paper",
    },
    ...Object.fromEntries(
      [
        "title",
        "subtitle",
        "running-head",
        "author",
        "name",
        "affiliation",
        "email",
        "orcid",
        "corresponding",
        "date",
        "abstract",
        "keywords",
        "lang",
        "lang: en-US",
        "template",
        "paper: us-letter",
        "margin",
        "columns: 2",
        "line-spacing",
        "indent",
        "page-numbers",
        "title-page",
        "line-numbers",
        "anonymous",
        "font",
        "heading-font",
        "math-font",
        "code-font",
        "font-size",
        "font-files",
        "bibliography",
        "citation-style",
        "citation-style: apa",
        "doi-links",
        "pdf-standard: a-2b",
        "tagged-pdf",
      ].map((line): [string, Held] => [line, setting]),
    ),
  },
  "writing-a-paper": {
    "lang: en-US": setting,
    "<tbl-returns>": {
      by: "word",
      why: "the label Insert gives a table of output/returns.typ (the browser test of the bar inserts it)",
    },
    '#set text(lang: "en", region: "us")': {
      by: "word",
      why: "Typst's own rule for a paper's language, which Spelling reads (the browser test of Spelling writes it)",
    },
  },
  "on-a-shared-computer": {
    "Finish on a shared computer": command,
  },
  settings: {
    Settings: command,
    "Script: fold all outputs": command,
    "Script: hide Margin": command,
  },
  "keyboard-shortcuts": {
    $x$: {
      by: "word",
      why: "what Equation of Insert writes in a sentence (the browser test of mathematics in Paper presses its key and reads it)",
    },
    "Project: export": command,
    "Close brackets and quotes as typed": command,
    History: command,
    "se:": {
      by: "word",
      why: "an option with a fixed list, after which the list of names opens (the browser test of the strip types it and reads its four values)",
    },
  },
  "projects-scripts-and-files": {
    "zeff.toml": screen("the files' window"),
    paper: {
      by: "word",
      why: "the folder New paper makes a paper in (the browser test of the files' actions makes one and finds it there)",
    },
    ".txt": {
      by: "word",
      why: "the ending New text file gives a name that has none (the browser test of the files' actions makes README.txt)",
    },
    ".md": {
      by: "word",
      why: "the other ending a text file may have (the browser test of the files' actions makes notes.md)",
    },
  },
  "reading-a-data-file": {
    ".csv": {
      by: "word",
      why: "an ending of a file the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test; the browser test of the preview adds pay.csv)",
    },
    ".tsv": {
      by: "word",
      why: "the other ending the import preview opens for (the same function and its unit test)",
    },
    ".parquet": {
      by: "word",
      why: "an ending the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".arrow": {
      by: "word",
      why: "an ending the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".dta": {
      by: "word",
      why: "an ending the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".json": {
      by: "word",
      why: "an ending the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test)",
    },
    ".jsonl": {
      by: "word",
      why: "an ending the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test)",
    },
    ".fwf": {
      by: "word",
      why: "an ending the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test)",
    },
    ".gz": {
      by: "word",
      why: "an ending the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test)",
    },
    ".zip": {
      by: "word",
      why: "an ending the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test)",
    },
    ".dat": {
      by: "word",
      why: "an ending the import preview opens for (`previews` in `src/data/importing.ts`, with its unit test)",
    },
    ".xlsx": {
      by: "word",
      why: "an ending of a workbook the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".xlsm": {
      by: "word",
      why: "an ending of a workbook the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".xls": {
      by: "word",
      why: "an ending of a workbook the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".ods": {
      by: "word",
      why: "an ending of a workbook the import preview opens for (`readerOf` in `src/data/importing.ts`, with its unit test)",
    },
    ".txt": {
      by: "word",
      why: "an ending of a plain text, whose menu has Import (`isPlainText` in `src/data/importing.ts`, with its unit test)",
    },
    "A2:F500": {
      by: "word",
      why: "a part of a sheet as Cells takes it (the browser test of the workbooks types one)",
    },
  },
  "reporting-a-problem": {
    "Report a problem": command,
  },
  "past-runs": {
    "Past runs": command,
    "edited, not run": screen("an edit after a run"),
    stale: screen("an edit after a run"),
  },
  "running-a-script": {
    "not run": screen("a run that fails"),
    "Not run": screen("a run the check refuses"),
    run: screen("the commands, with run typed"),
    "Stop the run": screen("the commands, while a run goes"),
    "Run the statement and stay": command,
    "Run from a fresh session": command,
    "results out of date": screen("an edit after a run"),
    "Out of date": screen("a data file changed after a run"),
    Running: screen("a long run"),
  },
  "sections-and-the-outline": {
    "Script: show Outline": command,
    "// # Describe": screen("the Outline pane"),
    "// ## By group": screen("a subsection typed"),
  },
  "getting-work-back": {
    "Project: recently deleted": command,
  },
  "writing-a-script": {
    "Format the script": command,
  },
  "the-data-place": {
    "Freeze columns": command,
    "Unfreeze all": command,
    NA: screen("the Data place, kept to the missing"),
    "year == 2012": screen("the Data place, kept to a condition"),
  },
  "the-notes": {
    "wages Frame 15,571 × 13": screen("a run"),
    "m3 RegFit, N 15,366": screen("a run, its outputs folded"),
    "edited, not run": screen("an edit after a run"),
    stale: screen("an edit after a run"),
    "not run": screen("a run that fails"),
    "running…": screen("a long run"),
    waiting: screen("a long run"),
  },
  "where-the-work-is-kept": {
    saved: screen("a run"),
  },
};
