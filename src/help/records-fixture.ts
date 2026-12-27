// Records of help pages for the tests, written as the engine gives them (open decision #388;
// format 1): a function's with every part, the same function without the rest of it, one
// function of a name that has two, the chooser of the two, a dataset's, a code's, a function
// of the project's own, and the line of a name that arrives later. The words are short
// stand-ins. `text` is left empty: these tests set a page from the parts and read no text.
import type {
  CodeParts,
  DatasetParts,
  FunctionParts,
  FunctionsParts,
  HelpRecord,
  OwnFunction,
  RecordNote,
} from "./record";

const of = <Kind extends HelpRecord["kind"]>(
  kind: Kind,
  name: string,
  page: Extract<HelpRecord, { kind: Kind }>["page"],
  notes: RecordNote[] = [],
): Extract<HelpRecord, { kind: Kind }> =>
  ({ type: "help", format: 1, name, kind, page, notes, text: "" }) as Extract<
    HelpRecord,
    { kind: Kind }
  >;

/** A function's page with every part a page may have. */
export const MEAN: FunctionParts = {
  name: "mean",
  on: null,
  summary: "The mean of a variable",
  package: "stats",
  tier: 1,
  since: "0.2.0",
  status: "1.0",
  class: "exact",
  waiting: null,
  in_brief: [{ kind: "list", items: ["`d.mean(x)`: the mean of `x`."] }],
  usage: "data.mean(var, by:, weights:)",
  description: [
    { kind: "paragraph", text: "The mean of the rows without `NA`, as `median()` is its middle." },
    { kind: "list", items: ["One number, or", "a frame with `by:`."] },
  ],
  arguments: [
    {
      name: "data",
      option: false,
      type: "Frame",
      default: null,
      shared: false,
      text: "The frame.",
    },
    {
      name: "var",
      option: false,
      type: "Var",
      default: null,
      shared: false,
      text: "The variable.",
    },
    {
      name: "by",
      option: true,
      type: "Vars",
      default: null,
      shared: true,
      text: "One row for each group.",
    },
    {
      name: "level",
      option: true,
      type: "Float",
      default: "0.95",
      shared: false,
      text: "The level of the interval.",
    },
  ],
  value: [{ kind: "paragraph", text: "A `Float`, or a `Frame` with `by:`." }],
  methods: [
    { group: "Result interface", names: ["summary", "estimates"] },
    { group: "Result plots", names: ["plot"] },
  ],
  missing_values: [{ kind: "paragraph", text: "Rows with `NA` are skipped (W0201)." }],
  details: [
    { kind: "heading", text: "Summation" },
    { kind: "paragraph", text: "Compensated, in a fixed order." },
  ],
  messages: [
    { code: null, when: "a column with no rows" },
    { code: "W0201", when: "missing values skipped" },
    { code: "Z0401", when: "an expression where the variable goes" },
  ],
  mistake: {
    before: [{ kind: "paragraph", text: "Giving an expression where the variable goes." }],
    example: {
      caption: null,
      code: ["dataset(wages).mean(log(wage))"],
      output: ["error[Z0401]: `var` of `mean` takes a variable of the frame, not an expression"],
    },
    after: [{ kind: "paragraph", text: "Add the variable first, with `add`." }],
  },
  coming_from: {
    equivalent: "R mean()",
    blocks: [
      {
        kind: "table",
        head: ["Zeff", "R", "Stata"],
        rows: [
          ["d.mean(x)", "mean(d$x, na.rm = TRUE)", "summarize x"],
          ["d.mean(x, by: g)", "aggregate(x ~ g, d, mean)", "tabstat x, by(g)"],
        ],
      },
      { kind: "paragraph", text: "R keeps `NA` unless told otherwise." },
    ],
  },
  related: [{ kind: "list", items: ["To get the middle value, use `median`."] }],
  accuracy: {
    class: "exact",
    reference: "compared with R 4.6.0 in 120 comparisons",
    last_run: null,
  },
  references: ["Kahan, W. (1965), *Further remarks on reducing truncation errors*, CACM 8."],
  see_also: ["median", "sd"],
  examples: [
    {
      caption: "The mean of the wages.",
      code: ["let wages = dataset(wages)", "wages.mean(wage)"],
      output: ["27.3695"],
    },
    { caption: "A share, of a 0/1 variable.", code: ["wages.mean(union)"], output: ["0.318053"] },
    { caption: null, code: ["wages.mean(educ)"], output: ["13.2"] },
  ],
};

/** The same function while the engine is without its help file: its usage and arguments alone. */
export const MEAN_WAITING: FunctionParts = {
  ...MEAN,
  waiting: "The rest of this page is in the engine's help file, which has not arrived yet.",
  in_brief: [],
  description: [],
  value: [],
  methods: null,
  missing_values: [],
  details: [],
  messages: [],
  mistake: null,
  coming_from: null,
  related: [],
  references: [],
  see_also: [],
  examples: [],
};

/** A function of a name that has two: `histogram` of a frame, in `plot`. */
export const HISTOGRAM_FRAME: FunctionParts = {
  ...MEAN_WAITING,
  name: "histogram",
  on: "of a frame",
  summary: "A histogram of a variable of a frame",
  package: "plot",
  waiting: null,
  usage: "data.histogram(var, bins:)",
  see_also: ["density"],
};

/** The other: `histogram` of a plot, a layer. */
export const HISTOGRAM_PLOT: FunctionParts = {
  ...HISTOGRAM_FRAME,
  on: "of a plot",
  summary: "A layer of bars counting the rows in bins",
  usage: "plot.histogram(bins:)",
  see_also: ["bars"],
};

/** The engine's chooser of the two. */
export const HISTOGRAMS: FunctionsParts = {
  name: "histogram",
  functions: [HISTOGRAM_FRAME, HISTOGRAM_PLOT].map((one) => ({
    on: one.on ?? "",
    summary: one.summary,
    usage: one.usage,
    package: one.package,
    ask: `histogram ${one.on}`,
  })),
};

/** A shipped dataset's page. */
export const WAGES: DatasetParts = {
  name: "wages",
  summary: "Synthetic hourly wages of 3,911 workers",
  source_kind: "synthetic",
  rows: 18412,
  columns: 3,
  panel: { unit: "worker", time: "year" },
  licence: "CC0-1.0",
  description: [{ kind: "paragraph", text: "An unbalanced panel of workers." }],
  format: [
    { name: "worker", type: "Int", label: "Worker", unit: "", values: "", missing: 0 },
    { name: "wage", type: "Float", label: "Hourly wage", unit: "USD", values: "", missing: 22 },
    {
      name: "union",
      type: "Int",
      label: "Union member",
      unit: "",
      values: "0 no, 1 yes",
      missing: 1204,
    },
  ],
  source: [{ kind: "paragraph", text: "Generated, not collected." }],
  generation: [{ kind: "paragraph", text: "By a fixed seed." }],
  licence_and_citation: [{ kind: "paragraph", text: "CC0: no rights reserved." }],
  references: ["Mincer, J. (1974), *Schooling, Experience, and Earnings*, NBER."],
  see_also: ["firms"],
  examples: [{ caption: null, code: ["dataset(wages).n_rows()"], output: ["18412"] }],
};

/** A code's explained page. */
export const W0201: CodeParts = {
  code: "W0201",
  kind: "warning",
  title: "missing values skipped by a statistic",
  meaning: "A statistic skipped the rows whose variable is `NA` and says how many.",
  causes: ["A variable with gaps.", "A frame with no rows left."],
  example: [
    "> wages.mean(hours)",
    "37.5",
    "warning[W0201]: 1 row with NA in hours was skipped (line 2)",
    "> wages.mean(wage)",
    "27.4",
  ],
  fix: "Nothing, if skipping is what you mean.",
  link: "zeff://explain/W0201",
  text: "",
  markdown: "",
};

/** A function of the project's own, with every part its notes may give. */
export const TWICE: OwnFunction = {
  name: "twice",
  module: null,
  file: "scripts/main.zeff",
  summary: "Twice a number.",
  usage: "twice(x: Float)",
  description: ["It doubles what it is given."],
  arguments: [
    { name: "x", type: "Float", given: "required", text: "the number" },
    { name: "y", type: "Float", given: "optional", text: null },
  ],
  value: { type: "Float", text: "twice it" },
  details: ["Exact for every finite number."],
  references: ["The project's own notes."],
  see_also: ["thrice"],
  examples: [
    { caption: null, code: ["twice(2)"], output: ["4"] },
    { caption: "A negative number.", code: ["twice(-1)"], output: ["-2"] },
  ],
};

export const RECORDS = {
  mean: of("function", "mean", MEAN, [
    { about: "later", text: "Another `mean`, of a list, arrives with release 1.2." },
  ]),
  waiting: of("function", "mean", MEAN_WAITING),
  frame: of("function", "histogram of a frame", HISTOGRAM_FRAME),
  plot: of("function", "histogram of a plot", HISTOGRAM_PLOT),
  chooser: of("functions", "histogram", HISTOGRAMS),
  wages: of("dataset", "wages", WAGES),
  code: of("code", "W0201", W0201),
  own: of("project", "twice", { functions: [TWICE] }),
  later: of("notice", "bootstrap", null, [
    { about: "later", text: "`bootstrap` arrives with release 1.3." },
  ]),
  package: of("package", "package stats", {
    name: "stats",
    tier: 1,
    planned: 40,
    functions: [{ name: "mean", on: null, summary: "The mean of a variable" }],
  }),
};
