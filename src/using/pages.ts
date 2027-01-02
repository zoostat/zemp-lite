/// <reference types="vite/client" />
// The pages of Using Zemp Lite (release 0.2.3, step 8a; open decision #211, item 9): which
// there are, in their order, each with its title and its one line, for the front of Help, the
// trail and the search; and the text of a page, fetched when the page is opened, so that the
// first load of the app carries the list and not the pages. A test holds each entry here to
// the title and the one line its own file begins with.

/** A page of Using Zemp Lite: the name of its file, its title, and what it is for in one line. */
export interface UsingPage {
  slug: string;
  title: string;
  line: string;
}

/** What the pages are called together, on the front of Help and in the trail. */
export const USING_TITLE = "Using Zemp Lite";

/** The pages there are, in the order they are read. */
export const USING: UsingPage[] = [
  {
    slug: "getting-started",
    title: "Getting started",
    line: "Open an example project, run a script, and read what each statement made.",
  },
  {
    slug: "the-example-projects",
    title: "The example projects",
    line: "Eight complete studies to download, run and change: the data, the scripts, the figures and tables they write, and a paper.",
  },
  {
    slug: "projects-scripts-and-files",
    title: "Projects, scripts and files",
    line: "A project is a folder of scripts and data kept in this browser: make one, fill it, and take it out as a zip.",
  },
  {
    slug: "reading-a-data-file",
    title: "Reading a data file",
    line: "Add a file of data, see its first rows as the engine reads them, and have the statement that reads it written into your script.",
  },
  {
    slug: "writing-a-script",
    title: "Writing a script",
    line: "A list of the names that fit, a card for the call you are writing, and a command that sets the script out neatly.",
  },
  {
    slug: "running-a-script",
    title: "Running a script",
    line: "Run the whole script, one statement, or a part of it, and see how the run went.",
  },
  {
    slug: "the-console",
    title: "The console",
    line: "Ask a question of the script without adding anything to it: a mean, a frame with some rows left out, a model with one more variable.",
  },
  {
    slug: "past-runs",
    title: "Past runs",
    line: "Each run of a whole script leaves a record in its project: read it, see what the run printed, and compare the run with the one before.",
  },
  {
    slug: "the-notes",
    title: "The notes beside each statement",
    line: "Beside each statement a note says what it made. Press one to see what the statement printed.",
  },
  {
    slug: "sections-and-the-outline",
    title: "Sections and the outline",
    line: "A comment that begins with a hash makes a section. The Outline pane lists them, goes to them and runs them.",
  },
  {
    slug: "the-data-place",
    title: "The Data place",
    line: "Look at the frames a run made: sort them, keep some rows, search them, and read about each variable.",
  },
  {
    slug: "the-plots-place",
    title: "The Plots place",
    line: "See the plots of every script's latest run, read what a point stands for, look closer, compare plots side by side, and save one at the size a journal or a slide asks for.",
  },
  {
    slug: "papers-and-pdfs",
    title: "Papers and PDFs",
    line: "Write a paper beside its page as Typst sets it, with the tables and figures your scripts export, and save a paper, or a script with its output, as a PDF.",
  },
  {
    slug: "writing-a-paper",
    title: "Writing a paper",
    line: "Insert a heading, a table, a figure, a citation or a cross-reference from the bar over a paper's source. See its length and what Typst says of it, find a line on the page, find and replace in the source, and have its spelling checked.",
  },
  {
    slug: "equations-in-a-paper",
    title: "Equations in a paper",
    line: "Write an equation with its key, find a symbol by what it means, give an equation its number, and see each change on the page before it is written.",
  },
  {
    slug: "tables-in-a-paper",
    title: "Tables in a paper",
    line: "Type a small table in the paper itself, then merge its cells, add rows and columns and choose its lines from the bar over it.",
  },
  {
    slug: "the-settings-of-a-paper",
    title: "The settings of a paper",
    line: "A paper's title, its page, its fonts and its references are lines of a file beside it, and the page follows each line as you type.",
  },
  {
    slug: "finding-help",
    title: "Finding help",
    line: "Search by a name you know, browse the functions by package, or press F1 on a name in the script.",
  },
  {
    slug: "commands",
    title: "Commands with ⌘K",
    line: "Everything the window can do has a command: press ⌘K, type a word of it, and press Enter.",
  },
  {
    slug: "keyboard-shortcuts",
    title: "Keyboard shortcuts",
    line: "The keys the app answers to, place by place. On Windows and Linux, Ctrl takes the place of ⌘.",
  },
  {
    slug: "settings",
    title: "Settings",
    line: "How the window looks and how the script answers as you type, kept in this browser for every project.",
  },
  {
    slug: "exporting-and-opening-a-project",
    title: "Exporting and opening a project",
    line: "A project leaves the browser as one zip, and comes back from one: to keep it safe, to move it, or to run it with Zeff on a computer.",
  },
  {
    slug: "where-the-work-is-kept",
    title: "Where the work is kept",
    line: "Your projects are kept in this browser, on this computer, and nowhere else. Export what matters.",
  },
  {
    slug: "getting-work-back",
    title: "Getting work back",
    line: "Undo a delete, put a file back from Recently deleted, or restore a script as it was before you changed it.",
  },
  {
    slug: "on-a-shared-computer",
    title: "On a shared computer",
    line: "There are no accounts, so projects belong to the browser, not to a person: save yours and take them off before you go.",
  },
  {
    slug: "reporting-a-problem",
    title: "Reporting a problem",
    line: "When a script fails in a way that looks like a fault of Zeff, the app builds a report for you to read and save. Nothing is sent.",
  },
];

/** A page by the name of its file, or none. */
export const usingPage = (slug: string): UsingPage | null =>
  USING.find((page) => page.slug === slug) ?? null;

/** The texts of the pages, each a file of its own, fetched when asked for. */
const TEXTS = import.meta.glob<string>("./pages/*.md", { query: "?raw", import: "default" });

/** The names of the files there are, for the test that holds the list to them. */
export const usingFiles = (): string[] =>
  Object.keys(TEXTS)
    .map((path) => path.replace(/^\.\/pages\/(.+)\.md$/, "$1"))
    .sort();

/** The text of a page, or none where there is no such page. */
export async function usingText(slug: string): Promise<string | null> {
  const load = TEXTS[`./pages/${slug}.md`];
  return load === undefined ? null : load();
}
