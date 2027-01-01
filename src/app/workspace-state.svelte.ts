// The state of one window with a project open in it: the project and its engine, what the
// panes show, the scripts being edited, and the last run. Every screen of
// the workspace reads this one object and changes it through its methods.
import { tick } from "svelte";
import type { Command } from "./commands";
import { editing } from "../theme/editing.svelte";
import { beginners, drawers } from "../plots/drawers";
import { EXAMPLE_LIMIT, EngineFailed, type Engine } from "../engine/engine";
import { Examples } from "../engine/examples";
import { calledOf, fetchingWords, notFetched } from "../engine/files";
import type { EngineFile, Needs, Verified } from "../engine/messages";
import {
  SHOWN,
  callOf,
  firstError,
  isPlainText,
  previews,
  stoppedOn,
  type Choices,
} from "../data/importing";
import type { Drawn, ExampleRuns } from "../help/runs.svelte";
import type { Papers } from "../paper/lazy";
import { offersOf, type Offer } from "../paper/bar";
import { NOTHING_TO_RUN, writersOf, type Writer } from "../paper/exports";
import { FetchError, share } from "../paper/fetching";
import { PAPER_TRAVELS } from "../paper/lazy";
import { LivePage } from "../paper/live.svelte";
import { megabytes } from "../paper/place";
import { scriptDocument } from "../paper/script-document";
import { scriptHtml } from "../paper/script-html";
import {
  WRITTEN,
  digestOf,
  noted,
  readWritten,
  repathed,
  staleOf,
  writeWritten,
  type Stale,
  type Written,
} from "../paper/written";
import {
  firstReferences,
  firstSettings,
  firstWriting,
  isBib,
  isOwn,
  paperOf,
  settingsOf,
} from "../paper/template";
import {
  PAPERS,
  isPaper,
  lineNaming,
  papersOf,
  shownOf,
  type Fetching,
  type Shown,
} from "../paper/place";
import { Language, type Answer, type Diagnostic, type Range } from "../engine/language";
import { carried, errorsOf, type LineError } from "../editor/errors";
import { runProblems } from "../output/problems";
import { HISTORY, ranIn, readHistory, remembered, writtenHistory } from "./ranlist";
import { filesOf, readers } from "./all-files";
import {
  pastRunsOf,
  printedParts,
  type PastRun,
  type PastRunsWindow,
  type PastView,
} from "./past-runs";
import { LARGEST, searched, type Ways } from "./find-project";
import type {
  Checked,
  CodeFamily,
  FrameInfo,
  HelpIndex,
  LanguageIndex,
  MethodsIndex,
  Outcome,
  Standing,
  Previewed,
  Ranged,
  Report,
  Rows,
  View,
  Reprinted,
  LaidOut,
  SceneOf,
} from "../engine/messages";
import { sourceOf, type Stand } from "../plots/graph";
import type { Frame } from "../plots/scene";
import {
  HOME as HELP_HOME,
  after,
  back,
  before,
  begun,
  called,
  forward,
  here,
  opened,
  same as sameStop,
  type History as HelpHistory,
  type Stop,
} from "../help/history";
import { functionAt, wordAt } from "../editor/at";
import type { Indentation } from "../editor/indent";
import { nothingDone } from "../editor/done";
import type { Usage } from "../editor/signature";
import {
  applied,
  changesOf,
  finer,
  refusalOf,
  type Change,
  type Chosen,
  type Edit,
} from "../editor/formatting";
import { messageOn, ofFunction, ofOwn, type Beside } from "../help/beside";
import { callsOf, type Call } from "../help/call";
import { askedFor, askedOf, formOf, formsOf } from "../help/forms";
import { pageIn, shownFor, wordIn, type Shown as Card } from "../help/hover";
import type { Detail } from "../help/preview";
import { withoutRest, type HelpFound } from "../help/record";
import type { ComingFrom } from "../help/coming";
import type { PageOfParts } from "../help/methods";
import { once } from "../help/once";
import { homesOf } from "../help/trail";
import { keptLately, latelyOf, readNow } from "../help/lately";
import { usingText } from "../using/pages";
import { engineIn, movedTo, ProjectError, type Project, type TreeNode } from "../project/projects";
import { followed } from "../margin/follow";
import { merged } from "../margin/stale";
import {
  begin,
  blocks,
  clockOf,
  countedOf,
  end,
  hear,
  refused,
  said,
  type Run,
  oneRun,
} from "../output/run";
import { RAN, readRan, restoredRun, writeRan, type Ran } from "../output/restored";
import {
  SCENES_KEPT,
  figureKey,
  keyOf,
  millimetres,
  ofScript,
  plotsOf,
  sceneKey,
  themeKey,
  withExport,
  withExports,
  type Format,
  type PlotStatement,
  type ThemeShown,
  type Wanted,
  sizeIn,
  type Seen,
} from "../plots/figures";
import { AS_MADE, savingOf, type Saving } from "../plots/saving";
import { PLAIN, isPlain, type PlotView } from "../plots/view";
import {
  ASKED,
  ASKED_WORDS,
  compared,
  grouped,
  isAsked,
  keptAfter,
  keyAfter,
  listed,
  moved,
  narrowed,
  pathAfter,
  renamed,
  shortName,
  toggled,
  type Group,
  type Listed,
} from "../plots/viewer";
import {
  chosenFrame,
  frameGroups,
  frameKey,
  keptAs,
  keptFor,
  type FrameGroup,
  type FramesOf,
  type KeptFrame,
} from "../data/frames";
import { NOT_BEGUN, Session } from "../project/session";
import {
  CONSOLE_HELP,
  History,
  afterWords,
  asking,
  composed,
  consoleRun,
  goneWith,
  beforeAsking,
  bringing,
  broughtWords,
  heldBack,
  letGo,
  letName,
  peekOf,
  pieceOf,
  plainOf,
  seenAgain,
  standsAt,
  turnOf,
  writesFile,
  maySeveral,
  namesIn,
  outcomeOf,
  slipsOf,
  startsOf,
  stoppedAt,
  type Bringing,
  type Entry,
  type InView,
  type KeptStatement,
  type Peek,
  type Named,
  type Slip,
} from "./console";
import { ENGINE } from "./version";
import { keepWritten, toKeep } from "./keeping";
import { RUNS, keepRecord, recordOf, runsKept, sizesOf } from "../project/runs-kept";
import { editable } from "../project/file-kinds";
import { parts } from "../project/folder";
import {
  DATA,
  HELP,
  PAPER,
  SETTINGS,
  PLOTS,
  fileTab,
  firstScript,
  readViews,
  startedAt,
  tabPath,
  unfoldToggled,
  usual,
  withTab,
  writeViews,
  type PageSize,
  type PaneName,
  type PlaceName,
  type ViewState,
} from "./views";
import type { FilesView } from "./all-files";
import { pasteInto, refusal, type Deed, type Row } from "./file-actions";
import type { Section } from "../editor/sections";
import { exportFolder, exportProject } from "../project/export";
import { fixed, fixedWhy, own, placeOf, topmost } from "../project/files";
import { NotKept, type Deleted } from "../project/deleted";
import { besideWords, deletedStatus } from "./deleted-words";
import { namingIn, reads, type Moved, type Naming, type Why } from "./naming";
import { changedStatus, sinceWords, undoneStatus } from "./naming-words";
import { APART, versioned, type Version } from "../project/versions";
import { changedIn, compared as comparedTexts, type Row as Level } from "./compare";
import * as versionsWords from "./versions-words";
import { READ_LIMIT, isText } from "../project/text";
import { reminderOf, type Keeping } from "../project/keeping";
import { noteLeft, takeLeft } from "./left";
import { lay, noteEarly, takeEarly, type Early } from "./early";
import { readFirstPage, type FirstPage } from "../project/first-page";
import { FIRST_PAGE, PACKAGE, readOpened, writeOpened } from "../project/package";
import type { OpenedPackage } from "../project/package";
import { lookForNewer } from "./offline.svelte";
import type { Kept } from "../theme/theme";
import { saveToComputer } from "./save";
import { notesOf } from "../margin/notes";

/** The lines of the statements of a run that have an output to unfold. */
function openable(run: Run): number[] {
  return notesOf(run)
    .filter((note) => note.opens)
    .map((note) => note.line);
}

const VIEWS = ".zemp/views.json";

/** The project's manifest, which names the engine it runs on. */
const MANIFEST = "zeff.toml";
/**
 * How long typing in a script pauses before the script is checked again for the errors on
 * its lines, in milliseconds (open decision #377, rule 5; the pause of the owner's mockup).
 */
export const LINE_PAUSE = 900;
/** In place of the time a run started, where there has been none. */
const NO_RUN = -1;
const MAIN = "scripts/main.zeff";

/** A file open in the editor. */
/** A line that names a path, as the note lists it: its place, and why it is left where it is. */
const placed = (one: Naming): { script: string; line: number; why?: Why } => ({
  script: one.file,
  line: one.line,
  ...(one.now === null && one.why !== null ? { why: one.why } : {}),
});

export interface Buffer {
  text: string;
  /** Whether the file has been read. */
  loaded: boolean;
  /** Whether what is typed has been written to the project. */
  saved: boolean;
  /** Whether the file is shown to be read, and not edited (a text file that is no script; #228). */
  readOnly?: boolean;
}

// Whether the editor opens a file of a name to be edited: the rule lies in a small module of
// its own (release 0.5, step 7), and is given on from here to those who took it from here.
export { editable };

/** What is made and named in a row of the window of all the files. */
export type Making = "script" | "paper" | "text" | "folder";

/** The kinds of picture the Plots place shows as a file is, each with the kind a browser knows it by. */
const PICTURES: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

/** The kind a browser knows a picture file by, from its name; `null` for a file that is none. */
export function pictureKind(path: string): string | null {
  const ending = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
  return ending === undefined ? null : (PICTURES[ending] ?? null);
}

/** A completion the language server offers, as it gives it. */
export interface CompletionItem {
  label: string;
  kind?: number;
  detail?: string;
  documentation?: string;
  filterText?: string;
  sortText?: string;
  textEdit?: { range: Range; newText: string };
}

/**
 * The page "Coming from R or Stata" as it was fetched: the page the build made, `null` where
 * it made none (the development server before the worker is built); and whether its file
 * could be fetched at all.
 */
/**
 * Where a page of Help was opened from in a script (release 0.5, step 12; open decision #387,
 * point 4): the script, the line counted from 1, and the line as it stood, trimmed. A code's
 * page also has what was said of the line, and, where a run said it, when that run began.
 */
export interface CameFrom {
  path: string;
  line: number;
  text: string;
  said?: LineError;
  run?: number;
}

export interface ComingShown {
  page: ComingFrom | null;
  fetched: boolean;
}

/**
 * How long a function's page asked for before the engine has its help file waits for the
 * file before it is shown without the rest of it (release 0.5, step 4): a moment, in which
 * the file most often comes.
 */
const HELP_GRACE = 2000;

export class Workspace {
  readonly project: Project;
  readonly engine: Engine;
  /**
   * The Paper module of this window (release 0.3, step 11b): Typst, fetched and started the
   * first time a paper is opened, and not before. `null` where the window has none (a test).
   */
  readonly papers: Papers | null;
  /** The examples of Help waiting to run in the engine, one at a time (`engine/examples.ts`). */
  readonly #examples: Examples;
  /**
   * What runs the examples of a help page (release 0.3, steps 8 and 9): each in a session of
   * its own in the engine's worker, which holds nothing of this project, and with its plots
   * laid out by the engine at the width of the page before the next example takes the
   * session's place.
   */
  readonly exampleRuns: ExampleRuns = {
    seconds: EXAMPLE_LIMIT / 1000,
    run: async (owner, text, width, began) => {
      const height = Math.round(width * 0.62);
      const figures: Record<number, Drawn> = {};
      const asked = performance.now();
      let from: number | null = null;
      let ms = 0;
      const outcome = await this.#examples.ask({
        owner,
        text,
        listener: () => {
          if (from !== null) return;
          from = performance.now();
          began?.();
        },
        after: async (ran) => {
          ms = performance.now() - (from ?? asked);
          for (const plot of ran.plots) {
            try {
              // As the viewer shows a plot of a run: in the theme `screen` where the example
              // names no theme, in its light form and, for the app's dark theme, its dark.
              const laid = await this.engine.examplePlot(
                plot.line,
                millimetres(width),
                millimetres(height),
                "light",
              );
              const drawn: Drawn = {
                svg: laid.svg,
                problem: laid.svg === null ? laid.message || "The engine drew no figure." : "",
                width,
                height,
              };
              if (laid.svg !== null && laid.themed === false) {
                const night = await this.engine.examplePlot(
                  plot.line,
                  millimetres(width),
                  millimetres(height),
                  "dark",
                );
                if (night.svg !== null) drawn.dark = night.svg;
              }
              figures[plot.line] = drawn;
            } catch (error) {
              figures[plot.line] = { svg: null, problem: (error as Error).message, width, height };
            }
          }
        },
      });
      return outcome === null ? null : { outcome, figures, ms };
    },
    drop: (owner) => this.#examples.drop(owner),
  };
  readonly session: Session;

  /** Whether the project's view state and files have been read. */
  ready = $state(false);
  views = $state<ViewState>(usual());
  tree = $state<TreeNode[]>([]);
  buffers = $state<Record<string, Buffer>>({});

  /** The engine's version, once its worker has started. */
  engineVersion = $state<string | null>(null);
  /** What the engine is doing, in a word or two. */
  status = $state("starting the engine");
  running = $state(false);
  /** The last run, as the page shows it, or `null` before the first and after Clear. */
  lastRun = $state<Run | null>(null);
  /**
   * The latest run of each script in this window, by the script's path (open decision #298;
   * release 0.4, step 6): what the Plots place shows the plots of, grouped by script. A run
   * takes its script's place here when it ends, so that the plots of the run before it stay
   * in the strip while it goes; a script the engine's check refused keeps the run it had; a
   * check alone is no run. A script renamed keeps its run, and a script deleted takes it.
   */
  runsBy = $state<Record<string, Run>>({});
  /**
   * The last output of each script as the project's records have it, laid out when the
   * project was opened (open decision #179; release 0.5, step 26; `output/restored.ts`), by
   * the script's path: what the script's page shows until the script is run in this visit.
   * Nothing was run for it, so the engine has neither its frames nor its plots, and it is no
   * run of the window's: Data, Plots and an export are made from a run of this visit alone.
   */
  restored = $state.raw<Record<string, Run>>({});
  /**
   * The text of each script as its last recorded run read it, and the width it was printed
   * at, kept in `.zemp/ran.json`.
   */
  #ranTexts: Record<string, Ran> = {};
  /**
   * Whether each result of a script's last recorded run still stands, as the engine last
   * said (release 0.5, step 27), by the script's path, with what the engine was asked of: the
   * script's text, the count of the project's changes, and the run and its width. An answer
   * is the page's only while all of those are as they were (`standingOf`).
   */
  standings = $state.raw<
    Record<string, { text: string; files: number; run: string; width: number; answer: Standing }>
  >({});
  /** How many times a file of the project has changed or gone in this visit. */
  filesChanged = $state(0);
  #standingWait: ReturnType<typeof setTimeout> | null = null;
  /** The scripts whose last output has been asked for in this visit, each once. */
  #restoreAsked: Record<string, true> = {};
  /**
   * The last press of Run, where the engine's check refused the script and the results of
   * the run before it were kept on the page: nothing ran, so those are still the latest.
   */
  refusal = $state<Run | null>(null);
  /** The last Check: the script and its text as checked, and the engine's last line of it. */
  checked = $state<{ script: string; text: string; summary: string } | null>(null);
  #beforeRun: (() => void)[] = [];
  /** How many runs of a script this window has made: each is numbered (the design, 7.8). */
  #runs = 0;
  /**
   * The width in characters of the place an output is unfolded in, which the engine prints
   * its tables at (the margin editor's design, 7.4); 0 where none is known, for the engine's
   * own 118.
   */
  printWidth = $state(0);
  #relaying: ReturnType<typeof setTimeout> | null = null;
  /** What was last copied, in words, for the reader and for a screen reader. */
  copied = $state("");
  /**
   * The statements of a script as it stands, as the engine reads them, read a moment after
   * each edit: what marks the results on the page against the script (`src/margin/stale.ts`).
   */
  now = $state<{ path: string; text: string; ranges: Ranged[]; sections: Section[] } | null>(null);
  /**
   * The page the Help place shows (#74, #203), with the name it is known by; none until one
   * is asked for. A function's, a dataset's or a code's is the engine's record of it, in its
   * parts (`found`; open decision #388), or the engine's sentence where it has no such page.
   * `page` is the text of a page of the app's own.
   */
  help = $state<{
    title: string;
    page: string;
    stop: Stop | null;
    found?: HelpFound;
    parts?: PageOfParts;
    coming?: ComingShown;
  }>({
    title: "",
    page: "",
    stop: null,
  });
  /**
   * The page shown is a function's without the rest of it, the engine being without its help
   * file (release 0.5, step 4; open decision #384, point 2): the file is on its way, and the
   * page opens whole when it comes; or it did not come, with the sentence that says why.
   * `null` where the page shown is whole.
   */
  helpRest = $state<{ state: "coming" } | { state: "failed"; words: string } | null>(null);
  /**
   * What the run that is going waits for, in one line: the files of the engine's build that
   * are being fetched for it, and why. `""` where it waits for none.
   */
  fetching = $state("");
  /** The sentence for files a run wanted and that did not come, until the run's end says it. */
  #notFetched: string | null = null;
  /**
   * The pages of Help this reader opened, and the one shown (#211, part 3; `help/history.ts`):
   * what **Back** and **Forward** go through. It lasts as long as the window.
   */
  helpHistory = $state<HelpHistory>(begun());
  /** The last page of Help asked for, counted: a page that arrives late is not shown over it. */
  #helpAsked = 0;
  /**
   * The index of the help (the row of 0.2.3; #211): the packages the engine ships with
   * their functions, and the shipped datasets; none until the Help place is first shown.
   */
  helpIndex = $state<HelpIndex | null>(null);
  /** The codes by family, as the engine lists them; none until the Help place is first shown. */
  helpCodes = $state<CodeFamily[] | null>(null);
  /**
   * The index of the methods and the pages of the language (release 0.4, step 4; #211,
   * stage 2), as the engine gives them; none until the Help place is first shown, or where
   * the worker cannot give them.
   */
  helpMethods = $state<MethodsIndex | null>(null);
  helpLanguage = $state<LanguageIndex | null>(null);
  /** What floats over the window about the last run: its facts, or what it said. */
  panel = $state<"facts" | "said" | null>(null);
  /** A line to be brought into view, with the cursor on it (`goTo`). */
  reveal = $state<{
    path: string;
    line: number;
    count: number;
    top?: boolean;
    /** The column of the line the cursor is put at, from 1; the line's first where none is given. */
    column?: number;
  } | null>(null);
  /**
   * The last of each thing asked of an editor that an editor has done, by its count. An editor
   * is made anew each time its place is shown, and does not do again what was done (release
   * 0.5, step 38). Read and written by the editors alone, so nothing is drawn from it.
   */
  readonly done = nothingDone();
  /** Where the reader left each file shown: what was selected, and how far down the view was. */
  readonly leftAt: Partial<Record<string, { anchor: number; head: number; top: number }>> = {};
  /** The line of the cursor in the margin editor, for the commands that run from it. */
  cursor = $state<{ path: string; line: number } | null>(null);
  #reading: ReturnType<typeof setTimeout> | null = null;
  /** The frames the last run left. */
  frames = $state<FrameInfo[]>([]);
  /**
   * The frames of each script's latest run, by its path, with the text that made them and the
   * run (release 0.4, step 7; open decision #298, point 6): what the Data place lists. The
   * worker holds the frames of one script at a time (`engine.framesOf`); another's are made
   * again by a run of its text before their rows are asked for.
   */
  framesBy = $state<Record<string, FramesOf>>({});
  /** Something the user asked for that could not be done, in words. */
  problem = $state("");

  /**
   * The figures drawn for the latest run of each script, each under the name of what was
   * asked for (`figureKey`): a plot, by its script and the line of its statement, at a size.
   * `svg` is `null` while it is being drawn; `problem` holds the engine's words where it
   * could not be drawn.
   */
  figures = $state<
    Record<string, { svg: string | null; problem: string; frame?: Frame; graph?: Stand }>
  >({});
  /**
   * The scenes of the plots the viewer has been asked about (open decision #350; release 0.5,
   * step 15), each under its script, the line of its statement and the view it is seen
   * under (`sceneKey`): what the values under the pointer are read from. `null` while one is
   * on its way. A scene is the engine's and is never changed here, so it is kept as it came,
   * and only the last few are kept: a scene holds every mark of its plot.
   */
  scenes = $state.raw<Record<string, SceneOf | null>>({});
  /**
   * How the reader looks at each plot in the viewer (open decision #350, points 3, 4 and 6;
   * release 0.5, step 16): the limits a drag set and the keys of the legend switched off, by
   * the plot's script and the line of its statement (`themeKey`). View state: it is never
   * written into a script or kept with the project, and a new run of the script lets it go.
   */
  plotViews = $state.raw<Record<string, PlotView>>({});
  /** Whether a drag over a figure moves the view (**Pan**) or sets its limits. */
  panning = $state(false);
  /** The row of a frame that a point of a plot asked Data to show (`openRow`), until Data has. */
  rowAsked = $state<{ frame: string; row: number } | null>(null);
  /**
   * What the engine said of each plot it has laid out, by the plot's script and the line of
   * its statement (`themeKey`): the theme it is shown in and whether its script names a
   * theme (open decision #349, point 4). The viewer says it beside the plot, and **Save**
   * offers the look on the screen for a plot whose script names none.
   */
  plotThemes = $state<Record<string, ThemeShown>>({});
  /** How long the last drawing of figures took, in milliseconds. */
  drawMs = $state<number | null>(null);
  /**
   * How the figures last drawn were made: laid out by the engine from the plots its run kept,
   * with nothing run (open decision #197; from Zeff 0.9.0), or, where the engine did not hold
   * them, by a run of the script with an `export` added for each, as before.
   */
  drawnBy = $state<"engine" | "run">("engine");
  // What is wanted is a plain list, never shown: nothing on the screen follows it. Each is
  // kept with the number of places that want it: a figure is let go by the last of them.
  // eslint-disable-next-line svelte/prefer-svelte-reactivity
  readonly #wanted = new Map<string, { script: string; wanted: Wanted; places: number }>();
  #drawing: ReturnType<typeof setTimeout> | null = null;

  /** The console: what was typed there in this window, with what came of each line. */
  entries = $state<Entry[]>([]);
  readonly history = new History();
  /** The number of the last statement asked, by which the console knows each. */
  #askings = 0;
  /**
   * The runs the console's plots are drawn from (open decision #435, points 4 and 11), each
   * under a key of its own: the text of one is the script as it was asked after, with the
   * statements the console had kept. While statements are only added to the end the key is
   * the same, and a figure drawn stays; where the script has run anew, or a name was
   * forgotten, the next statement begins another, and the figures of the one before are
   * still drawn from the text they were asked in.
   */
  askedRuns = $state<Record<string, Run>>({});
  #askedIn: Record<string, { key: string; base: string; ids: number[] }> = {};
  /** The names the console has made after each script, the last made of each name. */
  #made = $state<Record<string, Named[]>>({});
  /** The names each script made, as the console's last run of it had them. */
  #scriptMade = $state<Record<string, { name: string; holds: string }[]>>({});
  /** What is typed on the console's line and not yet asked, kept while its pane is closed. */
  consoleDraft = "";
  /** What was asked of the console from elsewhere: the keyboard on its line, or its history. */
  consoleWanted = $state<"line" | "history" | null>(null);
  /** The line under what is being typed in the console: what it would give (#435, point 3). */
  peek = $state<Peek | null>(null);
  /** Counts what was typed, so that an answer to an earlier text is let go. */
  #peeks = 0;
  /** Whether the engine is working out an answer before ↵. */
  #peeking = false;
  /** The answers kept in view after each script (#435, point 7), for this visit. */
  #inView = $state<Record<string, InView[]>>({});
  /** The text each statement of the console was written into a script as, by its number. */
  putAs = $state<Record<number, string>>({});
  /** The last statements written into a script: what is said of them, and the text they made. */
  brought = $state<{
    path: string;
    words: string;
    count: number;
    before: string;
    after: string | null;
  } | null>(null);
  /** Asked of a script's editor: its last edit is to be taken back, as ⌘Z does. */
  takingBack = $state<{ path: string; count: number; before: string } | null>(null);
  /** Counts the times the answers kept in view were asked again, and whether they are now. */
  #viewings = 0;
  #viewing = false;

  /**
   * The statements run in this window, the newest first (release 0.4, step 14; open decision
   * #302): from the console line and from the script by ⌘↵ or Run. ⌃R in the console line lists
   * them; kept with the project in this browser, never in its export.
   */
  ranList = $state<string[]>([]);
  /** Statements that ran, taken into the history and kept with the project. */
  #remember(ran: readonly string[]): void {
    if (ran.length === 0) return;
    const now = remembered(this.ranList, ran);
    if (now.join("\u0000") === this.ranList.join("\u0000")) return;
    this.ranList = now;
    const text = writtenHistory(now);
    this.#saving = this.#saving.then(() => this.project.writeText(HISTORY, text));
  }

  /** Whether the console's pane is open: closed, it is one line at the foot. */
  get consoleOpen(): boolean {
    return this.views.console.open;
  }

  /** Open or close the console, put it beside the place or under it, show its names or not. */
  setConsole(part: "open" | "beside" | "names", on: boolean): void {
    if (this.views.console[part] === on) return;
    this.#change({ kind: "console", part, on });
  }

  /** Give the console a height under the place, or a width beside it. */
  resizeConsole(of: "height" | "width", size: number): void {
    this.#change({ kind: "console-size", of, size });
  }

  /** Open the console with the keyboard on its line (⌃` and ⌘K), or on its history (⌃R). */
  openConsole(wanted: "line" | "history" = "line"): void {
    this.setConsole("open", true);
    this.consoleWanted = wanted;
  }

  /** ⌃R from elsewhere (⌘K's History): the console opens its list. */
  openHistory(): void {
    this.openConsole("history");
  }

  /** The statements the console has kept after each script: they run before the next one asked. */
  #kept: Record<string, KeptStatement[]> = {};

  /**
   * What the console asks after (open decision #435: "the console asks questions of the script
   * as it last ran"): the text of the script's last run of this visit, where that run went to
   * its end; otherwise the script as it stands.
   */
  #askedAfter(script: string): string {
    const run = this.runsBy[script];
    return run?.state === "done" ? run.text : (this.buffers[script]?.text ?? "");
  }

  /** The number of the run the console asks after; `null` where it asks after the script as it stands. */
  #runAfter(script: string): number | null {
    const run = this.runsBy[script];
    return run?.state === "done" ? run.number : null;
  }

  /**
   * Whether a statement of the console was put into the script as it was written, and stands
   * in the text the console asks after: it is then the script's, and no longer the console's.
   */
  #isScripts(one: { id: number; text: string }, base: string): boolean {
    return this.putAs[one.id] === one.text && standsAt(base, one.text) !== null;
  }

  /** The statements the console has kept after a script, but for those the script now holds. */
  #keptAfter(script: string): KeptStatement[] {
    const base = this.#askedAfter(script);
    return (this.#kept[script] ?? []).filter((one) => !this.#isScripts(one, base));
  }

  /** The line of the script a statement of the console was written at, while it stands there. */
  lineInScript(entry: Entry): number | null {
    const text = this.putAs[entry.id];
    const script = this.buffers[entry.script]?.text;
    return text === undefined || script === undefined ? null : standsAt(script, text);
  }

  /** The line the last run draws among what was asked before it and after (#435, point 8). */
  get consoleTurn(): { at: number; run: number; clock: string } | null {
    const run = this.runsBy[this.scriptPath];
    const at = turnOf(this.entries, this.scriptPath, this.#runAfter(this.scriptPath));
    return at === null || run === undefined ? null : { at, run: run.number, clock: run.clock };
  }

  /**
   * A statement of the console worked out aside: after the script as it last ran and the
   * statements given, with only what it needs run, and with the engine's frames and prints of
   * the last run left as they are. Nothing of it is written down.
   */
  async #aside(
    script: string,
    kept: readonly KeptStatement[],
    statement: string,
    stopped: () => boolean = () => false,
    may: (graph: readonly Needs[], from: number) => boolean = () => true,
  ): Promise<{ answer: Entry; run: Run; from: number } | null> {
    await this.#load(script);
    const base = this.#askedAfter(script);
    const texts = kept.map((one) => one.text);
    const { text, from } = composed(base, texts, statement);
    const answer = asking(0, script, statement);
    const told = consoleRun(script, text);
    const checked = await this.session.check(script, text);
    if (stopped()) return null;
    if (checked.exitCode !== 0) {
      answer.state = "failed";
      answer.slips = slipsOf(errorsOf(checked.findings, script, text), from, statement);
      return { answer, run: told.run, from };
    }
    const graph = await this.session.dependencies(script, text);
    if (stopped() || !may(graph, from)) return null;
    const lines = graph
      .filter((one) => one.line >= from)
      .flatMap((one) => one.runs)
      .filter((one, at, all) => all.indexOf(one) === at)
      .sort((a, b) => a - b);
    const outcome = await this.session.run(script, text, told.hear, 0, lines, stopped, true);
    if (outcome === NOT_BEGUN || outcome.stopped || stopped()) return null;
    told.end(outcome);
    const came = outcomeOf(told.run, from);
    Object.assign(answer, came);
    if (came.state === "failed") {
      answer.slips = await this.#slips(script, text, from, statement, outcome);
    }
    const made = namesIn(told.run, from).at(-1);
    if (came.printed === "" && made !== undefined) {
      answer.made = { name: made.name, holds: made.holds };
    }
    return { answer, run: told.run, from };
  }

  /** What is being worked out before ↵ is let go: the engine is wanted for something else. */
  dropPeek(): void {
    this.#peeks += 1;
    this.peek = null;
    if (this.#peeking) this.engine.cancel();
  }

  /**
   * The answer before ↵ (#435, point 3): what is on the console's line, worked out and said in
   * one line, the cursor being at `character` of its line `line`. Inside a call still being
   * written, the call's usage. Nothing that writes a file is worked out, by the engine's own
   * reading of the statement and of all it needs.
   */
  async peekAt(typed: string, line: number, character: number): Promise<void> {
    this.#peeks += 1;
    const count = this.#peeks;
    const stale = () => count !== this.#peeks;
    if (this.#peeking) this.engine.cancel();
    const say = (peek: Peek | null) => {
      if (!stale()) this.peek = peek;
    };
    const words = (text: string) => say(text === "" ? null : { words: text, value: "" });
    const usage = async () => {
      const { path, above } = await this.#typedAfter(typed);
      const found = await this.signature(path, line + above, character);
      say(found === null ? null : { words: "", value: found.usage.replace(/\s*\n\s*/g, " ") });
    };
    const before = beforeAsking(typed);
    if (before.kind === "nothing") return say(null);
    this.brought = null;
    if (before.kind === "words") return words("`:vars`, `:save` and a path, `:clear`, `:help`");
    try {
      if (before.kind === "usage") return await usage();
      if (this.running) return say(null);
      const statements = await this.#apart(typed);
      if (statements.length > 1) return words(`${statements.length} statements, asked in turn`);
      const script = this.scriptPath;
      const waits = this.#busy;
      const work = (async () => {
        await waits;
        if (stale()) return;
        this.#peeking = true;
        try {
          let held: string | null = null;
          const found = await this.#aside(
            script,
            this.#keptAfter(script),
            typed.replace(/\s+$/, ""),
            stale,
            (graph, from) => (held = heldBack(graph, from)) === null,
          );
          if (stale()) return;
          if (found === null) return words(held ?? "");
          const { answer, run, from } = found;
          const slip = answer.slips[0];
          if (slip !== undefined) {
            // A word being typed is not yet a slip, and a call without all it needs not yet wrong.
            const cursor = typed.split("\n").slice(0, line).join("\n").length + character;
            const typing = slip.to === cursor + (line > 0 ? 1 : 0) && /[\p{L}\p{N}_]$/u.test(typed);
            if (typing || slip.code === "Z0406") return await usage();
          }
          const info = run.info.find((one) => one.line >= from);
          const plot = plotsOf(run).some((one) => one.line >= from);
          const peek = peekOf(answer, {
            type: info?.type ?? null,
            rows: info?.rows ?? null,
            columns: info?.columns ?? null,
            n: info?.n ?? null,
            plot,
          });
          say(peek.words === "" && peek.value === "" ? null : peek);
        } finally {
          this.#peeking = false;
        }
      })();
      this.#busy = work.catch(() => undefined);
      await work;
    } catch {
      // The engine was stopped, or is not there: nothing is said before ↵.
      say(null);
    }
  }

  /** The answers kept in view after the script shown. */
  get inView(): InView[] {
    return this.#inView[this.scriptPath] ?? [];
  }

  /** Keep an answer in view, at the right of the console, or let it go. */
  keepInView(entry: Entry): void {
    if (this.inView.some((one) => one.text === entry.statement)) return;
    const { id, statement: text, script, after } = entry;
    const now = plainOf(entry);
    this.#inView[script] = [
      ...(this.#inView[script] ?? []),
      { id, text, now, bad: entry.state === "failed", was: null, run: after ?? 0 },
    ];
    this.setConsole("names", true);
  }

  letFromView(id: number): void {
    const script = this.scriptPath;
    this.#inView[script] = this.inView.filter((one) => one.id !== id);
  }

  /** After a run of a script: each answer kept in view after it is asked again (point 7). */
  async #askInView(script: string): Promise<void> {
    if ((this.#inView[script] ?? []).length === 0) return;
    this.#viewings += 1;
    const count = this.#viewings;
    const stale = () => count !== this.#viewings;
    const before = this.#busy;
    const work = (async () => {
      await before;
      const run = this.#runAfter(script);
      if (run === null || stale()) return;
      this.#viewing = true;
      try {
        const kept = await this.#stillRun(script);
        for (const one of this.#inView[script] ?? []) {
          let writes = false;
          const found = await this.#aside(
            script,
            kept,
            one.text,
            stale,
            (graph, from) => !(writes = writesFile(graph, from)),
          );
          if (stale() || (found === null && !writes)) return;
          const now =
            found === null
              ? "It writes a file, so it is not asked by itself"
              : plainOf(found.answer);
          const bad = found === null || found.answer.state === "failed";
          this.#inView[script] = (this.#inView[script] ?? []).map((each) =>
            each.id === one.id ? seenAgain(each, now, bad, run) : each,
          );
        }
      } finally {
        this.#viewing = false;
      }
    })().catch(() => undefined);
    this.#busy = work;
    await work;
  }

  /** The statements the console has kept after a script that its text still allows. */
  async #stillRun(script: string): Promise<KeptStatement[]> {
    const base = this.#askedAfter(script);
    let kept = this.#keptAfter(script);
    for (;;) {
      const texts = kept.map((one) => one.text);
      const { text, from } = composed(base, texts, "");
      const starts = startsOf(base, texts);
      const { findings, exitCode } = await this.session.check(script, text);
      if (exitCode === 0) return kept;
      const wrong = errorsOf(findings, script, text).find(
        (one) => one.kind === "error" && one.line >= (starts[0] ?? Infinity) && one.line < from,
      );
      if (wrong === undefined) return kept;
      const at = starts.filter((one) => one <= wrong.line).length - 1;
      kept = kept.filter((_, each) => each !== at);
    }
  }

  /** **Ask them again** (point 8): what was asked before the last run, asked after it. */
  async askAgain(): Promise<void> {
    const script = this.scriptPath;
    const run = this.#runAfter(script);
    if (run === null) return;
    const old = this.entries.filter(
      (one) => one.script === script && !one.statement.startsWith(":") && one.after !== run,
    );
    for (const { id } of old) {
      const entry = this.entries.find((one) => one.id === id);
      if (entry !== undefined) await this.#entered(entry.statement, entry);
    }
    const changed = old.filter((one) => one.changed === run).length;
    this.status = `asked again: ${changed === 0 ? "nothing" : `${changed} of ${old.length}`} changed`;
  }

  /**
   * Put statements of the console into the script (#435, point 5): those chosen, by their
   * numbers, or the one on the line, which is not asked; with the `let` statements of the
   * console they rest on. `bringing` says what is written and where. Whether anything was.
   */
  async intoScript(chosen: readonly number[] | string): Promise<boolean> {
    const path = this.scriptPath;
    await this.#load(path);
    const buffer = this.buffers[path];
    if (buffer === undefined || !buffer.loaded || buffer.readOnly) return false;
    const typed =
      typeof chosen === "string"
        ? (await this.#apart(chosen.trim())).map((text) => ({ id: ++this.#askings, text }))
        : this.entries
            .filter((one) => chosen.includes(one.id))
            .map((one) => ({ id: one.id, text: one.statement }));
    if (typed.length === 0) return false;
    const ids = typed.map((one) => one.id);
    const all = [...this.#keptAfter(path).filter((one) => !ids.includes(one.id)), ...typed].sort(
      (a, b) => a.id - b.id,
    );
    const base = this.#askedAfter(path);
    const texts = all.map((one) => one.text);
    const starts = startsOf(base, texts);
    const text = buffer.text;
    let brings: Bringing;
    try {
      const [graph, now, statements] = await Promise.all([
        this.session.dependencies(path, composed(base, texts, "").text),
        this.session.dependencies(path, text),
        this.engine.statements(path, text),
      ]);
      brings = bringing({
        chosen: ids,
        own: all.map((one, at) => ({ id: one.id, text: one.text, line: starts[at] ?? 0 })),
        graph,
        script: statements.map((one) => ({
          line: one.line,
          end: one.end,
          makes: now.find((each) => each.line === one.line)?.makes ?? null,
        })),
        lines: text.split("\n"),
        cursor: this.cursor?.path === path ? this.cursor.line : text.split("\n").length,
        put: $state.snapshot(this.putAs),
      });
    } catch (error) {
      this.status = (error as Error).message;
      return false;
    }
    for (const one of brings.writes) this.putAs[one.id] = one.text;
    await this.open(path);
    this.#insertions += 1;
    const count = this.#insertions;
    this.brought = { path, words: broughtWords(brings), count, before: text, after: null };
    this.inserting = {
      path,
      text: brings.writes.map((one) => one.text).join("\n"),
      count,
      ...(brings.on ? { on: brings.line } : { after: brings.line }),
    };
    return true;
  }

  /** Whether what was last written into the script may be taken back: nothing was typed since. */
  get mayTakeBack(): boolean {
    const one = this.brought;
    return (
      one !== null &&
      one.after !== null &&
      one.path === this.scriptPath &&
      this.buffers[one.path]?.text === one.after
    );
  }

  /** **Undo**, beside what the console says it wrote: the script as it was before. */
  async takeBack(): Promise<void> {
    const one = this.brought;
    if (one === null || !this.mayTakeBack) return;
    await this.open(one.path);
    this.takingBack = { path: one.path, count: one.count, before: one.before };
    this.brought = null;
    this.status = "taken back out of the script";
  }

  /** What the console asks after, in words, and whether the script was edited since that run. */
  get consoleAfter(): { words: string; edited: boolean } {
    const script = this.scriptPath;
    const run = this.runsBy[script] ?? null;
    const name = shortName(script, this.scripts);
    return {
      words: afterWords(name, run, this.restored[script] !== undefined),
      edited: run?.state === "done" && this.editedSince(script),
    };
  }

  /** The names made in the console after the script shown, each with whether it hides one of the script's. */
  get consoleNames(): (Named & { hides: boolean })[] {
    const own = this.scriptNames.map((one) => one.name);
    const base = this.#askedAfter(this.scriptPath);
    const its = (one: Named) =>
      this.#isScripts({ id: one.id, text: this.putAs[one.id] ?? "" }, base);
    return (this.#made[this.scriptPath] ?? [])
      .filter((one) => !its(one))
      .map((one) => ({
        ...one,
        hides: own.includes(one.name),
      }));
  }

  /** The names of the script shown, as its last run left them, or the console's run of it. */
  get scriptNames(): { name: string; holds: string }[] {
    const run = this.runsBy[this.scriptPath];
    return run?.state === "done" ? namesIn(run) : (this.#scriptMade[this.scriptPath] ?? []);
  }

  /** ⌃L: the answers go, and with them their plots; what the console has made stays. */
  clearAnswers(): void {
    this.entries = this.entries.filter((one) => one.state === "running");
    for (const key of Object.keys(this.askedRuns)) {
      if (this.entries.some((one) => one.plot?.key === key)) continue;
      this.#forgetFigures(key);
      // The run a script's next statement is added to is kept: only its figures go.
      if (Object.values(this.#askedIn).some((one) => one.key === key)) continue;
      this.askedRuns = Object.fromEntries(
        Object.entries(this.askedRuns).filter(([one]) => one !== key),
      );
    }
  }

  /** The console begins afresh: the statements it kept are dropped, with the names they made. */
  forgetNames(): void {
    this.#kept = {};
    this.#askedIn = {};
    this.#made = {};
    this.status = "the names made in the console are forgotten";
  }

  /**
   * × of a name made in the console: the statement that made it is dropped, and so is each that
   * rests on it, by the engine's own graph of what a statement needs. The answers stay.
   */
  async forgetName(name: string): Promise<void> {
    const script = this.scriptPath;
    const before = this.#busy;
    const work = (async () => {
      await before;
      const kept = this.#kept[script] ?? [];
      const base = this.#askedAfter(script);
      const texts = kept.map((one) => one.text);
      const starts = startsOf(base, texts);
      const made = this.#made[script] ?? [];
      let makers = kept.flatMap((one, at) =>
        made.some((held) => held.name === name && held.id === one.id) ? [at] : [],
      );
      let gone = makers;
      try {
        const graph = await this.session.dependencies(script, composed(base, texts, "").text);
        const all = starts.flatMap((line, at) =>
          graph.some((one) => one.line === line && one.makes === name) ? [at] : [],
        );
        if (all.length > 0) makers = all;
        gone = goneWith(makers, starts, graph);
      } catch {
        // The engine is not there to ask: the statement that made the name goes alone.
      }
      const ids = gone.flatMap((at) => kept[at]?.id ?? []);
      this.#kept[script] = kept.filter((one) => !ids.includes(one.id));
      this.#made[script] = made.filter((one) => one.name !== name && !ids.includes(one.id));
      const others = made
        .filter((one) => one.name !== name && ids.includes(one.id))
        .map((one) => one.name);
      this.status =
        others.length === 0
          ? `forgot ${name}`
          : `forgot ${name}, and ${others.join(" and ")}, made from it`;
    })();
    this.#busy = work;
    await work;
  }

  /** The run or the console statement that is going, which the next console statement waits for. */
  #busy: Promise<void> = Promise.resolve();
  #saving: Promise<void> = Promise.resolve();
  #keeping: ReturnType<typeof setTimeout> | null = null;
  /** Whether the project's kept view has been read and is the view shown. */
  #viewRead = false;
  /**
   * The changes the reader made to the view before the project's kept view was read, in the
   * order they were made (`early.ts`; release 0.5, step 29, and for the panes release 0.4.1,
   * step 22). The engine may be ready, and the bars there to press, while the project is
   * still being read. A change made then showed, and was put back as the project kept the
   * view a moment later. Each is laid over the view once it is read, so that it stands and
   * is kept, and a page left before the reading notes them (`leave`).
   */
  #early: Early[] = [];

  /**
   * A reader's change of a pane, a width, the page's share, a folder's fold or the list of
   * the files: the one place such a change comes to the view, so that none made before the
   * kept view is read is lost.
   */
  #change(change: Early): void {
    lay(this.views, change);
    if (!this.#viewRead) this.#early.push(change);
    this.#keep();
  }

  /** The engine's language server, in a worker of its own; `null` where the window has none. */
  readonly language: Language | null;
  /** What the language server says of each file, as it says it, by path. */
  diagnostics = $state<Record<string, Diagnostic[]>>({});
  /**
   * The errors of the engine's check on the lines of each script, with the text the check
   * read (open decision #377): from Check, from a run the check refused, and from the check
   * made when typing pauses. The editor shows them only while the script is that text.
   */
  lineErrors = $state<Record<string, { text: string; errors: LineError[] }>>({});
  /** The check that waits for typing in a script to pause, and the text each was last asked of. */
  #lineWaits: Record<string, ReturnType<typeof setTimeout>> = {};
  #lineAsked: Record<string, string> = {};
  /** The check of a script that waits for typing to pause is given up: a newer one is made. */
  #lineNoWait(path: string): void {
    const waiting = this.#lineWaits[path];
    if (waiting === undefined) return;
    clearTimeout(waiting);
    this.#lineWaits = Object.fromEntries(
      Object.entries(this.#lineWaits).filter(([one]) => one !== path),
    );
  }
  #telling: ReturnType<typeof setTimeout> | null = null;

  /** What the browser does with the projects: kept for good, or it may clear them. */
  keeping = $state<Keeping>("may-clear");
  /** When the project was last exported, as the status bar's reminder counts it. */
  exportedAt = $state<number | null>(null);

  /**
   * The engine the project's `zeff.toml` names, as the manifest now stands, or `null` where
   * it names none that can be read. A project runs on the engine it names and on no other
   * (Engine Specification, section 2); Zemp Lite in a browser carries one.
   */
  engineNamed = $state<string | null>(null);
  /** The engine the project named before the reader moved it to this one, while that is said. */
  movedFrom = $state<string | null>(null);

  /** The engine this app carries: the worker's own word once it has started. */
  get carried(): string {
    return this.engineVersion ?? ENGINE;
  }

  /**
   * The other engine the project names, or `null` where it names this one (or none that can
   * be read, which the engine itself says of at a run). While it names another, the engine
   * refuses to run it (Z0710), and a line under the bar offers to move it (release 0.3, step 3b).
   */
  get otherEngine(): string | null {
    return this.engineNamed !== null && this.engineNamed !== this.carried ? this.engineNamed : null;
  }

  /**
   * What the engine said when it refused the last run because the project names another
   * engine (Z0710): its own first line, as the command line writes it. `null` before such a
   * run, and once the project names this engine.
   */
  get engineRefusal(): string | null {
    if (this.otherEngine === null) return null;
    // A refused run stands beside the results kept on the page, or is itself the last run
    // where there were none.
    for (const run of [this.refusal, this.lastRun]) {
      const refused =
        run === null ? undefined : said(run.beforeRaw).find((one) => one.code === "Z0710");
      if (refused !== undefined) return `${refused.kind}[Z0710]: ${refused.sentence}`;
    }
    return null;
  }

  /**
   * Move the project to the engine this app carries: the version in the one line of its
   * `zeff.toml` rewritten, its comment kept, and nothing else. An open tab of the manifest
   * shows the line as it now is; the engine is given the manifest before the next run.
   */
  async moveEngine(): Promise<void> {
    const from = this.otherEngine;
    if (from === null) return;
    const open = this.buffers[MANIFEST];
    const toml = open?.loaded ? open.text : await this.project.readText(MANIFEST);
    if (toml === null) return;
    const text = movedTo(toml, this.carried);
    if (open?.loaded) {
      this.edit(MANIFEST, text);
    } else {
      this.#saving = this.#saving
        .then(() => this.project.writeText(MANIFEST, text))
        .then(() => {
          this.session.changed(MANIFEST);
          this.language?.changed(MANIFEST);
          void this.refresh();
        });
    }
    this.engineNamed = engineIn(text);
    this.movedFrom = from;
    await this.#saving;
  }

  /**
   * The line of the status bar that reminds the reader to export (Zemp Specification, section
   * 10; #117), or `null` where there is nothing to say.
   */
  get reminder(): string | null {
    return reminderOf(
      { made: this.project.info.made, exported: this.exportedAt },
      this.keeping,
      Date.now(),
    );
  }

  /** The browser's own small record, where the view state is noted as the page is left. */
  readonly #record: Kept | null;

  constructor(
    project: Project,
    engine: Engine,
    language: Engine | null = null,
    kept: Kept | null = null,
    papers: Papers | null = null,
  ) {
    this.papers = papers;
    this.#record = kept;
    this.project = project;
    this.exportedAt = project.info.exported;
    this.engine = engine;
    this.#examples = new Examples(engine);
    this.session = new Session(project, engine, () => (this.filesChanged += 1));
    this.language = language === null ? null : new Language(project, language);
    if (this.language !== null) {
      this.language.ondiagnostics = (path, found) => {
        this.diagnostics = { ...this.diagnostics, [path]: found };
      };
    }
    // The files of the engine's build that come after the start (release 0.5, step 4): the
    // worker that gives Help its pages says when it has them, and the one that runs says
    // what a run waits for.
    const came = (which: EngineFile) => {
      if (which === "help") void this.#helpCame();
    };
    engine.onfile = this.language === null ? came : () => {};
    if (this.language !== null) this.language.onfile = came;
    engine.onfetching = (files, state, why, whom) => {
      const travels = (which: EngineFile) => engine.travels(which);
      if (whom === "file") {
        // A file put into the project that the readers read: nothing waits, and the bar
        // says what is being fetched for it, then that it is here or why it is not.
        this.status =
          state === "coming"
            ? fetchingWords(files, travels, "file")
            : state === "came"
              ? `${calledOf(files, false)} are here`
              : notFetched(calledOf(files), why);
        return;
      }
      this.fetching = state === "coming" ? fetchingWords(files, travels) : "";
      this.#notFetched = state === "failed" ? notFetched(calledOf(files), why) : null;
    };
    void this.#begin();
  }

  /** The line whose block F8 opens next, in the script named (release 0.4, step 13). */
  opening = $state<{ path: string; line: number; count: number } | null>(null);

  /**
   * The run whose errors and warnings stand on a script's lines: its last run, once it has
   * ended, where it ran (a check alone, or a run the check refused, ran nothing). Until the
   * script is run in this visit, that is its last recorded run, laid out when the project
   * was opened (release 0.5, step 26): what it said stands on the lines as its output
   * stands under them.
   */
  ranOf(path: string): Run | null {
    const run = this.pageRun(path);
    return run === null || run.checkOnly || run.state === "running" ? null : run;
  }

  /**
   * What stands on the lines of a script as it now is (open decision #377, rule 7): the
   * check's errors and warnings, and the last run's, each carried to the text as it stands, a
   * line edited since the run keeping none of the run's. In the order of the lines, the same
   * place said twice counted once. What the foot counts and F8 goes through.
   */
  lineProblems(path: string): LineError[] {
    const now = this.buffers[path]?.text;
    if (now === undefined || !path.endsWith(".zeff")) return [];
    const checked = this.lineErrors[path];
    const run = this.ranOf(path);
    const all = [
      ...(checked === undefined ? [] : carried(checked.errors, checked.text, now)),
      ...(run === null ? [] : carried(runProblems(run, path), run.text, now)),
    ];
    const found: LineError[] = [];
    for (const one of all.sort((a, b) => a.line - b.line || a.from - b.from)) {
      const same = found.some(
        (was) =>
          was.line === one.line &&
          was.from === one.from &&
          was.to === one.to &&
          was.code === one.code &&
          was.message === one.message,
      );
      if (!same) found.push(one);
    }
    return found;
  }

  /** How many errors and warnings stand on the lines of the script Run runs. */
  get problemCount(): { errors: number; warnings: number } {
    const all = this.lineProblems(this.scriptPath);
    const errors = all.filter((one) => one.kind === "error").length;
    return { errors, warnings: all.length - errors };
  }

  /**
   * F8 (open decision #377, rule 7): the next line with an error or a warning after the
   * cursor's, in the script Run runs, going round to the first after the last; ⇧F8 the one
   * before. The Script place is shown, the cursor put on the line, and its block opened.
   */
  async nextProblem(back = false): Promise<void> {
    const path = this.scriptPath;
    const lines = this.lineProblems(path)
      .map((one) => one.line)
      .filter((line, at, all) => all.indexOf(line) === at);
    if (lines.length === 0) return;
    const at = this.cursor?.path === path ? this.cursor.line : back ? Infinity : 0;
    const line = back
      ? ([...lines].reverse().find((one) => one < at) ?? (lines.at(-1) as number))
      : (lines.find((one) => one > at) ?? (lines[0] as number));
    this.opening = { path, line, count: (this.opening?.count ?? 0) + 1 };
    await this.goTo(path, line);
  }

  /** The errors a check found, kept for the script's lines while the script is the text checked. */
  #lineFound(path: string, text: string, findings: readonly Record<string, unknown>[]): void {
    this.#lineAsked[path] = text;
    if (this.buffers[path]?.text !== text) return;
    this.lineErrors = {
      ...this.lineErrors,
      [path]: { text, errors: errorsOf(findings, path, text) },
    };
  }

  /**
   * Check a script as it stands, for the errors on its lines: by the language worker, which a
   * run never holds up; or, where there is none and the engine is `idle`, by the engine itself.
   */
  async #lineCheck(path: string, idle = false): Promise<void> {
    this.#lineNoWait(path);
    const text = this.buffers[path]?.text;
    const checker = this.language ?? (idle ? this.session : null);
    if (text === undefined || checker === null || !path.endsWith(".zeff")) return;
    this.#lineAsked[path] = text;
    try {
      this.#lineFound(path, text, (await checker.check(path, text)).findings);
    } catch {
      // The worker is not there: the lines stay as they are, and Check still says what it finds.
    }
  }

  /**
   * The editor shows a script: its lines are checked, where the text as it stands has not
   * been. A script being typed in is checked when the typing pauses, not here.
   */
  wantLineErrors(path: string, text: string): void {
    if (!path.endsWith(".zeff") || this.#lineWaits[path] !== undefined) return;
    if (this.lineErrors[path]?.text === text || this.#lineAsked[path] === text) return;
    void this.#lineCheck(path);
  }

  /** Tell the language server the text of a script as it stands. */
  #tell(path: string, text: string): Promise<void> {
    if (this.language === null || !path.endsWith(".zeff")) return Promise.resolve();
    this.#told = { ...this.#told, [path]: text };
    return this.language.update(path, text).catch(() => {
      // The language worker is not there: the editor works on without its help.
    });
  }
  /** The text of each script the language server was last told. */
  #told: Record<string, string> = {};

  /** Before a question to the language server: it is told the script as it now stands. */
  async #inStep(path: string): Promise<void> {
    const text = this.buffers[path]?.text;
    if (text === undefined || this.#told[path] === text) return;
    if (this.#telling !== null) {
      clearTimeout(this.#telling);
      this.#telling = null;
    }
    await this.#tell(path, text);
  }

  /** Ask the language server, about a script as it stands; `null` where it cannot answer. */
  async #ask(path: string, method: string, params: Record<string, unknown>): Promise<unknown> {
    return (await this.#answered(path, method, params)).result;
  }

  /** The same, with what the server wrote in its log as it answered. */
  async #answered(path: string, method: string, params: Record<string, unknown>): Promise<Answer> {
    if (this.language === null) return { result: null, said: null };
    await this.#inStep(path);
    return this.language.answer(method, {
      textDocument: { uri: `file:///project/${path}` },
      ...params,
    });
  }

  /**
   * What the language server offers at a place of a script: each item with its label, its
   * kind, what it is, and the edit it makes (its range and new text), as the server gives them.
   */
  async complete(path: string, line: number, character: number): Promise<CompletionItem[]> {
    const found = (await this.#ask(path, "textDocument/completion", {
      position: { line, character },
    })) as { items?: CompletionItem[] } | CompletionItem[] | null;
    return Array.isArray(found) ? found : (found?.items ?? []);
  }

  /**
   * What the language server offers after a name, read at the end of a script with one of its
   * lines left out: for a name bound further down than the line being written, which the
   * server cannot type where it stands.
   */
  async completeLater(path: string, name: string, line: number): Promise<CompletionItem[]> {
    const lines = (this.buffers[path]?.text ?? "").split("\n");
    lines.splice(line, 1);
    const before = lines.join("\n").replace(/\n*$/, "\n");
    const at = ".zemp/later.zeff";
    await this.#tell(at, `${before}${name}.\n`);
    return this.complete(at, before.split("\n").length - 1, name.length + 1);
  }

  /**
   * What the language server offers at a place of what is being typed in the console, read as
   * if it followed the script the console asks after and the statements it has kept; each
   * edit is given in the lines of what is typed.
   */
  async completeAsked(typed: string, line: number, character: number): Promise<CompletionItem[]> {
    const { path, above } = await this.#typedAfter(typed);
    const items = await this.complete(path, line + above, character);
    const moved = (place: { line: number; character: number }) => ({
      ...place,
      line: place.line - above,
    });
    return items.map((item) =>
      item.textEdit === undefined
        ? item
        : {
            ...item,
            textEdit: {
              ...item.textEdit,
              range: {
                start: moved(item.textEdit.range.start),
                end: moved(item.textEdit.range.end),
              },
            },
          },
    );
  }

  /** What is typed in the console told to the language server after what it is asked after. */
  /**
   * ⌥↵ in the script (#435, point 9): the selection is asked in the console, less the `let` it
   * may begin with; with nothing selected, the name that the statement at the line makes, or
   * the statement itself where it makes none.
   */
  async askHere(path: string, line: number, selected: string): Promise<void> {
    let asked = pieceOf(selected);
    if (asked === "") {
      const now = await this.statementsNow(path);
      const own = now?.find((one) => one.line <= line && line <= one.end);
      if (own === undefined) {
        this.status = "no statement at the cursor to ask";
        return;
      }
      asked = letName(own.text) ?? own.text.trim();
    }
    this.setConsole("open", true);
    await this.enter(asked);
  }

  async #typedAfter(typed: string): Promise<{ path: string; above: number }> {
    const script = this.scriptPath;
    await this.#load(script);
    const kept = (this.#kept[script] ?? []).map((one) => one.text);
    const { text, from } = composed(this.#askedAfter(script), kept, typed);
    const path = ".zemp/console.zeff";
    await this.#tell(path, text);
    return { path, above: from - 1 };
  }

  /**
   * Tab in the console with no list open: what the language server offers at the end of what is
   * typed, made into it. One offer is taken; of several, the text they all begin with; none
   * leaves the text as it is.
   */
  async completeConsole(typed: string): Promise<string> {
    const lines = typed.split("\n");
    const last = lines.at(-1) ?? "";
    const edits = (await this.completeAsked(typed, lines.length - 1, last.length)).flatMap(
      (item) => (item.textEdit === undefined ? [] : [item.textEdit]),
    );
    const first = edits[0];
    if (first === undefined) return typed;
    const start = typed.length - last.length + first.range.start.character;
    const word = typed.slice(start);
    const fitting = edits.map((edit) => edit.newText).filter((text) => text.startsWith(word));
    if (fitting.length === 0) return typed;
    let common = fitting[0] as string;
    for (const text of fitting) {
      while (!text.startsWith(common)) common = common.slice(0, -1);
    }
    return typed.slice(0, start) + (fitting.length === 1 ? (fitting[0] as string) : common);
  }

  /** The usage of the call at a place of a script, and the argument the place is in. */
  async signature(path: string, line: number, character: number): Promise<Usage | null> {
    const found = (await this.#ask(path, "textDocument/signatureHelp", {
      position: { line, character },
    })) as {
      signatures?: {
        label: string;
        documentation?: string;
        parameters?: { label: [number, number] }[];
        activeParameter?: number;
      }[];
    } | null;
    const one = found?.signatures?.[0];
    if (one === undefined) return null;
    const parts = (one.parameters ?? []).map((part) => part.label);
    const active = one.activeParameter;
    return {
      usage: one.label,
      parts,
      active: active !== undefined && parts[active] !== undefined ? active : null,
      summary: one.documentation ?? "",
    };
  }

  /** What is chosen in the script shown, for **Format the script**; `null` where nothing is. */
  chosen = $state.raw<(Chosen & { path: string }) | null>(null);

  /**
   * The script the command formats: the one shown, or, in a place that shows no file, the one
   * Run runs. `null` where another file is shown, or the script cannot be changed.
   */
  get formats(): string | null {
    const path = this.activePath ?? this.scriptPath;
    const buffer = path.endsWith(".zeff") ? this.buffers[path] : undefined;
    return buffer?.loaded && buffer.readOnly !== true ? path : null;
  }

  /**
   * The last script laid out anew: its text before and after, and the changes that lead from
   * the one to the other, which the editor makes each at its place, so that the cursor and the
   * lines that were right already stay where they are.
   */
  laid = $state.raw<{ path: string; before: string; after: string; changes: Change[] } | null>(
    null,
  );

  /**
   * **Format the script** (release 0.5, step 37; open decision #376): the whole script, or the
   * statements the selection touches, as `zeff fmt` writes them, by the language server's
   * edits. They are made as one step of undo. A script the formatter refuses is left as it is,
   * with the reason said and its line shown.
   */
  async format(path: string): Promise<void> {
    // The edits are of the text the server was asked about: where the script was changed
    // while it answered, they are of a text that is gone, and it is asked again.
    for (let tries = 0; tries < 3; tries++) {
      const text = this.buffers[path]?.text;
      const chosen = this.chosen?.path === path ? this.chosen : null;
      const what = chosen === null ? "" : " in the selection";
      if (text === undefined || chosen?.blank) {
        this.status = `nothing to format${what}`;
        return;
      }
      const { result, said } = await this.#answered(
        path,
        chosen === null ? "textDocument/formatting" : "textDocument/rangeFormatting",
        {
          options: { tabSize: 4, insertSpaces: true },
          ...(chosen === null ? {} : { range: chosen.range }),
        },
      );
      if (this.buffers[path]?.text !== text) continue;
      if (result === null) {
        const refused = refusalOf(said);
        this.status = refused.words;
        if (refused.line !== null) {
          // The line is red for the same error once the check has read the script as it stands.
          if (this.lineErrors[path]?.text !== text) await this.#lineCheck(path);
          if (this.buffers[path]?.text !== text) return;
          this.opening = { path, line: refused.line, count: (this.opening?.count ?? 0) + 1 };
          await this.goTo(path, refused.line);
        }
        return;
      }
      const changes = finer(text, changesOf(text, result as Edit[]));
      if (changes.length === 0) {
        this.status = `nothing to format${what}`;
        return;
      }
      const after = applied(text, changes);
      this.laid = { path, before: text, after, changes };
      this.edit(path, after);
      // Where the script's editor is made again later, undo still takes the change back.
      this.lineChanges[path] = { before: text, after };
      this.status = chosen === null ? "formatted" : "the selection is formatted";
      return;
    }
    this.status = "not formatted, for the script changed meanwhile";
  }

  /**
   * The indentation of the line being typed, by the engine's rule (open decision #376, rule
   * 10): what the language server changes after Return, a closing bracket or a dot.
   */
  async indent(
    path: string,
    line: number,
    character: number,
    typed: string,
  ): Promise<Indentation | null> {
    const edits = (await this.#ask(path, "textDocument/onTypeFormatting", {
      position: { line, character },
      ch: typed,
      options: { tabSize: 4, insertSpaces: true },
    })) as Edit[] | null;
    const edit = edits?.[0];
    if (edit === undefined) return null;
    return { line: edit.range.start.line, spaces: edit.range.end.character, text: edit.newText };
  }

  /** What the language server knows of the word at a place of a script, as plain text. */
  async hover(path: string, line: number, character: number): Promise<string | null> {
    return (await this.#hovered(path, line, character))?.text ?? null;
  }

  /** The server's hover at a place of a script: its text, and the word it is of. */
  async #hovered(
    path: string,
    line: number,
    character: number,
  ): Promise<{ text: string; word: string } | null> {
    const script = this.buffers[path]?.text ?? "";
    const found = (await this.#ask(path, "textDocument/hover", {
      position: { line, character },
    })) as { contents?: unknown; range?: Range } | null;
    const contents = found?.contents;
    const text =
      typeof contents === "string"
        ? contents
        : contents !== null && typeof contents === "object" && "value" in contents
          ? String((contents as { value: unknown }).value)
          : null;
    if (text === null) return null;
    return { text, word: found?.range === undefined ? "" : wordIn(script, found.range) };
  }

  /**
   * The engine's records of the word a hover is of (release 0.5, step 11): the page of its
   * name, a function the script defines itself first; and, where the name has two functions,
   * the page of each. A word with a namespace (`dist.normal`) is asked for with it and
   * without. None where the engine cannot be asked.
   */
  async #recordsOf(path: string, word: string): Promise<(HelpFound["record"] | null)[]> {
    if (word === "") return [];
    const index = this.helpIndex ?? (await this.indexHelp().catch(() => null));
    const script = { path, text: this.buffers[path]?.text ?? "" };
    const bare = word.includes(".") ? word.slice(word.lastIndexOf(".") + 1) : word;
    const forms = [word, bare].flatMap((name) => formsOf(index, name));
    const names = [word, bare, ...(forms.length > 1 ? forms.map(askedFor) : [])];
    const asked = names.filter((name, at) => names.indexOf(name) === at);
    const found = await Promise.all(
      asked.map((name) => this.helpPage(name, script).catch(() => null)),
    );
    return found.map((one) => one?.record ?? null);
  }

  /**
   * The page the hover at a place of a script is: the function the call there would run, of
   * the engine's or of the project's own, in its parts. `null` where the hover is no
   * function's page.
   */
  async hoveredPage(path: string, line: number, character: number) {
    const said = await this.#hovered(path, line, character);
    if (said === null || said.text.trim() === "") return null;
    return pageIn(said.text, await this.#recordsOf(path, said.word));
  }

  /**
   * What the card under the pointer shows for the word at a place of a script (open decision
   * #245, which redraws the card of #220, item 6): for a function, its name and what it does,
   * its usage, and what it matches in R and Stata, from the parts of the page the language
   * server answers with (the engine's record of it) and, where that page names no
   * equivalent, from the engine's index; whatever else the server says of a word, as it
   * says it. F1 opens the page.
   */
  async hoverCard(path: string, line: number, character: number): Promise<Card | null> {
    const said = await this.#hovered(path, line, character);
    if (said === null || said.text.trim() === "") return null;
    // The index is asked for once and kept; a card does not wait on a worker that cannot give it.
    const index = this.helpIndex ?? (await this.indexHelp().catch(() => null));
    return shownFor(said.text, await this.#recordsOf(path, said.word), index);
  }

  async #begin(): Promise<void> {
    this.engine.start().then(
      (version) => {
        this.engineVersion = version;
        this.status = `engine Zeff ${version} ready`;
      },
      (error: Error) => (this.status = error.message),
    );
    // The engine the project names, for the line that says so where it is not this one.
    this.engineNamed = engineIn((await this.project.readText(MANIFEST)) ?? "");
    // The view state as the page was last left, where that was noted (`left.ts`), is newer than
    // what the project holds: it is taken up, and written to the project.
    const left = this.#record === null ? null : takeLeft(this.#record, this.project.info.folder);
    if (left !== null) {
      this.#saving = this.#saving.then(() => this.project.writeText(VIEWS, left));
    }
    const views = readViews(left ?? (await this.project.readText(VIEWS)));
    // The statements run, as the project keeps them in this browser (#302).
    this.ranList = readHistory(await this.project.readText(HISTORY));
    // Which script wrote which file, as the project keeps it (`paper/written.ts`).
    this.#written = readWritten(await this.project.readText(WRITTEN));
    // The records of runs the project keeps are counted when a run is first recorded.
    this.#recorded = null;
    // The text of each script as its last recorded run read it (step 26).
    this.#ranTexts = readRan(await this.project.readText(RAN));
    // A tab whose file is gone is not opened.
    const tabs: string[] = [];
    for (const tab of views.tabs) {
      const path = tabPath(tab);
      if (path === null || (await this.project.read(path)) !== null) tabs.push(tab);
    }
    // A project with no file left to open, as one with no `scripts/main.zeff` when it is
    // opened for the first time, opens on the first of its scripts (release 0.4.1, step 19;
    // `firstScript`): a study of the example projects is such a project.
    if (!tabs.some((tab) => tabPath(tab) !== null)) {
      this.tree = readers(await this.project.tree());
      const first = firstScript(this.#under(""));
      if (first !== null) tabs.unshift(fileTab(first));
    }
    views.tabs = tabs;
    views.active =
      views.active !== null && tabs.includes(views.active) ? views.active : (tabs[0] ?? null);
    // A start opens on the Script place, and Help on Home with its topics closed, whatever
    // the project was left on (open decision #220, item 8). A place the reader has turned to
    // meanwhile stands (release 0.4, step 28): the engine may be ready, and the places there
    // to press, before the project's kept view has been read, and the reading then took the
    // reader back to the Script place.
    this.views = startedAt(views, this.views.active);
    this.#viewRead = true;
    // What the reader changed before this reading is laid over the view read: first what a
    // page left in that moment noted, then what was changed on this page (step 29).
    const early = [
      ...(this.#record === null ? [] : takeEarly(this.#record, this.project.info.folder)),
      ...this.#early.splice(0),
    ];
    for (const change of early) lay(this.views, change);
    if (early.length > 0) this.#keep();
    await this.refresh();
    // What has had its 30 days in Recently deleted goes now, and the rest is counted (step 34).
    void this.countDeleted();
    // And the versions of files that have had theirs (step 36).
    void this.project.tidyVersions(Date.now()).catch(() => undefined);
    for (const tab of tabs) {
      const path = tabPath(tab);
      if (path !== null) await this.#load(path);
    }
    this.ready = true;
    // A replication package opened as this project shows its first page, once (step 30).
    this.packageOpened = readOpened(await this.project.readText(PACKAGE));
    if (this.packageOpened !== null && !this.packageOpened.shown) {
      const shown = writeOpened({ ...this.packageOpened, shown: true });
      this.#saving = this.#saving.then(() => this.project.writeText(PACKAGE, shown));
      await this.openPackagePage();
    }
  }

  /**
   * The replication package this project was opened from, as the interface noted it when it
   * unpacked the zip (release 0.5, step 30; open decision #117; `project/package.ts`): the
   * zip's name and the runs whose records are its author's. `null` in any other project.
   */
  packageOpened = $state<OpenedPackage | null>(null);
  /**
   * The package's first page, while its window is open: the page the engine wrote into the
   * package, `REPLICATION.md`, read to be shown (`project/first-page.ts`), or `null` for the
   * page where the project no longer has the file.
   */
  packagePage = $state<{ file: string; page: FirstPage | null } | null>(null);

  /**
   * **Verify** (release 0.5, step 31; open decision #117): whether the package is being
   * verified, or what the engine answered, or `null` where it has not been asked in this
   * visit. The answer stays while the project is open, so that the first page shown again
   * has it.
   */
  packageVerified = $state<{ going: true } | { going: false; found: Verified } | null>(null);
  #verifiesAsked = 0;
  /** The verifying the engine is at now, by its count, or 0. */
  #verifying = 0;

  /**
   * Verify the package this project was opened from, as `zeff verify` verifies one: the
   * engine runs every script that has a record of its author's again from nothing, in the
   * order the records give, on the project's files as they stand, and compares each run
   * with that record. It waits its turn after a run that is going, and what is typed is
   * saved first. Nothing of the project is changed by it.
   */
  async verifyPackage(): Promise<void> {
    const opened = this.packageOpened;
    if (opened === null || this.packageVerified?.going === true) return;
    this.packageVerified = { going: true };
    const asked = ++this.#verifiesAsked;
    const wanted = () => this.packageVerified?.going === true && asked === this.#verifiesAsked;
    const before = this.#busy;
    const work = (async () => {
      await before.catch(() => undefined);
      await this.#saving;
      // Cancelled before its turn came: nothing is run.
      if (!wanted()) return;
      this.#verifying = asked;
      try {
        // (The runs as a plain list: what the page keeps cannot be sent to a worker as it is.)
        const found = await this.session.verify(opened.file || "package", [...opened.runs]);
        if (wanted()) this.packageVerified = { going: false, found };
      } catch (error) {
        if (wanted()) {
          this.packageVerified = {
            going: false,
            found: { ok: false, message: (error as Error).message },
          };
        }
      } finally {
        if (this.#verifying === asked) this.#verifying = 0;
      }
    })();
    this.#busy = work;
    await work;
  }

  /**
   * Cancel the verifying that is going. The engine verifies in one long step and has no
   * flag to stop it by, so it is stopped as a report being built is: its worker is ended,
   * and the project is given to a new one when it is next wanted.
   */
  cancelVerify(): void {
    if (this.packageVerified?.going !== true) return;
    const going = this.#verifying === this.#verifiesAsked;
    this.packageVerified = null;
    if (going) this.engine.stop();
  }

  /** Show the first page of the package this project was opened from. */
  async openPackagePage(): Promise<void> {
    if (this.packageOpened === null) return;
    const written = await this.project.readText(FIRST_PAGE);
    this.packagePage = {
      file: this.packageOpened.file,
      page: written === null ? null : readFirstPage(written),
    };
  }

  /** Read the project's files again. */
  async refresh(): Promise<void> {
    this.tree = readers(await this.project.tree());
    // A picture shown that is no longer there (deleted, renamed, moved) is left.
    if (this.picture !== null && !this.#under(this.picture.path).includes(this.picture.path)) {
      this.closePicture();
    }
    void this.#classify();
  }

  /**
   * The files of the project that are shown to be read (release 0.3, step 19; open decision
   * #228, option A), each by its path: those the app neither edits nor sets as a paper, that
   * are text and no larger than a megabyte. A file not among them stays a row with no action.
   */
  readable = $state<Record<string, boolean>>({});
  /** The size each file had when it was last read to see whether it is text. */
  #sized: Record<string, number> = {};
  #classifying: Promise<void> = Promise.resolve();

  /** Read the files that changed since they were last looked at, to see which are text. */
  #classify(): Promise<void> {
    const work = this.#classifying.then(async () => {
      const files: { path: string; size: number }[] = [];
      const walk = (nodes: TreeNode[]) => {
        for (const node of nodes) {
          if (node.kind === "folder") walk(node.children);
          else if (!editable(node.path) && !isPaper(node.path) && !own(node.path)) {
            files.push({ path: node.path, size: node.size });
          }
        }
      };
      walk(this.tree);
      const next: Record<string, boolean> = {};
      for (const file of files) {
        const known = this.readable[file.path];
        if (known !== undefined && this.#sized[file.path] === file.size) {
          next[file.path] = known;
          continue;
        }
        let text = false;
        if (file.size <= READ_LIMIT) {
          try {
            const bytes = await this.project.read(file.path);
            text = bytes !== null && isText(bytes);
          } catch {
            // It cannot be read: it is not shown.
          }
        }
        next[file.path] = text;
        this.#sized = { ...this.#sized, [file.path]: file.size };
      }
      this.readable = next;
    });
    this.#classifying = work.catch(() => undefined);
    return work;
  }

  /** Let go of a file's text as the window holds it, so that it is read again. */
  #forget(path: string): void {
    this.buffers = Object.fromEntries(
      Object.entries(this.buffers).filter(([held]) => held !== path),
    );
  }

  async #load(path: string): Promise<void> {
    if (this.buffers[path]?.loaded) {
      return;
    }
    // A text file that is no script is read to be shown, not edited; one that is not text is
    // not opened, and its tab, kept from an earlier visit, is closed.
    if (!editable(path) && !isPaper(path)) {
      const bytes = await this.project.read(path);
      if (bytes === null || !isText(bytes)) {
        this.views.tabs = this.views.tabs.filter((tab) => tab !== fileTab(path));
        if (this.views.active === fileTab(path)) {
          this.views.active = this.views.tabs.find((tab) => tabPath(tab) !== null) ?? null;
        }
        return;
      }
      this.buffers[path] = {
        text: new TextDecoder().decode(bytes),
        loaded: true,
        saved: true,
        readOnly: true,
      };
      return;
    }
    this.buffers[path] = { text: "", loaded: false, saved: true };
    const text = await this.project.readText(path);
    this.buffers[path] = { text: text ?? "", loaded: true, saved: true };
    // The language server is told each script once it is read, and checks it at once.
    this.#tell(path, text ?? "");
    this.#restore(path);
  }

  /**
   * Lay out a script's last output from the project's records, once in a visit, when the
   * script is first read (open decision #179, option A; release 0.5, step 26). Nothing is
   * run. It waits its turn behind whatever the engine is doing, and a run of the script made
   * meanwhile stands in its place. A project that keeps no record of a run is not asked
   * about, so that opening it gives the engine nothing to read.
   */
  #restore(path: string): void {
    if (!path.endsWith(".zeff") || path.startsWith(".zemp/")) return;
    if (this.#restoreAsked[path] === true) return;
    this.#restoreAsked[path] = true;
    const before = this.#busy;
    const work = (async () => {
      await before;
      try {
        const kept = await this.project.records.list(RUNS);
        if (!kept.some((entry) => entry.kind === "folder")) return;
        await this.#saving;
        if (this.runsBy[path] !== undefined || this.lastRun?.script === path) return;
        const ran = this.#ranTexts[path];
        const output = await this.session.lastOutput(path, ran?.text ?? null);
        if (output.last === null || output.script_text === null) return;
        const { ranges } = await this.engine.reading(path, output.script_text);
        // The width kept is that run's only where the text kept is the text that ran.
        const width = ran !== undefined && ran.text === output.script_text ? ran.width : null;
        const run = restoredRun(path, output, ranges, width);
        if (run === null) return;
        if (this.runsBy[path] !== undefined || this.lastRun?.script === path) return;
        this.restored = { ...this.restored, [path]: run };
      } catch {
        // A record that cannot be read leaves the page as a script not run yet.
      }
    })();
    this.#busy = work;
  }

  /**
   * The run whose results a script's page shows: the window's last run where it is of that
   * script, else the script's last output as the project's records have it.
   */
  pageRun(path: string): Run | null {
    const run = this.lastRun;
    return run !== null && run.script === path ? run : (this.restored[path] ?? null);
  }

  /**
   * The earlier run whose output the script shown has on its page, where no run of this
   * visit is on the page: when it began, and whether the script has been edited since.
   */
  get earlierShown(): { began: string; edited: boolean } | null {
    if (this.lastRun !== null) return null;
    const path = this.activePath ?? this.scriptPath;
    const run = this.restored[path];
    const buffer = this.buffers[path];
    if (run === undefined || run.earlier === undefined) return null;
    return {
      began: run.earlier,
      edited: buffer !== undefined && buffer.loaded && buffer.text !== run.text,
    };
  }

  /** Take a script's restored output off its page: a run of this visit has taken its place. */
  #dropRestored(script: string): void {
    if (this.restored[script] === undefined) return;
    this.restored = Object.fromEntries(
      Object.entries(this.restored).filter(([path]) => path !== script),
    );
  }

  /**
   * Keep the text of a script as a recorded run read it (`.zemp/ran.json`), so that its
   * output can be laid against the script when the project is next opened, even where the
   * script was edited after the run.
   */
  async #keepRan(outcome: Outcome, script: string, text: string, width: number): Promise<void> {
    if (outcome.stopped || (outcome.recorded ?? []).length === 0) return;
    const kept = this.#ranTexts[script];
    if (kept !== undefined && kept.text === text && kept.width === width) return;
    this.#ranTexts = { ...this.#ranTexts, [script]: { text, width } };
    try {
      await this.project.writeText(RAN, writeRan(this.#ranTexts));
    } catch {
      // Without it the output is still laid out while the script stands as it ran.
    }
  }

  /**
   * The engine's answer to whether each result of the recorded run on a script's page still
   * stands, where it has given one for the script as it now is (release 0.5, step 27):
   * `text` is the script as it stands and `run` the run the page shows. `null` until the
   * engine has answered for this text, these files and that run, and the results are then
   * marked by the script's text alone (`src/margin/stale.ts`).
   */
  standingOf(path: string, text: string, run: Run): Standing | null {
    const of = run.statements.find((one) => one.of !== undefined)?.of;
    const kept = this.standings[path];
    if (of === undefined || kept === undefined) return null;
    const ours =
      kept.text === text &&
      kept.files === this.filesChanged &&
      kept.run === of.run &&
      kept.width === of.width;
    return ours ? kept.answer : null;
  }

  /**
   * Ask the engine, a moment from now, whether the results of the recorded run on the page
   * of the script shown still stand. The Script place asks whenever the script, the
   * project's files or the page's run change. Nothing is asked while a run goes, of a page
   * with no result of a recorded run, or where the engine has answered for all of it already.
   */
  askStanding(): void {
    if (this.#standingWait !== null) clearTimeout(this.#standingWait);
    this.#standingWait = setTimeout(() => {
      this.#standingWait = null;
      void this.#askStanding();
    }, 150);
  }

  async #askStanding(): Promise<void> {
    const path = this.activePath ?? this.scriptPath;
    if (!path.endsWith(".zeff") || this.running) return;
    try {
      // What was typed last, here or in another file, is stored and noted as changed first.
      await this.#saving;
      const buffer = this.buffers[path];
      const run = this.pageRun(path);
      if (buffer === undefined || !buffer.loaded || run === null || this.running) return;
      const of = run.statements.find((one) => one.of !== undefined)?.of;
      if (of === undefined) return;
      const { text } = buffer;
      const files = this.filesChanged;
      if (this.standingOf(path, text, run) !== null) return;
      const answer = await this.session.standing(path, text, of.width);
      // No answer: the engine has not been given the project's files in this visit. An
      // answer of another run: one was recorded while the engine was asked.
      if (answer === null || answer.run !== of.run) return;
      this.standings = {
        ...this.standings,
        [path]: { text, files, run: of.run, width: of.width, answer },
      };
    } catch {
      // The engine is not there to ask: the marks are the script's text's until it is.
    }
  }

  /**
   * Whether a result of the window's last run no longer stands though its script is as it
   * ran: the engine says a file it read, a function it calls, the project's code or its
   * settings have changed (release 0.5, step 27). The foot then says the results are out of
   * date.
   */
  get resultsChanged(): boolean {
    const run = this.lastRun;
    if (run === null || this.running || run.state === "running") return false;
    const text = this.buffers[run.script]?.text;
    if (text === undefined || text !== run.text) return false;
    const judged = this.standingOf(run.script, text, run);
    if (judged === null) return false;
    // Only what lies outside the script's own statements: a result that is stale because a
    // statement was edited, and then run alone, is not out of date for a file or a function.
    const outside = ["file", "function", "project", "setting"];
    return judged.statements.some(
      (one) =>
        one.was !== null &&
        !one.stands &&
        one.reasons.some((reason) => outside.includes(reason.what)),
    );
  }

  /** The path of the file in the tab shown, or `null`. */
  get activePath(): string | null {
    return this.views.active === null ? null : tabPath(this.views.active);
  }

  /**
   * The script Run runs: the one shown; where a file a script wrote is shown to be read, the
   * script that wrote it; or the first one open, or the project's main script.
   */
  get scriptPath(): string {
    const wrote = this.writerOf(this.activePath);
    const scripts = [this.activePath, wrote, ...this.views.tabs.map(tabPath)].filter(
      (path): path is string => path !== null && path.endsWith(".zeff"),
    );
    return scripts[0] ?? MAIN;
  }

  /**
   * The script that wrote a file, as the project's record has it (step 15b), where that
   * script is still in the project; `null` for a file no run is known to have written.
   */
  writerOf(path: string | null): string | null {
    const script = path === null ? undefined : this.#written[path]?.script;
    if (script === undefined) return null;
    const there = (nodes: TreeNode[]): boolean =>
      nodes.some((node) => (node.kind === "folder" ? there(node.children) : node.path === script));
    return there(this.tree) ? script : null;
  }

  /**
   * The sections of the script shown, as the engine reads them (open decision #178; from Zeff
   * 0.9.0, what its language server reports as the outline of a document). They are the
   * engine's reading of the text, asked for with its statements a moment after the last key:
   * for that moment the sections are those of the text as it was last read, so that the
   * outline does not empty and fill again at every letter typed. Until release 0.3 the
   * interface read the comments itself.
   */
  get sections(): Section[] {
    const path = this.activePath ?? this.scriptPath;
    if (this.buffers[path]?.text === undefined || !path.endsWith(".zeff")) return [];
    const now = this.now;
    return now !== null && now.path === path ? now.sections : [];
  }

  /** Run a section: its statements, from its heading to its last line, with what they need. */
  async runSection(section: Section): Promise<void> {
    await this.runPart("section", section.line, section.end);
  }

  // What is shown. Each change is kept with the project.

  /** Unfold, or fold, the output of the statement on `line` of the script at `path`. */
  toggleUnfolded(path: string, line: number): void {
    this.views.script.unfolded = {
      ...this.views.script.unfolded,
      [path]: unfoldToggled(this.views, path, line),
    };
    this.#keep();
  }

  /** Unfold the outputs of the statements on `lines` of `path`, and fold every other. */
  setUnfolded(path: string, lines: number[]): void {
    const others = Object.entries(this.views.script.unfolded).filter(([one]) => one !== path);
    const kept = lines.filter((line, at) => lines.indexOf(line) === at).sort((a, b) => a - b);
    this.views.script.unfolded = Object.fromEntries(
      kept.length === 0 ? others : [...others, [path, kept]],
    );
    this.#keep();
  }

  /** Show or hide the notes beside the code. */
  setNotes(shown: boolean): void {
    this.setPane("script", "notes", shown);
  }

  /** Open or close a pane of a place (#203); kept with the project. */
  setPane<P extends PlaceName>(place: P, pane: PaneName<P>, open: boolean): void {
    this.#change({ kind: "pane", place, pane: pane as string, open });
  }

  /** The width of the right pane of the places, within its limits. */
  setRightWidth(width: number): void {
    this.#change({ kind: "width", of: "right", width });
  }

  /** The width of the column of Help beside the script, within its limits (release 0.5, step 13). */
  setBesideWidth(width: number): void {
    this.#change({ kind: "width", of: "beside", width });
  }

  setLeftWidth(width: number): void {
    this.#change({ kind: "width", of: "left", width });
  }

  /**
   * Whether the window of all the project's files is open (release 0.4.1, step 6; open
   * decision #403, point 3): by ⌘O, by the project's name in the top bar, from **Files ▸** of
   * **Projects ▾**, and by the commands that name, rename, move or delete a file.
   */
  filesOpen = $state(false);

  openFiles(): void {
    this.findOpen = false;
    this.filesOpen = true;
  }

  /** Close that window; a question asked in one of its rows is given up with it. */
  closeFiles(): void {
    this.findOpen = false;
    this.filesOpen = false;
    this.asking = null;
    this.making = null;
    this.justDeleted = null;
    this.unkept = null;
    this.deletedShown = false;
    this.deletedSaid = "";
    this.leaveVersions();
  }

  /**
   * Whether the window of Find in project is open (release 0.4.1, step 9; open decision #399,
   * the finding): by ⇧⌘F and from the list of commands. One window at a time: it takes the
   * place of the window of all the files, and that window its place.
   */
  findOpen = $state(false);
  /** What was typed there last, and how it is matched: kept while the project is open. */
  finding = $state<{ typed: string } & Ways>({
    typed: "",
    words: false,
    cased: false,
    regex: false,
  });

  openFind(): void {
    this.closeFiles();
    this.findOpen = true;
  }

  closeFind(): void {
    this.findOpen = false;
  }

  /**
   * The texts Find in project searches: every script, paper and text file of the project
   * (`searched`), as it stands. A file open in the window is read as the window holds it, so
   * what is typed and not yet written is found; every other is read from the project. A file
   * larger than `LARGEST` is not read, and is named.
   */
  async textsToSearch(): Promise<{ files: { path: string; text: string }[]; large: string[] }> {
    const files: { path: string; text: string }[] = [];
    const large: string[] = [];
    for (const row of filesOf(this.tree)) {
      if (!searched(row.path)) continue;
      const held = this.buffers[row.path];
      if (held?.loaded === true) {
        files.push({ path: row.path, text: held.text });
      } else if (row.size > LARGEST) {
        large.push(row.path);
      } else {
        const text = await this.project.readText(row.path);
        if (text !== null) files.push({ path: row.path, text });
      }
    }
    return { files, large };
  }

  /**
   * Whether the app opens a file (release 0.4.1, step 7; open decision #394, point 2): one it
   * writes in, a paper, a picture, or another text that is read.
   */
  opens(path: string): boolean {
    return (
      this.previewed(path) ||
      editable(path) ||
      isPaper(path) ||
      (pictureKind(path) !== null && !own(path)) ||
      this.readable[path] === true
    );
  }

  /** Why a file is not opened, as its row says it; `null` for one that is. */
  closedWhy(path: string): string | null {
    if (this.opens(path)) return null;
    return own(path)
      ? "A file of the engine's own, which is not opened"
      : "Not text, a paper or a picture, so it is not opened. A script reads data with import";
  }

  /**
   * The import preview (the Zemp Specification, section 8, "Importing data"; release 0.5,
   * step 19; open decision #394, point 2, its data half): the data file it is open on and
   * the script its statement is to be written into; `null` where it is closed. The window
   * reads the file through the engine apart from the runs of the page, and writes nothing
   * until **OK**.
   */
  importing = $state<{ path: string; script: string; count: number } | null>(null);
  #previews = 0;

  /**
   * What the preview waits for while the readers of workbooks are fetched (release 0.5, step
   * 20), as the app says it of any file of the engine's build; empty where nothing is.
   */
  importFetching = $state("");

  /** Whether a file reaches the import preview by **Import** in its menu, **Open** showing its text. */
  imports(path: string): boolean {
    return isPlainText(path) && !own(path);
  }

  /** Whether **Open** on a file opens the import preview: a data file, not the engine's own. */
  previewed(path: string): boolean {
    return previews(path) && !own(path);
  }

  /**
   * Open a file as **Open** does, in the window of all the files, the list of the files and
   * the palette: a delimited data file in the import preview, any other file in its place.
   */
  async openFile(path: string): Promise<void> {
    if (this.previewed(path)) this.previewImport(path);
    else await this.open(path);
  }

  /** Open the import preview on a data file of the project. */
  previewImport(path: string): void {
    this.problem = "";
    this.#previews += 1;
    this.importing = { path, script: this.scriptPath, count: this.#previews };
  }

  /** Close the import preview: nothing was written. */
  closeImport(): void {
    this.importing = null;
  }

  /**
   * The file of the preview read with the choices made: the engine runs the `import(…)` that
   * would be written, apart from the runs of the page, once it is free. Where the engine is
   * not there to ask, what went wrong is given as what it said. With `look` what there is to choose
   * from in the file is asked for too. Where the readers of workbooks could not be fetched
   * the answer is `unfetched`, and asking again fetches them again. Where the engine itself
   * stopped on the file it is started again and given the project's files, and the answer is
   * `stopped`: the file is refused, and not asked for again.
   */
  async importRead(
    path: string,
    script: string,
    choices: Choices,
    look = false,
  ): Promise<Previewed & { unfetched: boolean; stopped: boolean }> {
    const before = this.#busy;
    let read: Previewed = { ok: false, total: 0, variables: [], rows: [], said: "", sheets: [] };
    let fetching = false;
    let unfetched = false;
    let stopped = false;
    const work = (async () => {
      await before;
      await this.#saving;
      try {
        await this.engine.start();
        await this.session.sync();
        read = await this.engine.importPreview(
          script,
          callOf(path, choices),
          SHOWN,
          look ? path : "",
          () => {
            fetching = true;
            const travels = (which: EngineFile) => this.engine.travels(which);
            this.importFetching = fetchingWords(["readers"], travels, "file");
          },
          choices.member ?? "",
        );
      } catch (error) {
        if (error instanceof EngineFailed) {
          stopped = true;
          read = { ...read, said: stoppedOn(path) };
          await this.engine
            .start()
            .then(() => this.session.sync())
            .catch(() => undefined);
          return;
        }
        unfetched = fetching;
        const why = fetching
          ? `${notFetched(calledOf(["readers"]), error)}.`
          : (error as Error).message;
        read = { ...read, said: `error: ${why}\n` };
      } finally {
        if (fetching) this.importFetching = "";
      }
    })();
    this.#busy = work;
    await work;
    return { ...read, unfetched, stopped };
  }

  /**
   * Why the engine does not take a name for a frame, as its one sentence (a word the language
   * keeps, a name of `core`); `null` where it takes it, or is not there to ask: the name is
   * then judged when the script runs.
   */
  async importNameRefused(script: string, name: string): Promise<string | null> {
    const before = this.#busy;
    let refused: string | null = null;
    const work = (async () => {
      await before;
      try {
        await this.engine.start();
        const checked = await this.engine.check(script, `let ${name} = 0\n`);
        if (checked.exitCode !== 0) refused = firstError(checked.said);
      } catch {
        // The engine is not there to ask.
      }
    })();
    this.#busy = work;
    await work;
    return refused;
  }

  /**
   * **OK** in the import preview: the statement written into the script at the cursor, as one
   * edit that undo takes back, and the script shown. Where the cursor stands inside a
   * statement of several lines, the statement is written under that statement's last line,
   * so that it never parts one. Nothing is run: the file is read when the script next runs.
   * Gives the reason, as a sentence, where the script cannot be written to.
   */
  async writeImport(statement: string): Promise<string | null> {
    const asked = this.importing;
    if (asked === null) return null;
    const path = asked.script;
    await this.#load(path);
    const buffer = this.buffers[path];
    if (buffer === undefined || !buffer.loaded || buffer.readOnly === true) {
      return `\`${path}\` is not there to write into.`;
    }
    const line = this.cursor?.path === path ? this.cursor.line : null;
    const within =
      line === null
        ? undefined
        : (await this.statementsNow(path))?.find((one) => one.line <= line && line < one.end);
    this.importing = null;
    await this.open(path);
    this.#insertions += 1;
    this.inserting = {
      path,
      text: statement,
      count: this.#insertions,
      ...(within === undefined ? {} : { after: within.end }),
    };
    return null;
  }

  /**
   * A picture file of the project shown in the Plots place as it is (release 0.4.1, step 7;
   * open decision #394, point 2), in place of the plots of the runs, until the place is left
   * or the plots are asked for again; `null` where none is. The file is read once, and shown
   * as a picture: nothing in it is run.
   */
  picture = $state<{ path: string; url: string } | null>(null);

  async #showPicture(path: string, kind: string): Promise<void> {
    this.problem = "";
    const bytes = await this.project.read(path);
    if (bytes === null) {
      this.problem = `\`${path}\` could not be read.`;
      return;
    }
    this.closePicture();
    const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: kind }));
    this.picture = { path, url };
    Object.assign(this.views, withTab(this.views, PLOTS));
    this.#keep();
  }

  /** Leave the picture file: the Plots place shows the plots of the runs again. */
  closePicture(): void {
    if (this.picture === null) return;
    URL.revokeObjectURL(this.picture.url);
    this.picture = null;
  }

  /** How that window lists the files, kept with the project. */
  setFilesView(view: FilesView): void {
    this.#change({ kind: "files", view });
  }

  toggleFolder(path: string): void {
    this.#change({ kind: "fold", path, folded: !this.views.folded.includes(path) });
  }

  /**
   * Open a file of the project and show it: a script, or a plain text beside one, in a tab of
   * the Script place; a paper in the Paper place, which has one paper open at a time.
   */
  async open(path: string): Promise<void> {
    // A file opened is shown in its place: the window of all the files, if it is open, closes.
    this.closeFiles();
    // A picture is shown in the Plots place, as it is.
    const picture = own(path) ? null : pictureKind(path);
    if (picture !== null) {
      await this.#showPicture(path, picture);
      return;
    }
    if (isPaper(path)) {
      this.views.paper = { ...this.views.paper, open: path, settings: false, references: false };
      Object.assign(this.views, withTab(this.views, PAPER));
      this.#keep();
      await this.#load(path);
      return;
    }
    // A file of references the open paper cites from is opened in the Paper place too.
    if (path === this.paperReferences) {
      Object.assign(this.views, withTab(this.views, PAPER));
      await this.showPaperSource("references");
      return;
    }
    // A paper's settings file is opened in the Paper place, beside the page it sets.
    const paper = paperOf(path, this.paperFiles);
    if (paper !== null) {
      this.views.paper = { ...this.views.paper, open: paper, settings: true, references: false };
      Object.assign(this.views, withTab(this.views, PAPER));
      this.#keep();
      await this.#load(paper);
      await this.#load(path);
      return;
    }
    if (!editable(path)) {
      // Another text file is opened to be read (#228); what is not text is not opened.
      await this.#classifying;
      if (this.readable[path] !== true) return;
      // It is read afresh each time it is opened: a run may have written it again.
      this.#forget(path);
    }
    Object.assign(this.views, withTab(this.views, fileTab(path)));
    this.#keep();
    await this.#load(path);
  }

  /**
   * Go to a line of a file of the project: its tab opened and shown, and the editor asked to
   * put the cursor on the line and bring it into view. Each asking is told apart by its count.
   */
  /** Report a problem: the report being built, the one built, or why there is none. */
  report = $state<{ building: true } | ({ building: false; script: string } & Report) | null>(null);

  /**
   * Report a problem (the Zemp Specification, section 5): the engine builds the bug report of
   * the last run's failure in the worker, as `zeff report-bug` builds it, from the text that
   * ran (the script as it stands where nothing has run); the window shows it whole for the
   * user to read and save. Nothing is sent, and nothing is written into the project.
   */
  async reportProblem(): Promise<void> {
    const run = this.lastRun;
    const script = run?.script ?? this.scriptPath;
    await this.#load(script);
    const text = run?.text ?? this.buffers[script]?.text ?? "";
    this.report = { building: true };
    const asked = ++this.#reportsAsked;
    // A window closed while its report was being built stays closed: what the engine then
    // gives is not shown (release 0.3.1, step 4; until then the window came back with it).
    const wanted = () => this.report !== null && asked === this.#reportsAsked;
    const before = this.#busy;
    const work = (async () => {
      await before;
      await this.#saving;
      // Closed or cancelled before its turn came: nothing is built.
      if (!wanted()) return;
      this.#reportBuilding = asked;
      try {
        const built = await this.engine.report(script, text);
        if (wanted()) this.report = { building: false, script, ...built };
      } catch (error) {
        if (wanted()) {
          this.report = { building: false, script, ok: false, message: (error as Error).message };
        }
      } finally {
        if (this.#reportBuilding === asked) this.#reportBuilding = 0;
      }
    })();
    this.#busy = work;
    await work;
  }

  #reportsAsked = 0;
  /** The report the engine is building now, by its count, or 0. */
  #reportBuilding = 0;

  /**
   * Cancel the report that is being built (release 0.5, step 28): the window is shut and
   * the engine stops. The engine builds a report by running the script, and Zeff 0.11.0
   * gives that building no flag to stop it by, so it is stopped as a run inside one long
   * step is: its worker is ended. The project is given to a new one when it is next
   * wanted. A report whose turn has not come is not built.
   */
  cancelReport(): void {
    if (this.report?.building !== true) return;
    const building = this.#reportBuilding === this.#reportsAsked;
    this.report = null;
    if (building) this.engine.stop();
  }

  /** Past runs: the window as it stands, or `null` while it is shut (release 0.5, step 25). */
  pastRuns = $state<PastRunsWindow | null>(null);
  #pastAsked = 0;

  /**
   * Past runs (open decision #247, K7): the runs the engine has recorded in the project, the
   * latest first, read by the engine as `zeff runs list` reads them. Nothing is run. The
   * list waits for a run that is going, whose record is still to come.
   */
  async openPastRuns(): Promise<void> {
    this.pastRuns = {
      reading: true,
      runs: [],
      chosen: null,
      view: null,
      asking: false,
      problem: "",
    };
    await this.#askPast(async (shown) => {
      const runs = pastRunsOf(await this.session.runs());
      shown.runs = runs;
      shown.chosen = runs[0]?.name ?? null;
      shown.reading = false;
    });
  }

  /** Ask the engine something for the window of Past runs, after what is already going. */
  async #askPast(ask: (shown: PastRunsWindow) => Promise<void>): Promise<void> {
    const asked = ++this.#pastAsked;
    // A window shut while the engine was being asked stays shut, as the report's does.
    const wanted = () => (asked === this.#pastAsked ? this.pastRuns : null);
    const before = this.#busy;
    const work = (async () => {
      await before;
      await this.#saving;
      const shown = wanted();
      if (shown === null) return;
      shown.asking = true;
      shown.problem = "";
      try {
        await ask(shown);
      } catch (error) {
        const still = wanted();
        if (still !== null) still.problem = (error as Error).message;
      }
      const still = wanted();
      if (still !== null) {
        still.asking = false;
        still.reading = false;
      }
    })();
    this.#busy = work;
    await work;
  }

  /** The run chosen in the window of Past runs, or `null`. */
  get pastRunChosen(): PastRun | null {
    const shown = this.pastRuns;
    return shown?.runs.find((run) => run.name === shown.chosen) ?? null;
  }

  /**
   * Open something of the run chosen over the list: its record, as `zeff runs show` gives
   * it; what it printed, under the statements that printed it; or the run compared with the
   * run before it of the same script, as `zeff runs diff` compares the two.
   */
  async openPastRun(kind: PastView["kind"]): Promise<void> {
    const run = this.pastRunChosen;
    if (run === null) return;
    await this.#askPast(async (shown) => {
      if (kind === "compared") {
        const first = shown.runs.find((one) => one.name === run.before);
        if (first === undefined) return;
        const compared = await this.session.runsCompared(first.name, run.name);
        if (!compared.ok) throw new Error(compared.message);
        shown.view = { kind, first, second: run, text: compared.text };
        return;
      }
      const found = await this.session.runShown(run.name);
      if (!found.ok) throw new Error(found.message);
      shown.view =
        kind === "record"
          ? { kind, run, text: found.text }
          : { kind, run, parts: printedParts(found), whole: found.script_text !== null };
    });
  }

  /** Shut the window of Past runs. */
  closePastRuns(): void {
    this.#pastAsked += 1;
    this.pastRuns = null;
  }

  /** A statement for the script's editor to put in at the cursor, until it is put in. */
  inserting = $state<{
    path: string;
    text: string;
    count: number;
    after?: number;
    on?: number;
  } | null>(null);
  #insertions = 0;

  /**
   * ⌘↵ on the console line: the statement copied into the script at the cursor, as one edit
   * that undo takes back; the script shown where another place was. A command to the console
   * (a line beginning with a colon) is not a statement and is not copied.
   */
  async copyIntoScript(line: string): Promise<void> {
    const statement = line.trim();
    if (statement === "" || statement.startsWith(":")) return;
    this.dropPeek();
    this.history.add(line);
    await this.intoScript(statement);
  }

  /**
   * The statements of a script as its text now stands, each by its lines and its text: where
   * an edit made in Variables is to go (release 0.4, step 9). `null` where the script is not
   * loaded or the engine cannot read it.
   */
  async statementsNow(
    script: string,
  ): Promise<{ line: number; end: number; text: string }[] | null> {
    const buffer = this.buffers[script];
    if (buffer === undefined || !buffer.loaded) return null;
    const text = buffer.text;
    try {
      await this.engine.start();
      const ranges = await this.engine.statements(script, text);
      const lines = text.split("\n");
      return ranges.map((one) => ({
        line: one.line,
        end: one.end,
        text: lines.slice(one.line - 1, one.end).join("\n"),
      }));
    } catch {
      return null;
    }
  }

  /**
   * Add to script, in Variables (open decision #266, the row Edits in Variables): the edit's
   * statement written on a line of its own after a line of the script, as one edit that undo
   * takes back, and the script shown there. Nothing is run: the frame changes when the script
   * next runs. `false` where the script cannot be written to.
   */
  async addAfter(path: string, after: number, statement: string): Promise<boolean> {
    const buffer = this.buffers[path];
    if (buffer === undefined || !buffer.loaded || buffer.readOnly) return false;
    await this.open(path);
    this.#insertions += 1;
    this.inserting = { path, text: statement, count: this.#insertions, after };
    return true;
  }

  /** The editor put the statement in. */
  inserted(count: number): void {
    if (this.inserting?.count === count) this.inserting = null;
    // What the console wrote may be taken back while the script stays as it then was; and the
    // keyboard goes back to the console, where the statement was written from.
    if (this.brought?.count === count) {
      this.brought.after = this.buffers[this.brought.path]?.text ?? null;
      if (this.consoleOpen) this.consoleWanted = "line";
    }
  }

  /**
   * Show a line of a file: in the middle of the view, or at its top (a section's heading),
   * with the cursor at a column of it where one is given.
   */
  async goTo(path: string, line: number, top = false, column?: number): Promise<void> {
    await this.open(path);
    this.reveal = {
      path,
      line,
      count: (this.reveal?.count ?? 0) + 1,
      top,
      ...(column === undefined ? {} : { column }),
    };
  }

  show(tab: string): void {
    if (this.views.tabs.includes(tab)) {
      this.views.active = tab;
      this.#keep();
    }
  }

  /**
   * The view state is to be written: a fifth of a second after the first change not yet
   * written, however many follow it. (It was once after the last change, each new one putting
   * the writing off: a reader who opened a pane and went straight on working had nothing kept,
   * and found the pane closed when the page was loaded again; 22 November 2026.) What changes
   * meanwhile is in the writing, which takes the state as it then stands.
   */
  #keep(): void {
    // Not before the project's kept view is read: what stands until then is the usual view,
    // and writing it would replace the view the project keeps (release 0.4, step 28).
    if (!this.#viewRead || this.#keeping !== null) return;
    this.#keeping = setTimeout(() => {
      this.#keeping = null;
      const text = writeViews($state.snapshot(this.views));
      this.#saving = this.#saving.then(() => this.project.writeText(VIEWS, text));
    }, 200);
  }

  /**
   * Bring what a run wrote into the project (release 0.2.2, step 2b). A script's `export` and
   * `save` write under the project's folder (Engine Specification, section 2), which for the
   * engine is its own copy in the worker's memory: each file the run's outcome names is read
   * from there and written into the project itself, so that it is kept, shown in the Project
   * pane, and there to be saved to the computer. This is done after the runs the visitor asks
   * for; the runs the interface makes for itself (to draw a figure, to lay a print out afresh,
   * to ask a variable's statistics) write nothing of the visitor's that the run before did not.
   */
  async #keepWritten(outcome: Outcome, script: string, text: string): Promise<void> {
    // The interface's own folder is not the engine's to write into. The keeping is a call of
    // its own, which an app around the engine may take over (`keeping.ts`).
    const paths = toKeep(outcome);
    if (paths.length === 0) return;
    // A file written may be one another script reads: what the engine said of each page's
    // results is asked again (step 27).
    this.filesChanged += 1;
    try {
      await keepWritten(paths, this.engine, this.project, (path) => this.language?.changed(path));
    } catch (error) {
      this.problem = `What the run wrote could not be kept in the project: ${(error as Error).message}`;
    }
    await this.refresh();
    // A file of these that is open to be read is read again: it shows what the run wrote.
    for (const path of paths) {
      if (this.buffers[path]?.readOnly) {
        this.#forget(path);
        await this.#load(path);
      }
    }
    // Which script wrote these files, and from what text, is noted and kept with the project,
    // so that a paper can say which of its tables and figures are stale.
    try {
      this.#written = noted(this.#written, paths, script, await digestOf(text));
      const kept = writeWritten(this.#written);
      this.#saving = this.#saving.then(() => this.project.writeText(WRITTEN, kept));
    } catch {
      // The note could not be taken: the files are written all the same, and none is marked.
    }
    // A paper that reads one of these files is set again, with the file as it now is.
    this.paperLive?.wrote(paths);
    void this.findWriters();
  }

  /**
   * The runs the project keeps a record of, each by its name with the bytes it takes: read
   * from the project when a run is first recorded, and kept up to date from then
   * (`runs-kept.ts`). `null` until then.
   */
  #recorded: Map<string, number> | null = null;

  /**
   * Keep the record of a run (release 0.5, step 24). The engine has left it in its own copy
   * of the project, as `zeff run` leaves one in a project's folder: the files the outcome
   * names are written into the project itself, what earlier runs printed that the engine let
   * go is removed from it, and the oldest runs go where the project keeps more than its bound.
   * An app around the engine whose engine program writes into the project's folder by itself
   * is asked for the files, as for those a script wrote, and keeps its own bound.
   */
  async #keepRecord(outcome: Outcome): Promise<void> {
    const recorded = outcome.recorded ?? [];
    if (outcome.stopped || recorded.length === 0) return;
    try {
      const keeps = this.engine.keeps;
      if (keeps !== null) {
        await keeps(recorded);
        return;
      }
      const records = this.project.records;
      this.#recorded ??= sizesOf(await runsKept(records));
      await keepRecord(
        recorded,
        outcome.letGo ?? [],
        this.engine,
        records,
        this.#recorded,
        undefined,
        undefined,
        // The records a replication package brought stay: Verify compares with them.
        this.packageOpened?.runs ?? [],
      );
    } catch (error) {
      this.problem = `The record of the run could not be kept in the project: ${(error as Error).message}`;
    }
  }

  /**
   * The records of the project's runs were cleared from the browser's storage (Settings,
   * **Clear past runs**): the engine's copy of the project lets them go too.
   */
  async pastRunsCleared(): Promise<void> {
    this.#recorded = null;
    if (this.engine.project === null) return;
    try {
      const stay = this.packageOpened?.runs ?? [];
      if (stay.length === 0) {
        await this.engine.remove(RUNS);
        return;
      }
      // The records a replication package brought were not cleared, and stay here too.
      const { list } = await this.session.runs();
      for (const run of list.runs) {
        if (!stay.includes(run.run)) await this.engine.remove(`${RUNS}/${run.run}`);
      }
    } catch {
      // An engine that is not there holds none: it is given the project afresh when next asked.
    }
  }

  /** Which script wrote which file, and from what text; kept in `.zemp/written.json`. */
  #written = $state.raw<Written>({});

  /**
   * Give the project to the computer as a zip (open decision #208): what is typed is saved
   * first, the zip holds the project as the `zeff` command line would find it, and when it was
   * exported is remembered.
   */
  async exportProject(): Promise<void> {
    try {
      await this.settle();
      const made = await exportProject(this.project, Date.now());
      saveToComputer(made.name, made.bytes, "application/zip");
      this.project.noteExported();
      this.exportedAt = this.project.info.exported;
      this.status = `exported as ${made.name}`;
    } catch (error) {
      this.status = (error as Error).message;
    }
  }

  /**
   * Give a file of the project to the computer, as it is (open decision #208): a script as it
   * stands, what is typed saved first; a data file; a table or a figure a run wrote.
   */
  async saveCopy(path: string): Promise<void> {
    try {
      await this.settle();
      const bytes = await this.project.read(path);
      if (bytes === null) throw new ProjectError(`There is no file \`${path}\` in this project.`);
      const name = path.split("/").pop() ?? path;
      saveToComputer(name, bytes);
      this.status = `saved as ${name}`;
    } catch (error) {
      this.status = (error as Error).message;
    }
  }

  /** Give a folder of the project to the computer as a zip that holds it, named by the folder. */
  async saveFolder(path: string): Promise<void> {
    try {
      await this.settle();
      const made = await exportFolder(this.project, path, Date.now());
      saveToComputer(made.name, made.bytes, "application/zip");
      this.status = `saved as ${made.name}`;
    } catch (error) {
      this.status = (error as Error).message;
    }
  }

  /**
   * The page is being left: the view state is noted in the browser's own record, which is
   * written at once, and what waits to be written is begun. A project whose view is read notes
   * it, though its scripts are still being read (release 0.4.1, step 22): until then a pane
   * pressed in that moment, and the page left at once, was forgotten. A project whose kept
   * view is not yet read has no view state of its own to note: it notes the changes the
   * reader made, which the next opening lays over the kept view (release 0.5, step 29).
   */
  leave(): void {
    if (this.#viewRead && this.#record !== null) {
      noteLeft(this.#record, this.project.info.folder, writeViews($state.snapshot(this.views)));
    } else if (this.#record !== null) {
      noteEarly(this.#record, this.project.info.folder, this.#early.splice(0));
    }
    void this.settle();
  }

  /** Write what waits to be written: the view state and the scripts. */
  async settle(): Promise<void> {
    if (this.#keeping !== null) {
      clearTimeout(this.#keeping);
      this.#keeping = null;
      const text = writeViews($state.snapshot(this.views));
      this.#saving = this.#saving.then(() => this.project.writeText(VIEWS, text));
    }
    await this.#saving;
  }

  // The scripts.

  /** The text of a file changed in the editor: it is saved as it is typed. */
  edit(path: string, text: string): void {
    const buffer = this.buffers[path];
    if (buffer === undefined || !buffer.loaded || buffer.text === text || buffer.readOnly) {
      return;
    }
    // The file as it was before this change is kept as a version, at most one every five
    // minutes while one types (release 0.5, step 36; open decision #400).
    const [was, at] = [buffer.text, Date.now()];
    const keeps = versioned(path) && this.#versionDue(path, at);
    buffer.text = text;
    // The manifest edited by hand names the engine it now names.
    if (path === MANIFEST) this.engineNamed = engineIn(text);
    // The language server is told the script as it now stands, a moment after the last key.
    if (this.#telling !== null) clearTimeout(this.#telling);
    this.#telling = setTimeout(() => {
      this.#telling = null;
      this.#tell(path, text);
    }, 150);
    // The script is checked again when typing pauses, for the errors on its lines (open
    // decision #377, rule 5): a line being corrected is left quiet meanwhile.
    if (path.endsWith(".zeff")) {
      this.#lineNoWait(path);
      this.#lineWaits[path] = setTimeout(() => void this.#lineCheck(path), LINE_PAUSE);
    }
    // The engine reads the script as it now stands, a moment after the last keystroke. A
    // paper is not the engine's to read: Typst sets it.
    if (!isPaper(path)) {
      if (this.#reading !== null) clearTimeout(this.#reading);
      this.#reading = setTimeout(() => {
        this.#reading = null;
        void this.#readStatements(path, text);
      }, 120);
    }
    // The paper open in the Paper place is set again, a short pause after the last key: of
    // its writing, of its settings file, or of a file of references it cites from.
    if (this.paperLive?.main === path) this.paperLive.edit(text);
    else if (this.paperLive?.takes(path)) this.paperLive.editFile(path, text);
    buffer.saved = false;
    this.#saving = this.#saving
      // A version that cannot be kept never stops a save.
      .then(() =>
        keeps
          ? this.project.keepVersion(path, was, at, APART).then(
              () => undefined,
              () => undefined,
            )
          : undefined,
      )
      .then(() => this.project.writeText(path, text))
      .then(() => {
        this.session.changed(path);
        this.language?.changed(path);
        const now = this.buffers[path];
        if (now !== undefined && now.text === text) {
          now.saved = true;
          // The tree shows each file's size, which has changed.
          void this.refresh();
        }
      });
  }

  // Runs.

  /**
   * Have `tell` called just before each run takes the results of the run before it off the
   * page. Gives back what ends that.
   */
  beforeRun(tell: () => void): () => void {
    this.#beforeRun.push(tell);
    return () => {
      this.#beforeRun = this.#beforeRun.filter((other) => other !== tell);
    };
  }

  /**
   * Run: the script, as the editor holds it; and in the Paper place, with a paper open, the
   * scripts whose exported files the paper uses (the owner's answer to question 2 of release
   * 0.3). `script` names the script to run where it is not the one shown.
   */
  async run(script?: string, fresh = false): Promise<void> {
    // The run before has ended in the engine and is keeping its files and its record: the
    // run asked for now follows it. Until release 0.5, step 28, it was passed over without
    // a word, though the foot already said that the run before had ended (seen on GitHub,
    // where the keeping is slower: ⌘⇧↵ pressed in Help ran nothing).
    if (this.running && this.#finishing) await this.#busy.catch(() => undefined);
    if (this.running) {
      return;
    }
    if (script === undefined && this.views.active === PAPER && this.paperShown.kind !== "none") {
      await this.#runForPaper();
      return;
    }
    this.running = true;
    this.#makeReady();
    const work = this.#run(this.#busy, script, fresh);
    this.#busy = work;
    await work;
    // The answers kept in view after it are asked again, once the run is over (#435, point 7).
    void this.#askInView(script ?? this.scriptPath);
  }

  /**
   * A run the reader asked for is being made ready and is not yet the engine's: what was
   * typed last is being stored, the engine is being brought in step with the files, and for
   * a statement run alone the script is checked and what it needs is asked. Stop pressed
   * meanwhile is remembered, and the run does not begin (`cancel`).
   */
  #readying = false;
  #stopAsked = false;
  /**
   * Whether the run that is going has ended in the engine and is only keeping what it left
   * (the files it wrote, its record, the text it ran): nothing is left to stop, and the next
   * run may be asked for.
   */
  #finishing = false;

  #makeReady(): void {
    // The console's own asking before ↵, and of the answers kept in view, makes way.
    this.dropPeek();
    this.brought = null;
    this.#viewings += 1;
    if (this.#viewing) this.engine.cancel();
    this.#readying = true;
    this.#stopAsked = false;
  }

  /** Asked at the instant the run would become the engine's: whether Stop was pressed before. */
  readonly #stoppedBefore = (): boolean => {
    this.#readying = false;
    return this.#stopAsked;
  };

  /** The scripts of the project, each with its text as it stands (as typed, where it is open). */
  async #scripts(): Promise<{ path: string; text: string }[]> {
    const paths: string[] = [];
    const walk = (nodes: TreeNode[]) => {
      for (const node of nodes) {
        if (node.kind === "folder") walk(node.children);
        else if (node.path.endsWith(".zeff")) paths.push(node.path);
      }
    };
    walk(this.tree);
    const scripts: { path: string; text: string }[] = [];
    for (const path of paths) {
      const open = this.buffers[path];
      const text = open?.loaded ? open.text : await this.project.readText(path);
      if (text !== null) scripts.push({ path, text });
    }
    return scripts;
  }

  /**
   * The scripts of the project that draw a plot, as written (`plots/drawers.ts`): said in the
   * Plots place when the last run drew none (open decision #232, P6). `null` until they have
   * been looked for.
   */
  plotScripts = $state<string[] | null>(null);

  /** Look for the scripts that draw a plot: each is read by the engine, and none is run. */
  async findPlotScripts(): Promise<void> {
    try {
      const begin = beginners(this.helpIndex ?? (await this.indexHelp()));
      const read: { path: string; statements: string[] }[] = [];
      for (const { path, text } of await this.#scripts()) {
        const { ranges } = await this.engine.reading(path, text);
        const lines = text.split("\n");
        read.push({
          path,
          statements: ranges
            .filter((range) => range.kind === "statement")
            .map((range) => lines.slice(range.line - 1, range.end).join("\n")),
        });
      }
      this.plotScripts = drawers(read, begin);
    } catch {
      // The engine is not there to read them: the place says what it can without.
      this.plotScripts = [];
    }
  }

  /**
   * The scripts that write files the open paper uses, each with those files (`exports.ts`):
   * for **Run** in the Paper place, and for the words of a file the paper lacks.
   */
  paperWriters = $state<Writer[]>([]);

  /**
   * What the line at the window's foot says of the open paper while Paper is shown (release
   * 0.4.1, step 14; open decision #403, point 5): its length, the scripts its tables and
   * figures come from, and Typst's version and timing. The place gives them, and takes them
   * away when it is left; `null` where no paper is shown.
   */
  paperFoot = $state<{ length: string; from: string; typst: string } | null>(null);

  /**
   * The lines of ⌘K for what the buttons of Script's bar and of Paper's do, where the place
   * alone can do it (release 0.4.1, step 15; open decision #403, point 9): a button switched
   * off in Settings → Bars leaves the bar, and what it did is still found here. The place
   * shown gives them, and takes them away when it is left.
   */
  scriptCommands = $state<Command[]>([]);
  paperCommands = $state<Command[]>([]);

  /**
   * The files of the open paper that are stale (step 15b): a script wrote each, and reads
   * differently now than it did then. The page says so until a run writes them again.
   */
  paperStale = $state<Stale[]>([]);

  /**
   * The tables and figures the scripts of the project export, each with the script and the
   * line that writes it (release 0.4, step 22): what **Insert ▾** offers. Read with the writers.
   */
  paperOffers = $state<Offer[]>([]);

  /**
   * Read the scripts of the project for the files the open paper uses: which scripts write
   * them, and which of them are stale.
   */
  async findWriters(): Promise<Writer[]> {
    const live = this.paperLive;
    if (live === null) {
      this.paperWriters = [];
      this.paperStale = [];
      return [];
    }
    const scripts = await this.#scripts();
    const files = live.files;
    const writers = writersOf(scripts, files);
    // Only the scripts that wrote one of the paper's files are digested.
    const wrote = files.flatMap((file) => this.#written[file]?.script ?? []);
    const digests: Record<string, string> = {};
    for (const script of scripts) {
      if (wrote.includes(script.path)) digests[script.path] = await digestOf(script.text);
    }
    if (this.paperLive === live) {
      this.paperOffers = offersOf(scripts);
      this.paperWriters = writers;
      this.paperStale = staleOf(this.#written, files, digests);
    }
    return writers;
  }

  /**
   * Run in the Paper place: the scripts whose exported files the paper uses are run one after
   * another, in the order of their names; what each writes is brought into the project, and
   * the paper is set again with it (`#keepWritten`). A script that ends with an error stops
   * the others. A paper that uses no file a script exports says so, and nothing runs.
   */
  async #runForPaper(): Promise<void> {
    // Which files the paper uses is known once Typst has set it: Run waits for that.
    const open = this.paperShown;
    if (open.kind === "none" || this.papers === null) return;
    if (this.paperLive?.main !== open.path) {
      this.status = "waiting for Typst, to see which files the paper uses";
      try {
        await this.papers.module();
      } catch {
        this.status = "Typst could not be fetched, so the paper's files are not known";
        return;
      }
      await this.#load(open.path);
      this.showLive(open.path);
      // The live page is made a moment after the module is asked for.
      await Promise.resolve();
      await this.papers.module();
    }
    const live = this.paperLive;
    if (live === null || live.main !== open.path) return;
    await live.settled();
    if (this.running) return;
    const writers = await this.findWriters();
    if (writers.length === 0) {
      this.status = NOTHING_TO_RUN;
      return;
    }
    for (const writer of writers) {
      await this.run(writer.script);
      const last = this.lastRun;
      if (last === null || last.script !== writer.script || last.state !== "done") break;
    }
    void this.findWriters();
  }

  /**
   * **Run from a fresh session** (open decision #180; release 0.5, step 27): the script runs
   * from its first line with nothing from before. The statements the console has kept are
   * dropped and the console is emptied, as `:clear` does, and the run reads no result kept
   * of an earlier run, so every statement is computed.
   */
  async runFresh(): Promise<void> {
    if (this.running) return;
    this.clearAnswers();
    this.forgetNames();
    await this.run(undefined, true);
  }

  async #run(before: Promise<void>, asked?: string, anew = false): Promise<void> {
    // A drawing of figures that is going is let end first: the engine does one thing at a time.
    await before;
    const script = asked ?? this.scriptPath;
    await this.#load(script);
    const text = this.buffers[script]?.text ?? "";
    this.running = true;
    const fresh = begin(script, text, performance.now(), clockOf(Date.now()));
    this.#runs += 1;
    fresh.number = this.#runs;
    // What the events of the run are heard into: the run as it is shown, once it is shown.
    let run = fresh;
    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      // A pane that keeps its reader's place notes it now, while the results of the run
      // before are still on the page.
      for (const tell of this.#beforeRun) tell();
      this.drawMs = null;
      this.refusal = null;
      this.lastRun = fresh;
      // The run is read through the state, so that what the panel shows follows each event.
      run = this.lastRun;
      // Run unfolds every output under its statement (open decision #203): each as its
      // statement ends, so every line of the script is unfolded while the run goes, and what
      // is kept at its end is the lines of the statements that have an output.
      this.setUnfolded(
        script,
        text.split("\n").map((_, at) => at + 1),
      );
    };
    // What is unfolded was unfolded by the lines of the text that ran last: carried through
    // the edits since to where those statements now stand (`src/margin/follow.ts`).
    const last = this.pageRun(script);
    const unfolded = this.views.script.unfolded[script];
    if (last !== null && unfolded !== undefined) {
      const now = followed(last.text, text, unfolded);
      if (now.join() !== unfolded.join()) this.setUnfolded(script, now);
    }
    // The engine checks a whole script before it runs any of it. Where there are results on
    // the page, they are left there until a statement of this run starts: if the check
    // refuses the script, nothing has run, and they are still the latest there are.
    // The script's last output of an earlier visit, laid out when the project was opened, is
    // left there likewise.
    const earlier = this.pageRun(script);
    if (earlier === null || earlier.statements.length === 0) show();
    try {
      await this.#saving;
      fresh.width = this.printWidth;
      const outcome = await this.session.run(
        script,
        text,
        (event) => {
          if (event.type === "started") show();
          hear(run, event, performance.now());
        },
        this.printWidth,
        undefined,
        this.#stoppedBefore,
        false,
        // The reader's own run of a whole script is recorded in the project (step 24).
        true,
        anew,
      );
      if (outcome === NOT_BEGUN) {
        // Stopped before it began: nothing ran. Results that were on the page stay, as the
        // latest there are; where there were none, the run is shown as stopped.
        if (shown) end(run, outcome, performance.now());
        else this.#runs -= 1;
        this.status = "stopped";
        return;
      }
      this.#finishing = true;
      if (!shown) {
        end(fresh, outcome, performance.now());
        if (refused(fresh)) this.refusal = fresh;
        else show();
      } else {
        end(run, outcome, performance.now());
      }
      // A script the check refused: its errors are shown on their lines (open decision #377).
      // A script it let run is checked again too, at once, so that a line faded by an edit
      // just before the run is not left waiting for the pause in typing (release 0.4, step 13).
      void this.#lineCheck(script, true);
      // The statements that ran, into the history (#302).
      this.#remember(ranIn(shown ? run : fresh));
      // The run is its script's latest from here, and the figures of the run before are not
      // its own: in the same breath as it ends, before any figure of it can be asked for.
      if (shown) this.#latest(script, run);
      // How the run went is remembered for the project's row of the projects screen (release
      // 0.3.1, step 12a); a run the reader stopped says nothing of how the script goes.
      const counted = countedOf(shown ? run : fresh);
      if (counted !== null) this.project.noteRan(counted);
      // A script that was refused made no frames: those of the results kept are kept too.
      if (shown) {
        this.frames = outcome.frames;
        this.framesBy[script] = { frames: outcome.frames, text, run };
      }
      await this.#keepWritten(outcome, script, text);
      await this.#keepRecord(outcome);
      await this.#keepRan(outcome, script, text, fresh.width);
      // Each result is known as one of the run the engine recorded, so that the engine can
      // be asked whether it still stands (step 27).
      const recorded = recordOf(outcome);
      if (recorded !== null) {
        for (const statement of (shown ? run : fresh).statements) {
          statement.of = { run: recorded, width: fresh.width };
        }
      }
      if (shown) this.setUnfolded(script, openable(run));
      // A run that drew a plot puts the Plots tab beside the script's, without leaving the script.
      if (shown && plotsOf(run).length > 0 && !this.views.tabs.includes(PLOTS)) {
        this.views.tabs = [...this.views.tabs, PLOTS];
        this.#keep();
      }
      if (shown) this.#bringRun(run);
      this.status = this.#ended(outcome);
    } catch (error) {
      this.status = (error as Error).message;
    } finally {
      this.running = false;
      this.#readying = false;
      this.#finishing = false;
    }
  }

  /**
   * How a run ended, as the bar says it. Where it stopped for want of a file of the engine's
   * build that then did not come, the sentence that says so, which the engine's own message
   * (to run the script again when the file is here) does not.
   */
  #ended(outcome: { stopped: boolean; exitCode: number | null }): string {
    const failed = this.#notFetched;
    this.#notFetched = null;
    if (outcome.stopped) return "stopped";
    if (outcome.exitCode === 0) return "done";
    return failed ?? `ended with exit code ${outcome.exitCode}`;
  }

  /**
   * The engine's check of the script, as the editor holds it, as `zeff check` makes it: what
   * it finds stands under the lines it names, as a refused run's findings do, and the results
   * on the page stay; nothing runs. The status line gives the engine's last line of it.
   */
  async check(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    const work = this.#check(this.#busy);
    this.#busy = work;
    await work;
  }

  async #check(before: Promise<void>): Promise<void> {
    await before;
    const script = this.scriptPath;
    await this.#load(script);
    const text = this.buffers[script]?.text ?? "";
    this.running = true;
    this.status = "checking";
    try {
      await this.#saving;
      const checked = await this.session.check(script, text);
      this.#showChecked(script, text, checked);
      this.checked = { script, text, summary: checked.summary };
      this.status = "done";
    } catch (error) {
      this.status = (error as Error).message;
    } finally {
      this.running = false;
    }
  }

  /** Have the engine read the statements of a script as it stands, where it has not yet. */
  readStatements(path: string, text: string): void {
    const now = this.now;
    if (now !== null && now.path === path && now.text === text) return;
    void this.#readStatements(path, text);
  }

  async #readStatements(path: string, text: string): Promise<void> {
    try {
      // The window can be ready before the engine's worker is: it is waited for.
      await this.engine.start();
      const { ranges, sections } = await this.engine.reading(path, text);
      if (this.buffers[path]?.text === text) this.now = { path, text, ranges, sections };
    } catch {
      // The engine is not there to ask: the marks wait for the next edit or run.
    }
  }

  /**
   * Asked of the script's editor when a statement is run alone by its keys or its key: the
   * cursor is to move on from this line to the next statement (open decision #257).
   */
  advance = $state<{ path: string; from: number; count: number } | null>(null);
  /**
   * A statement run alone has ended: the Script place brings its result into view (open
   * decision #257, as amended), by the line the keys were pressed on; `stay` where the cursor
   * was left on the statement, and the view follows the result alone.
   */
  followed = $state<{ path: string; line: number; count: number; stay: boolean } | null>(null);

  /**
   * Run the statement on a line alone, with what it needs, as ⌘↵ does (#176, R9), and move the
   * cursor on to the next statement, so that the keys pressed again and again run a script one
   * statement at a time (release 0.3.2, step 5; open decision #257). With `stay` the cursor
   * is left where it is (**Run the statement and stay**). While something runs nothing is
   * run and the cursor does not move: no statement is passed over unrun.
   */
  async runStatement(line: number, stay = editing.stay): Promise<void> {
    if (this.running || this.#stepping) return;
    this.#stepping = true;
    try {
      const path = this.scriptPath;
      if (!stay) {
        // Where the next statement begins is the engine's reading of the script as it
        // stands: pressed a moment after a key was typed, the keys wait for that reading,
        // so that the cursor is not put inside a statement of several lines.
        const text = this.buffers[path]?.text;
        if (text !== undefined && (this.now?.path !== path || this.now.text !== text)) {
          await this.#readStatements(path, text);
        }
        this.advance = { path, from: line, count: (this.advance?.count ?? 0) + 1 };
        // After the last statement the editor adds a line under it for the cursor (#257, as
        // amended): it is given the moment to, so that the run is of the script with that
        // line, and the script is not at once "edited since" its run.
        await tick();
      }
      await this.runPart("statement", line);
      this.followed = { path, line, count: (this.followed?.count ?? 0) + 1, stay };
    } finally {
      this.#stepping = false;
    }
  }

  /** Whether a statement run alone is being begun or is going: the keys do nothing more. */
  #stepping = false;

  /**
   * The lines of the statements that the statement beginning on `line` reads, which run
   * before it when it is run alone (the run key's words, #255); `null` where the engine cannot
   * say, as for a script it refuses. Nothing is run.
   */
  async readBefore(path: string, line: number): Promise<number[] | null> {
    try {
      const text = this.buffers[path]?.text ?? "";
      const graph = await this.session.dependencies(path, text);
      const own = graph.find((one) => one.line === line);
      if (own === undefined) return null;
      return own.runs.filter((one) => one !== line).sort((a, b) => a - b);
    } catch {
      return null;
    }
  }

  /**
   * Run less than the script (the margin editor's design, 7.8), by the line of the statement
   * the cursor is on: `statement` runs it with every statement it needs (⌘↵; #176, R9), `to`
   * the statements before it (Run to here; #76), `from` it and every statement after it, with
   * what they need (Run from here; #181). The engine keeps nothing between two runs in a
   * browser at 0.8.0, so what is needed runs again from the top, the other statements blanked;
   * the other results on the page stay, marked where they are no longer the script's. The
   * whole script is checked first, as Zeff checks before it runs.
   */
  async runPart(
    kind: "statement" | "to" | "from" | "section",
    line: number,
    last = line,
  ): Promise<void> {
    // As for a whole run: one asked for while the run before keeps what it left follows it.
    if (this.running && this.#finishing) await this.#busy.catch(() => undefined);
    if (this.running) return;
    this.running = true;
    this.#makeReady();
    const work = this.#runPart(this.#busy, kind, line, last);
    this.#busy = work;
    await work;
    void this.#askInView(this.scriptPath);
  }

  async #runPart(
    before: Promise<void>,
    kind: "statement" | "to" | "from" | "section",
    line: number,
    last: number,
  ): Promise<void> {
    // Where the time before the run goes is noted for the measures taken at the address (the
    // browser's own user timings, which cost nothing and are read by no one else): waiting
    // for the engine to end what it was doing, for the browser's storage to take what waits
    // to be written, the engine's check, and what the statement needs.
    const noted = (what: string, from: number) =>
      performance.measure(`zemp one statement: ${what}`, { start: from, end: performance.now() });
    const asked = performance.now();
    await before;
    noted("waited", asked);
    const script = this.scriptPath;
    await this.#load(script);
    const text = this.buffers[script]?.text ?? "";
    this.running = true;
    try {
      // What waits to be written to the browser's storage is written first.
      const saving = performance.now();
      await this.#saving;
      noted("stored", saving);
      const checking = performance.now();
      const checked = await this.session.check(script, text);
      noted("checked", checking);
      if (checked.exitCode !== 0) {
        // Refused: nothing runs, and the findings stand under their lines, as Check shows them.
        this.#showChecked(script, text, checked);
        this.checked = { script, text, summary: checked.summary };
        this.status = "done";
        return;
      }
      const needing = performance.now();
      const graph = await this.session.dependencies(script, text);
      noted("needs", needing);
      const target = graph
        .filter((one) => one.line <= line)
        .reduce<number | null>((at, one) => Math.max(at ?? 0, one.line), null);
      const wanted =
        kind === "section"
          ? // The statements of a section, from its heading to its last line (#178).
            graph.filter((one) => one.line >= line && one.line <= last)
          : kind === "statement"
            ? graph.filter((one) => one.line === target)
            : kind === "to"
              ? graph.filter((one) => target !== null && one.line < target)
              : graph.filter((one) => one.line >= (target ?? graph[0]?.line ?? 1));
      const lines = wanted
        .flatMap((one) => one.runs)
        .filter((one, at, all) => all.indexOf(one) === at)
        .sort((a, b) => a - b);
      if (lines.length === 0) {
        this.status = "nothing to run there";
        return;
      }
      const previous = this.lastRun;
      const unfolded = this.views.script.unfolded[script];
      const paged = this.pageRun(script);
      if (paged !== null && unfolded !== undefined) {
        const now = followed(paged.text, text, unfolded);
        if (now.join() !== unfolded.join()) this.setUnfolded(script, now);
      }
      const fresh = begin(script, text, performance.now(), clockOf(Date.now()));
      this.#runs += 1;
      fresh.number = this.#runs;
      fresh.width = this.printWidth;
      fresh.partial = lines;
      this.status = "running";
      const outcome = await this.session.run(
        script,
        text,
        (event) => hear(fresh, event, performance.now()),
        this.printWidth,
        lines,
        this.#stoppedBefore,
      );
      if (outcome === NOT_BEGUN) {
        // Stopped before it began: nothing ran, and the page is as it was.
        this.#runs -= 1;
        this.status = "stopped";
        return;
      }
      this.#finishing = true;
      end(fresh, outcome, performance.now());
      // The statements asked for, into the history (#302); those they needed are not.
      this.#remember(
        ranIn(
          fresh,
          wanted.map((one) => one.line),
        ),
      );
      this.refusal = null;
      this.lastRun =
        previous !== null && previous.script === script ? merged(previous, fresh) : fresh;
      // The script's latest run is the page where the page was this script's. Where another
      // script ran in between, the statements run now join the run kept of this script, so
      // that a statement run alone replaces its own plot in its script's group of the Plots
      // place and takes none of the others away (open decision #298, point 1).
      const earlier = this.runsBy[script];
      this.#latest(
        script,
        previous !== null && previous.script === script
          ? this.lastRun
          : earlier === undefined || earlier.state === "running"
            ? this.lastRun
            : merged(earlier, fresh),
      );
      this.frames = outcome.frames;
      // The frames of the statements run are kept as the script's; a run of the whole text
      // makes them again, with those of the statements not run.
      this.framesBy[script] = { frames: outcome.frames, text, run: this.lastRun };
      await this.#keepWritten(outcome, script, text);
      // A run of part of the script unfolds the outputs of the statements asked for, and
      // leaves the others as they were (the owner's answer of 22 November 2026): not those
      // of the statements run only because the ones asked for read them.
      const asked = wanted.map((one) => one.line);
      this.setUnfolded(script, [
        ...(this.views.script.unfolded[script] ?? []),
        ...openable(this.lastRun).filter((line) => asked.includes(line)),
      ]);
      this.#bringRun(this.runsBy[script] ?? this.lastRun);
      this.status = this.#ended(outcome);
    } catch (error) {
      this.status = (error as Error).message;
    } finally {
      this.running = false;
      this.#readying = false;
      this.#finishing = false;
    }
  }

  /**
   * The place an output is unfolded in is `columns` characters wide. The engine never prints
   * under 40 (Language Reference, section 3.8). A change of width lays the last run's prints
   * out afresh, a quarter of a second after the last change, as a figure is redrawn.
   */
  setPrintWidth(columns: number): void {
    const width = Math.max(40, Math.floor(columns));
    if (width === this.printWidth) return;
    this.printWidth = width;
    if (this.#relaying !== null) clearTimeout(this.#relaying);
    this.#relaying = setTimeout(() => {
      this.#relaying = null;
      void this.relayout();
    }, 250);
  }

  /**
   * What each statement of the run on the page printed, made again at `width` by the engine
   * from what its last run kept, with nothing run (open decision #175, C6; from Zeff 0.9.0):
   * what `zeff run --width` prints for it, character for character. `null` where the engine
   * cannot give them all: the page holds results of more than one run of the engine's (a run
   * of some statements alone keeps the others' from the run before), or the engine's last run
   * was of another text (a console line), or its worker was started afresh.
   */
  async #reprinted(run: Run, width: number): Promise<Reprinted[] | null> {
    if (!oneRun(run)) return null;
    try {
      const again = await this.engine.printedAt(run.script, run.text, width);
      if (again === null) return null;
      // Every statement the page shows a print of must be among them.
      const given = again.map((one) => one.line);
      return run.statements.every((one) => given.includes(one.line)) ? again : null;
    } catch {
      return null;
    }
  }

  /**
   * Print the last run's results again at the width of their place. The engine makes each
   * statement's print again from what the run kept, and nothing is run (`#reprinted`); where
   * it cannot, the same text is run again, which by the determinism of the engine gives the
   * same results, laid out at the new width, as before Zeff 0.9.0. The run keeps its number,
   * its time and what it said; only what it printed changes.
   */
  async relayout(): Promise<void> {
    const run = this.lastRun;
    if (run === null || run.checkOnly || run.state === "running" || this.running) return;
    if (run.width === this.printWidth) return;
    const width = this.printWidth;
    const before = this.#busy;
    const work = (async () => {
      await before;
      if (this.lastRun !== run || this.running) return;
      try {
        const again = await this.#reprinted(run, width);
        if (this.lastRun !== run) return;
        if (again !== null) {
          for (const { line, stdout } of again) {
            const statement = run.statements.find((one) => one.line === line);
            if (statement !== undefined) statement.printed = stdout;
            const info = run.info.find((one) => one.line === line);
            if (info !== undefined) info.stdout = stdout;
          }
          run.width = width;
          return;
        }
        await this.#saving;
        const outcome = await this.session.run(run.script, run.text, undefined, width);
        if (this.lastRun !== run) return;
        for (const statement of run.statements) {
          const info = outcome.statements.find((one) => one.line === statement.line);
          if (info !== undefined) statement.printed = info.stdout;
        }
        run.info = outcome.statements;
        run.width = width;
      } catch (error) {
        this.status = (error as Error).message;
      }
    })();
    this.#busy = work;
    await work;
  }

  /**
   * Copy what the statement on `line` printed, as `zeff run` prints it: at the engine's own
   * width, 118, whatever the width of the window (the design, 7.4). Where the run was printed
   * at another width, the engine makes the print again at 118 from what the run kept; where
   * it cannot (`#reprinted`), the text that ran is run again at 118 for it.
   */
  async copyText(line: number): Promise<void> {
    const run = this.pageRun(this.activePath ?? this.scriptPath) ?? this.lastRun;
    if (run === null) return;
    let text = run.info.find((one) => one.line === line)?.stdout ?? "";
    // What an earlier visit left is copied as its run printed it: the engine has nothing of
    // that run to print again, and nothing is run for a copy of it.
    if (run.earlier === undefined && run.width !== 0 && run.width !== 118) {
      const before = this.#busy;
      const work = (async () => {
        await before;
        const again = await this.#reprinted(run, 118);
        if (again !== null) {
          text = again.find((one) => one.line === line)?.stdout ?? "";
          return;
        }
        const outcome = await this.session.run(run.script, run.text, undefined, 0);
        text = outcome.statements.find((one) => one.line === line)?.stdout ?? "";
      })();
      this.#busy = work;
      await work;
    }
    try {
      await navigator.clipboard.writeText(text);
      const lines = text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
      this.copied = `copied line ${line} as text: ${lines} line${lines === 1 ? "" : "s"}`;
    } catch {
      this.copied = "the browser did not let the text be copied";
    }
  }

  /**
   * The help page of a name as the engine's record of it (a function's, a dataset's, a
   * code's), or the engine's sentence where it has none. With `script`, a function that
   * script defines itself is found first.
   */
  async helpPage(name: string, script?: { path: string; text: string }): Promise<HelpFound> {
    if (this.language !== null) return this.language.help(name, script);
    return this.engine.help(name, script);
  }

  /**
   * Open the Help place on the page of a name (F1 in the script, a related function, the
   * field): a function's or a dataset's page, as `zeff help` looks for a function first; a
   * package's page where the name is a package's and no function's; otherwise what the engine
   * says of the name.
   */
  async showHelp(name: string, came?: CameFrom): Promise<void> {
    const index = await this.indexHelp();
    const unknown = index !== null && homesOf(index, name).length === 0;
    const packaged = unknown && index.packages.some((one) => one.name === name);
    // A word of the language that no function has (`for`, `NA`, `while`): its page of the
    // language, set as the others are, where the engine would print it plain (release 0.4).
    const word = unknown
      ? this.helpLanguage?.pages.find((one) => one.words.includes(name))
      : undefined;
    await this.#openStop(
      packaged
        ? { kind: "package", name }
        : word !== undefined
          ? { kind: "language", name: word.name }
          : { kind: "name", name },
      came,
    );
  }

  /**
   * Return in the search field of Help, with no match marked (release 0.2.4, step 13): the
   * page of what was typed where that is a name the engine or the project has, a function, a
   * package, a dataset or a function of the project's own; otherwise the first match the
   * field offers, so that a name known from R or Stata (`lm`) opens the function it found
   * (`reg`); and where the field offers nothing, what the engine says of the name. A method
   * or a page of the language that the field offers first is opened (release 0.4, step 4).
   */
  async showHelpTyped(name: string, first: Stop | null): Promise<void> {
    const index = await this.indexHelp();
    const known =
      index !== null &&
      (homesOf(index, name).length > 0 || index.packages.some((one) => one.name === name));
    if (known || first === null) return this.showHelp(name);
    // A method or a page of the language the search put first: that page (release 0.4).
    if (first.kind === "method" || first.kind === "language") return this.#openStop(first);
    // A function of the project's own is in no index: the engine is asked for its page.
    const found = await this.helpPage(name).catch(() => null);
    if (found !== null && found.record !== null) return this.showHelp(name);
    await this.#openStop(first);
  }

  /**
   * F1 on a name in a script. Where the name has two functions (#215) the page opened is that
   * of the one the call at the cursor would run: the engine's hover there is that function's
   * page, and the record it is the page of says which. Where the hover is of neither, and
   * for every other name, as `showHelp`.
   */
  async showHelpAt(path: string, name: string, line: number, character: number): Promise<void> {
    // The page keeps the line it was opened from, with the way back to it (release 0.5,
    // step 12; open decision #387, point 4).
    const text = (this.buffers[path]?.text ?? "").split("\n")[line]?.trim() ?? "";
    const came: CameFrom = { path, line: line + 1, text };
    const forms = formsOf(await this.indexHelp(), name);
    if (forms.length > 1) {
      // Asked of the script as it stands now, so that a name just typed is known.
      const found = await this.hoveredPage(path, line, character).catch(() => null);
      const one = found?.kind === "function" ? formOf(found.page, forms) : null;
      if (one !== null) {
        await this.#openStop({ kind: "name", name, form: one.form }, came);
        return;
      }
    }
    await this.showHelp(name, came);
  }

  /** Open the Help place on a page of its own: a step of the trail, a row of a list. */
  async showHelpStop(stop: Stop): Promise<void> {
    await this.#openStop(stop);
  }

  /**
   * What the engine has on a page of Help, for the preview beside a search's results (release
   * 0.5, step 14; open decision #387, point 2): `null` for a page the index says all of. It
   * fetches nothing: while the engine is without its help file a function's page is short, and
   * the index, which is read again when the file has come, has the preview asked for again.
   */
  async helpPreview(stop: Stop): Promise<Detail | null> {
    if (stop.kind === "name") {
      const name = askedOf(this.helpIndex, stop.name, stop.form);
      return { kind: "record", record: (await this.helpPage(name)).record };
    }
    if (stop.kind === "code") {
      return { kind: "record", record: (await this.helpPage(stop.code)).record };
    }
    if (stop.kind === "method" && stop.name !== null) {
      return { kind: "method", page: await this.#pagesEngine().methodPage(stop.name) };
    }
    if (stop.kind === "language" && stop.name !== null) {
      return { kind: "language", page: await this.#pagesEngine().languagePage(stop.name) };
    }
    return null;
  }

  /** The engine's help file, fetched where it is without it: whether it has it now. */
  async helpWhole(): Promise<boolean> {
    const from = this.#helpFrom();
    return from.without("help") ? from.bring("help").catch(() => false) : true;
  }

  /** Open the Help place on a code's explained page (a code named on a page of Help). */
  async showCode(code: string): Promise<void> {
    await this.#openStop({ kind: "code", code });
  }

  /**
   * Where the page of Help now in the history was opened from in a script (release 0.5, step
   * 12; open decision #387, point 4): the script, the line, and the line as it then stood.
   * The page keeps it, with **Back to the script**. It is the page's at its place in the
   * history, so that Back and Forward find it again, and a page opened another way has none.
   * A code's page also keeps what was said of that line (`said`), which it gives first; where
   * a run said it, for as long as that run is the last (`run`), since the next may not.
   * (Until this step a code's page alone kept its line: release 0.3.1, step 6b; #245.)
   */
  helpCame = $state<(CameFrom & { at: number; stop: Stop }) | null>(null);

  /** Where the page shown was opened from, while that still holds; none otherwise. */
  get cameNow(): CameFrom | null {
    const came = this.helpCame;
    const shown = here(this.helpHistory);
    if (came === null || shown === null) return null;
    if (this.helpHistory.at !== came.at || !sameStop(shown, came.stop)) return null;
    if (came.run !== undefined && (this.lastRun?.startedAt ?? NO_RUN) !== came.run) return null;
    return came;
  }

  /** What stands on a line of a script with a code, as the line's errors and warnings have it. */
  #saidAt(path: string, code: string, line: number): LineError | null {
    const run = this.ranOf(path);
    const now = this.buffers[path]?.text ?? "";
    const of = (all: readonly LineError[]) =>
      all.find((one) => one.code === code && one.line === line) ?? null;
    return (
      (run === null ? null : of(carried(runProblems(run, path), run.text, now))) ??
      of(this.lineProblems(path))
    );
  }

  /** A line of a script as it stands, without the space around it; "" where there is none. */
  #lineOf(path: string, line: number): string {
    return (this.buffers[path]?.text ?? "").split("\n")[line - 1]?.trim() ?? "";
  }

  /**
   * The page of an error shown on a line of a script (open decision #377, rule 2), and the
   * way back to that line, which stands until a run is made.
   */
  async explainLine(path: string, code: string, line: number): Promise<void> {
    // Said by the last run on that line (release 0.4, step 13), or found there by the check.
    const run = this.ranOf(path);
    const now = this.buffers[path]?.text ?? "";
    const ran =
      run !== null &&
      carried(runProblems(run, path), run.text, now).some(
        (one) => one.code === code && one.line === line,
      );
    const said = this.#saidAt(path, code, line);
    await this.#openStop(
      { kind: "code", code },
      {
        path,
        line,
        text: this.#lineOf(path, line),
        ...(said === null ? {} : { said }),
        ...(ran ? { run: this.lastRun?.startedAt ?? NO_RUN } : {}),
      },
    );
  }

  /** Explain, under a statement or in what the run said: the code's page, and the way back. */
  async explainAt(code: string, line: number | null): Promise<void> {
    // The run of the page shown: the window's, or what an earlier visit left of the script.
    const run = this.pageRun(this.activePath ?? this.scriptPath) ?? this.lastRun;
    const path = run?.script ?? this.scriptPath;
    if (line === null || run === null) {
      await this.showCode(code);
      return;
    }
    const said =
      runProblems(run, path).find((one) => one.code === code && one.line === line) ?? null;
    // The line as the run read it: the script may have been edited since.
    const text = run.text.split("\n")[line - 1]?.trim() ?? "";
    await this.#openStop(
      { kind: "code", code },
      {
        path,
        line,
        text,
        ...(said === null ? {} : { said }),
        // The way back stands until a run is made: an earlier visit's output is no run of
        // the window's, so it is the window's last run, or none, that it stands by.
        run: run.earlier === undefined ? run.startedAt : (this.lastRun?.startedAt ?? NO_RUN),
      },
    );
  }

  /**
   * What the column of Help beside the script shows (release 0.5, step 13; open decision
   * #387, point 3; `help/beside.ts`); `null` until the cursor has been on something it has a
   * word for. It is what was shown last: the cursor on a blank line, or on a name with no
   * page outside every call, leaves it as it is.
   */
  beside = $state<Beside | null>(null);
  #besideAsked = 0;

  /**
   * What the column shows for a place of a script (a line and a column, both from 0), or
   * `null` where it has nothing for that place: an error or a warning on the line first;
   * otherwise the function the cursor is on, a word of the language or a dataset; otherwise
   * the function whose call the cursor is in. A function's page is the one the call there
   * would run, as the language server's hover says it (#215).
   */
  async besideAt(path: string, line: number, character: number): Promise<Beside | null> {
    const text = this.buffers[path]?.text;
    if (text === undefined || !path.endsWith(".zeff")) return null;
    const lines = text.split("\n");
    const written = lines[line];
    if (written === undefined) return null;
    const from = { path, line: line + 1, character };
    const error = messageOn(this.lineProblems(path), line + 1);
    if (error !== null) {
      const found = error.code === null ? null : await this.helpPage(error.code).catch(() => null);
      const page = found?.record?.kind === "code" ? found.record.page : null;
      return { kind: "message", from, error, code: written.trim(), page };
    }
    const start = lines.slice(0, line).reduce((sum, one) => sum + one.length + 1, 0);
    const calls = callsOf(text);
    /** The function a place is on, as the column shows it, with the call it names. */
    const functionOn = async (
      at: { line: number; character: number },
      call: Call | null,
    ): Promise<Beside | null> => {
      const found = await this.hoveredPage(path, at.line, at.character).catch(() => null);
      const here = { path, line: at.line + 1, character: at.character };
      if (found === null) return null;
      return found.kind === "function"
        ? ofFunction(found.page, call, here)
        : ofOwn(found.page, call, here);
    };
    // The call the place is in, the innermost one, where it is in one.
    const at = start + character;
    const around = calls
      .filter((one) => at > one.open && at < one.end + (one.whole ? 0 : 1))
      .reduce<Call | null>(
        (inner, one) => (inner === null || one.open > inner.open ? one : inner),
        null,
      );
    const name = functionAt(written, character) ?? wordAt(written, character);
    if (name !== null) {
      const begins = Math.max(0, written.lastIndexOf(name, character));
      const call = calls.find((one) => at >= one.from && at <= one.to) ?? null;
      const shown = await functionOn({ line, character: begins }, call);
      if (shown !== null) return shown;
      const here = { ...from, character: begins };
      // A word of the language that no function has.
      const index = this.helpIndex ?? (await this.indexHelp().catch(() => null));
      const word = this.helpLanguage?.pages.find((one) => one.words.includes(name));
      const isFunction = index !== null && homesOf(index, name).length > 0;
      if (word !== undefined && !isFunction) {
        return {
          kind: "word",
          from: here,
          name: word.name,
          does: word.summary,
          stop: { kind: "language", name: word.name },
        };
      }
      // A dataset that comes with the engine, named where `dataset` is given its name.
      const dataset = index?.datasets.find((one) => one.name === name);
      if (dataset !== undefined && around?.name === "dataset" && around.plain[0] === name) {
        return {
          kind: "word",
          from: here,
          name: `\`${dataset.name}\``,
          does: dataset.summary,
          stop: { kind: "name", name: dataset.name },
        };
      }
    }
    // Inside a call, on nothing that has a page of its own: the function called.
    if (around === null) return null;
    const head = text.slice(0, around.from).split("\n");
    return functionOn({ line: head.length - 1, character: (head.at(-1) ?? "").length }, around);
  }

  /**
   * The column follows the cursor: what it shows is set for a place of a script, and left as
   * it is where there is nothing to show for that place. An answer that a later asking has
   * overtaken is dropped. What it showed of another script goes when the script changes.
   */
  async followBeside(path: string, line: number, character: number): Promise<void> {
    const asked = ++this.#besideAsked;
    if (this.beside !== null && this.beside.from.path !== path) this.beside = null;
    const shown = await this.besideAt(path, line, character).catch(() => null);
    if (asked !== this.#besideAsked || shown === null) return;
    this.beside = shown;
    // A function's page without the rest of it, the engine being without its help file
    // (release 0.5, step 4): what there is of it is shown at once, the file is asked for,
    // and the place is read again when it has come, for the page's example.
    const from = this.#helpFrom();
    if (shown.kind !== "function" || !from.without("help")) return;
    const came = await from.bring("help").catch(() => false);
    if (!came || asked !== this.#besideAsked) return;
    const whole = await this.besideAt(path, line, character).catch(() => null);
    if (asked === this.#besideAsked && whole !== null) this.beside = whole;
  }

  /**
   * Open the whole page of what the column shows, in the Help place, with the way back to
   * the line: **Open the page** in the column's head.
   */
  async openBeside(shown: Beside): Promise<void> {
    const { path, line, character } = shown.from;
    if (shown.kind === "message") {
      if (shown.error.code !== null) await this.explainLine(path, shown.error.code, line);
      return;
    }
    if (shown.kind === "word") {
      const text = (this.buffers[path]?.text ?? "").split("\n")[line - 1]?.trim() ?? "";
      await this.#openStop(shown.stop, { path, line, text });
      return;
    }
    await this.showHelpAt(path, shown.name, line - 1, character);
  }

  /**
   * ⇧F1 in a script (release 0.5, step 13): the whole page of what the column shows for the
   * cursor's place, the message of the line first; where it has nothing for the place, the
   * page of the name there, as F1 opened it until this step; on no name, what the column
   * showed last.
   */
  async openHelpAt(path: string, name: string, line: number, character: number): Promise<void> {
    const shown = await this.besideAt(path, line, character).catch(() => null);
    if (shown !== null) return this.openBeside(shown);
    if (name !== "") return this.showHelpAt(path, name, line, character);
    if (this.beside !== null && this.beside.from.path === path) return this.openBeside(this.beside);
  }

  /** Back from a page of Help to the line of the script it was opened from. */
  async backToScript(): Promise<void> {
    const to = this.cameNow;
    if (to === null) return;
    await this.goTo(to.path, to.line);
  }

  /** Open the Help place on Home, where it starts. */
  async showHelpHome(): Promise<void> {
    await this.#openStop(HELP_HOME);
  }

  /**
   * Asked for from ⌘K (**Help: search**): the cursor is to go to the search field of Help,
   * which takes it once it is on the screen and sets this down again.
   */
  helpSearchAsked = $state(false);

  /**
   * Show the Help place with the cursor in its search field, as `/` puts it there. The field
   * stands in the place's row, and on the front of Help under its title (release 0.5, step
   * 12; open decision #387): it is always on the screen, so nothing is opened for it.
   */
  searchHelp(): void {
    this.openHelp();
    this.helpSearchAsked = true;
  }

  /** Back to the page of Help opened before the one shown; nothing where this is the first. */
  async helpBack(): Promise<void> {
    const to = before(this.helpHistory);
    if (to === null) return;
    this.helpHistory = back(this.helpHistory);
    await this.#showStop(to);
  }

  /** Forward to the page of Help one went back from; nothing where this is the last. */
  async helpForward(): Promise<void> {
    const to = after(this.helpHistory);
    if (to === null) return;
    this.helpHistory = forward(this.helpHistory);
    await this.#showStop(to);
  }

  /**
   * A page opened: it goes into the history, is read from the engine, and Help is shown.
   * Opened from a line of a script (`came`), it keeps that line. Opened any other way at or
   * before the place of the page that kept one, it takes that page's place, and the line is
   * forgotten.
   */
  async #openStop(stop: Stop, came?: CameFrom): Promise<void> {
    this.helpHistory = opened(this.helpHistory, stop);
    const at = this.helpHistory.at;
    if (came !== undefined) this.helpCame = { ...came, at, stop };
    else if (this.helpCame !== null && at <= this.helpCame.at) {
      // Another page now stands where the page from the script stood. The same page asked
      // for again while it is shown is the same visit, and keeps its line.
      if (at < this.helpCame.at || !sameStop(stop, this.helpCame.stop)) this.helpCame = null;
    }
    await this.#showStop(stop);
    this.openHelp();
  }

  /**
   * The pages of Help read lately, the newest first (release 0.5, step 12; open decision
   * #387, point 5; `help/lately.ts`): the front of Help lists them. Kept with the project.
   */
  get helpLately(): Stop[] {
    return latelyOf(this.views.help.lately);
  }

  /** A page was read: it is the first of those read lately. */
  #read(stop: Stop): void {
    const now = keptLately(readNow(this.helpLately, stop));
    if (now.join("\n") === this.views.help.lately.join("\n")) return;
    this.views.help = { lately: now };
    this.#keep();
  }

  /**
   * Put a page of the history on the screen: Home; the engine's page read afresh (a page of
   * the project's own function follows its script); or a list set from the index and the
   * codes, which are asked for first, so that a page and its trail come together. Where
   * another page was asked for while this one was read, the later one stands.
   */
  async #showStop(stop: Stop): Promise<void> {
    const asked = ++this.#helpAsked;
    const index = await this.indexHelp();
    let shown: {
      title: string;
      page: string;
      stop: Stop;
      found?: HelpFound;
      parts?: PageOfParts;
      coming?: ComingShown;
    } = {
      title: called(stop),
      page: "",
      stop,
    };
    // Whether the page is a function's without the rest of it, and the fetching of the rest.
    let short = false;
    let bringing: Promise<boolean> | null = null;
    if (stop.kind === "home") {
      shown = { title: "", page: "", stop };
    } else if (stop.kind === "name") {
      // One function of a name that has two is asked for by what it is called on, as
      // `zeff help summary of a frame` is (Zeff 0.10.0); the bare name, by the name.
      const name = askedOf(index, stop.name, stop.form);
      let found = await this.helpPage(name);
      const from = this.#helpFrom();
      if (withoutRest(found.record)) {
        // The engine is without its help file (release 0.5, step 4): it is asked for now,
        // and waited for a moment, so that a page opened as the app starts is shown whole
        // and not first without the rest of it.
        if (from.without("help")) {
          bringing = from.bring("help");
          await Promise.race([
            bringing.catch(() => false),
            new Promise((done) => setTimeout(done, HELP_GRACE)),
          ]);
        }
        if (!from.without("help")) found = await this.helpPage(name);
      }
      shown = { title: stop.name, page: "", stop, found };
      short = withoutRest(found.record) && from.without("help");
    } else if (stop.kind === "code") {
      // A code's page is asked for as any name is: the engine gives it in its parts.
      const found = await this.helpPage(stop.code).catch((error: Error): HelpFound => ({
        record: null,
        message: error.message,
      }));
      shown = { title: stop.code, page: "", stop, found };
    } else if ((stop.kind === "method" || stop.kind === "language") && stop.name !== null) {
      // A method's page or a page of the language: its parts as the engine gives them, set
      // in the page (`help/methods.ts`); where the engine has no such page, what it says.
      const name = stop.name;
      const parts: PageOfParts | string = await (
        stop.kind === "method"
          ? this.#pagesEngine()
              .methodPage(name)
              .then((page): PageOfParts => ({ kind: "method", page }))
          : this.#pagesEngine()
              .languagePage(name)
              .then((page): PageOfParts => ({ kind: "language", page }))
      ).catch((error: Error) => error.message);
      shown =
        typeof parts === "string"
          ? { title: called(stop), page: parts, stop }
          : { title: called(stop), page: "", stop, parts };
    } else if (stop.kind === "using" && stop.page !== null) {
      // A page of the app's own: its text, a file of the app fetched when the page is opened.
      const page = await usingText(stop.page).catch(() => null);
      shown = { title: called(stop), page: page ?? "", stop };
    } else if (stop.kind === "coming") {
      // The page made by the build from the engine's pages (release 0.4, step 24): a file of
      // the app of its own, fetched when the page is opened.
      const coming = await import("../help/coming-from-r-or-stata").then(
        (made): ComingShown => ({ page: made.default, fetched: true }),
        (): ComingShown => {
          // The file may be one the host no longer has: a newer release is looked for (step 24a).
          void lookForNewer();
          return { page: null, fetched: false };
        },
      );
      shown = { title: called(stop), page: "", stop, coming };
    }
    if (asked === this.#helpAsked) {
      this.help = shown;
      // A page the engine or the app has is one read lately; a name it has no page of is not.
      const none =
        (shown.found !== undefined && shown.found.record === null) ||
        ((stop.kind === "method" || stop.kind === "language") && shown.parts === undefined) ||
        (stop.kind === "using" && shown.page === "");
      if (!none) this.#read(stop);
      // A page without the rest of it says that the rest is on its way, or why it is not.
      if (short) this.#restOf(bringing ?? this.#helpFrom().bring("help"));
      else this.helpRest = null;
    }
  }

  /** What gives Help its pages: the language worker where there is one. */
  #helpFrom(): Pick<Engine, "without" | "bring"> {
    return this.language ?? this.engine;
  }

  /**
   * The page shown is without the rest of it, and the help file is being fetched: the page
   * says that it is on its way, and opens whole when it has come (`#helpCame`); where it does
   * not come, the page says why.
   */
  #restOf(bringing: Promise<boolean>): void {
    this.helpRest = { state: "coming" };
    const failed = (why: unknown) => {
      if (this.helpRest !== null) {
        this.helpRest = { state: "failed", words: notFetched("The rest of this page", why) };
      }
    };
    bringing.then((came) => {
      if (!came) failed(undefined);
    }, failed);
  }

  /** **Try again**, under a page whose rest did not come. */
  bringHelp(): void {
    this.#restOf(this.#helpFrom().bring("help"));
  }

  /**
   * The engine has its help file: the index is asked for again, since it names more of R and
   * Stata with the pages than without; and a page shown without the rest of it is read again.
   */
  async #helpCame(): Promise<void> {
    this.#indexed = once(() =>
      this.language !== null ? this.language.helpIndex() : this.engine.helpIndex(),
    );
    await this.indexHelp();
    // The page the history stands on, not the one drawn: a reader who has gone on to another
    // page meanwhile is not brought back to the one that was short.
    const stop = here(this.helpHistory);
    if (this.helpRest !== null && stop !== null) await this.#showStop(stop);
  }

  /** Show the Help place, on the page it last showed; on Home where none was opened yet. */
  /**
   * Settings (release 0.4, step 15; open decision #300): its place, at a row where one is
   * named (a setting found by its name in ⌘K), which is brought into view and given the
   * keyboard.
   */
  settingsAt = $state<{ row: string | null; count: number }>({ row: null, count: 0 });
  openSettings(row: string | null = null): void {
    Object.assign(this.views, withTab(this.views, SETTINGS));
    this.#keep();
    this.settingsAt = { row, count: this.settingsAt.count + 1 };
  }

  openHelp(): void {
    Object.assign(this.views, withTab(this.views, HELP));
    this.#keep();
    this.readyHelp();
  }

  /**
   * The Help place is on the screen, by its button or as the place a project was left in:
   * it stands on Home where no page was opened yet, and its index is asked for.
   */
  readyHelp(): void {
    if (here(this.helpHistory) === null) {
      this.helpHistory = opened(this.helpHistory, HELP_HOME);
      this.help = { title: "", page: "", stop: HELP_HOME };
    }
    void this.indexHelp();
  }

  /**
   * The index of the help and the codes by family, asked of the worker the first time they
   * are wanted and kept; the index is null where the worker cannot give it, and then the
   * Help place works on without it.
   */
  async indexHelp(): Promise<HelpIndex | null> {
    try {
      const [index, codes, methods, language] = await Promise.all([
        this.#indexed(),
        this.#coded(),
        this.#methods(),
        this.#language(),
      ]);
      this.helpIndex = index;
      this.helpCodes = codes;
      this.helpMethods = methods;
      this.helpLanguage = language;
    } catch {
      // The worker is not there: the next call asks again.
    }
    return this.helpIndex;
  }
  /** What gives the methods and the language: the language worker where there is one. */
  #pagesEngine(): Pick<Engine, "methodsIndex" | "methodPage" | "languageIndex" | "languagePage"> {
    return this.language ?? this.engine;
  }
  readonly #methods = once(() => this.#pagesEngine().methodsIndex());
  readonly #language = once(() => this.#pagesEngine().languageIndex());
  #indexed = once(() =>
    this.language !== null ? this.language.helpIndex() : this.engine.helpIndex(),
  );
  readonly #coded = once(() =>
    this.language !== null ? this.language.codes() : this.engine.codes(),
  );

  /**
   * What a check found, shown as a run the check refused: under the lines it names, the
   * results on the page kept; or, where there are none, as the page itself.
   */
  #showChecked(script: string, text: string, checked: Checked): void {
    // Its errors are shown on their lines (open decision #377): nothing opens by itself.
    this.#lineNoWait(script);
    this.#lineFound(script, text, checked.findings);
    // The findings, as a run that the check refused: under the lines they name.
    const run = begin(script, text, performance.now(), clockOf(Date.now()));
    run.checkOnly = true;
    hear(run, { type: "ranges", statements: checked.ranges }, performance.now());
    hear(run, { type: "output", stdout: "", stderr: checked.found }, performance.now());
    end(
      run,
      {
        exitCode: checked.exitCode,
        stdout: "",
        stderr: checked.found,
        statements: [],
        frames: [],
        written: [],
        stopped: false,
      },
      performance.now(),
    );
    if (refused(run)) {
      const earlier = this.lastRun;
      if (earlier === null || earlier.script !== script) {
        this.lastRun = run;
        this.refusal = null;
      } else {
        this.refusal = run;
      }
    } else if (this.refusal?.script === script) {
      this.refusal = null;
    }
  }

  /** The statements of the last run that ended in a plot, once the run is over. */
  get plots(): PlotStatement[] {
    const run = this.lastRun;
    return run === null || run.state === "running" ? [] : plotsOf(run);
  }

  /**
   * A run is its script's latest: it takes the place of the run kept of that script, and the
   * figures drawn for that run are let go, since they are not this run's. The figures of
   * every other script are left as they are (open decision #298, point 1: "Run on a script
   * replaces that script's group alone").
   */
  #latest(script: string, run: Run): void {
    this.#forgetFigures(script);
    this.runsBy[script] = run;
    // A run of this visit takes the place of what an earlier visit left of the script.
    this.#dropRestored(script);
    // When it ran, from its start, as its line at the foot has it: **Open script ▾** says it.
    this.views.script.ran = {
      ...this.views.script.ran,
      [script]: Date.now() - Math.round(run.ms ?? 0),
    };
    this.#keep();
  }

  /** Let go the figures drawn for a script's run, and what the engine said of its plots. */
  #forgetFigures(script: string): void {
    const others = <T>(kept: Record<string, T>) =>
      Object.fromEntries(Object.entries(kept).filter(([key]) => !ofScript(key, script)));
    this.figures = others(this.figures);
    this.scenes = others(this.scenes);
    this.plotThemes = others(this.plotThemes);
    // A new run draws the plot as its script makes it (#350, point 6).
    this.plotViews = others(this.plotViews);
    for (const key of [...this.#wanted.keys()]) {
      if (ofScript(key, script)) this.#wanted.delete(key);
    }
  }

  /**
   * After a run that drew a plot, the Plots place is on that run's plots: where the plot
   * shown is another script's, the first plot of this run is shown in its place; and where
   * the menu holds another script alone, it turns to this one. A run that drew no plot
   * changes nothing of what the place shows.
   */
  #bringRun(run: Run): void {
    if (run.state === "running") return;
    const plots = plotsOf(run);
    if (plots.length === 0) return;
    const chosen = this.views.plots.script;
    if (chosen !== null && chosen !== run.script) this.views.plots.script = run.script;
    const shown = this.shownPlot;
    if (shown === null || shown.script !== run.script) {
      const first = this.strip.find((plot) => plot.script === run.script);
      if (first !== undefined) this.views.plots.shown = first.id;
    }
    this.#keep();
  }

  /** The engine's word on the theme of a plot it has laid out, where it has. */
  themeOf(plot: PlotStatement): ThemeShown | undefined {
    return this.plotThemes[themeKey(plot.script, plot.line)];
  }

  /**
   * A figure is wanted: a plot, by its script and the line its statement begins on, at the
   * size of a place on the screen or at a named page. It is drawn a moment after the last
   * thing asked for, so that a pane being resized is drawn once, when the resizing has
   * stopped. Gives the name it is kept under. `atOnce` draws it without that wait: a view
   * the reader has just asked for, at a size that has not changed.
   */
  want(script: string, asked: Wanted, atOnce = false): string {
    const sized: Wanted =
      asked.page === undefined
        ? { line: asked.line, width: Math.round(asked.width), height: Math.round(asked.height) }
        : { line: asked.line, page: asked.page };
    const formed: Wanted = asked.form === "dark" ? { ...sized, form: "dark" } : sized;
    const wanted: Wanted = asked.view === undefined ? formed : { ...formed, view: asked.view };
    const key = figureKey(script, wanted);
    const had = this.#wanted.get(key);
    this.#wanted.set(key, { script, wanted, places: (had?.places ?? 0) + 1 });
    if (this.figures[key] === undefined) this.#drawSoon(atOnce ? 0 : 250);
    return key;
  }

  /** Draw what is wanted a moment from now, once: a moment after the last thing asked for. */
  #drawSoon(wait = 250): void {
    if (this.#drawing !== null) clearTimeout(this.#drawing);
    this.#drawing = setTimeout(() => {
      this.#drawing = null;
      void this.#draw();
    }, wait);
  }

  /**
   * A figure is wanted no longer by one of its places: it was resized or closed, or its view
   * changed. A figure under a view is let go with the last place that wanted it: a drag
   * asks for many, each as large as the plot.
   */
  unwant(key: string): void {
    const had = this.#wanted.get(key);
    if (had === undefined) return;
    if (had.places > 1) {
      this.#wanted.set(key, { ...had, places: had.places - 1 });
      return;
    }
    this.#wanted.delete(key);
    if (had.wanted.view !== undefined && had.wanted.view !== "{}") {
      this.figures = Object.fromEntries(
        Object.entries(this.figures).filter(([name]) => name !== key),
      );
    }
  }

  /** How the reader looks at a plot: as its script made it, until a drag or a key says otherwise. */
  plotView(plot: { script: string; line: number }): PlotView {
    return this.plotViews[themeKey(plot.script, plot.line)] ?? PLAIN;
  }

  /**
   * The statement that makes a plot, as the script that ran has it: where the plot's own
   * statement is a name alone, which prints a plot bound before it, the statement that bound
   * the name. `null` where the script's run is no longer kept.
   */
  plotSource(plot: { script: string; line: number; last: number }): string | null {
    const run = this.runDrawn(plot.script);
    if (run === undefined) return null;
    return sourceOf(run.text, run.info, plot);
  }

  /**
   * The reader looks at a plot another way: within other limits, without a group, or with
   * the variables of a graph moved.
   */
  setPlotView(plot: { script: string; line: number }, view: PlotView): void {
    const key = themeKey(plot.script, plot.line);
    const others = Object.entries(this.plotViews).filter(([name]) => name !== key);
    this.plotViews = Object.fromEntries(isPlain(view) ? others : [...others, [key, view]]);
  }

  /**
   * The scene of a plot is wanted: by its script, the line its statement begins on and the
   * view it is seen under. The engine gives the scene of the plot it keeps of that script's
   * latest run, with nothing run; it is asked once the engine is free. Gives the name the
   * scene is kept under in `scenes`.
   */
  wantScene(script: string, line: number, view = "{}"): string {
    const key = sceneKey(script, line, view);
    if (this.scenes[key] === undefined) {
      this.scenes = { ...this.scenes, [key]: null };
      const before = this.#busy;
      const work = (async () => {
        await before;
        const run = this.runDrawn(script);
        let found: SceneOf | null = null;
        if (run !== undefined && run.state !== "running" && !this.running) {
          try {
            found = await this.engine.plotScene(run.script, run.text, line, view);
            if (!found.ran) {
              await this.#runForPlots(run);
              if (this.runDrawn(script) !== run) return;
              found = await this.engine.plotScene(run.script, run.text, line, view);
            }
          } catch {
            // The engine is not there to ask: the figure answers no pointer.
          }
        }
        // Where the engine could not be asked, the figure answers no pointer until its next
        // drawing: the scenes of a script are let go with its figures, and asked for afresh.
        if (this.runDrawn(script) !== run || found === null) return;
        // The last few scenes are kept, this one the newest.
        const others = Object.entries(this.scenes).filter(([name]) => name !== key);
        this.scenes = Object.fromEntries([...others.slice(-(SCENES_KEPT - 1)), [key, found]]);
      })();
      this.#busy = work;
    }
    return key;
  }

  /**
   * Open the row of a frame that a point of a plot is drawn from, in Data (Zemp
   * Specification, section 7, Inspect): the frame of that name of the plot's script, with
   * the row asked for. `false` where that script's latest run left no frame of the name, as
   * a frame made inside the plot's own statement.
   */
  openRow(of: string, frame: string, row: number): boolean {
    const script = this.runDrawn(of)?.script ?? of;
    if (!(this.framesBy[script]?.frames ?? []).some((one) => one.name === frame)) return false;
    const key = frameKey(script, frame);
    Object.assign(this.views, withTab(this.views, DATA));
    this.views.data.frame = key;
    this.rowAsked = { frame: key, row };
    this.#keep();
    return true;
  }

  /**
   * Draw the figures wanted and not yet drawn. The engine lays each out from the plots it
   * keeps of its script's latest run, at the size of its place, with nothing run: the
   * engine's own layout and writer, so that the figure is the file `export` would write at
   * that size (open decision #197; release 0.3, step 7b). A plot whose script names no theme
   * is laid out in the theme `screen`, in the form the figure was asked for in, the app's
   * light or dark; a plot whose script names a theme in that theme (open decision #349, point
   * 4; release 0.4, step 5).
   *
   * The engine keeps the plots of every script's latest run (open decision #298; release 0.4,
   * step 6). Where it does not hold those of a script's run (its last run of that script was
   * of another text: a statement run alone, whose text has the other statements blanked; a
   * line of the console after the script was edited; a plot saved as a file; or the plots
   * were let go for the memory budget, or the worker started afresh), the text of that run
   * is run again once and the engine asked again. For the script whose results the page
   * shows that is a run as any other; for every other script it is a run made aside, which
   * keeps its plots and leaves the frames and the prints of the page's run as they were.
   *
   * Only a plot the engine holds none of its own for (a statement that printed one it did
   * not make) is drawn as all were until release 0.3: the interface runs the text with an
   * `export` added for it (see `plots/figures.ts`) and reads the file written, which is in
   * the plot's own theme, `journal` where the script names none.
   */
  async #draw(): Promise<void> {
    const before = this.#busy;
    const work = (async () => {
      await before;
      // The engine does one thing at a time: what is wanted is drawn when the run has ended.
      if (this.running) return;
      const scripts: string[] = [];
      for (const [key, { script }] of this.#wanted) {
        if (this.figures[key] === undefined && !scripts.includes(script)) scripts.push(script);
      }
      // The figures of the script the page shows first: they are the ones being looked at
      // in Script, and a run for them is the page's own.
      const page = this.lastRun?.script ?? null;
      scripts.sort((a, b) => Number(b === page) - Number(a === page));
      const started = performance.now();
      let drew = false;
      let byEngine = true;
      for (const script of scripts) {
        const run = this.runDrawn(script);
        if (run === undefined || run.state === "running") continue;
        const made = await this.#drawOf(script, run);
        if (made !== null) {
          drew = true;
          byEngine = byEngine && made;
        }
      }
      if (drew) {
        this.drawnBy = byEngine ? "engine" : "run";
        this.drawMs = performance.now() - started;
      }
    })();
    this.#busy = work;
    await work;
  }

  /**
   * Run the text of a script's latest run again with nothing told, where the engine no longer
   * holds the plots of it (a plot saved as a file is a run of another text): it then holds
   * them, each by its own statement. For the script whose results the page shows that is
   * the page's own run made again, and for any other script a run made aside.
   */
  async #runForPlots(run: Run): Promise<void> {
    const last = this.lastRun;
    const aside = !(last !== null && last.script === run.script && last.text === run.text);
    try {
      await this.#saving;
      await this.session.run(
        run.script,
        run.text,
        undefined,
        run.width,
        undefined,
        undefined,
        aside,
      );
    } catch {
      // What was to be asked of the engine is asked again, and said to have had no answer.
    }
  }

  /**
   * Draw the figures wanted of one script's latest run. Gives whether the engine laid all of
   * them out with nothing run, or `null` where none was drawn.
   */
  async #drawOf(script: string, run: Run): Promise<boolean | null> {
    const wanted = [...this.#wanted.entries()]
      .filter(([key, one]) => one.script === script && this.figures[key] === undefined)
      .map(([key, one]) => ({ key, wanted: one.wanted }));
    if (wanted.length === 0) return null;
    for (const one of wanted) this.figures[one.key] = { svg: null, problem: "" };
    // A run for the figures of the script the page shows the results of is the page's own
    // run made again; for any other script it is made aside.
    const last = this.lastRun;
    const aside = !(last !== null && last.script === run.script && last.text === run.text);
    // A run begun meanwhile, or the script deleted, has taken these figures off the page.
    const gone = () => this.runDrawn(script) !== run;
    const byRun: { key: string; wanted: Wanted }[] = [];
    let ranAgain = false;
    const ask = async (one: Wanted): Promise<LaidOut | null> => {
      const size = sizeIn(one);
      try {
        return await this.engine.plotSvg(
          run.script,
          run.text,
          one.line,
          size.width,
          size.height,
          one.form ?? "light",
          one.view,
        );
      } catch {
        // The engine is not there to ask.
        return null;
      }
    };
    for (const { key, wanted: one } of wanted) {
      if (!this.#wanted.has(key)) {
        // Wanted no longer: a drag has moved on to another view while this one waited.
        this.figures = Object.fromEntries(
          Object.entries(this.figures).filter(([name]) => name !== key),
        );
        continue;
      }
      let laid = await ask(one);
      if (gone()) return null;
      if ((laid === null || !laid.ran) && !ranAgain) {
        // The engine does not hold the plots of this run: its text is run again, once, with
        // nothing told, and the engine then holds its plots, each by its own statement.
        ranAgain = true;
        await this.#runForPlots(run);
        if (gone()) return null;
        laid = await ask(one);
        if (gone()) return null;
      }
      if (!this.#wanted.has(key)) {
        // Let go while the engine drew it: it is kept for no place.
        this.figures = Object.fromEntries(
          Object.entries(this.figures).filter(([name]) => name !== key),
        );
        continue;
      }
      if (laid === null || !laid.held) {
        // The engine holds no plot of this statement's own (a list of plots, say): it is
        // drawn by a run with an `export`, below, as it was until then.
        byRun.push({ key, wanted: one });
      } else {
        this.figures[key] =
          laid.svg !== null
            ? {
                svg: laid.svg,
                problem: "",
                ...(laid.frame !== undefined ? { frame: laid.frame } : {}),
                ...(laid.graph !== undefined ? { graph: laid.graph } : {}),
              }
            : { svg: null, problem: laid.message || "The engine drew no figure." };
        if (laid.theme !== undefined && laid.themed !== undefined) {
          // A figure under a view says whether the plot draws a diagram: a thumbnail, which
          // is drawn under none, leaves that as it was said.
          const about = themeKey(script, one.line);
          const diagram = laid.graph !== undefined || this.plotThemes[about]?.diagram === true;
          this.plotThemes[about] = {
            theme: laid.theme,
            themed: laid.themed,
            ...(diagram ? { diagram } : {}),
          };
        }
      }
    }
    // The engine ends a run at its first error. A figure it refuses (a plot of twelve panels
    // on a page as small as a thumbnail's) would so take with it every figure asked for
    // after it in the same run, the one a reader is looking at among them. So where a
    // figure is refused, those after it are asked for again, without it: a refused figure
    // costs itself and one more run of the script, never its neighbours.
    let asking = byRun;
    for (let rounds = 0; asking.length > 0 && rounds <= byRun.length; rounds += 1) {
      const sent = withExports(
        run.text,
        plotsOf(run),
        asking.map((one) => one.wanted),
      );
      const told = consoleRun(run.script, sent.text);
      const again: typeof byRun = [];
      // The figures the run was asked for, each under the name the window keeps it by.
      const keyed = sent.figures.map((figure) => ({
        ...figure,
        asked: asking.find((one) => keyOf(one.wanted) === figure.key),
      }));
      try {
        const outcome = await this.session.run(
          run.script,
          sent.text,
          told.hear,
          0,
          undefined,
          undefined,
          aside,
        );
        told.end(outcome);
        // What the engine said of the lines the interface added, each under its own figure.
        const said = blocks(told.run).flatMap((block) => block.said);
        let refused = false;
        for (const [index, figure] of keyed.entries()) {
          if (figure.asked === undefined) continue;
          const next = keyed[index + 1]?.line ?? Infinity;
          // A figure is this run's only where its own statement ended in this run: a file
          // of its name may be left from a drawing before, and a run that ended earlier
          // never wrote this one.
          const wrote = told.run.statements.some(
            (one) => one.line === figure.line && one.state === "done",
          );
          const bytes = outcome.stopped || !wrote ? null : await this.engine.read(figure.file);
          const problem = said
            .filter((one) => one.line !== null && one.line >= figure.line && one.line < next)
            .filter((one) => one.kind === "error")
            .map((one) => one.sentence)
            .join(" ");
          if (bytes === null && problem === "" && refused) {
            // Not reached: the run had ended at a figure before it.
            again.push(figure.asked);
            continue;
          }
          if (bytes === null && problem !== "") refused = true;
          this.figures[figure.asked.key] = {
            svg: bytes === null ? null : new TextDecoder().decode(bytes),
            problem: bytes === null ? problem || "The engine wrote no figure." : "",
          };
        }
      } catch (error) {
        for (const figure of keyed) {
          if (figure.asked === undefined) continue;
          this.figures[figure.asked.key] = { svg: null, problem: (error as Error).message };
        }
      }
      if (gone()) return null;
      asking = again;
    }
    return byRun.length === 0 && !ranAgain;
  }

  /**
   * Save a plot of its script's latest run as a file the engine writes: the text of that run
   * is run with one `export` of the format and size chosen, and the bytes of the file are
   * given back for the browser to save. The engine's words are given where it could not.
   * With `theme`, the plot is given that theme before it is written, as the statement the
   * viewer shows has it, and with `seen` it is written as the reader looks at it
   * (`savingOf`). For a script other than the one the page shows the results of, the
   * run is made aside, so that the page's frames and prints stay the engine's.
   */
  async exported(
    plot: PlotStatement,
    format: Format,
    size: string,
    theme: "screen" | null = null,
    seen: Seen | null = null,
  ): Promise<Uint8Array | string> {
    const before = this.#busy;
    let result: Uint8Array | string = "No run to save a plot of.";
    const work = (async () => {
      await before;
      const run = this.runDrawn(plot.script);
      if (run === undefined || run.state === "running" || this.running) {
        return;
      }
      const last = this.lastRun;
      const aside = !(last !== null && last.script === run.script && last.text === run.text);
      const sent = withExport(run.text, plot, format, size, theme, seen);
      const told = consoleRun(run.script, sent.text);
      try {
        const outcome = await this.session.run(
          run.script,
          sent.text,
          told.hear,
          0,
          undefined,
          undefined,
          aside,
        );
        told.end(outcome);
        const bytes = outcome.stopped ? null : await this.engine.read(sent.file);
        result =
          bytes ??
          (blocks(told.run)
            .flatMap((block) => block.said)
            .filter((one) => one.kind === "error")
            .map((one) => one.sentence)
            .join(" ") ||
            "The engine wrote no file.");
      } catch (error) {
        result = (error as Error).message;
      }
    })();
    this.#busy = work;
    await work;
    return result;
  }

  /**
   * What **Save** saves of a plot as the reader looks at it (open decision #350, point 5):
   * its limits, and its rows without those of the hidden groups. The engine is asked once it
   * is free, and nothing is run.
   */
  async savingOf(plot: PlotStatement): Promise<Saving> {
    const view = this.plotView(plot);
    const before = this.#busy;
    let found = AS_MADE;
    const work = (async () => {
      await before;
      const run = this.runDrawn(plot.script);
      if (run === undefined || run.state === "running" || this.running) return;
      try {
        const ask = (asked: string) =>
          this.engine.plotWrites(run.script, run.text, plot.line, asked);
        found = await savingOf(plot, run, view, {
          writes: async (asked) => {
            const said = await ask(asked);
            if (said.ran) return said.writes;
            await this.#runForPlots(run);
            return (await ask(asked)).writes;
          },
          accepts: async (text) => (await this.engine.check(run.script, text)).exitCode === 0,
        });
      } catch {
        // The engine is not there to ask: the plot is saved as its script makes it.
      }
    })();
    this.#busy = work;
    await work;
    return found;
  }

  // The plot viewer: what it shows is view state, kept with the project.

  /** The scripts of the project in the order of the project's tree. */
  get scripts(): string[] {
    const paths: string[] = [];
    const walk = (nodes: TreeNode[]) => {
      for (const node of nodes) {
        if (node.kind === "folder") walk(node.children);
        else if (node.path.endsWith(".zeff")) paths.push(node.path);
      }
    };
    walk(this.tree);
    return paths;
  }

  /**
   * The plots of every script's latest run, grouped by script in the order of the Project
   * pane (open decision #298, point 1).
   */
  get plotGroups(): Group[] {
    const groups = grouped(this.scripts, this.runsBy, this.views.plots.order);
    // Those asked in the console are a group of their own, after the scripts' (#435, point 11).
    const asked = this.askedPlots;
    return asked.length === 0
      ? groups
      : [...groups, { script: ASKED, name: ASKED_WORDS, number: 0, clock: "", plots: asked }];
  }

  /** The groups the strip shows: every script's, or those of the script the menu holds alone. */
  get stripGroups(): Group[] {
    return narrowed(this.plotGroups, this.plotsScript);
  }

  /**
   * The script whose plots the strip shows alone, or `null` for every script's (point 3). A
   * choice of a script that is no longer in the project is no choice.
   */
  get plotsScript(): string | null {
    const chosen = this.views.plots.script;
    if (chosen === null) return null;
    if (chosen === ASKED) return this.askedPlots.length > 0 ? chosen : null;
    return this.scripts.includes(chosen) || this.runsBy[chosen] !== undefined ? chosen : null;
  }

  /** The lines of the menu **Every script ▾**: every script, with its plots and its run. */
  get plotsMenu(): Listed[] {
    const plots = this.askedPlots.length;
    return [
      ...listed(this.scripts, this.runsBy),
      ...(plots === 0 ? [] : [{ script: ASKED, name: ASKED_WORDS, plots, clock: "" }]),
    ];
  }

  /** Show the plots of one script alone, or of every script (`null`). */
  choosePlotsScript(script: string | null): void {
    this.views.plots.script = script;
    this.#keep();
  }

  /** Whether a script has been edited since its latest run: its plots are then not the script's as it stands. */
  editedSince(script: string): boolean {
    const run = this.runsBy[script];
    if (run === undefined || run.state === "running") return false;
    const buffer = this.buffers[script];
    return buffer !== undefined && buffer.loaded && buffer.text !== run.text;
  }

  /** Every plot kept, of every script, whatever the menu holds. */
  get everyPlot(): PlotStatement[] {
    return this.plotGroups.flatMap((group) => group.plots);
  }

  /** The plots of the strip, group after group, each group in its own order. */
  get strip(): PlotStatement[] {
    return this.stripGroups.flatMap((group) => group.plots);
  }

  /** The plot the viewer shows: the one chosen, or the first of the strip. */
  get shownPlot(): PlotStatement | null {
    const strip = this.strip;
    const chosen = this.views.plots.shown;
    return (
      strip.find((plot) => plot.id === chosen) ??
      strip.find((plot) => plot.bare === chosen) ??
      strip[0] ??
      null
    );
  }

  /** The plots pinned side by side; none where fewer than two are pinned. */
  get comparedPlots(): PlotStatement[] {
    return compared(this.strip, this.views.plots.pinned);
  }

  showPlot(plot: PlotStatement): void {
    this.closePicture();
    this.views.plots.shown = plot.id;
    this.#keep();
  }

  /** Open the Plots place on the plot the statement on `line` of the last run drew, where it drew one. */
  openPlotAt(line: number): void {
    const plot = this.plots.find((one) => one.line === line);
    if (plot !== undefined) {
      this.closePicture();
      this.views.plots.shown = plot.id;
      // The strip shows the plot's script, where it showed another alone.
      const chosen = this.views.plots.script;
      if (chosen !== null && chosen !== plot.script) this.views.plots.script = plot.script;
    }
    this.openPlots();
  }

  /**
   * Move the plot at `from` in the strip to stand at `to`: within its own script's group,
   * which is where a plot belongs (a plot dropped on another script's is left where it was).
   */
  movePlot(from: number, to: number): void {
    const strip = this.strip;
    const moving = strip[from];
    const target = strip[to];
    if (moving === undefined || target === undefined || moving.script !== target.script) return;
    // Those asked in the console stand in the order they were asked.
    if (isAsked(moving)) return;
    // The order kept names every plot the window knows, of every script, as it is known now.
    const every = this.everyPlot;
    const known = renamed(this.views.plots.order, every);
    const ids = [...known, ...every.map((plot) => plot.id).filter((id) => !known.includes(id))];
    this.views.plots.order = moved(ids, ids.indexOf(moving.id), ids.indexOf(target.id));
    this.#keep();
  }

  /** Whether a plot is pinned for comparing. */
  pinnedPlot(plot: PlotStatement): boolean {
    const pinned = this.views.plots.pinned;
    return pinned.includes(plot.id) || pinned.includes(plot.bare);
  }

  pinPlot(plot: PlotStatement): void {
    this.views.plots.pinned = toggled(renamed(this.views.plots.pinned, this.everyPlot), plot.id);
    this.#keep();
  }

  unpinAll(): void {
    this.views.plots.pinned = [];
    this.#keep();
  }

  setPage(page: ViewState["plots"]["page"]): void {
    this.views.plots.page = page;
    this.#keep();
  }

  /**
   * Open the data viewer, on a frame where one is named: by its name, the frame of that name
   * the script on the page made (a note of the margin names a frame of the page's run).
   */
  openData(frame?: string): void {
    Object.assign(this.views, withTab(this.views, DATA));
    if (frame !== undefined) {
      const script = this.lastRun?.script ?? null;
      this.views.data.frame = script === null ? frame : frameKey(script, frame);
    }
    this.#keep();
  }

  /** The frames of every script's latest run, grouped by script in the order of the project's tree. */
  get frameGroups(): FrameGroup[] {
    return frameGroups(this.scripts, this.framesBy);
  }

  /** The frame the Data place shows, or `null` where no run has made one. */
  get shownFrame(): KeptFrame | null {
    return chosenFrame(this.frameGroups, this.views.data.frame, this.lastRun?.script ?? null);
  }

  /** Show a frame in the data viewer, by its key (`frameKey`). */
  showFrame(frame: string): void {
    this.views.data.frame = frame;
    this.#keep();
  }

  /** The variables of a frame hidden from the grid. */
  hiddenOf(frame: KeptFrame): string[] {
    return keptFor(this.views.data.hidden, frame) ?? [];
  }

  /** Hide variables of a frame from the grid, or show them again; nothing else changes. */
  setHidden(frame: KeptFrame, hidden: string[]): void {
    const kept = hidden.filter((one, at) => hidden.indexOf(one) === at);
    this.views.data.hidden = keptAs(this.views.data.hidden, frame, kept.length === 0 ? null : kept);
    this.#keep();
  }

  /**
   * The columns of a frame the reader froze (open decision #390), or `undefined` where the
   * usual ones stand: the first column, or a panel's unit and time (`src/data/frozen.ts`).
   */
  frozenOf(frame: KeptFrame): string[] | undefined {
    return keptFor(this.views.data.frozen, frame);
  }

  /** Freeze columns of a frame, or set them free; `null` brings the usual ones back. */
  setFrozen(frame: KeptFrame, frozen: string[] | null): void {
    const kept = frozen?.filter((one, at) => frozen.indexOf(one) === at) ?? null;
    this.views.data.frozen = keptAs(this.views.data.frozen, frame, kept);
    this.#keep();
  }

  /**
   * ⌘K's **Freeze columns**: Data opens with Columns ▾, where each variable has its pin. The
   * Data place opens the list once it shows a frame, and lets the ask go.
   */
  freezeAsked = $state(false);
  askFreeze(): void {
    this.openData();
    this.freezeAsked = true;
  }

  /** ⌘K's **Unfreeze all**: the frame shown has its usual frozen columns again. */
  unfreezeAll(): void {
    const frame = this.shownFrame;
    if (frame !== null) this.setFrozen(frame, null);
  }

  /** The suggested kinds of a frame put off by **Not now**, each by its variable and kind. */
  putOffOf(frame: KeptFrame): string[] {
    return keptFor(this.views.data.putOff, frame) ?? [];
  }

  /**
   * **Not now**, on a suggested kind (open decision #305, point 3): the suggestion is hidden
   * for the project, as view state; the frame and the script are as they were.
   */
  putOff(frame: KeptFrame, keys: string[]): void {
    const all = [...this.putOffOf(frame), ...keys];
    const kept = all.filter((one, at) => all.indexOf(one) === at);
    this.views.data.putOff = keptAs(this.views.data.putOff, frame, kept);
    this.#keep();
  }

  /** Choose a variable for the data viewer's inspector. */
  /**
   * Choose a variable of the frame shown, or none. A variable chosen (a column's header
   * clicked, a name in the list) opens the Variables pane on it in place of the list (open
   * decision #203); none chosen leaves the pane as it is, on the list.
   */
  chooseVariable(variable: string | null): void {
    this.views.data.variable = variable;
    if (variable !== null) this.views.panes.data = { ...this.views.panes.data, variables: true };
    this.#keep();
  }

  /**
   * Select a column of the table (release 0.3.1, step 8b; open decision #245): the variable is
   * the one looked at, its summary is said under the table, and the table stays shown. The
   * column selected again is let go.
   */
  selectVariable(variable: string): void {
    this.views.data.variable = this.views.data.variable === variable ? null : variable;
    this.#keep();
  }

  /**
   * What the engine prints for each of some statements, run after the script as the console
   * line runs one, so that every number shown of a variable is the engine's (`frame.summary`,
   * `quantile`, `tabulate` and the rest; `src/data/properties.ts`). The script is not changed.
   * The statements follow the text of the last run, whose frames they are asked of.
   * A statement that printed nothing gives what the engine said of it; `said` is what the
   * engine said where it refused the statements or one of them failed.
   */
  async askAfter(
    statements: string[],
    script: string,
    width = 0,
  ): Promise<{ printed: string[]; said: string }> {
    // After the text that made the frames of the script's latest run, as it ran: the frames
    // the Data place shows are that run's, whichever script is open now and however it has
    // been edited since.
    const made = this.framesBy[script];
    if (made === undefined) return { printed: statements.map(() => ""), said: "" };
    const { text, from } = composed(made.text, statements.slice(0, -1), statements.at(-1) ?? "");
    // Each statement is on a line of its own, the last of them on line `from`.
    const first = from - (statements.length - 1);
    const before = this.#busy;
    let answer = { printed: statements.map(() => ""), said: "" };
    const work = (async () => {
      await before;
      await this.#saving;
      const told = consoleRun(script, text);
      const outcome = await this.session.run(script, text, told.hear, width);
      told.end(outcome);
      const all = blocks(told.run);
      const raw = (block: (typeof all)[number]) => block.said.map((one) => one.raw).join("");
      answer = {
        printed: statements.map((_, at) => {
          const block = all.find((one) => one.line === first + at);
          return block === undefined ? "" : block.printed !== "" ? block.printed : raw(block);
        }),
        said: all
          .filter((block) => block.state === "failed")
          .map(raw)
          .join(""),
      };
    })();
    this.#busy = work;
    await work;
    return answer;
  }

  /** How the data viewer shows a frame: kept to the rows of a condition, sorted, searched. */
  viewOf(frame: KeptFrame): View {
    return keptFor(this.views.data.shown, frame) ?? { where: "", sort: null, search: "" };
  }

  /** Change how the data viewer shows a frame; the frame and the script do not change. */
  setView(frame: KeptFrame, change: Partial<View>): void {
    const view = { ...this.viewOf(frame), ...change };
    const plain = view.where.trim() === "" && view.sort === null && view.search === "";
    this.views.data.shown = keptAs(this.views.data.shown, frame, plain ? null : view);
    this.#keep();
  }

  /** Rows of a frame of the last run as the data viewer shows it, each cell as the engine prints it. */
  async rows(frame: KeptFrame, offset: number, limit: number): Promise<Rows> {
    await this.#holdFramesOf(frame.script);
    const view = this.viewOf(frame);
    // Rows that wait for a filter to be made say so, and the filter can be cancelled.
    const waits = view.where.trim() !== "" && !this.engine.hasFilter(frame.name, view.where);
    if (!waits) return this.engine.rows(frame.name, offset, limit, view);
    this.filtering += 1;
    let counted = true;
    const over = () => {
      if (counted) this.filtering -= 1;
      counted = false;
    };
    try {
      return await this.engine.rows(frame.name, offset, limit, view, over);
    } finally {
      over();
    }
  }

  /** How many askings for rows wait for a filter the engine is making (release 0.5, step 28). */
  filtering = $state(0);

  /**
   * Stop the filter of rows that is going, before the engine's next step. The rows asked for
   * come as the whole frame's, with the word that the filter was stopped.
   */
  cancelFilter(): void {
    this.engine.cancelFilter();
  }

  /**
   * Have the worker hold the frames of a script's latest run: where it holds another
   * script's, the text that made them is run again (not counted as a run of the window, as
   * the figures a viewer asks for are not), which by the determinism of the engine makes the
   * same frames. One run serves every page of rows asked for meanwhile.
   */
  #holdFramesOf(script: string): Promise<void> {
    if (this.engine.framesOf === script) return Promise.resolve();
    const made = this.framesBy[script];
    if (made === undefined) return Promise.resolve();
    if (this.#holding?.script === script) return this.#holding.work;
    const before = this.#busy;
    const work = (async () => {
      await before;
      if (this.engine.framesOf === script) return;
      await this.#saving;
      await this.session.run(script, made.text, undefined, 0);
    })().finally(() => {
      if (this.#holding?.work === work) this.#holding = null;
    });
    this.#holding = { script, work };
    this.#busy = work.catch(() => undefined);
    return work;
  }

  /** The frames being made again, and of which script. */
  #holding: { script: string; work: Promise<void> } | null = null;

  /**
   * Put text on the clipboard for the data viewer: a statement of Copy as Zeff, or a range of
   * cells; `what` says which, in the words the viewer shows once it is copied.
   */
  async copyFromData(text: string, what: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied = what;
    } catch {
      this.copied = "the browser did not let the text be copied";
    }
  }

  /** Open the plot viewer: its tab is added where it is not there, and shown. */
  openPlots(): void {
    Object.assign(this.views, withTab(this.views, PLOTS));
    this.#keep();
  }

  // Paper (release 0.3, step 12).

  /** Show the Paper place, with the paper it has open, or with none. */
  openPaper(): void {
    Object.assign(this.views, withTab(this.views, PAPER));
    this.#keep();
  }

  /** The papers of the project, each by its path: those of the folder `paper` first. */
  get paperFiles(): string[] {
    return papersOf(this.tree);
  }

  /** What the Paper place shows: the paper it has open, where that file is still there. */
  get paperShown(): Shown {
    return shownOf(
      this.views.paper.open,
      this.paperFiles,
      (path) => this.buffers[path]?.loaded ?? false,
    );
  }

  /** Close the paper the place has open: the file stays in the project. */
  closePaper(): void {
    this.views.paper = { ...this.views.paper, open: null, settings: false, references: false };
    this.#keep();
  }

  /**
   * The settings file of the paper the place has open (release 0.4, step 20), by its path:
   * the file of the paper's name in `.yml` beside it, where the project holds one. The paper
   * is then set by the Article template from it. `null` where the paper has none, and is set
   * as it is written.
   */
  get paperSettings(): string | null {
    const open = this.paperShown;
    if (open.kind === "none") return null;
    const settings = settingsOf(open.path);
    const held = (nodes: TreeNode[]): boolean =>
      nodes.some((node) => (node.kind === "folder" ? held(node.children) : node.path === settings));
    return held(this.tree) ? settings : null;
  }

  /**
   * The file of references the paper the place has open cites from (release 0.4, step 21),
   * by its path: the first that Typst read for it, which its settings name. `null` where it
   * reads none, and before it has been set.
   */
  get paperReferences(): string | null {
    const open = this.paperShown;
    const live = this.paperLive;
    if (open.kind === "none" || live === null || live.main !== open.path) return null;
    return live.references[0] ?? null;
  }

  /**
   * The file the Paper place shows as source: the paper's writing; or its settings file, or
   * its file of references, where that was asked for and the paper has one. `null` with no
   * paper open.
   */
  get paperSource(): string | null {
    const open = this.paperShown;
    if (open.kind === "none") return null;
    const settings = this.paperSettings;
    if (this.views.paper.settings && settings !== null) return settings;
    const references = this.paperReferences;
    if (this.views.paper.references && references !== null) return references;
    return open.path;
  }

  /**
   * Read the paper the place has open, and its settings file where it has one, as the place
   * is shown with it: what the place shows of the two is left as the reader left it.
   */
  async readPaper(): Promise<void> {
    const open = this.views.paper.open;
    if (open === null) return;
    await this.#load(open);
    // The settings file is read only while the project holds it: for a moment after it is
    // renamed or deleted the list of files still names it, and to read it then would leave
    // the editor holding an empty text under its name.
    const settings = this.paperSettings;
    if (settings !== null && (await this.project.kind(settings)) === "file") {
      await this.#load(settings);
    }
    const references = this.paperReferences;
    if (references !== null && (await this.project.kind(references)) === "file") {
      await this.#load(references);
    }
  }

  /** Show the paper's writing as the source, or its settings file, or its file of references. */
  async showPaperSource(shows: "writing" | "settings" | "references"): Promise<void> {
    this.views.paper = {
      ...this.views.paper,
      settings: shows === "settings",
      references: shows === "references",
    };
    this.#keep();
    const file = this.paperSource;
    if (file !== null) await this.#load(file);
  }

  /**
   * Make a file of references the paper's settings name and the project does not hold
   * (release 0.4, step 21), with a few lines that say what it is for, and show it beside the
   * page. One already there is left as it is. Gives the reason where it cannot be made.
   */
  async makeReferences(path: string): Promise<string | null> {
    try {
      if (!isBib(path)) return `\`${path}\` is not a file of references: its name ends in .bib.`;
      if ((await this.project.read(path)) === null) {
        await this.project.writeText(path, firstReferences());
        this.session.changed(path);
      }
      await this.refresh();
      // The paper is set again with the file, and the file shown beside its page.
      this.paperLive?.wrote([path]);
      await this.paperLive?.settled();
      await this.showPaperSource("references");
      return null;
    } catch (error) {
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /** The page's share of the Paper place, within its limits; kept with the project. */
  setPageShare(share: number): void {
    this.#change({ kind: "share", share });
  }

  /**
   * Make a paper in the folder `paper` of the project, with its first lines, and open it. Gives
   * the reason, as a sentence, where it cannot be made, and `null` where it was.
   */
  async newPaper(name: string): Promise<string | null> {
    try {
      await this.#freed();
      const path = await this.project.newPaper(name, PAPERS, firstWriting());
      this.session.changed(path);
      // Its settings file beside it (release 0.4, step 20), which holds its title; one of
      // that name already there is left as it is, and is the new paper's.
      const settings = settingsOf(path);
      if ((await this.project.read(settings)) === null) {
        await this.project.writeText(settings, firstSettings(placeOf(settings).name));
        this.session.changed(settings);
      }
      await this.refresh();
      this.unfoldFolder(PAPERS);
      await this.open(path);
      return null;
    } catch (error) {
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * A new paper asked for from outside the place (⌘K): the place is shown, and asks its name.
   * Each asking is told apart by its count.
   */
  paperAsked = $state(0);
  askNewPaper(): void {
    this.openPaper();
    this.paperAsked += 1;
  }

  /** The size a paper's page is drawn at; kept with the project. */
  setPageSize(size: PageSize): void {
    this.views.paper = { ...this.views.paper, size };
    this.#keep();
  }

  /**
   * The live page of the paper the place shows (release 0.3, step 13): the paper set by Typst
   * as it is typed. `null` until Typst is here and the paper's text has been read, and where
   * no paper is open.
   */
  paperLive = $state<LivePage | null>(null);

  /**
   * Have the live page be that of this paper, whose text has been read: the one of another
   * paper is let go. The paper reads the other files it names from the project.
   */
  showLive(path: string): void {
    // The page of this paper, set with its settings file or without one, as the paper now
    // stands in the project: a settings file made beside it, or taken away, makes it anew.
    const same = () =>
      this.paperLive?.main === path && this.paperLive.settings === this.paperSettings;
    if (this.papers === null || same()) return;
    this.closeLive();
    void this.papers.module().then(
      (module) => {
        const text = this.buffers[path]?.text;
        // Another paper was opened, or this one closed, while the module was asked for.
        if (text === undefined || this.views.paper.open !== path) return;
        if (same()) return;
        this.closeLive();
        const settings = this.paperSettings;
        const held = settings === null ? undefined : this.buffers[settings];
        this.paperLive = new LivePage(
          module,
          (file) => this.project.read(file),
          path,
          text,
          settings === null ? null : { path: settings, text: held?.loaded ? held.text : null },
        );
      },
      () => {
        // The fetching failed: the pane says so (`paperFetching`).
      },
    );
  }

  /**
   * A point of a page of the paper was pressed (release 0.3, step 14): the cursor is put at
   * the place in the source it came from, and that place brought into view. What came from
   * another file of the project (a table the paper includes) is gone to at the line of the
   * paper that names that file. Whether a place was found.
   */
  async goFromPage(index: number, x: number, y: number): Promise<boolean> {
    const live = this.paperLive;
    if (live === null) return false;
    const place = await live.place(index, x, y);
    if (place === null || this.paperLive !== live) return false;
    const main = live.main;
    if (place.file === main) {
      if (place.line === null) return false;
      await this.goTo(main, place.line, false, place.column ?? 1);
      return true;
    }
    // What the template set from the settings (the title, the authors, the abstract) leads
    // to the settings file.
    if (isOwn(place.file) || place.file === live.settings) {
      if (live.settings === null) return false;
      await this.open(live.settings);
      return true;
    }
    const naming = lineNaming(this.buffers[main]?.text ?? "", main, place.file);
    if (naming === null) return false;
    await this.goTo(main, naming);
    return true;
  }

  /**
   * Export PDF (release 0.3, step 16): the paper the place has open, set by Typst from its
   * text as it stands, saved to the computer as a PDF under the paper's name. The file holds
   * no time and nothing of this machine: the same paper gives the same bytes in every browser,
   * on every day. Where Typst refuses the text no file is written, and the status line says so:
   * the pages still shown are of an earlier text, and a PDF of them would not be the paper.
   */
  async exportPdf(): Promise<void> {
    const open = this.paperShown;
    if (open.kind === "none") {
      this.status = "no paper is open: there is nothing to export";
      return;
    }
    const live = this.paperLive;
    if (live === null || live.main !== open.path) {
      this.status = "the paper is not set yet: Typst is still being fetched";
      return;
    }
    try {
      const bytes = await live.pdf();
      if (bytes === null) {
        this.status = "Typst refuses the paper as it stands: no PDF is written";
        return;
      }
      const name = `${(open.path.split("/").pop() ?? "paper").replace(/\.typ$/i, "")}.pdf`;
      saveToComputer(name, bytes, "application/pdf");
      this.status = `saved as ${name}`;
    } catch (error) {
      this.status = `the PDF could not be written: ${(error as Error).message}`;
    }
  }

  /**
   * A script whose export waits on the reader's word, because it has not been run and so has
   * no output to set (step 18): its path, or `null`. The Script place asks, in a line of its own.
   */
  exportAsking = $state<string | null>(null);
  /** What the export of a script with its output was last asked to write: a PDF or an HTML page. */
  exportAs = $state<"pdf" | "html">("pdf");

  /**
   * The run as the document sets it: each statement's print as `zeff run` prints it, at the
   * engine's own width and not at the width of the reader's window, and each plot as the
   * engine lays it out for a page. The engine makes both from what its last run kept; where
   * it holds another text's run, the text of the page's run is run again, once, with nothing
   * told, which by the determinism of the engine gives the same results.
   */
  async #forDocument(run: Run): Promise<{ run: Run; figures: Record<number, string> }> {
    const copy = $state.snapshot(run) as Run;
    let prints = await this.#reprinted(run, 0);
    if (prints === null) {
      try {
        await this.#saving;
        const outcome = await this.session.run(run.script, run.text, undefined, 0);
        prints = outcome.statements.map(({ line, stdout }) => ({ line, stdout }));
      } catch {
        // The prints stay as the page has them.
      }
    }
    for (const statement of copy.statements) {
      const again = prints?.find((one) => one.line === statement.line);
      if (again !== undefined && statement.mark === undefined) statement.printed = again.stdout;
    }
    copy.width = 0;
    const figures: Record<number, string> = {};
    for (const plot of plotsOf(copy)) {
      try {
        // A page of 150 by 100 millimetres, as a figure of a paper of one column.
        const laid = await this.engine.plotSvg(run.script, run.text, plot.line, 150, 100);
        if (laid.held && laid.svg !== null) figures[plot.line] = laid.svg;
      } catch {
        // The statement's print stands without its figure.
      }
    }
    return { run: copy, figures };
  }

  /**
   * Export script with output (release 0.3, step 18; the Zemp Specification, section 5): the
   * script shown, with what the engine printed, said and drew under each statement, set by
   * Typst and saved to the computer as a PDF under the script's name. A script that has not
   * been run has no output: the reader is asked (`exportAsking`) whether to run it first
   * (`how` is then `"run"`) or to export the script alone (`"alone"`). Typst is fetched the
   * first time it is needed, the status line saying its size and how far it has come.
   *
   * From release 0.3.2, step 9 (open decision #263: **Export ▾**) the same is saved as one
   * HTML page where `as` is `"html"`: the page is written here, Typst is not asked, and the
   * file asks nothing of any server (`script-html.ts`). What was asked for is kept while the
   * reader is asked about a script not run, so that the answer exports that kind.
   */
  async exportScript(how: "ask" | "run" | "alone" = "ask", as?: "pdf" | "html"): Promise<void> {
    if (this.running) return;
    if (as !== undefined) this.exportAs = as;
    const kind = this.exportAs;
    const shown = this.activePath;
    const script = shown !== null && shown.endsWith(".zeff") ? shown : this.scriptPath;
    await this.#load(script);
    const ranOf = () => {
      const last = this.lastRun;
      return last !== null && last.script === script && !last.checkOnly ? last : null;
    };
    if (ranOf() === null && how === "ask") {
      this.exportAsking = script;
      return;
    }
    this.exportAsking = null;
    if (kind === "pdf" && this.papers === null) {
      this.status = "this window cannot fetch Typst, so no PDF can be written";
      return;
    }
    if (how === "run") await this.run(script);
    const page = how === "alone" ? null : ranOf();
    if (page !== null && page.state === "running") return;
    const name = `${(script.split("/").pop() ?? "script").replace(/\.zeff$/i, "")}.${kind}`;
    this.running = true;
    const before = this.#busy;
    const work = (async () => {
      await before;
      try {
        // What the document is made from, the same for both kinds.
        const gathered = async () => {
          this.status = `setting ${script} with its output`;
          await this.#saving;
          const text = this.buffers[script]?.text ?? "";
          const { ranges } = await this.engine.reading(script, text);
          const made = page === null ? { run: null, figures: {} } : await this.#forDocument(page);
          return {
            project: this.project.info.name,
            script,
            engine: this.engineVersion ?? ENGINE,
            text,
            ranges,
            run: made.run,
            figures: made.figures,
          };
        };
        if (kind === "html") {
          const written = scriptHtml(await gathered());
          saveToComputer(name, new TextEncoder().encode(written), "text/html");
          this.status = `saved as ${name}`;
          return;
        }
        const size = PAPER_TRAVELS === null ? "" : `, ${megabytes(PAPER_TRAVELS)}`;
        if (!this.papers?.ready) {
          this.status = this.papers?.here ? "starting Typst" : `fetching Typst${size}: 0%`;
        }
        const module = await (this.papers as Papers).module((progress) => {
          this.status = `fetching Typst${size}: ${share(progress)}%`;
        });
        const document = scriptDocument(await gathered());
        // Typst holds one paper at a time: the live page of a paper is let go, and is made
        // again when the Paper place is next shown with it.
        await this.paperLive?.settled();
        this.closeLive();
        await module.open(document.main);
        await module.putText(document.main, document.text);
        for (const file of document.files) {
          await module.putBytes(file.path, new TextEncoder().encode(file.text));
        }
        const set = await module.set();
        if (!set.ok) {
          const said =
            set.said.find((one) => one.severity === "error")?.message ?? "no reason given";
          this.status = `the script with its output could not be set: ${said}`;
          return;
        }
        const bytes = await module.pdf(null);
        saveToComputer(name, bytes, "application/pdf");
        this.status = `saved as ${name}`;
      } catch (error) {
        const what = kind === "pdf" ? "PDF" : "page";
        this.status = `the ${what} could not be written: ${(error as Error).message}`;
      } finally {
        this.running = false;
        // A paper that is on the screen is set again by the module that was borrowed.
        const open = this.paperShown;
        if (kind === "pdf" && this.views.active === PAPER && open.kind === "paper") {
          this.showLive(open.path);
        }
      }
    })();
    this.#busy = work;
    await work;
  }

  /** Let the live page go: no paper is shown. */
  closeLive(): void {
    this.paperLive?.close();
    this.paperLive = null;
  }

  /** Where Typst, the module that sets the page, stands: not asked for, coming, here, or not come. */
  paperFetching = $state<Fetching>({ state: "waiting" });

  /**
   * Fetch Typst, the first time a paper is opened (open decision #172): once in a window,
   * however many papers are opened, and again only where the fetching failed and is asked for
   * again. The page's pane says how far it has gone; where the files were fetched ahead
   * (release 0.4, step 19), that Typst is being started, with no bar.
   */
  fetchPaper(): void {
    const now = this.paperFetching.state;
    const papers = this.papers;
    if (papers === null || now === "fetching" || now === "starting" || now === "ready") return;
    if (this.#lookingForTypst) return;
    this.#lookingForTypst = true;
    void papers.lookForKept().then((here) => {
      this.#lookingForTypst = false;
      const then = this.paperFetching.state;
      if (then !== "waiting" && then !== "failed") return;
      this.#fetchTypst(papers, here);
    });
  }

  /** Whether the browser is being looked in for Typst's files, before they are fetched. */
  #lookingForTypst = false;

  /** Start Typst, fetching its files first where they are not here. */
  #fetchTypst(papers: Papers, here: boolean): void {
    this.paperFetching = here ? { state: "starting" } : { state: "fetching", progress: null };
    papers
      .module((progress) => {
        if (this.paperFetching.state === "fetching") {
          this.paperFetching = { state: "fetching", progress };
        }
      })
      .then(
        (module) => (this.paperFetching = { state: "ready", typst: module.typst ?? "" }),
        (error: unknown) =>
          (this.paperFetching = {
            state: "failed",
            message: error instanceof Error ? error.message : String(error),
            // Why a file did not come is said in plain words (`place.ts`); any other fault
            // (Typst came and could not be started) by its own message, as before.
            ...(error instanceof FetchError ? { why: error.why } : {}),
          }),
      );
  }

  /** How the output stands to the script: not run yet, running, in sync, or edited since. */
  get sync(): string {
    if (this.running) return this.status === "checking" ? "checking" : "running";
    const errors = this.refusedErrors;
    if (errors > 0) return `not run, ${errors} error${errors === 1 ? "" : "s"} found by the check`;
    const checked = this.checkedSummary;
    if (checked !== null) return checked;
    if (this.lastRun === null) return "not run yet";
    return this.edited ? "edited, not run" : "in sync";
  }

  /** What the last Check said, while the script is as it was checked; `null` once it is not. */
  get checkedSummary(): string | null {
    const checked = this.checked;
    if (checked === null || checked.script !== this.scriptPath) return null;
    const buffer = this.buffers[checked.script];
    return buffer !== undefined && buffer.text === checked.text ? checked.summary : null;
  }

  /** Whether the script has been edited since the check refused it. */
  get refusalEdited(): boolean {
    const run = this.refusal;
    if (run === null) return false;
    const buffer = this.buffers[run.script];
    return buffer !== undefined && buffer.loaded && buffer.text !== run.text;
  }

  /**
   * The run the check refused, while it is the latest word on the script: the one kept beside
   * the results of the run before, or, where there were none, the last run itself (found at
   * release 0.4, step 13: the first Run of a project, refused, said "ended with an error"
   * where nothing had run).
   */
  get refusedRun(): Run | null {
    if (this.refusal !== null) return this.refusal;
    const run = this.lastRun;
    return run !== null && !run.checkOnly && refused(run) && !this.edited ? run : null;
  }

  /** How many errors the check found in the script as it stands; none once it is edited. */
  get refusedErrors(): number {
    const run = this.refusedRun;
    return run === null || this.running || this.refusalEdited
      ? 0
      : said(run.beforeRaw).filter((one) => one.kind === "error").length;
  }

  /** How many warnings the last run gave. */
  get warnings(): number {
    return this.lastRun === null
      ? 0
      : blocks(this.lastRun).reduce(
          (count, block) => count + block.said.filter((one) => one.kind === "warning").length,
          0,
        );
  }

  /**
   * A line was entered in the console. A statement runs after the script and the statements
   * the console has kept, and is not added to the script; a line that begins with a colon is
   * a word to the console itself.
   */
  async enter(line: string): Promise<void> {
    const statement = line.trim();
    if (statement === "") {
      return;
    }
    this.history.add(line.trimEnd());
    if (statement.startsWith(":")) {
      await this.#command(statement);
      return;
    }
    // Several statements typed together are asked in turn, as far as the first that fails.
    for (const one of await this.#apart(statement)) {
      if (!(await this.#entered(one))) break;
    }
  }

  /** The statements of what was typed, as the engine tells them apart; one, where it is one. */
  async #apart(typed: string): Promise<string[]> {
    if (!maySeveral(typed)) return [typed];
    try {
      const ranges = await this.engine.statements(this.scriptPath, `${typed}\n`);
      const lines = typed.split("\n");
      return ranges.length < 2
        ? [typed]
        : ranges.map((one) => lines.slice(one.line - 1, one.end).join("\n"));
    } catch {
      return [typed];
    }
  }

  /**
   * Run what was asked in the console, after the script as it last ran and the statements
   * kept. Once it has run, the console keeps it. A statement kept that no longer runs, the
   * script having run anew without what it read, is let go, and the answer says so: the
   * console would otherwise answer nothing more. Whether the statement ran.
   */
  async #entered(statement: string, again: Entry | null = null): Promise<boolean> {
    const script = again?.script ?? this.scriptPath;
    if (again === null) {
      this.#askings += 1;
      this.entries.push(asking(this.#askings, script, statement));
    }
    const entry = again ?? (this.entries[this.entries.length - 1] as Entry);
    const id = entry.id;
    const was = plainOf(entry);
    // A statement entered while something runs waits its turn: none is dropped.
    const before = this.#busy;
    const work = (async () => {
      await before;
      // It goes into the history as it begins to run, after what ran before it (#302).
      if (again === null) this.#remember([statement]);
      await this.#load(script);
      const base = this.#askedAfter(script);
      const after = this.#runAfter(script);
      // One asked again keeps its place: what was asked after it is not there for it.
      const all = this.#keptAfter(script);
      let kept = all.filter((one) => one.id < id);
      const later = all.filter((one) => one.id > id);
      const dropped: string[] = [];
      this.running = true;
      try {
        await this.#saving;
        for (;;) {
          const texts = kept.map((one) => one.text);
          const { text, from } = composed(base, texts, statement);
          const starts = startsOf(base, texts);
          const told = consoleRun(script, text);
          const outcome = await this.session.run(script, text, told.hear);
          told.end(outcome);
          Object.assign(entry, { slips: [], told: "", made: null, plot: null });
          const at = stoppedAt(told.run, starts, from);
          const stopping = at === null ? undefined : kept[at];
          if (stopping !== undefined && stopping.base !== base) {
            // It ran after the script as it was, and does not after the script as it is.
            dropped.push(stopping.text);
            kept = kept.filter((one) => one !== stopping);
            this.#kept[script] = [...kept, ...later];
            continue;
          }
          const came = outcomeOf(told.run, from);
          if (came.state === "failed" && !outcome.stopped) {
            entry.slips = await this.#slips(script, text, from, statement, outcome);
            // What a slip says is not said a second time.
            if (entry.slips.length > 0) came.said = came.said.filter((one) => one.kind !== "error");
          }
          if (came.state === "done") {
            // A statement that ran is kept, so that the next one typed sees what it made.
            kept = [...kept, { id, text: statement, base }].map((one) => ({ ...one, base }));
            this.#kept[script] = [...kept, ...later];
            this.#madeIn(script, told.run, [...starts, from], kept, entry, from, came.printed);
          } else if (again !== null) this.#kept[script] = [...kept, ...later];
          entry.after = after;
          Object.assign(entry, came);
          entry.changed = again !== null && plainOf(entry) !== was ? after : null;
          this.frames = outcome.frames;
          // A frame the console makes is shown with the script's, as it was at 0.3.2.
          this.framesBy[script] = {
            frames: outcome.frames,
            text,
            run: this.framesBy[script]?.run ?? this.runsBy[script] ?? told.run,
          };
          // What a statement of the console wrote is the script's, as it stands.
          await this.#keepWritten(outcome, script, this.buffers[script]?.text ?? "");
          break;
        }
        if (dropped.length > 0) {
          entry.told = letGo(dropped);
        }
      } catch (error) {
        entry.state = "failed";
        entry.told = (error as Error).message;
      } finally {
        this.running = false;
      }
    })();
    this.#busy = work;
    await work;
    return entry.state === "done";
  }

  /**
   * What was wrong in a statement asked, from the record of the error that stopped its run,
   * or, where the check refused it, from the engine's check of the same text.
   */
  async #slips(
    script: string,
    text: string,
    from: number,
    statement: string,
    outcome: Outcome,
  ): Promise<Slip[]> {
    const raised = outcome.statements.flatMap((one) => (one.error === null ? [] : [one.error]));
    const slips = slipsOf(errorsOf(raised, script, text), from, statement);
    if (slips.length > 0) return slips;
    const { findings } = await this.session.check(script, text);
    return slipsOf(errorsOf(findings, script, text), from, statement);
  }

  /** After a statement of the console ran: the names there are now, and the plot it ended in. */
  #madeIn(
    script: string,
    run: Run,
    starts: number[],
    kept: KeptStatement[],
    entry: Entry,
    from: number,
    printed: string,
  ): void {
    const names = namesIn(run, starts[0]);
    const later = (this.#made[script] ?? []).filter((one) => one.id > entry.id);
    this.#made[script] = [
      ...names
        .filter((one) => !later.some((each) => each.name === one.name))
        .map(({ name, holds, line }) => ({
          name,
          holds,
          id: kept[starts.filter((one) => one <= line).length - 1]?.id ?? entry.id,
        })),
      ...later,
    ];
    this.#scriptMade[script] = namesIn(run, 1, starts[0]);
    const made = names.find((one) => one.line >= from);
    entry.made =
      printed === "" && made !== undefined ? { name: made.name, holds: made.holds } : null;
    // The run its plots are drawn from: the one before with a statement more, or another.
    const base = kept.at(-1)?.base ?? "";
    const ids = kept.map((one) => one.id);
    const last = this.#askedIn[script];
    const goesOn =
      last !== undefined && last.base === base && last.ids.every((one, at) => ids[at] === one);
    const key = goesOn ? last.key : `${ASKED}${entry.id}`;
    this.#askedIn[script] = { key, base, ids };
    this.askedRuns[key] = run;
    if (plotsOf({ ...run, script: key }).some((plot) => plot.line === from)) {
      entry.plot = { key, line: from };
    }
  }

  /** The run a plot is drawn from: its script's latest, or the console's where it was asked there. */
  runDrawn(of: string): Run | undefined {
    return this.runsBy[of] ?? this.askedRuns[of];
  }

  /** The plot a statement of the console ended in, while its answer is on the page. */
  askedPlot(entry: Entry): PlotStatement | null {
    const run = entry.plot === null ? undefined : this.askedRuns[entry.plot.key];
    if (run === undefined || entry.plot === null) return null;
    const { key, line } = entry.plot;
    return plotsOf({ ...run, script: key }).find((one) => one.line === line) ?? null;
  }

  /** The plots asked in the console, in the order they were asked (#435, point 11). */
  get askedPlots(): PlotStatement[] {
    return this.entries.flatMap((entry) => this.askedPlot(entry) ?? []);
  }

  /** Open the Plots place on a plot asked in the console. */
  openAskedPlot(plot: PlotStatement): void {
    this.closePicture();
    this.views.plots.shown = plot.id;
    if (this.views.plots.script !== null) this.views.plots.script = ASKED;
    this.openPlots();
  }

  /**
   * A word to the console itself (the Zemp Specification, section 5): `:help`, `:vars` and
   * `:save` as `zeff repl` has them, in its words, the console's statements standing for the
   * session; `:clear`, the console's own, empties it and forgets its statements.
   */
  async #command(statement: string): Promise<void> {
    const [name = "", ...rest] = statement.slice(1).trim().split(/\s+/);
    const argument = rest.join(" ");
    // The command takes its place at once and waits its turn, as a statement does, so that
    // what it answers follows what was typed before it.
    this.#askings += 1;
    this.entries.push(asking(this.#askings, this.scriptPath, statement));
    const entry = this.entries[this.entries.length - 1] as Entry;
    const tell = (printed: string, told: string) =>
      Object.assign(entry, { state: "done", printed, told });
    const before = this.#busy;
    const work = (async () => {
      await before;
      if (name === "clear") {
        this.entries = [];
        this.clearAnswers();
        this.forgetNames();
      } else if (name === "help" && argument === "") {
        tell(CONSOLE_HELP, "");
      } else if (name === "help") {
        let found = await this.helpPage(argument);
        // A page without the rest of it: the help file is waited for, and the page read again.
        if (withoutRest(found.record) && this.#helpFrom().without("help")) {
          await this.#helpFrom()
            .bring("help")
            .catch(() => false);
          found = await this.helpPage(argument);
        }
        // The console prints the page as the engine prints it: the record's own text.
        tell(found.record?.text ?? "", found.record === null ? `error: ${found.message}` : "");
      } else if (name === "vars") {
        const script = this.scriptPath;
        await this.#load(script);
        const kept = (this.#kept[script] ?? []).map((one) => one.text);
        const { text } = composed(this.#askedAfter(script), kept, "");
        const found = await this.engine.vars(script, text);
        tell(found.printed, found.said.trimEnd());
      } else if (name === "save") {
        tell("", await this.#save(argument));
      } else {
        tell("", `unknown console command \`:${name}\`. :help lists the commands`);
      }
    })().catch((error: Error) => {
      Object.assign(entry, { state: "failed", told: error.message });
    });
    this.#busy = work;
    await work;
  }

  /** Files `:save` wrote in this window, which it may write again. */
  #saved: string[] = [];

  /**
   * `:save <path>`: the console's statements written as a script of the project, as `zeff
   * repl` writes its session: only a new file, or one it wrote here; in a folder that is
   * there; never outside the project. What it says, in the command line's words.
   */
  async #save(path: string): Promise<string> {
    if (path === "") return "`:save` needs a path, as in `:save scripts/explore.zeff`";
    let segments: string[] | null;
    try {
      segments = path.startsWith("/") ? null : parts(path.replace(/^(\.\/)+/, ""));
    } catch {
      segments = null;
    }
    if (segments === null || segments.length === 0) {
      const file =
        path
          .split("/")
          .filter((one) => one !== "")
          .at(-1) ?? "explore.zeff";
      return `error[Z0707]: cannot write \`${path}\`: it is outside the project\n  = help: write under the project, as in \`output/${file}\``;
    }
    const target = segments.join("/");
    if (segments[0] === ".zemp") {
      return `error: \`${path}\` is the window's own folder. \`:save scripts/<name>.zeff\` writes beside the other scripts`;
    }
    const kind = await this.project.kind(target);
    if (kind === "folder" || (kind === "file" && !this.#saved.includes(target))) {
      return `error: \`${path}\` already exists. \`:save\` writes only a new file, or one it wrote in this session`;
    }
    const folder = segments.slice(0, -1).join("/");
    if (folder !== "" && (await this.project.kind(folder)) !== "folder") {
      return `error: the folder of \`${path}\` does not exist. \`:save scripts/<name>.zeff\` writes beside the other scripts`;
    }
    const kept = this.#kept[this.scriptPath] ?? [];
    const n = kept.length;
    await this.project.writeText(target, kept.map((one) => `${one.text}\n`).join(""));
    if (!this.#saved.includes(target)) this.#saved.push(target);
    this.session.changed(target);
    this.language?.changed(target);
    await this.refresh();
    return `saved the ${n} ${n === 1 ? "statement" : "statements"} of the session to ${path}`;
  }

  /** End the run: before its next step where that can be asked, at once where it cannot. */
  cancel(): void {
    if (!this.running) return;
    // A run that is still being made ready is not the engine's yet: it is told not to begin.
    // (Ending the engine's worker here stopped nothing: the run was begun in a new one.)
    if (this.#readying) {
      this.#stopAsked = true;
      return;
    }
    // A run that has ended in the engine and is keeping what it left has nothing to stop.
    // (Stop pressed in that moment ended the engine's worker, with its frames and its cache.)
    if (this.#finishing) return;
    if (!this.engine.cancel()) this.engine.stop();
  }

  /**
   * Take the last run's results off the page, and its plots with them. A run that is going is
   * left to show. The plots of the other scripts' latest runs stay in the Plots place.
   */
  clear(): void {
    if (!this.running) {
      const script = this.lastRun?.script;
      this.lastRun = null;
      this.refusal = null;
      if (script !== undefined) this.#dropRun(script);
      // What an earlier visit left on the page of the script shown goes too. The record of
      // that run stays in the project, and Past runs opens what it printed.
      this.#dropRestored(this.activePath ?? this.scriptPath);
    }
  }

  /** Let go the run kept of a script, with its figures. */
  #dropRun(script: string): void {
    this.#forgetFigures(script);
    this.runsBy = Object.fromEntries(
      Object.entries(this.runsBy).filter(([path]) => path !== script),
    );
  }

  /** Whether the script has been edited since the run the panel shows: its output is then not the script's. */
  get edited(): boolean {
    const run = this.lastRun;
    if (run === null || run.state === "running") {
      return false;
    }
    const buffer = this.buffers[run.script];
    return buffer !== undefined && buffer.loaded && buffer.text !== run.text;
  }

  /**
   * Add files chosen from the computer into a folder of the project (`data` where none is
   * named); nothing is written into a script. A file that cannot be added says why, and the
   * others are added.
   */
  async addFiles(files: Iterable<File>, folder = "data"): Promise<void> {
    this.problem = "";
    await this.#freed();
    const added: string[] = [];
    for (const file of files) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const path =
          folder === "data"
            ? await this.project.addData(file.name, bytes)
            : await this.project.add(folder, file.name, bytes);
        this.session.changed(path);
        this.language?.changed(path);
        added.push(path);
      } catch (error) {
        this.problem = error instanceof ProjectError ? error.message : String(error);
      }
    }
    await this.refresh();
    // A data file added or dropped opens the import preview (release 0.5, step 19): the
    // first of them where several came, since the preview is of one file.
    const data = added.find((path) => this.previewed(path));
    if (data !== undefined && this.problem === "") this.previewImport(data);
  }

  /**
   * Make a script in a folder of the project and open it (open decision #208). Gives the
   * reason, as a sentence, where it cannot be made, and `null` where it was.
   */
  async newScript(name: string, folder: string): Promise<string | null> {
    try {
      await this.#freed();
      const path = await this.project.newScript(name, folder);
      this.session.changed(path);
      this.language?.changed(path);
      await this.refresh();
      await this.open(path);
      return null;
    } catch (error) {
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * Make a text file in a folder of the project, empty, and open it (release 0.4.1, step 7;
   * open decision #394, point 3). Gives the reason, as a sentence, where it cannot be made.
   */
  async newText(name: string, folder: string): Promise<string | null> {
    try {
      await this.#freed();
      const path = await this.project.newText(name, folder);
      this.session.changed(path);
      this.language?.changed(path);
      await this.refresh();
      await this.open(path);
      return null;
    } catch (error) {
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /** Make a folder in a folder of the project. Gives the reason where it cannot be made. */
  async newFolder(name: string, parent: string): Promise<string | null> {
    try {
      await this.#freed();
      await this.project.newFolder(name, parent);
      await this.refresh();
      return null;
    } catch (error) {
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * A file or a folder the reader is renaming, moving or deleting in the window of all the
   * files, in the row where it stands; `null` where none is. ⌘K sets it too, for the file shown.
   */
  asking = $state<{ kind: "rename" | "move" | "delete"; path: string } | null>(null);

  /**
   * A script or a folder the reader is naming, in the row of the window of all the files
   * where it will stand; `null` where none is. The window's menus set it, **Projects ▾**, and ⌘K.
   */
  making = $state<{ kind: Making; parent: string } | null>(null);

  /**
   * Begin naming a new script, paper, text file or folder in a folder, which is unfolded for
   * it. A paper is made in the folder of papers, and is named there, or at the project's top
   * where that folder is yet to be made.
   */
  make(kind: Making, parent: string): void {
    const paper = this.tree.some((node) => node.kind === "folder" && node.path === PAPERS);
    const where = kind === "paper" ? (paper ? PAPERS : "") : parent;
    this.unfoldFolder(where);
    this.making = { kind, parent: where };
  }

  /**
   * The file or the folder ⌘C last took (release 0.4.1, step 7; open decision #394, point
   * 5), by its path; `null` where none was. It is a note of the app's own: nothing is put on
   * the computer's clipboard, and the file is read only when it is pasted.
   */
  copiedFile = $state<string | null>(null);

  copy(path: string): void {
    this.problem = "";
    this.copiedFile = path;
    this.status = `copied ${placeOf(path).name}: paste it on a folder`;
  }

  /**
   * Paste what was copied into a folder, under its own name or one with "copy" in it where
   * that is taken there. What is typed is saved first, so a script pasted is the script as it
   * stands. Gives the path made, or `null` where nothing was (the reason is `problem`).
   */
  async paste(folder: string): Promise<string | null> {
    this.problem = "";
    const from = this.copiedFile;
    if (from === null) {
      this.problem = "Nothing is copied yet. Copy a file or a folder first.";
      return null;
    }
    try {
      await this.settle();
      const made = await this.project.copyInto(from, folder);
      await this.refresh();
      this.unfoldFolder(folder);
      for (const file of this.#under(made)) {
        this.session.changed(file);
        this.language?.changed(file);
      }
      this.status = `pasted as ${made}`;
      return made;
    } catch (error) {
      this.problem = error instanceof ProjectError ? error.message : String(error);
      return null;
    }
  }

  /**
   * Do to a row of the project's files what an item of its menu, or its key, asks (release
   * 0.4.1, step 7; open decision #394). What is refused says why, and nothing is done. What
   * is answered in a row (a name, a folder, the question before a deletion) opens the window
   * of all the files on that row. Files from the computer are chosen by whoever asks: there
   * is no chooser here.
   */
  act(deed: Deed, row: Row): void {
    const why = refusal(deed, row);
    if (why !== null) {
      this.problem = why;
      return;
    }
    this.problem = "";
    switch (deed) {
      case "open":
        if (row.kind === "folder") this.toggleFolder(row.path);
        else void this.openFile(row.path);
        break;
      case "import":
        this.previewImport(row.path);
        break;
      case "new-script":
        this.make("script", row.path === "" ? "scripts" : row.path);
        this.openFiles();
        break;
      case "new-paper":
        this.make("paper", PAPERS);
        this.openFiles();
        break;
      case "new-text":
        this.make("text", row.path);
        this.openFiles();
        break;
      case "new-folder":
        this.make("folder", row.path);
        this.openFiles();
        break;
      case "rename":
      case "move":
      case "delete":
        this.unfoldFolder(placeOf(row.path).parent);
        this.asking = { kind: deed, path: row.path };
        this.openFiles();
        break;
      case "duplicate":
        void this.duplicate(row.path);
        break;
      case "copy":
        this.copy(row.path);
        break;
      case "paste":
        void this.paste(pasteInto(row));
        break;
      case "save":
        if (row.kind === "file") void this.saveCopy(row.path);
        else void this.saveFolder(row.path);
        break;
      case "versions":
        void this.showVersions(row.path);
        break;
      case "add":
        break;
    }
  }

  /**
   * Where the scripts, the papers and the settings files of the project name a path that is no
   * longer there (renamed, moved or deleted). Nothing is changed unasked: the reader is told,
   * and goes to each place himself, or after a rename or a move has the lines changed with
   * **Change these lines too** (release 0.5, step 35; open decision #394, point 8).
   */
  named = $state<{
    was: string;
    /** The other paths no longer there, where several were moved or deleted at once. */
    also?: string[];
    where: { script: string; line: number; why?: Why }[];
    /** What moved, after a rename or a move: what the lines may be changed to follow. */
    moves?: Moved[];
    /** How many of the lines can be changed. */
    sure?: number;
  } | null>(null);

  /**
   * The lines as **Change these lines too** would change them, shown before they are: each
   * file's text as it was read and as it would stand, the lines changed and the lines left.
   */
  linesShown = $state<{
    files: { file: string; before: string; after: string }[];
    lines: Naming[];
  } | null>(null);

  /** The lines changed, until the note is dismissed: what **Undo** puts back. */
  linesChanged = $state<{
    files: { file: string; before: string; after: string }[];
    count: number;
    /** What is said of files edited between the showing and the change. */
    since: string;
  } | null>(null);

  /**
   * The last change **Change these lines too** made in each file, by its path: where the file
   * is opened afterwards and is still as the change left it, undo puts it back.
   */
  lineChanges = $state<Record<string, { before: string; after: string }>>({});

  /** The folders of the project, each by its path; `""` is the project's own. */
  get folders(): string[] {
    const found: string[] = [""];
    const walk = (nodes: TreeNode[]): void => {
      for (const node of nodes) {
        if (node.kind === "folder" && !own(node.path)) {
          found.push(node.path);
          walk(node.children);
        }
      }
    };
    walk(this.tree);
    return found;
  }

  /** Every file of the project under a path (the path itself, where it is a file; all of them for `""`). */
  #under(path: string): string[] {
    const found: string[] = [];
    const within = (file: string) => path === "" || file === path || file.startsWith(`${path}/`);
    const walk = (nodes: TreeNode[]): void => {
      for (const node of nodes) {
        if (node.kind === "folder") walk(node.children);
        else if (within(node.path)) found.push(node.path);
      }
    };
    walk(this.tree);
    return found;
  }

  /** A file's text as it stands: in the editor where it is open, else in the project. */
  async #textOf(file: string): Promise<string> {
    const buffer = this.buffers[file];
    return buffer?.loaded ? buffer.text : ((await this.project.readText(file)) ?? "");
  }

  /**
   * Where the project's scripts, papers and settings files name paths that moved or are gone:
   * each line that names one, as it stands and as it would stand (`naming.ts`).
   */
  async #naming(moved: readonly Moved[]): Promise<Naming[]> {
    const found: Naming[] = [];
    for (const file of this.#under("").filter((one) => reads(one) && !own(one))) {
      found.push(...namingIn(file, await this.#textOf(file), moved).lines);
    }
    return found;
  }

  /** The note of the lines that name what moved; `null` where none does. */
  async #namedAfter(was: readonly string[], moves: Moved[]): Promise<Workspace["named"]> {
    const lines = await this.#naming(moves);
    const [first, ...rest] = was;
    if (lines.length === 0 || first === undefined) return null;
    return {
      was: first,
      ...(rest.length === 0 ? {} : { also: rest }),
      where: lines.map(placed),
      moves,
      sure: lines.filter((one) => one.now !== null).length,
    };
  }

  /** Write a file's text: as an edit where it is open, else into the project. */
  async #writeText(file: string, text: string): Promise<void> {
    const buffer = this.buffers[file];
    if (buffer?.loaded && !buffer.readOnly) {
      this.edit(file, text);
      return;
    }
    await this.project.writeText(file, text);
    this.session.changed(file);
    this.language?.changed(file);
    this.paperLive?.wrote([file]);
  }

  /**
   * **Change these lines too**: the lines read afresh and shown as they would stand. Nothing
   * is changed yet.
   */
  async showLines(): Promise<void> {
    const moves = this.named?.moves;
    if (moves === undefined) return;
    await this.settle();
    const files: { file: string; before: string; after: string }[] = [];
    const lines: Naming[] = [];
    for (const file of this.#under("").filter((one) => reads(one) && !own(one))) {
      const before = await this.#textOf(file);
      const read = namingIn(file, before, moves);
      lines.push(...read.lines);
      if (read.text !== before) files.push({ file, before, after: read.text });
    }
    if (files.length === 0) {
      // The lines were edited since the note was written: it is written again.
      const named = this.named;
      this.named =
        named === null ? null : await this.#namedAfter([named.was, ...(named.also ?? [])], moves);
      this.status = "no line names it now in a way that can be changed";
      return;
    }
    this.linesChanged = null;
    this.linesShown = { files, lines };
  }

  /** The lines are left as they are: the note lists them as before. */
  leaveLines(): void {
    this.linesShown = null;
  }

  /**
   * The changes shown are made: each file written as it was shown, where it is still as it
   * was read. A file edited meanwhile is left and said. Each file's change is one step of
   * undo in its editor, and **Undo** in the note puts them all back.
   */
  async changeLines(): Promise<void> {
    const shown = this.linesShown;
    if (shown === null) return;
    await this.settle();
    const done: { file: string; before: string; after: string }[] = [];
    const since: string[] = [];
    for (const one of shown.files) {
      if ((await this.#textOf(one.file)) !== one.before) {
        since.push(one.file);
        continue;
      }
      // The file as it was is kept as a version first (step 36; open decision #400).
      await this.#keepVersion(one.file, one.before);
      await this.#writeText(one.file, one.after);
      this.lineChanges[one.file] = { before: one.before, after: one.after };
      done.push(one);
    }
    await this.settle();
    const count = shown.lines.filter(
      (line) => line.now !== null && done.some((one) => one.file === line.file),
    ).length;
    this.linesShown = null;
    this.linesChanged = { files: done, count, since: sinceWords(since) };
    const named = this.named;
    if (named?.moves !== undefined) {
      const left = await this.#naming(named.moves);
      this.named = {
        ...named,
        where: left.map(placed),
        sure: left.filter((one) => one.now !== null).length,
      };
    }
    if (done.length > 0) this.status = changedStatus(count, done.length);
    await this.refresh();
  }

  /**
   * **Undo** in the note: each file changed is put back as it was, where it is still as the
   * change left it. One edited since is left and said.
   */
  async undoLines(): Promise<void> {
    const changed = this.linesChanged;
    if (changed === null) return;
    await this.settle();
    const since: string[] = [];
    for (const one of changed.files) {
      const now = await this.#textOf(one.file);
      if (now === one.after) await this.#writeText(one.file, one.before);
      else if (now !== one.before) since.push(one.file);
      this.lineChanges = Object.fromEntries(
        Object.entries(this.lineChanges).filter(([path]) => path !== one.file),
      );
    }
    await this.settle();
    this.linesChanged = null;
    const named = this.named;
    if (named?.moves !== undefined) {
      this.named =
        (await this.#namedAfter([named.was, ...(named.also ?? [])], named.moves)) ?? null;
    }
    this.status = since.length === 0 ? undoneStatus(changed.count) : sinceWords(since);
    await this.refresh();
  }

  /** The note is dismissed, with what it showed. */
  dismissNamed(): void {
    this.named = null;
    this.linesShown = null;
    this.linesChanged = null;
  }

  // Earlier versions of a file (release 0.5, step 36; open decision #400; `versions.ts`).

  /** When a version of each file was last kept from this page: typing asks the store no oftener than it keeps. */
  #versioned: Record<string, number> = {};

  /** Whether a version is due while one types: none was kept of the file in the last five minutes. */
  #versionDue(path: string, now: number): boolean {
    const last = this.#versioned[path];
    if (last !== undefined && now >= last && now - last < APART) return false;
    this.#versioned[path] = now;
    return true;
  }

  /** Keep a file's text as a version now, whenever the last one was. One that cannot be kept stops nothing. */
  async #keepVersion(path: string, text: string): Promise<void> {
    if (!versioned(path)) return;
    const now = Date.now();
    this.#versioned[path] = now;
    try {
      await this.project.keepVersion(path, text, now);
    } catch {
      // The change goes on: the store of versions is a help, and never in the way.
    }
  }

  /** The file whose earlier versions the window of all the files shows, and they, the latest first. */
  versionsShown = $state<{ path: string; versions: Version[] } | null>(null);
  /** A version set beside the file as it is, line by line (**Compare**). */
  versionCompared = $state<{ at: number; rows: Level[]; changed: number } | null>(null);
  /** What was last done with a version, as a sentence. */
  versionsSaid = $state("");
  /** The restore just made, which **Undo** in its note takes back. */
  versionRestored = $state<{ path: string; before: string; after: string } | null>(null);

  async #versionsOf(path: string): Promise<Version[]> {
    try {
      return await this.project.versions(path, Date.now());
    } catch {
      return [];
    }
  }

  /** **Versions** in a file's menu: its earlier versions, in the window of all the files. */
  async showVersions(path: string): Promise<void> {
    this.problem = "";
    this.asking = null;
    this.making = null;
    this.deletedShown = false;
    this.versionCompared = null;
    this.versionsSaid = "";
    this.versionRestored = null;
    // What was typed a moment ago is saved first, and its version kept.
    await this.settle();
    this.versionsShown = { path, versions: await this.#versionsOf(path) };
    this.openFiles();
  }

  /** Back to the files: the versions are shown no longer. */
  leaveVersions(): void {
    this.versionsShown = null;
    this.versionCompared = null;
    this.versionsSaid = "";
    this.versionRestored = null;
  }

  /** The text of a version of the file shown; where it has gone, that is said and the list read again. */
  async #versionText(path: string, at: number): Promise<string | null> {
    let text: string | null;
    try {
      text = await this.project.versionText(path, at);
    } catch {
      text = null;
    }
    if (text === null) {
      this.versionCompared = null;
      this.versionsSaid = versionsWords.GONE;
      this.versionRestored = null;
      this.versionsShown = { path, versions: await this.#versionsOf(path) };
    }
    return text;
  }

  /** **Compare**: a version beside the file as it is, the lines that differ marked. */
  async compareVersion(at: number): Promise<void> {
    const path = this.versionsShown?.path;
    if (path === undefined) return;
    await this.settle();
    const was = await this.#versionText(path, at);
    if (was === null) return;
    const rows = comparedTexts(was, await this.#textOf(path));
    this.versionCompared = { at, rows, changed: changedIn(rows) };
  }

  /** Back from the comparing to the list of versions. */
  leaveCompare(): void {
    this.versionCompared = null;
  }

  /**
   * **Restore**: the file is put back as a version has it. What it was until now is kept as a
   * version first, so the restore can be undone long after; it is one step of undo in the
   * file's editor, and **Undo** in the note takes it back at once.
   */
  async restoreVersion(at: number): Promise<void> {
    const path = this.versionsShown?.path;
    if (path === undefined) return;
    await this.settle();
    const was = await this.#versionText(path, at);
    if (was === null) return;
    const before = await this.#textOf(path);
    const now = Date.now();
    this.versionCompared = null;
    this.versionRestored = null;
    if (was === before) {
      this.versionsSaid = versionsWords.sameWords(path, at, now);
      return;
    }
    try {
      await this.#keepVersion(path, before);
      await this.#writeText(path, was);
      await this.settle();
    } catch (error) {
      this.problem = error instanceof ProjectError ? error.message : String(error);
      return;
    }
    this.lineChanges[path] = { before, after: was };
    this.versionRestored = { path, before, after: was };
    this.versionsSaid = versionsWords.restoredWords(path, at, now);
    this.status = versionsWords.restoredStatus(path, at, now);
    this.versionsShown = { path, versions: await this.#versionsOf(path) };
    await this.refresh();
  }

  /**
   * **Undo** in the note of a restore: the file is put back as it was before it, where it is
   * still as the restore left it. One edited since is left, and that is said.
   */
  async undoRestore(): Promise<void> {
    const made = this.versionRestored;
    if (made === null) return;
    await this.settle();
    this.versionRestored = null;
    if ((await this.#textOf(made.path)) !== made.after) {
      this.versionsSaid = versionsWords.sinceWords(made.path);
      return;
    }
    await this.#writeText(made.path, made.before);
    await this.settle();
    this.lineChanges = Object.fromEntries(
      Object.entries(this.lineChanges).filter(([path]) => path !== made.path),
    );
    this.versionsSaid = versionsWords.undoneWords(made.path);
    this.status = `${placeOf(made.path).name} is as it was before the restore`;
    if (this.versionsShown?.path === made.path) {
      this.versionsShown = { path: made.path, versions: await this.#versionsOf(made.path) };
    }
    await this.refresh();
  }

  /**
   * What the window keeps by a file's path is kept by its new one: the text open in the
   * editor, its tab, which of its outputs are unfolded, which folders are folded, and the
   * results of its run. `to` is `null` where the path is gone and nothing takes its place.
   */
  #repath(from: string, to: string | null): void {
    const hit = (path: string) => path === from || path.startsWith(`${from}/`);
    const at = (path: string) => (to === null ? null : `${to}${path.slice(from.length)}`);
    // What moves takes the place of anything already kept under its new path.
    const keyed = <T>(record: Record<string, T>): Record<string, T> => {
      const entries = Object.entries(record);
      return Object.fromEntries([
        ...entries.filter(([path]) => !hit(path)),
        ...entries.flatMap(([path, value]): [string, T][] => {
          if (!hit(path)) return [];
          const now = at(path);
          return now === null ? [] : [[now, value]];
        }),
      ]);
    };
    this.buffers = keyed(this.buffers);
    this.diagnostics = keyed(this.diagnostics);
    this.lineErrors = keyed(this.lineErrors);
    this.#told = Object.fromEntries(Object.entries(this.#told).filter(([path]) => !hit(path)));
    this.views.script.unfolded = keyed(this.views.script.unfolded);
    this.views.script.ran = keyed(this.views.script.ran);
    this.views.folded = this.views.folded.flatMap((path) => (hit(path) ? (at(path) ?? []) : path));
    // The record of which script wrote which file follows both.
    const written = repathed(this.#written, from, to);
    if (JSON.stringify(written) !== JSON.stringify(this.#written)) {
      this.#written = written;
      const kept = writeWritten(written);
      this.#saving = this.#saving.then(() => this.project.writeText(WRITTEN, kept));
    }
    // The paper the Paper place has open follows its file, and closes where the file is gone.
    const paper = this.views.paper.open;
    if (paper !== null && hit(paper)) this.views.paper = { ...this.views.paper, open: at(paper) };
    const tab = (one: string): string | null => {
      const path = tabPath(one);
      if (path === null || !hit(path)) return one;
      const now = at(path);
      return now === null ? null : fileTab(now);
    };
    const shown = this.views.active === null ? null : tab(this.views.active);
    this.views.tabs = this.views.tabs.flatMap((one) => tab(one) ?? []);
    // A file that is gone leaves the script's place to the main script, or the first one open.
    // In a project that has no main script, as a study of the example projects has none, it
    // leaves the place to the first of the scripts that are left (release 0.4.1, step 19).
    if (!this.views.tabs.some((one) => tabPath(one)?.endsWith(".zeff"))) {
      const left = this.#under("").flatMap((path) => (hit(path) ? (at(path) ?? []) : path));
      const next = left.includes(MAIN) ? MAIN : (firstScript(left) ?? MAIN);
      this.views.tabs = [fileTab(next), ...this.views.tabs];
    }
    this.views.active =
      shown ??
      (this.views.active !== null && tabPath(this.views.active) === null
        ? this.views.active
        : (this.views.tabs.find((one) => tabPath(one) !== null) ?? null));
    for (const run of [
      this.lastRun,
      this.refusal,
      ...Object.values(this.runsBy),
      ...Object.values(this.askedRuns),
    ]) {
      if (run !== null && hit(run.script)) {
        const now = at(run.script);
        if (now !== null) run.script = now;
      }
    }
    // The run kept of each script follows its script, with its figures and what the Plots
    // place keeps of its plots; a script that is gone takes them with it (open decision
    // #298, point 4).
    const keys = <T>(kept: Record<string, T>): Record<string, T> =>
      Object.fromEntries(
        Object.entries(kept).flatMap(([key, value]) => {
          const now = keyAfter(key, from, to);
          return now === null ? [] : [[now, value]];
        }),
      );
    const names = (ids: string[]) => ids.flatMap((id) => keyAfter(id, from, to) ?? []);
    this.runsBy = keptAfter(this.runsBy, from, to);
    // What the console keeps after a script follows it too.
    this.#kept = keptAfter(this.#kept, from, to);
    this.#askedIn = keptAfter(this.#askedIn, from, to);
    this.#made = keptAfter(this.#made, from, to);
    this.#scriptMade = keptAfter(this.#scriptMade, from, to);
    this.#inView = keptAfter(this.#inView, from, to);
    for (const entry of this.entries) entry.script = at(entry.script) ?? entry.script;
    // What an earlier visit left of a script stays on its page for this visit. The engine's
    // record names the script by the path it then had, so the next visit finds none.
    this.restored = Object.fromEntries(
      Object.entries(keptAfter(this.restored, from, to)).map(([path, run]) => [
        path,
        { ...run, script: path },
      ]),
    );
    this.framesBy = keptAfter(this.framesBy, from, to);
    // The Data place's frames, and what it keeps of each, follow their script too.
    if (this.views.data.frame !== null) {
      this.views.data.frame = keyAfter(this.views.data.frame, from, to);
    }
    this.views.data.hidden = keys(this.views.data.hidden);
    this.views.data.shown = keys(this.views.data.shown);
    this.figures = keys(this.figures);
    this.plotThemes = keys(this.plotThemes);
    this.plotViews = keys(this.plotViews);
    for (const [key, one] of [...this.#wanted.entries()]) {
      const now = pathAfter(one.script, from, to);
      if (now === one.script) continue;
      this.#wanted.delete(key);
      if (now !== null) this.#wanted.set(figureKey(now, one.wanted), { ...one, script: now });
    }
    this.views.plots.order = names(this.views.plots.order);
    this.views.plots.pinned = names(this.views.plots.pinned);
    if (this.views.plots.shown !== null) {
      this.views.plots.shown = keyAfter(this.views.plots.shown, from, to);
    }
    if (this.views.plots.script !== null) {
      this.views.plots.script = pathAfter(this.views.plots.script, from, to);
    }
    if (to === null) {
      // The results of a script that is gone go with it.
      if (this.lastRun !== null && hit(this.lastRun.script)) this.clear();
      if (this.refusal !== null && hit(this.refusal.script)) this.refusal = null;
    }
    if (this.now !== null && hit(this.now.path)) this.now = null;
    if (this.checked !== null && hit(this.checked.script)) this.checked = null;
    if (this.cursor !== null && hit(this.cursor.path)) this.cursor = null;
    this.#keep();
  }

  /** What the last rename or move moved: the file or the folder, and a paper's settings file with it. */
  #moved: Moved[] = [];

  /**
   * Give a file or a folder another path in the project: a new name where it stands, or
   * another folder (open decision #208). What is typed is saved first; what is open follows,
   * with the results of its run; the engine and the language engine forget the old path and
   * are given the new; and where a script names the old path, the reader is told which.
   * Gives the reason, as a sentence, where it cannot be done, and `null` where it was.
   */
  async moveTo(from: string, to: string): Promise<string | null> {
    this.#moved = [];
    if (from === to) return null;
    try {
      await this.#freed();
      await this.settle();
      const folder = (await this.project.kind(from)) === "folder";
      const moves: Moved[] = [{ from, to, folder }];
      await this.project.move(from, to);
      this.#repath(from, to);
      this.session.gone(from);
      this.language?.gone(from);
      // A paper takes its settings file with it (release 0.4, step 20), where the place it
      // goes to has no file of that name: without it the paper would lose its template.
      if (!folder && isPaper(from) && isPaper(to)) {
        const [was, now] = [settingsOf(from), settingsOf(to)];
        if ((await this.project.kind(was)) === "file" && (await this.project.kind(now)) === null) {
          await this.project.move(was, now);
          this.#repath(was, now);
          this.session.gone(was);
          this.session.changed(now);
          moves.push({ from: was, to: now, folder: false });
        }
      }
      await this.refresh();
      for (const path of this.#under(to)) {
        this.session.changed(path);
        this.language?.changed(path);
        // A script open in the editor is known to the language server by its path.
        const buffer = this.buffers[path];
        if (buffer?.loaded) void this.#tell(path, buffer.text);
      }
      // The lines that name the old path are read where the files now stand.
      this.linesShown = null;
      this.linesChanged = null;
      this.#moved = moves;
      this.named = await this.#namedAfter([from], moves);
      this.status =
        placeOf(from).parent === placeOf(to).parent
          ? `renamed to ${placeOf(to).name}`
          : `moved to ${to}`;
      return null;
    } catch (error) {
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * Move several files and folders into one folder, all or none (release 0.4.1, step 8; open
   * decision #394, points 4 and 6: several chosen, or dragged onto a folder). Each is moved
   * as one is (`moveTo`), so what is open follows; where one cannot be, none is. Where the
   * scripts name the old paths the reader is told, in one note for all. Gives the reason, as
   * a sentence, where it cannot be done, and `null` where it was.
   */
  async moveSeveral(paths: readonly string[], folder: string): Promise<string | null> {
    this.problem = "";
    const notes: NonNullable<Workspace["named"]>[] = [];
    const moves: Moved[] = [];
    try {
      await this.settle();
      const made = await this.project.moveAll(paths, folder, async (from, to) => {
        // A paper's settings file has gone with its paper, where both were chosen.
        if ((await this.project.kind(from)) === null && (await this.project.kind(to)) !== null) {
          return;
        }
        const refusal = await this.moveTo(from, to);
        if (refusal !== null) throw new ProjectError(refusal);
        moves.push(...this.#moved);
        if (this.named !== null) notes.push(this.named);
      });
      this.unfoldFolder(folder);
      // The lines are read once more with all that moved, as they stand after the last move.
      this.named =
        notes.length === 0
          ? null
          : await this.#namedAfter(
              notes.map((one) => one.was),
              moves,
            );
      if (made.length > 1) {
        this.status = `moved ${made.length} into ${folder === "" ? "the project's own folder" : folder}`;
      }
      return null;
    } catch (error) {
      // What was moved was moved back: no script names a path that is gone.
      this.dismissNamed();
      await this.refresh();
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * Delete several files and folders, after the one question that counts them (release
   * 0.4.1, step 8; open decision #394, point 6). None is deleted where one of them is what
   * the engine and Zemp open by name. Each is then deleted as one is (`deleteAt`); what lies
   * in a folder that is deleted too goes with its folder. Gives the reason, as a sentence,
   * where it cannot be done, and `null` where it was.
   */
  async deleteSeveral(paths: readonly string[]): Promise<string | null> {
    this.problem = "";
    const each = topmost(paths);
    const kept = each.find((path) => fixed(path));
    if (kept !== undefined) return `Nothing was deleted. ${fixedWhy(kept, "deleted")}`;
    const notes: NonNullable<Workspace["named"]>[] = [];
    const taken: Deleted[] = [];
    let gone = 0;
    for (const path of each) {
      const refusal = await this.deleteAt(path);
      // **Undo** takes back all that this one delete took, the first of them too.
      if (this.justDeleted !== null) taken.push(...this.justDeleted);
      if (taken.length > 0) this.justDeleted = [...taken];
      if (refusal !== null) {
        return gone === 0
          ? refusal
          : `${gone} of the ${each.length} ${gone === 1 ? "was" : "were"} deleted, and then: ${refusal}`;
      }
      gone += 1;
      if (this.named !== null) notes.push(this.named);
    }
    const [first, ...rest] = notes;
    this.named =
      first === undefined
        ? null
        : {
            was: first.was,
            ...(rest.length === 0 ? {} : { also: rest.map((one) => one.was) }),
            where: notes.flatMap((one) => one.where),
          };
    if (gone > 1) this.status = `deleted ${gone} files and folders`;
    return null;
  }

  /** How many files a path of the project is: one, or those a folder holds. */
  filesAt(path: string): number {
    return this.#under(path).length;
  }

  /**
   * Make a copy of a file or a folder beside it, under a name with "copy" in it (open decision
   * #208). What is typed is saved first, so a script copied is the script as it stands.
   */
  async duplicate(path: string): Promise<void> {
    this.problem = "";
    try {
      await this.#freed();
      await this.settle();
      const made = await this.project.duplicate(path);
      await this.refresh();
      for (const file of this.#under(made)) {
        this.session.changed(file);
        this.language?.changed(file);
      }
      this.status = `copied as ${placeOf(made).name}`;
    } catch (error) {
      this.problem = error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * What is in Recently deleted, the last deleted first (release 0.5, step 34; open decision
   * #394, point 7): each file or folder deleted in the last 30 days.
   */
  recentlyDeleted = $state<Deleted[]>([]);
  /** What the delete just made took, which **Undo** in its note puts back. */
  justDeleted = $state<Deleted[] | null>(null);
  /** A file or a folder that could not be kept in Recently deleted: it may be deleted for good. */
  unkept = $state<string | null>(null);
  /** Whether the window of all the files shows Recently deleted in place of the files. */
  deletedShown = $state(false);
  /** What was last done in Recently deleted, as a sentence. */
  deletedSaid = $state("");

  /** Read Recently deleted again; what has had its 30 days goes first. */
  async countDeleted(): Promise<void> {
    try {
      this.recentlyDeleted = await this.project.deleted(Date.now());
    } catch {
      this.recentlyDeleted = [];
    }
    const there = this.recentlyDeleted.map((one) => one.id);
    if (this.justDeleted?.some((one) => !there.includes(one.id)) === true) this.justDeleted = null;
  }

  /** Show Recently deleted in the window of all the files, which opens for it. */
  async showDeleted(): Promise<void> {
    this.problem = "";
    this.asking = null;
    this.making = null;
    this.leaveVersions();
    this.deletedSaid = "";
    await this.countDeleted();
    this.deletedShown = true;
    this.openFiles();
  }

  /**
   * Delete a file, or a folder with all it holds (open decision #208), into Recently deleted
   * (#394, point 7), where it is kept for 30 days. What was open of it leaves the editor, the
   * results of a script deleted go with it, the engine and the language engine forget it,
   * and where a script names it the reader is told which. Gives the reason, as a sentence,
   * where it cannot be done, and `null` where it was. Where it could not be kept, it is where
   * it was, and the reader may delete it for good (`unkept`).
   */
  deleteAt(path: string): Promise<string | null> {
    return this.#delete(path, true);
  }

  /** Delete for good what could not be kept in Recently deleted: it cannot be brought back. */
  async deleteUnkept(): Promise<string | null> {
    const path = this.unkept;
    if (path === null) return null;
    this.unkept = null;
    this.problem = "";
    const refusal = await this.#delete(path, false);
    if (refusal !== null) this.problem = refusal;
    return refusal;
  }

  /** The deletions asked for and not yet answered. */
  #deleting: Promise<unknown> = Promise.resolve();

  /**
   * The deletions on their way have answered. Whatever puts a file under a name waits for
   * this first, so that a name a deletion is about to free is free when it is asked for. A
   * file deleted and one of its name added at once was refused as already in the project,
   * the deletion having first to read which lines name the file (found on GitHub's machine
   * after release 0.5, step 38).
   */
  #freed(): Promise<unknown> {
    return this.#deleting;
  }

  #delete(path: string, keep: boolean): Promise<string | null> {
    const answered = this.#deleteNow(path, keep);
    const before = this.#deleting;
    this.#deleting = answered.then(
      () => before,
      () => before,
    );
    return answered;
  }

  async #deleteNow(path: string, keep: boolean): Promise<string | null> {
    this.unkept = null;
    this.justDeleted = null;
    try {
      await this.settle();
      const folder = (await this.project.kind(path)) === "folder";
      const naming = (await this.#naming([{ from: path, to: null, folder }]))
        .filter((one) => one.file !== path && !one.file.startsWith(`${path}/`))
        .map((one) => ({ script: one.file, line: one.line }));
      this.linesShown = null;
      this.linesChanged = null;
      const kept = keep ? await this.project.keepDeleted(path, Date.now()) : null;
      const gone = kept === null ? await this.project.remove(path) : kept.files;
      this.#repath(path, null);
      this.session.gone(path);
      this.language?.gone(path);
      await this.refresh();
      // The script now shown, where the one shown went, is read if it was not open before.
      const shown = this.activePath;
      if (shown !== null) await this.#load(shown);
      this.named = naming.length === 0 ? null : { was: path, where: naming };
      this.status = folder
        ? `deleted ${placeOf(path).name} and the ${gone === 1 ? "file" : `${gone} files`} in it`
        : `deleted ${placeOf(path).name}`;
      await this.countDeleted();
      this.justDeleted = kept === null ? null : [kept];
      return null;
    } catch (error) {
      if (error instanceof NotKept) this.unkept = error.path;
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * Put a file or a folder back from Recently deleted: to its place, or beside what has
   * taken its name. The engine and the language engine are given its files again. Gives the
   * reason where it cannot be done, and `null` where it was.
   */
  async putBack(id: string): Promise<string | null> {
    this.problem = "";
    try {
      await this.#freed();
      await this.settle();
      const put = await this.project.putBack(id);
      await this.refresh();
      for (const file of this.#under(put.path)) {
        this.session.changed(file);
        this.language?.changed(file);
      }
      this.unfoldFolder(placeOf(put.path).parent);
      await this.countDeleted();
      this.deletedSaid = besideWords(put);
      this.status = deletedStatus(put);
      return null;
    } catch (error) {
      await this.countDeleted();
      return error instanceof ProjectError ? error.message : String(error);
    }
  }

  /**
   * **Undo** in the note after a delete: all it took is put back, the last taken first, so
   * that a file lies in its folder again. Gives the reason where one cannot be put back.
   */
  async undoDelete(): Promise<string | null> {
    const taken = this.justDeleted;
    if (taken === null) return null;
    this.justDeleted = null;
    const said: string[] = [];
    for (const one of [...taken].reverse()) {
      const refusal = await this.putBack(one.id);
      if (refusal !== null) {
        this.problem = refusal;
        return refusal;
      }
      if (this.deletedSaid !== "") said.push(this.deletedSaid);
    }
    this.deletedSaid = said.join(" ");
    // The lines that named what was deleted name it again.
    this.dismissNamed();
    if (taken.length > 1) this.status = `put back ${taken.length} files and folders`;
    return null;
  }

  /** Delete one thing of Recently deleted for good: it cannot be brought back. */
  async deleteForGood(id: string): Promise<void> {
    this.problem = "";
    try {
      const went = await this.project.deleteForGood(id);
      this.deletedSaid = went === null ? "" : `${placeOf(went.path).name} was deleted for good.`;
    } catch (error) {
      this.problem = error instanceof Error ? error.message : String(error);
    }
    await this.countDeleted();
  }

  /** **Empty**: everything in Recently deleted goes for good. */
  async emptyDeleted(): Promise<void> {
    this.problem = "";
    try {
      const went = await this.project.emptyDeleted();
      this.deletedSaid =
        went.items === 0
          ? ""
          : `Recently deleted was emptied: ${went.items === 1 ? "1 file or folder" : `${went.items} files and folders`} deleted for good.`;
    } catch (error) {
      this.problem = error instanceof Error ? error.message : String(error);
    }
    await this.countDeleted();
  }

  /** Show what a folder holds, where it is folded away. */
  unfoldFolder(path: string): void {
    if (path !== "" && this.views.folded.includes(path)) this.toggleFolder(path);
  }
}
