// The notation of a paper's mathematics (release 0.4.1, step 16b; open decision #437, as it
// was revamped on 23 December 2026): the one list of what each piece writes. The equation's
// bar, the palette under the text, the find field and the suggestions under the cursor all
// read it, and so does the build, which has the app's own Typst set a picture of every piece
// in the faces a paper is set in (`tools/math-pictures.mjs`). So a piece is written once, and
// what the reader is shown of it is what it will print.
//
// A piece is Typst's words, never a Zeff statement: what Insert writes is a paper's text
// (#303). Beside each piece stands the same thing in LaTeX, which is how a reader coming from
// LaTeX finds it. The list holds no ready-made equation: those are Zemp Studio's (#437,
// point 10 of the revamp).
//
// This file is read by the build under Node as it stands, so it holds nothing but what is
// erased with its types.

/** A group of the palette, in the order the palette shows them. */
export type Group =
  "Statistics" | "Structures" | "Greek" | "Relations" | "Operators" | "Arrows" | "Sets";

export const GROUPS: readonly Group[] = [
  "Statistics",
  "Structures",
  "Greek",
  "Relations",
  "Operators",
  "Arrows",
  "Sets",
];

/** A group as it is named where a piece is said: the last holds the signs of logic too. */
export const groupName = (group: Group): string => (group === "Sets" ? "Sets and logic" : group);

/** A piece of notation. */
export interface Notation {
  /** Its name by its meaning, which it is found by: "Variance". */
  name: string;
  group: Group;
  /** The part of its group it stands under, as "Moments"; empty in a group with no parts. */
  part: string;
  /** The Typst it writes. */
  writes: string;
  /**
   * The part of it meant to be typed over, from where to where in `writes`: it is chosen as
   * the piece is written. `null` where the cursor goes after the piece.
   */
  over: readonly [number, number] | null;
  /** What goes round words that are chosen, before and after them, in place of the piece. */
  round: readonly [string, string] | null;
  /** The same in LaTeX; empty where LaTeX has no word for it. */
  latex: string;
  /** What its picture sets, where the piece alone would show nothing. */
  shows: string | null;
  /** A piece on lines of its own, which is set apart where it is written in the text. */
  apart: boolean;
}

/** What is written of a piece: enough to write one that is made as it is asked for (a matrix). */
export type Wrote = Pick<Notation, "writes" | "over" | "round" | "apart">;

/**
 * Where a part stands in what a piece writes. A part that is letters is found as a word of
 * its own, never as letters inside a name: the `a` of `frac(a, b)`, not that of `frac`.
 */
function at(writes: string, part: string): readonly [number, number] {
  const word = /^\p{L}+$/u.test(part)
    ? new RegExp(`(?<!\\p{L})${part}(?!\\p{L})`, "u").exec(writes)
    : null;
  const from = word?.index ?? writes.indexOf(part);
  if (from < 0) throw new Error(`"${part}" is no part of "${writes}"`);
  return [from, from + part.length];
}

interface More {
  /** The part typed over. */
  over?: string;
  round?: readonly [string, string];
  latex?: string;
  shows?: string;
}

/** The pieces of one part of a group. */
function under(
  group: Group,
  part: string,
  pieces: readonly (readonly [name: string, writes: string, more?: More])[],
): Notation[] {
  return pieces.map(([name, writes, more]) => ({
    name,
    group,
    part,
    writes,
    over: more?.over === undefined ? null : at(writes, more.over),
    round: more?.round ?? null,
    latex: more?.latex ?? "",
    shows: more?.shows ?? null,
    apart: false,
  }));
}

/** A piece that goes round what it holds: `hat(x)`, with `x` typed over. */
const holds = (opens: string, held: string, closes = ")"): More => ({
  over: held,
  round: [opens, closes],
});

// ---------------------------------------------------------------------------------------
// Statistics: 28 pieces in five parts (#437, point 4, which counted them as 27).

const STATISTICS: Notation[] = [
  ...under("Statistics", "Estimates", [
    ["Mean", "overline(x)", { ...holds("overline(", "x"), latex: "\\bar{x}" }],
    ["Estimate", "hat(beta)", { ...holds("hat(", "beta"), latex: "\\hat{\\beta}" }],
    ["Fitted value", "hat(y)_i", { ...holds("hat(", "y", ")_i"), latex: "\\hat{y}_i" }],
    [
      "Residual",
      "hat(epsilon)_i",
      { ...holds("hat(", "epsilon", ")_i"), latex: "\\hat{\\varepsilon}_i" },
    ],
    [
      "Standard error",
      'op("se")(hat(beta))',
      { over: "beta", latex: "\\operatorname{se}(\\hat{\\beta})" },
    ],
  ]),
  ...under("Statistics", "Moments", [
    [
      "Expectation",
      'op("E")[X]',
      { ...holds('op("E")[', "X", "]"), latex: "\\operatorname{E}[X]" },
    ],
    [
      "Conditional expectation",
      'op("E")[Y mid(|) X]',
      { over: "Y", latex: "\\operatorname{E}[Y \\mid X]" },
    ],
    ["Variance", 'op("Var")(X)', { ...holds('op("Var")(', "X"), latex: "\\operatorname{Var}(X)" }],
    ["Covariance", 'op("Cov")(X, Y)', { over: "X, Y", latex: "\\operatorname{Cov}(X, Y)" }],
    ["Correlation", 'op("Corr")(X, Y)', { over: "X, Y", latex: "\\operatorname{Corr}(X, Y)" }],
  ]),
  ...under("Statistics", "Probability", [
    ["Probability", "Pr(A)", { ...holds("Pr(", "A"), latex: "\\Pr(A)" }],
    ["Conditional probability", "Pr(A mid(|) B)", { over: "A", latex: "\\Pr(A \\mid B)" }],
    ["Distributed as", "X ~ N(mu, sigma^2)", { over: "X", latex: "X \\sim N(\\mu, \\sigma^2)" }],
    [
      "Independent, identically distributed",
      'X_i limits(~)^"iid" N(0, 1)',
      { over: "X", latex: "X_i \\overset{iid}{\\sim} N(0, 1)" },
    ],
    ["Independent", "X perp Y", { over: "X", latex: "X \\perp Y" }],
    ["Normal distribution function", "Phi(z)", { ...holds("Phi(", "z"), latex: "\\Phi(z)" }],
    ["Normal density", "phi(z)", { ...holds("phi(", "z"), latex: "\\varphi(z)" }],
  ]),
  ...under("Statistics", "Limits and optima", [
    [
      "Converges in probability",
      "X_n limits(->)^p c",
      { over: "X_n", latex: "X_n \\xrightarrow{p} c" },
    ],
    [
      "Converges in distribution",
      "X_n limits(->)^d Z",
      { over: "X_n", latex: "X_n \\xrightarrow{d} Z" },
    ],
    [
      "Probability limit",
      'op("plim", limits: #true)_(n -> infinity) X_n',
      { over: "X_n", latex: "\\operatorname*{plim}_{n \\to \\infty} X_n" },
    ],
    [
      "Arg max",
      'op("arg max", limits: #true)_theta ell(theta)',
      { over: "ell(theta)", latex: "\\arg\\max_\\theta \\ell(\\theta)" },
    ],
    ["Log-likelihood", "ell(theta)", { ...holds("ell(", "theta"), latex: "\\ell(\\theta)" }],
  ]),
  ...under("Statistics", "Vectors and matrices", [
    ["Bold vector", "bold(x)_i", { ...holds("bold(", "x"), latex: "\\mathbf{x}_i" }],
    ["Transpose", "bold(X)^top", { ...holds("bold(", "X", ")^top"), latex: "\\mathbf{X}^\\top" }],
    [
      "Inverse",
      "(bold(X)^top bold(X))^(-1)",
      {
        ...holds("(", "bold(X)^top bold(X)", ")^(-1)"),
        latex: "(\\mathbf{X}^\\top \\mathbf{X})^{-1}",
      },
    ],
    [
      "Trace",
      'op("tr")(bold(A))',
      { ...holds('op("tr")(', "bold(A)"), latex: "\\operatorname{tr}(\\mathbf{A})" },
    ],
    ["Indicator", "bb(1)(x > 0)", { ...holds("bb(1)(", "x > 0"), latex: "\\mathbb{1}(x > 0)" }],
    ["Sum over i", "sum_(i=1)^n x_i", { over: "x_i", latex: "\\sum_{i=1}^n x_i" }],
  ]),
];

// ---------------------------------------------------------------------------------------
// Structures: 27 pieces in five parts (#437, point 6 of the first decision).

const STRUCTURES: Notation[] = [
  ...under("Structures", "Parts", [
    ["Fraction", "frac(a, b)", { ...holds("frac(", "a", ", b)"), latex: "\\frac{a}{b}" }],
    ["Power", "x^2", { over: "2", latex: "x^{2}" }],
    ["Index", "x_i", { over: "i", latex: "x_{i}" }],
    ["Index and power", "x_i^2", { over: "i", latex: "x_{i}^{2}" }],
    ["Square root", "sqrt(x)", { ...holds("sqrt(", "x"), latex: "\\sqrt{x}" }],
    ["Root", "root(n, x)", { ...holds("root(n, ", "x"), latex: "\\sqrt[n]{x}" }],
    ["Binomial", "binom(n, k)", { over: "n", latex: "\\binom{n}{k}" }],
  ]),
  ...under("Structures", "Large operators", [
    ["Sum", "sum_(i=1)^n", { over: "n", latex: "\\sum_{i=1}^{n}" }],
    ["Product", "product_(i=1)^n", { over: "n", latex: "\\prod_{i=1}^{n}" }],
    ["Integral", "integral_a^b f(x) dif x", { over: "f(x)", latex: "\\int_a^b f(x)\\,dx" }],
    ["Limit", "lim_(n -> infinity)", { over: "n -> infinity", latex: "\\lim_{n \\to \\infty}" }],
  ]),
  ...under("Structures", "Accents", [
    ["Hat", "hat(x)", { ...holds("hat(", "x"), latex: "\\hat{x}" }],
    ["Bar", "overline(x)", { ...holds("overline(", "x"), latex: "\\bar{x}" }],
    ["Tilde", "tilde(x)", { ...holds("tilde(", "x"), latex: "\\tilde{x}" }],
    ["Dot", "dot(x)", { ...holds("dot(", "x"), latex: "\\dot{x}" }],
    ["Arrow", "arrow(x)", { ...holds("arrow(", "x"), latex: "\\vec{x}" }],
    ["Prime", "x'", { over: "x", latex: "x'" }],
  ]),
  ...under("Structures", "Letters", [
    ["Bold", "bold(X)", { ...holds("bold(", "X"), latex: "\\mathbf{X}" }],
    ["Upright", "upright(d)", { ...holds("upright(", "d"), latex: "\\mathrm{d}" }],
    ["Calligraphic", "cal(L)", { ...holds("cal(", "L"), latex: "\\mathcal{L}" }],
    ["Blackboard", "bb(R)", { ...holds("bb(", "R"), latex: "\\mathbb{R}" }],
    ["Words in an equation", '"if"', { over: "if", latex: "\\text{if}" }],
    ["Space", "quad", { latex: "\\quad", shows: "a quad b" }],
  ]),
  ...under("Structures", "Brackets", [
    ["Absolute value", "abs(x)", { ...holds("abs(", "x"), latex: "\\lvert x \\rvert" }],
    ["Norm", "norm(x)", { ...holds("norm(", "x"), latex: "\\lVert x \\rVert" }],
    ["Floor", "floor(x)", { ...holds("floor(", "x"), latex: "\\lfloor x \\rfloor" }],
    ["Ceiling", "ceil(x)", { ...holds("ceil(", "x"), latex: "\\lceil x \\rceil" }],
  ]),
];

// ---------------------------------------------------------------------------------------
// The signs: Greek letters and capitals, relations, operators, arrows, and sets and logic.
// Each is written by its Typst name, which is what it writes.

/** A sign: the Typst that writes it, its name by its meaning, and LaTeX's word for it. */
type Sign = readonly [writes: string, name: string, latex: string];

const signs = (group: Group, part: string, all: readonly Sign[]): Notation[] =>
  under(
    group,
    part,
    all.map(([writes, name, latex]) => [name, writes, { latex }] as const),
  );

/** The forms of a Greek letter that LaTeX names the other way about. */
const GREEK_LATEX: Record<string, string> = {
  epsilon: "\\varepsilon",
  "epsilon.alt": "\\epsilon",
  "theta.alt": "\\vartheta",
  phi: "\\varphi",
  "phi.alt": "\\phi",
};

const LETTERS =
  "alpha beta gamma delta epsilon epsilon.alt zeta eta theta theta.alt iota kappa lambda mu nu xi pi rho sigma tau upsilon phi phi.alt chi psi omega";
const CAPITALS = "Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega";

const GREEK: Notation[] = [
  ...signs(
    "Greek",
    "Letters",
    LETTERS.split(" ").map((letter) => [
      letter,
      letter.replace(".alt", ", the other form"),
      GREEK_LATEX[letter] ?? `\\${letter}`,
    ]),
  ),
  ...signs(
    "Greek",
    "Capitals",
    CAPITALS.split(" ").map((letter) => [letter, `capital ${letter.toLowerCase()}`, `\\${letter}`]),
  ),
];

const RELATIONS = signs("Relations", "", [
  ["=", "equals", "="],
  ["!=", "not equal", "\\neq"],
  ["<", "less than", "<"],
  [">", "greater than", ">"],
  ["<=", "less or equal", "\\leq"],
  [">=", "greater or equal", "\\geq"],
  ["approx", "approximately equal", "\\approx"],
  ["equiv", "identical to", "\\equiv"],
  ["prop", "proportional to", "\\propto"],
  ["~", "distributed as, similar to", "\\sim"],
  ["<<", "much less than", "\\ll"],
  [">>", "much greater than", "\\gg"],
  ["in", "element of", "\\in"],
  ["in.not", "not an element of", "\\notin"],
  ["subset", "subset", "\\subset"],
  ["subset.eq", "subset or equal", "\\subseteq"],
]);

const OPERATORS = signs("Operators", "", [
  ["+", "plus", "+"],
  ["-", "minus", "-"],
  ["plus.minus", "plus or minus", "\\pm"],
  ["minus.plus", "minus or plus", "\\mp"],
  ["times", "times", "\\times"],
  ["dot.op", "dot, a product", "\\cdot"],
  ["div", "divided by", "\\div"],
  ["slash", "slash", "/"],
  ["infinity", "infinity", "\\infty"],
  ["partial", "partial derivative", "\\partial"],
  ["nabla", "nabla, the gradient", "\\nabla"],
  ["sum", "sum sign", "\\sum"],
  ["product", "product sign", "\\prod"],
  ["integral", "integral sign", "\\int"],
  ["union", "union", "\\cup"],
  ["inter", "intersection", "\\cap"],
]);

const ARROWS = signs("Arrows", "", [
  ["->", "arrow, tends to", "\\to"],
  ["<-", "arrow to the left", "\\leftarrow"],
  ["<->", "arrow both ways", "\\leftrightarrow"],
  ["=>", "implies", "\\Rightarrow"],
  ["<=>", "if and only if", "\\iff"],
  ["|->", "maps to", "\\mapsto"],
  ["arrow.t", "arrow up", "\\uparrow"],
  ["arrow.b", "arrow down", "\\downarrow"],
]);

const SETS = signs("Sets", "", [
  ["forall", "for all", "\\forall"],
  ["exists", "there is", "\\exists"],
  ["not", "not", "\\neg"],
  ["and", "and", "\\land"],
  ["or", "or", "\\lor"],
  ["emptyset", "empty set", "\\emptyset"],
  ["RR", "real numbers", "\\mathbb{R}"],
  ["NN", "natural numbers", "\\mathbb{N}"],
  ["ZZ", "integers", "\\mathbb{Z}"],
  ["QQ", "rational numbers", "\\mathbb{Q}"],
  ["CC", "complex numbers", "\\mathbb{C}"],
  ["ell", "script l", "\\ell"],
  ["dots", "dots on the line", "\\ldots"],
  ["dots.c", "dots, centred", "\\cdots"],
  ["dots.v", "dots, upright", "\\vdots"],
  ["dots.down", "dots, slanting", "\\ddots"],
  ["top", "transpose sign", "\\top"],
  ["perp", "perpendicular, independent", "\\perp"],
]);

/** Every piece of the palette, group by group in the palette's order. */
export const PIECES: readonly Notation[] = [
  ...STATISTICS,
  ...STRUCTURES,
  ...GREEK,
  ...RELATIONS,
  ...OPERATORS,
  ...ARROWS,
  ...SETS,
];

// ---------------------------------------------------------------------------------------
// A matrix, cases, and lines lined up at the equals sign: pieces on lines of their own.

/** The brackets of a matrix: round, square, or bars. */
export type Bracket = "(" | "[" | "|";

export const BRACKETS: readonly { bracket: Bracket; sign: string; name: string }[] = [
  { bracket: "(", sign: "( )", name: "round brackets" },
  { bracket: "[", sign: "[ ]", name: "square brackets" },
  { bracket: "|", sign: "| |", name: "bars" },
];

/** A matrix of some entries, each row on a line of its own, in its brackets. */
export function matrixOf(rows: readonly (readonly string[])[], bracket: Bracket): string {
  const body = rows.map((row) => `  ${row.join(", ")}`).join(";\n");
  const brackets = bracket === "(" ? "" : `delim: "${bracket}",`;
  return `mat(${brackets}\n${body}\n)`;
}

/** The most rows and the most columns the grid of a matrix offers. */
export const MATRIX_MOST = 6;

/** A matrix of a size, its entries `a_(11)` and on; the first is typed over. */
export function gridMatrix(rows: number, columns: number, bracket: Bracket): Wrote {
  const entries = Array.from({ length: rows }, (_row, row) =>
    Array.from({ length: columns }, (_column, column) => `a_(${row + 1}${column + 1})`),
  );
  const writes = matrixOf(entries, bracket);
  return { writes, over: at(writes, "a_(11)"), round: null, apart: true };
}

/** Three matrices of a kind, offered under the grid. */
export const KINDS: readonly { name: string; rows: readonly (readonly string[])[] }[] = [
  { name: "Column vector", rows: [["x_1"], ["x_2"], ["dots.v"], ["x_n"]] },
  {
    name: "n × n, with dots",
    rows: [
      ["a_(11)", "a_(12)", "dots.c", "a_(1n)"],
      ["a_(21)", "a_(22)", "dots.c", "a_(2n)"],
      ["dots.v", "dots.v", "dots.down", "dots.v"],
      ["a_(n 1)", "a_(n 2)", "dots.c", "a_(n n)"],
    ],
  },
  {
    name: "Identity",
    rows: [
      ["1", "0", "0"],
      ["0", "1", "0"],
      ["0", "0", "1"],
    ],
  },
];

/** One of the three matrices of a kind, in its brackets; the cursor goes after it. */
export const kindMatrix = (kind: (typeof KINDS)[number], bracket: Bracket): Wrote => ({
  writes: matrixOf(kind.rows, bracket),
  over: null,
  round: null,
  apart: true,
});

const CASES = 'y = cases(\n  1 quad & "if" x > 0,\n  0 quad & "otherwise"\n)';
const LINES = "y &= a \\\n  &= b";

const apart = (name: string, writes: string, over: string, latex: string): Notation => ({
  name,
  group: "Structures",
  part: "Set apart",
  writes,
  over: at(writes, over),
  round: null,
  latex,
  shows: null,
  apart: true,
});

/**
 * The pieces on lines of their own that are found by name: a matrix in round brackets and in
 * square ones, cases, and lines lined up at the equals sign. They stand on the equation's bar
 * and are found from the find field and the suggestions, `\begin` among their LaTeX names.
 */
export const APART: readonly Notation[] = [
  apart("Matrix", gridMatrix(2, 2, "(").writes, "a_(11)", "\\begin{pmatrix}"),
  apart("Matrix in square brackets", gridMatrix(2, 2, "[").writes, "a_(11)", "\\begin{bmatrix}"),
  apart("Cases", CASES, "x > 0", "\\begin{cases}"),
  apart("Lines lined up at =", LINES, "a", "\\begin{aligned}"),
];

/** Every piece that is found by name: the palette's, and those on lines of their own. */
export const FOUND: readonly Notation[] = [...PIECES, ...APART];

/** A piece by its group and its name. */
export function pieceNamed(group: Group, name: string): Notation {
  const one = FOUND.find((piece) => piece.group === group && piece.name === name);
  if (one === undefined) throw new Error(`the list of notation has no ${group} piece "${name}"`);
  return one;
}

/** The seven structures of the equation's bar, as Typst sets them (#437, point 2 of the revamp). */
export const ON_BAR: readonly Notation[] = [
  "Fraction",
  "Index and power",
  "Square root",
  "Sum",
  "Integral",
  "Hat",
  "Bar",
].map((name) => pieceNamed("Structures", name));

// ---------------------------------------------------------------------------------------
// Typst and LaTeX, side by side (#437, point 7 of the first decision): 27 rows.

/** A row of the page: LaTeX's words, Typst's, and what Typst sets of them (none for a row of words). */
export interface Row {
  latex: string;
  typst: string;
  sets: string | null;
}

const row = (latex: string, typst: string, sets: string | null = typst): Row => ({
  latex,
  typst,
  sets,
});

export const ROWS: readonly Row[] = [
  row("\\frac{a}{b}", "a / b  or  frac(a, b)", "frac(a, b)"),
  row("x^{2},  x_{ij}", "x^2,  x_(i j)", "x^2, x_(i j)"),
  row("\\sqrt{x},  \\sqrt[n]{x}", "sqrt(x),  root(n, x)", "sqrt(x), root(n, x)"),
  row(
    "\\hat{\\beta},  \\bar{x},  \\tilde{y}",
    "hat(beta),  overline(x),  tilde(y)",
    "hat(beta), overline(x), tilde(y)",
  ),
  row("\\mathbf{X},  \\boldsymbol{\\beta}", "bold(X),  bold(beta)", "bold(X), bold(beta)"),
  row("\\mathbb{E},  \\mathcal{N}", "bb(E),  cal(N)", "bb(E), cal(N)"),
  row("\\operatorname{Var}(X)", 'op("Var")(X)'),
  row("\\Pr(A \\mid B)", "Pr(A mid(|) B)"),
  row("\\text{if }", '"if"'),
  row(
    "\\sum_{i=1}^{n},  \\prod_{i=1}^{n}",
    "sum_(i=1)^n,  product_(i=1)^n",
    "sum_(i=1)^n, product_(i=1)^n",
  ),
  row("\\int_a^b f(x)\\,dx", "integral_a^b f(x) dif x"),
  row("\\lim_{n \\to \\infty}", "lim_(n -> infinity)"),
  row("\\leq,  \\geq,  \\neq,  \\approx", "<=,  >=,  !=,  approx", "<=, >=, !=, approx"),
  row(
    "\\sim,  \\pm,  \\times,  \\cdot",
    "~,  plus.minus,  times,  dot.op",
    "~, plus.minus, times, dot.op",
  ),
  row("\\infty,  \\partial,  \\nabla", "infinity,  partial,  nabla", "infinity, partial, nabla"),
  row("\\to,  \\Rightarrow,  \\iff", "->,  =>,  <=>", "->, =>, <=>"),
  row("\\in,  \\subset,  \\cup,  \\cap", "in,  subset,  union,  inter", "in, subset, union, inter"),
  row(
    "\\ldots,  \\cdots,  \\vdots,  \\ddots",
    "dots,  dots.c,  dots.v,  dots.down",
    "dots, dots.c, dots.v, dots.down",
  ),
  row("X^\\top,  \\perp", "X^top,  perp", "X^top, perp"),
  row("\\quad", "quad", "a quad b"),
  row("\\left( \\frac{a}{b} \\right)", "(a / b), whose brackets grow by themselves", "(a / b)"),
  row("\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}", "mat(a, b; c, d)"),
  row("\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}", 'mat(delim: "[", a, b; c, d)'),
  row(
    "\\begin{cases} 1 & \\text{if } x > 0 \\\\ 0 & \\text{otherwise} \\end{cases}",
    'cases(1 quad & "if" x > 0, 0 quad & "otherwise")',
  ),
  row("\\begin{aligned} y &= a \\\\ &= b \\end{aligned}", "y &= a \\  &= b", "y &= a \\ &= b"),
  row("$x$  and  \\[ x \\]", "$x$  and  $ x $, where a space inside sets it apart", null),
  row("\\label{eq:m}  and  \\eqref{eq:m}", "$ y $ <eq-m>  and  @eq-m", null),
];

// ---------------------------------------------------------------------------------------
// The pictures the build makes.

/** A picture: a piece in the line of the text, or one set apart on lines of its own. */
export interface Wanted {
  apart: boolean;
  /** What Typst sets, as it is written inside an equation. */
  text: string;
}

/** What a picture is kept under: how it is set, and its text with its spaces single. */
export const keyOf = (apart: boolean, text: string): string =>
  `${apart ? "apart" : "line"}:${text.trim().split(/\s+/).join(" ")}`;

/** The picture of a piece. */
export const pictureOf = (one: Notation): Wanted => ({
  apart: one.apart,
  text: one.shows ?? one.writes,
});

/**
 * Every picture the app shows, each once: one for each piece that is found by name, and one
 * for each row of Typst and LaTeX that Typst sets. The build makes exactly these.
 */
export function wanted(): Wanted[] {
  const all = [
    ...FOUND.map(pictureOf),
    ...ROWS.flatMap((one) => (one.sets === null ? [] : [{ apart: false, text: one.sets }])),
  ];
  const seen: string[] = [];
  return all.filter((one) => {
    const key = keyOf(one.apart, one.text);
    if (seen.includes(key)) return false;
    seen.push(key);
    return true;
  });
}

// ---------------------------------------------------------------------------------------
// What is said of a piece.

/** What a piece writes, on one line: its lines joined, as a note says it. */
export const onOneLine = (writes: string): string => writes.split(/\s*\n\s*/).join(" ");

const capital = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

/** The facts of a piece, as a note says them: its name, where it stands, what it writes, its LaTeX. */
export function factsOf(one: Notation): {
  name: string;
  group: string;
  writes: string;
  latex: string;
} {
  return {
    name: capital(one.name),
    group: one.part === "" ? groupName(one.group) : `${groupName(one.group)} · ${one.part}`,
    writes: onOneLine(one.writes),
    latex: one.latex,
  };
}

/** A piece named in one line: "Hat · Structures · Accents · writes hat(x) · LaTeX \hat{x}". */
export function saidOf(one: Notation): string {
  const facts = factsOf(one);
  return [
    facts.name,
    facts.group,
    `writes ${facts.writes}`,
    ...(facts.latex === "" ? [] : [`LaTeX ${facts.latex}`]),
  ].join(" · ");
}
