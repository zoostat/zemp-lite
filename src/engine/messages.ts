// The messages the interface and the engine's worker exchange (`worker/js/host.mjs`; Engine
// and Project Specification, section 8.3, point 7), as types. The interface sends Zeff source
// text and receives what the engine printed, the frames a run left and the files it wrote:
// it never calls the engine in any other way (Zemp Specification, section 1, principle 2).
import type { Stand } from "../plots/graph";
import type { Writes } from "../plots/saving";
import type { Frame, Scene } from "../plots/scene";
import type { HelpRecord } from "../help/record";

/** A frame a run's bindings hold, as the outcome of the run lists it. */
export interface FrameInfo {
  name: string;
  rows: number;
  variables: number;
}

/**
 * One statement of a script as the engine reads it: the lines it begins and ends on, counted
 * from 1, and its kind. A chain written over several lines is one statement.
 */
export interface Ranged {
  line: number;
  end: number;
  kind: "statement" | "function" | "use";
}

/**
 * One statement of a run, as its outcome gives it: its range; the name it binds and the type
 * the engine names for what it makes (`Frame`, `RegFit`, `Plot`), where the engine knows
 * them; whether it ran, and what it printed and said; for a frame bound by `let`, its rows and
 * variables, and the bytes the engine counts for it. Every word and number is the engine's.
 */
export interface StatementInfo extends Ranged {
  name: string | null;
  type: string | null;
  ran: boolean;
  /**
   * Whether its result was read from the result cache and not computed (release 0.5, step
   * 27; open decision #424); left out, it was computed.
   */
  cached?: boolean;
  stdout: string;
  stderr: string;
  frame: { rows: number; variables: number } | null;
  memory: { own: number; kept: number } | null;
  /**
   * The dimensions of what the statement made, as the engine's own facts of its result give
   * them (open decision #175, C5; from Zeff 0.9.0), each `null` where the result has none: the
   * rows and the columns of a frame or of a table; the length of a column or of a list; the
   * observations a fit or a test used.
   */
  rows: number | null;
  columns: number | null;
  length: number | null;
  n: number | null;
  /**
   * Where the statement stopped the run: the engine's own record of the error, with its code,
   * its message, its place, its advice and its chain of calls as fields (C22).
   */
  error: Record<string, unknown> | null;
}

/**
 * The plot a statement of the last run made, laid out by the engine on a page of a size
 * without a new run (open decision #197; from Zeff 0.9.0): the figure as an SVG; or, where the
 * engine will not draw it at that size, its words; or not held, where the engine's last run
 * was not of the text asked about (`ran` is then false) or the statement gave no plot of its
 * own.
 */
export interface LaidOut {
  /** Whether the engine's last run was of the text asked about. */
  ran: boolean;
  held: boolean;
  svg: string | null;
  message: string;
  /**
   * Of a plot that is held (Zeff 0.10.0, open decision #349, point 4): the theme it is laid
   * out in, whether in that theme's dark form, and whether its script names a theme. A plot
   * whose script names none is laid out in `screen` where a form of it was asked for.
   */
  theme?: string;
  dark?: boolean;
  themed?: boolean;
  /** Of a figure asked for under a view: where its panels and its keys stand on the page. */
  frame?: Frame;
  /** Of a diagram asked for under a view: where its nodes and its edges stand on the page. */
  graph?: Stand;
}

/**
 * The scene of a plot a statement of the last run made (open decision #350): the engine's own,
 * and for each layer the script wrote whether its marks are spread at random. `scene` is null
 * where the engine holds no plot for the statement (`ran` and `held` as `LaidOut` has them)
 * or cannot view it so, which `message` then says.
 */
export interface SceneOf {
  ran: boolean;
  held: boolean;
  scene: Scene | null;
  jitter: boolean[] | null;
  message: string;
}

/** A form of the theme `screen`: the app's own light or dark. */
export type ScreenForm = "light" | "dark";

/**
 * A section of a script as the engine reads it (open decision #178; from Zeff 0.9.0, what its
 * language server reports as the outline): the line of its heading and its last line, counted
 * from 1; its level, 1 for `// # Title` and 2 for `// ## Title`; and its title.
 */
export interface Sectioned {
  line: number;
  end: number;
  level: 1 | 2;
  title: string;
}

/**
 * What a statement of the last run printed, made again at another width without a new run
 * (open decision #175, C6; from Zeff 0.9.0): the line the statement begins on, and its print.
 */
export interface Reprinted {
  line: number;
  stdout: string;
}

/** The engine's check of a text, as `zeff check` makes it. */
export interface Checked {
  /** 1 where it found an error, 0 otherwise. */
  exitCode: number;
  /** All it says, as `zeff check` writes it. */
  said: string;
  /** What it found, as `zeff check` writes it, without its last line. */
  found: string;
  /** Its last line: "checked scripts/main.zeff: no problems", "scripts/main.zeff: 1 error, 0 warnings". */
  summary: string;
  /** Each finding as the engine's own record of it. */
  findings: Record<string, unknown>[];
  /** The statements of the text, as the engine reads them. */
  ranges: Ranged[];
}

/**
 * What one statement needs, from the engine's dependency graph: the line it begins on, the
 * name it makes, the lines of the statements it reads from, whether it sets the seed, and the
 * lines of every statement it rests on, itself included.
 */
export interface Needs {
  line: number;
  makes: string | null;
  reads: number[];
  seeds: boolean;
  /** Whether it draws from the run's stream of random numbers, itself or through a function. */
  draws: boolean;
  /** Whether it writes a file (`save`, `export`), itself or through a function. */
  writes: boolean;
  needs: number[];
  /**
   * The lines a run of it alone runs, itself included: what it rests on and, where any of that
   * draws, every statement before it that draws, so that it draws the numbers it draws in a
   * run of the whole script.
   */
  runs: number[];
}

/** A code's explained page, as `zeff explain <code> --format json` gives it. */
export interface ExplainedPage {
  code: string;
  kind: string;
  title: string;
  /** The page as `zeff explain <code>` prints it. */
  text: string;
}

/** The codes of one family, as `zeff explain` lists them: its pattern, what it is of, its codes. */
export interface CodeFamily {
  /** The family's pattern, as `Z01xx`. */
  name: string;
  /** What the family is of, in the engine's words: "Names: variables, bindings, …". */
  area: string;
  codes: { code: string; kind: string; title: string }[];
}

/**
 * The index of the methods (open decision #211, stage 2; Zeff 0.10.0): the engine's version
 * and its topics in order, each with its methods, each by its name, its file name, its one
 * line and the call it is written with.
 */
export interface MethodsIndex {
  version: string;
  topics: {
    name: string;
    slug: string;
    methods: { name: string; slug: string; summary: string; call: string }[];
  }[];
}

/** An example of a method's page or a language page: its statements, then what they print. */
export interface EngineExample {
  code: string[];
  output: string[];
}

/** A line of a table setting Zeff beside R and Stata. */
export interface Counterpart {
  zeff: string;
  r: string;
  stata: string;
}

/** A method's page as the engine gives it, every part apart, and `text` as it prints. */
export interface MethodPage {
  name: string;
  slug: string;
  topic: string;
  topic_slug: string;
  summary: string;
  call: string;
  about: string[];
  example: EngineExample | null;
  /** The functions it uses, each with what it is called on, its one line and the options used. */
  uses: {
    function: string;
    on: string | null;
    summary: string;
    options: { name: string; text: string }[];
  }[];
  counterparts: Counterpart[];
  counterparts_note: string[];
  /** Other methods, by their names. */
  see_also: string[];
  text: string;
}

/** The pages of the language (#211, item 8), each with the words of the language it is found by. */
export interface LanguageIndex {
  version: string;
  pages: { name: string; slug: string; summary: string; words: string[] }[];
}

/** A page of the language as the engine gives it, every part apart, and `text` as it prints. */
export interface LanguagePage {
  name: string;
  slug: string;
  summary: string;
  about: string[];
  example: EngineExample | null;
  rules: string[];
  counterparts: Counterpart[];
  counterparts_note: string[];
  /** The functions it names, each with what it is called on and its one line. */
  functions: { name: string; on: string | null; summary: string }[];
  words: string[];
  text: string;
}

/**
 * A name of R or of Stata that a function answers to for a reader coming from either: what is
 * typed (`feols`), how the engine's page or catalogue writes it (`fixest::feols()`), and
 * which of the two gave it: the page's table under Coming from R or Stata, or the
 * catalogue's column of equivalents.
 */
export interface ForeignName {
  of: "R" | "Stata";
  name: string;
  shown: string;
  from: "page" | "catalogue";
}

/**
 * A function of the index of the help: its name, its one line, and its R and Stata names;
 * and what tells it from another function of its name (open decision #215): the line its page
 * gives under Usage, whether it is written after the value it is called on
 * (`data.histogram(var)`) or before its values (`min(a, b, ...)`), and that first value, by
 * the name the usage writes it with and its type; none where the function takes no value.
 */
export interface IndexedFunction {
  name: string;
  summary: string;
  usage: string;
  method: boolean;
  first: { name: string; type: string } | null;
  /**
   * What the function is called on, in the engine's words: `of a frame`, `of a result`. They
   * tell two functions of one name apart, and `zeff help summary of a frame` takes them back
   * (Zeff 0.10.0).
   */
  called: string;
  names: ForeignName[];
}

/** A package of the index: its tier, and its functions in the order `zeff help` lists them. */
export interface IndexedPackage {
  name: string;
  tier: number;
  functions: IndexedFunction[];
}

/** A shipped dataset: the name `dataset` takes, and the title and one line of its page. */
export interface IndexedDataset {
  name: string;
  title: string;
  summary: string;
}

/**
 * The index of the help (Zemp Specification, section 15, the row of 0.2.3; #211): the
 * engine's version, the packages it ships in the tiers' order, and the shipped datasets.
 * Every word is the engine's.
 */
export interface HelpIndex {
  engine: string;
  packages: IndexedPackage[];
  datasets: IndexedDataset[];
}

/**
 * The small distribution in a column's header, from the engine: for a number, a date or a
 * time, the count in each bin of the histogram it draws where a script asks for none, with
 * where the bins begin and how wide each is; for a category, a truth value, or a text or a
 * whole number of few values, the count of each value, by the cell the engine prints for it.
 */
export interface Bars {
  counts: number[];
  start?: number;
  width?: number;
  levels?: string[];
}

/** A variable of a frame as the data viewer shows it. */
export interface Variable {
  name: string;
  type: string;
  label: string;
  missing: number;
  /**
   * The unit and the measure the data carries for it (`unit`, as text; `measure`, one of
   * `nominal`, `ordinal`, `scale`), each empty where it carries none; and whether it is a
   * category whose levels are in an order (open decision #209; release 0.3, step 21).
   */
  unit: string;
  measure: string;
  ordered: boolean;
  /** Whether its cells line up on the right, as the engine prints them. */
  right: boolean;
  /** A category's contrast, as the engine names it; `null` for another type. */
  contrast: string | null;
  bars: Bars | null;
  /** A whole-number variable of few values: each value, and the cell printed for it. */
  codes: { code: number; shown: string }[] | null;
  /** The value labels it carries, each value with its label, whatever its type; if any. */
  labels?: [value: string, label: string][];
  /** The codes its missing values had in the file it was read from (`.a` of Stata), if any. */
  missingCodes?: string[];
}

/** The answer to a filter: whether the engine ran it, how many rows it kept, and what it said. */
export interface Filtered {
  ok: boolean;
  rows: number;
  said: string;
  /** Whether the filter was stopped before it had kept its rows (release 0.5, step 28). */
  stopped?: boolean;
}

/** A column of a data file, as the import preview shows it. */
export interface PreviewedVariable {
  name: string;
  type: string;
  missing: number;
  right: boolean;
  /** What a file of labelled data carries for it (step 21), each only where it has one. */
  label?: string;
  labels?: [value: string, label: string][];
  missingCodes?: string[];
}

/**
 * A data file read for the import preview (release 0.5, step 19): whether the engine read it
 * with the choices of the statement; then how many rows it has, each variable with its type,
 * its count of missing values and its side, and its first rows, each cell as the engine prints
 * it and `null` where it is missing; and all the engine said of the statement, as it wrote it.
 */
export interface Previewed {
  ok: boolean;
  total: number;
  variables: PreviewedVariable[];
  rows: (string | null)[][];
  said: string;
  /** The files of a zip archive, by their paths in it, where it was looked into (step 22). */
  members?: string[];
  /** The arrays of records of a JSON file that is not one itself, each by its path. */
  arrays?: string[];
  /** The first lines of a text that may be of fixed width, and the characters of its longest. */
  lines?: string[];
  longest?: number;
  /** The names of a workbook's sheets, in its order, where they were asked for (step 20). */
  sheets: string[];
}

/**
 * A bug report of a script's failure, as `zeff report-bug` builds it, or why there is none:
 * the file's name, the report, its kind (`error`, `internal error`) and code, and how many
 * statements it keeps of how many.
 */
export type Report =
  | {
      ok: true;
      kind: string;
      code: string | null;
      name: string;
      text: string;
      kept: number;
      of: number;
      reduced: boolean;
    }
  | { ok: false; message: string };

/**
 * A run recorded in the project, as `zeff runs list --format json` gives it (release 0.5,
 * step 25): its name, which is its folder's; its script; the day and the time it began, none
 * for a run with no clock; the engine's version; how it ended, in the engine's words; how many
 * statements its script had and how many ran; and how long it took, in microseconds.
 */
export interface RunListed {
  run: string;
  script: string;
  on: string | null;
  at: string | null;
  engine: string;
  exit_code: number;
  ended: string;
  statements: number | null;
  ran: number | null;
  duration_us: number | null;
}

/** What the worker adds for a list in an interface: when the run began, its warnings and errors, and whether what it printed is kept. */
export interface RunMore {
  run: string;
  /** When it began, in the engine's words for a day; `null` for a run with no clock. */
  began: string | null;
  warnings: number;
  errors: number;
  output: boolean;
}

/** The runs recorded in a project, the latest first: what `zeff runs list` prints, and the same as data. */
export interface RunsListed {
  text: string;
  list: { runs: RunListed[] };
  more: RunMore[];
}

/** A statement of a recorded run as its output file has it: its lines, and what it printed and said. */
export interface StatementKept {
  line: number;
  end_line: number;
  ran: boolean;
  stdout: string;
  stderr: string;
}

/**
 * One recorded run: what `zeff runs show` prints of it; what its statements printed and said,
 * `null` once the engine has let that go; and the script's text, where the file stands as it
 * stood at the run, `null` where it has changed since. Or the engine's reason where there is
 * no such run.
 */
export type RunShown =
  | {
      ok: true;
      run: string;
      text: string;
      output: { statements: StatementKept[] } | null;
      script_text: string | null;
    }
  | { ok: false; message: string };

/** A script of a replication package, as `zeff verify --format json` gives it. */
export interface VerifiedScript {
  script: string;
  /** The author's run it was compared with. */
  run: string;
  ran: boolean;
  results?: number;
  files_written?: number;
  messages?: number;
  differences?: { part: string; sentence: string }[];
  /** Why it was not run. */
  why?: string;
  advice: string[];
}

/** What `zeff verify --format json` gives. */
export interface VerifyReport {
  verdict: string;
  exit_code: number;
  pinned: string;
  engine: string;
  scripts: VerifiedScript[];
  unrecorded: string[];
  external_steps: number;
  without_words: boolean;
}

/**
 * A replication package verified (release 0.5, step 31): the verdict's words, one of the
 * engine's four, its exit code, what `zeff verify` prints and what it gives as JSON; or why
 * the package cannot be verified at all, in the engine's words, with the engine it pins and
 * the engine here where that is the reason.
 */
export type Verified =
  | { ok: true; verdict: string; exit_code: number; text: string; report: VerifyReport }
  | { ok: false; message: string; pinned?: string; engine?: string };

/** Two recorded runs compared: what `zeff runs diff` prints, and whether they agree; or why not. */
export type RunsCompared =
  | { ok: true; text: string; diff: { agree: boolean; differences: unknown[] } }
  | { ok: false; message: string };

/**
 * A statement of a script's last output, as the engine's output file has it (release 0.5,
 * step 26): its lines; whether it ran; the name it binds and the engine's facts of its
 * result; what it printed and said; where it stopped the run, the engine's record of the
 * error; how long it took, in millionths of a second; and the run it is from.
 */
export interface StatementLast extends StatementKept {
  name: string | null;
  type: string | null;
  rows: number | null;
  columns: number | null;
  length: number | null;
  n: number | null;
  error: Record<string, unknown> | null;
  duration_us: number | null;
  run: string | null;
}

/**
 * The last output of a script, for its page when a project is opened (open decision #179;
 * release 0.5, step 26): what the engine gives of the last recorded run of the script, or
 * `null` where none is recorded with its output; when each run named there began, in the
 * engine's words for a day; and the script as it ran, or `null` where neither the file nor
 * the text the interface kept is that text.
 */
export interface LastOutput {
  last: { run: string | null; exit_code: number; statements: StatementLast[] } | null;
  began: Record<string, string>;
  script_text: string | null;
}

/**
 * Why a statement's result in the last output no longer stands, as the engine says it (open
 * decision #175, C3): `statement`, it is new or edited; `reads`, it reads the binding `name`
 * of the statement at `line`, which does not stand; `file`, the file at `path` holds other
 * bytes or is gone; `function`, the project's function `name` is another; `seed`, the seed or
 * the statements that draw before it are not those that were; `meaning`, a name in it now
 * stands for something else; `project`, its value holds a place of the project's code, which
 * has changed; `setting`, the engine, the edition or the way the run is asked for is another;
 * `not_run`, it did not run.
 */
export interface StandingReason {
  what: string;
  name?: string | null;
  line?: number;
  index?: number;
  path?: string;
}

/** One statement of a script as it stands, as the engine judges it against the last output. */
export interface StatementStanding {
  index: number;
  line: number;
  end_line: number;
  name: string | null;
  /** Whether what the last output shows of it is still the result of the code. */
  stands: boolean;
  /** Whether a run would read its result from the cache. */
  kept: boolean;
  /** The statement of the last output it was, by its place there from 1, and the run it ran in. */
  was: { index: number; run: string | null } | null;
  reasons: StandingReason[];
}

/**
 * Whether each statement's result still stands (release 0.5, step 27): the engine's answer
 * for a script as it stands, against its last recorded output. `checked` is false, with no
 * statement, where the text does not check or the project cannot be read; `run` names the
 * run the last output is of, or is `null` where the script has none.
 */
export interface Standing {
  checked: boolean;
  run: string | null;
  statements: StatementStanding[];
}

/** How the data viewer shows a frame: kept to the rows of a condition, sorted, searched. */
export interface View {
  where: string;
  sort: { variable: string; desc: boolean } | null;
  search: string;
}

/**
 * Rows of a frame of the last run, for the data viewer: the engine's header line of the frame
 * and its count of rows; how many rows the view keeps; each variable; the rows of the view
 * from `offset`, each cell as the engine prints it; and the answer to the view's filter.
 */
export interface Rows {
  name: string;
  header: string;
  total: number;
  kept: number;
  offset: number;
  variables: Variable[];
  rows: string[][];
  filter: Filtered | null;
}

/** What the worker tells while a run goes. */
export type RunEvent =
  /** First, before any statement: the statements of the text, as the engine reads them. */
  | { type: "ranges"; statements: Ranged[] }
  /** A statement is about to run: which, counted from 1, of how many, and the line it begins on. */
  | { type: "started"; statement: number; of: number; line: number }
  /** The statement ran, or stopped with an error. */
  | { type: "finished"; statement: number; of: number; line: number; failed: boolean }
  /** A pass of a loop, with the number of passes where the loop knows it. */
  | { type: "pass"; pass: number; of: number | null; line: number }
  /** A piece of what the run prints (`stdout`) and says (`stderr`: warnings, notes, errors). */
  | { type: "output"; stdout: string; stderr: string };

/**
 * A plot a statement of a run made, as the engine lists it: the line, the name that binds it,
 * its marks (`diagram` for a causal graph drawn, which has no marks), and its theme. From Zeff
 * 0.10.0 (open decision #349, point 4) the list also says whether the script gives the plot a
 * theme (`themed`: it calls `theme`), and `mode` where the theme is in its dark form; a plot
 * its script gives no theme is listed with `journal`, the theme `export` writes it in, and is
 * the one the app may draw in the theme `screen`, in the app's own light or dark.
 */
export interface PlotInfo {
  line: number;
  name: string | null;
  kind: string;
  theme: string;
  themed: boolean;
  mode?: "dark";
}

/**
 * How an example of Help ended (release 0.3, step 8): run in a session of its own in the
 * worker, which sees the datasets the engine ships and the small files its pages read, and
 * nothing of the reader's project.
 */
export interface ExampleOutcome {
  exitCode: number;
  /** Everything it printed, and everything it said. */
  stdout: string;
  stderr: string;
  /** Each statement of its text, with what it printed, said and made. */
  statements: StatementInfo[];
  /** The plots its statements made, each asked for by its line. */
  plots: PlotInfo[];
  /**
   * `slow` where it ran beyond its time and was stopped before its next step; `asked` where
   * the interface stopped it; `null` where it ran to its end.
   */
  stopped: "slow" | "asked" | null;
}

/** A message the interface sends. Each carries an `id`, which its answer carries back. */
export type Request =
  /**
   * A project opened. `cancel`: its cancel flag, where it lies in memory shared with the
   * worker. `budget`: the bytes its runs, its filters and its reports may use, where the app
   * around the engine gives them (release 0.5, step 7); a browser's worker reckons its own.
   */
  | {
      type: "open";
      name: string;
      cancel: SharedArrayBuffer | null;
      budget?: number;
      keptFrom?: number;
    }
  /**
   * An example of Help, run in a session of its own; needs no project. `limit`: the
   * milliseconds after which it is stopped; `cancel`: a flag of its own.
   */
  | {
      type: "example";
      text: string;
      width: number;
      limit: number;
      cancel: SharedArrayBuffer | null;
    }
  | { type: "examplePlot"; line: number; width: number; height: number; screen?: ScreenForm }
  | { type: "file"; path: string; bytes: Uint8Array }
  | { type: "remove"; path: string }
  /**
   * `width`: the characters tables are printed at; 0 or none for the engine's own, 118.
   * `only`: the lines of the statements to run alone, the others blanked.
   * `aside`: a run for the plots of its script alone (open decision #298): the engine keeps
   * them, and leaves the frames and the prints of the last run as they were.
   * `record`: the run is recorded in the project, as `zeff run` records one (release 0.5,
   * step 24): a whole run alone, and none made aside.
   * `fresh`: the run reads no result kept of an earlier run (step 27).
   */
  | {
      type: "run";
      script: string;
      text: string;
      width?: number;
      only?: number[];
      aside?: boolean;
      record?: boolean;
      fresh?: boolean;
    }
  | { type: "check"; script: string; text: string }
  | { type: "printedAt"; script: string; text: string; width: number }
  | {
      type: "plotSvg";
      script: string;
      text: string;
      line: number;
      width: number;
      height: number;
      /** The form of `screen` a plot whose script names no theme is drawn in; none: its own theme. */
      screen?: ScreenForm;
      /** The JSON of a view the plot is drawn under; the answer then has the layout's frame. */
      view?: string;
    }
  | { type: "plotScene"; script: string; text: string; line: number; view: string }
  | { type: "plotWrites"; script: string; text: string; line: number; view: string }
  | { type: "explain"; code: string }
  | { type: "language"; body: string }
  /**
   * The help page of a name; with `script`, a function that script defines itself first
   * (its text as it stands in the editor), as the language server's hover says it.
   */
  | { type: "help"; name: string; script?: { path: string; text: string } }
  | { type: "helpIndex" }
  | { type: "codes" }
  | { type: "methodsIndex" }
  | { type: "methodPage"; name: string }
  | { type: "languageIndex" }
  | { type: "languagePage"; name: string }
  | {
      type: "rows";
      name: string;
      offset: number;
      limit: number;
      sort?: string;
      desc?: boolean;
      filtered?: boolean;
      search?: string;
    }
  | { type: "filter"; name: string; condition: string }
  /** Read a data file by the statement that binds `call`, apart from the runs of the page. */
  | {
      type: "importPreview";
      script: string;
      call: string;
      rows: number;
      look?: string;
      member?: string;
    }
  | { type: "vars"; script: string; text: string }
  | { type: "report"; script: string; text: string }
  /** The runs recorded in the project, one of them, and two of them compared (step 25). */
  | { type: "runs" }
  | { type: "runShown"; run: string }
  | { type: "runsCompared"; first: string; second: string }
  | { type: "verify"; shown: string; runs: string[] }
  /** The last output of a script, for its page when a project is opened (step 26). */
  | { type: "lastOutput"; script: string; kept: string | null }
  | { type: "standing"; script: string; text: string; width: number }
  | { type: "dependencies"; script: string; text: string }
  /** The statements of a text as the engine reads them, without running it. */
  | { type: "statements"; script: string; text: string }
  | { type: "frame"; name: string }
  | { type: "read"; path: string }
  /** The three files of the engine's build, each by its name and whether the engine waits for it. */
  | { type: "engineFiles" }
  /** One of the three, as its bytes: the engine takes it whole or refuses it. */
  | { type: "supply"; which: EngineFile; bytes: Uint8Array };

/**
 * A file of the engine's build that the engine a browser is sent is without (Zeff 0.11.0;
 * open decision #384, point 2): its full help pages, its sample datasets, and its large
 * readers and writers (Parquet, Excel and OpenDocument workbooks, Arrow packed with zstd).
 */
export type EngineFile = "help" | "data" | "readers";

/** Such a file as the engine asks for it: by its name, and whether the engine is still without it. */
export interface Awaited {
  name: string;
  waiting: boolean;
}

/** The worker's answer to a request. */
export type Reply =
  | { type: "opened"; name: string }
  /** `readers`: the file is of a format the readers' file reads, and the engine is without it. */
  | { type: "filed"; path: string; readers?: boolean }
  | { type: "engineFiles"; help: Awaited; data: Awaited; readers: Awaited }
  | { type: "supplied"; which: EngineFile; name: string }
  | { type: "removed"; path: string; was: boolean }
  | {
      type: "done";
      exit_code: number;
      stdout: string;
      stderr: string;
      statements: StatementInfo[];
      frames: FrameInfo[];
      written: string[];
      /** The files of the run's record, where it was recorded, and those of earlier runs it let go. */
      recorded?: string[];
      let_go?: string[];
      /** The run stopped for want of the readers' file (Z0723), which the engine is without. */
      readers?: boolean;
      /** It stopped for want of the sample datasets (Z0721), which the engine is without. */
      data?: boolean;
      /** It printed a help page without the rest of it, the engine being without its help file. */
      help?: boolean;
    }
  | {
      type: "exampleDone";
      exit_code: number;
      stdout: string;
      stderr: string;
      statements: StatementInfo[];
      plots: PlotInfo[];
      stopped: "slow" | "asked" | null;
      /** As `done` has them: what the example wanted of a file the engine is without. */
      readers?: boolean;
      data?: boolean;
      help?: boolean;
    }
  | { type: "statements"; statements: Ranged[]; sections: Sectioned[] }
  | {
      type: "checked";
      exit_code: number;
      said: string;
      found: string;
      summary: string;
      findings: Record<string, unknown>[];
      ranges: Ranged[];
    }
  | { type: "dependencies"; statements: Needs[] }
  | { type: "printed"; width: number; statements: Reprinted[] | null }
  | {
      type: "plot";
      line: number;
      ran: boolean;
      held: boolean;
      theme?: string;
      dark?: boolean;
      themed?: boolean;
      svg: string | null;
      frame?: Frame;
      graph?: Stand;
      message: string;
      of_size: boolean;
    }
  | {
      type: "scene";
      line: number;
      ran: boolean;
      held: boolean;
      scene: Scene | null;
      jitter?: boolean[];
      message: string;
    }
  | ({
      type: "writes";
      line: number;
      ran: boolean;
      held: boolean;
      message: string;
    } & Partial<Writes>)
  | { type: "explained"; page: ExplainedPage }
  | { type: "language"; messages: string[] }
  | { type: "help"; record: HelpRecord | null; message: string }
  | ({ type: "helpIndex" } & HelpIndex)
  | { type: "codes"; families: CodeFamily[] }
  | ({ type: "methodsIndex" } & MethodsIndex)
  | { type: "methodPage"; page: MethodPage }
  | ({ type: "languageIndex" } & LanguageIndex)
  | { type: "languagePage"; page: LanguagePage }
  | ({ type: "rows" } & Omit<Rows, "filter">)
  | ({ type: "filter" } & Filtered)
  | ({ type: "preview"; readers?: boolean } & Previewed)
  | { type: "vars"; printed: string; said: string }
  | ({ type: "report" } & Report)
  | ({ type: "runs" } & RunsListed)
  | ({ type: "runShown" } & RunShown)
  | ({ type: "runsCompared" } & RunsCompared)
  | ({ type: "verified"; readers?: boolean; data?: boolean } & Verified)
  | ({ type: "lastOutput" } & LastOutput)
  | ({ type: "standing"; script: string } & Standing)
  | { type: "frame"; name: string; bytes: Uint8Array }
  | { type: "read"; path: string; bytes: Uint8Array | null }
  | { type: "error"; message: string };

/** Everything the worker may say. */
export type FromWorker =
  | { type: "ready"; version: string }
  /** An event of a run; `example` marks one of an example's run, not the reader's. */
  | (RunEvent & { example?: boolean })
  | (Reply & { id?: number });

/** How a run ended. */
export interface Outcome {
  /** The engine's exit code: 0 where every statement ran. `null` where the run was stopped by ending the worker. */
  exitCode: number | null;
  /** Everything the run printed. */
  stdout: string;
  /** Everything the run said: its warnings, notes and errors. */
  stderr: string;
  /** Each statement of the text, with what it printed, said and made; none where the run was stopped. */
  statements: StatementInfo[];
  /** The frames the run's bindings hold. */
  frames: FrameInfo[];
  /**
   * The files of the project the run wrote (`export`, `save`), each by its path from the
   * project's folder: they are in the engine's copy of the project, and the interface brings
   * them into the project itself. None where the run was stopped.
   */
  written: string[];
  /**
   * The files of the run's record (release 0.5, step 24), each by its path from the project's
   * folder, `.zeff/runs/<run>/run.json` and `output.json` beside it: in the engine's copy of
   * the project, for the interface to keep in the project itself. None where the run was not
   * asked to be recorded, or was of some statements alone.
   */
  recorded?: string[];
  /** What earlier runs of the script printed, which the engine let go when this one was recorded. */
  letGo?: string[];
  /** Whether the interface ended the worker to stop the run, so that the project in it is gone. */
  stopped: boolean;
}
