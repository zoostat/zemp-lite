// The one list of the notation (release 0.4.1, step 16b; open decision #437): its counts are
// those the decision names, every piece is whole, and the words it shows are in the house
// style. The check of the app's words reads the file as it reads every file of the app, and
// holds each string of two words or more to the style; here every name, part and group is
// held to it, the names of one word with the rest.
import { describe, expect, it } from "vitest";
import { slipsIn } from "../../using/style";
import {
  APART,
  BRACKETS,
  FOUND,
  GROUPS,
  KINDS,
  MATRIX_MOST,
  ON_BAR,
  PIECES,
  ROWS,
  factsOf,
  gridMatrix,
  groupName,
  keyOf,
  kindMatrix,
  matrixOf,
  onOneLine,
  pictureOf,
  pieceNamed,
  saidOf,
  wanted,
} from "./pieces";

const inGroup = (group: string) => PIECES.filter((one) => one.group === group);
const parts = (group: string) => [...new Set(inGroup(group).map((one) => one.part))];

describe("the list of notation", () => {
  it("holds the 28 pieces of statistics in their five parts", () => {
    expect(inGroup("Statistics")).toHaveLength(28);
    expect(parts("Statistics")).toEqual([
      "Estimates",
      "Moments",
      "Probability",
      "Limits and optima",
      "Vectors and matrices",
    ]);
    expect(
      parts("Statistics").map((part) => PIECES.filter((one) => one.part === part).length),
    ).toEqual([5, 5, 7, 5, 6]);
  });

  it("holds the 27 structures in their five parts", () => {
    expect(inGroup("Structures")).toHaveLength(27);
    expect(parts("Structures")).toEqual([
      "Parts",
      "Large operators",
      "Accents",
      "Letters",
      "Brackets",
    ]);
  });

  it("holds the Greek letters and capitals, the relations, the operators, the arrows and the sets", () => {
    expect(inGroup("Greek").filter((one) => one.part === "Letters")).toHaveLength(26);
    expect(inGroup("Greek").filter((one) => one.part === "Capitals")).toHaveLength(11);
    expect(GROUPS.map((group) => inGroup(group).length)).toEqual([28, 27, 37, 16, 16, 8, 18]);
    expect(PIECES).toHaveLength(150);
    // The palette shows the groups in this order, Statistics first.
    expect(GROUPS[0]).toBe("Statistics");
    expect([...new Set(PIECES.map((one) => one.group))]).toEqual([...GROUPS]);
    expect(groupName("Sets")).toBe("Sets and logic");
    expect(groupName("Greek")).toBe("Greek");
  });

  it("names no piece twice in a group, and writes none twice in a group", () => {
    for (const group of GROUPS) {
      const names = inGroup(group).map((one) => one.name);
      const writes = inGroup(group).map((one) => one.writes);
      expect(new Set(names).size, group).toBe(names.length);
      expect(new Set(writes).size, group).toBe(writes.length);
    }
  });

  it("has every piece whole: a name, what it writes, its LaTeX, and a part typed over that is in it", () => {
    for (const one of FOUND) {
      expect(one.name.trim(), one.writes).not.toBe("");
      expect(one.writes.trim(), one.name).toBe(one.writes);
      expect(one.latex, one.name).not.toBe("");
      if (one.over !== null) {
        expect(one.over[0], one.name).toBeGreaterThanOrEqual(0);
        expect(one.over[1], one.name).toBeGreaterThan(one.over[0]);
        expect(one.over[1], one.name).toBeLessThanOrEqual(one.writes.length);
      }
      // What goes round words chosen is the piece itself round its part typed over: all
      // that stands before the part, and what stands after it (an index may be left off).
      if (one.round !== null) {
        expect(one.over, one.name).not.toBeNull();
        const [from, to] = one.over ?? [0, 0];
        expect(one.round[0], one.name).toBe(one.writes.slice(0, from));
        expect(one.writes.slice(to).startsWith(one.round[1]), one.name).toBe(true);
      }
    }
    // A bold vector round words chosen is bold, and has no index of its own.
    expect(pieceNamed("Statistics", "Bold vector").round).toEqual(["bold(", ")"]);
    expect(pieceNamed("Statistics", "Fitted value").round).toEqual(["hat(", ")_i"]);
    expect(pieceNamed("Structures", "Fraction").round).toEqual(["frac(", ", b)"]);
  });

  it("chooses a part to type over as a word of its own, never letters inside a name", () => {
    const over = (group: "Statistics" | "Structures", name: string) => {
      const one = pieceNamed(group, name);
      return one.over === null ? null : [one.over[0], one.writes.slice(...one.over)];
    };
    // The a of frac(a, b) is not the a of "frac"; the n of binom(n, k) not that of "binom".
    expect(over("Structures", "Fraction")).toEqual([5, "a"]);
    expect(over("Structures", "Binomial")).toEqual([6, "n"]);
    expect(over("Structures", "Upright")).toEqual([8, "d"]);
    expect(over("Structures", "Sum")).toEqual([10, "n"]);
    expect(over("Structures", "Words in an equation")).toEqual([1, "if"]);
    expect(over("Statistics", "Variance")).toEqual([10, "X"]);
    expect(over("Statistics", "Inverse")).toEqual([1, "bold(X)^top bold(X)"]);
    expect(over("Structures", "Space")).toBeNull();
  });

  it("writes Independent as the sign the mathematics face has, and uses Typst's present names", () => {
    expect(pieceNamed("Statistics", "Independent").writes).toBe("X perp Y");
    const all = PIECES.map((one) => one.writes);
    expect(all).toContain("inter");
    expect(all).not.toContain("sect");
    expect(all.some((writes) => writes.includes("tack.t.double"))).toBe(false);
  });

  it("has the seven structures of the equation's bar, in its order", () => {
    expect(ON_BAR.map((one) => one.name)).toEqual([
      "Fraction",
      "Index and power",
      "Square root",
      "Sum",
      "Integral",
      "Hat",
      "Bar",
    ]);
  });

  it("holds no ready-made equation", () => {
    // The sixteen formulas are Zemp Studio's (#437, point 10 of the revamp).
    for (const name of ["Linear model", "Least squares", "Logit", "Bayes' rule", "R squared"]) {
      expect(FOUND.some((one) => one.name === name)).toBe(false);
    }
    expect(FOUND.every((one) => !/ = .* = /.test(one.writes))).toBe(true);
  });

  it("names a piece in one line, with where it stands, what it writes and its LaTeX", () => {
    expect(saidOf(pieceNamed("Structures", "Hat"))).toBe(
      "Hat · Structures · Accents · writes hat(x) · LaTeX \\hat{x}",
    );
    expect(saidOf(pieceNamed("Greek", "alpha"))).toBe(
      "Alpha · Greek · Letters · writes alpha · LaTeX \\alpha",
    );
    expect(saidOf(pieceNamed("Sets", "perpendicular, independent"))).toBe(
      "Perpendicular, independent · Sets and logic · writes perp · LaTeX \\perp",
    );
    expect(factsOf(pieceNamed("Structures", "Cases")).writes).toBe(
      'y = cases( 1 quad & "if" x > 0, 0 quad & "otherwise" )',
    );
    expect(onOneLine("y &= a \\\n  &= b")).toBe("y &= a \\ &= b");
  });

  it("shows only words in the house style", () => {
    const shown = FOUND.flatMap((one) => [one.name, one.part, groupName(one.group)]).concat(
      KINDS.map((kind) => kind.name),
      BRACKETS.map((one) => one.name),
    );
    expect(slipsIn(shown)).toEqual([]);
    // No name is cut short with dots, and none uses a word in the house's private sense.
    expect(shown.filter((words) => words.includes("…"))).toEqual([]);
    expect(ROWS.filter((one) => `${one.latex}${one.typst}`.includes("…"))).toEqual([]);
  });
});

describe("a matrix", () => {
  it("is written with each row on a line, in round brackets, square ones or bars", () => {
    expect(
      matrixOf(
        [
          ["a", "b"],
          ["c", "d"],
        ],
        "(",
      ),
    ).toBe("mat(\n  a, b;\n  c, d\n)");
    expect(matrixOf([["a"]], "[")).toBe('mat(delim: "[",\n  a\n)');
    expect(matrixOf([["a"]], "|")).toBe('mat(delim: "|",\n  a\n)');
    expect(BRACKETS.map((one) => one.sign)).toEqual(["( )", "[ ]", "| |"]);
  });

  it("of every size up to six by six has its first entry typed over", () => {
    for (let rows = 1; rows <= MATRIX_MOST; rows += 1) {
      for (let columns = 1; columns <= MATRIX_MOST; columns += 1) {
        for (const { bracket } of BRACKETS) {
          const one = gridMatrix(rows, columns, bracket);
          expect(one.apart).toBe(true);
          expect(one.over === null ? "" : one.writes.slice(...one.over)).toBe("a_(11)");
          expect(one.writes.split("\n")).toHaveLength(rows + 2);
          expect(one.writes.split("\n")[1]?.split(", ")).toHaveLength(columns);
          // No line of it ends in a space.
          expect(one.writes.split("\n").some((line) => line.endsWith(" "))).toBe(false);
        }
      }
    }
    expect(gridMatrix(3, 3, "(").writes).toBe(
      "mat(\n  a_(11), a_(12), a_(13);\n  a_(21), a_(22), a_(23);\n  a_(31), a_(32), a_(33)\n)",
    );
  });

  it("comes in three of a kind: a column vector, n by n with dots, and the identity", () => {
    expect(KINDS.map((kind) => kind.name)).toEqual([
      "Column vector",
      "n × n, with dots",
      "Identity",
    ]);
    expect(kindMatrix(KINDS[0]!, "(").writes).toBe("mat(\n  x_1;\n  x_2;\n  dots.v;\n  x_n\n)");
    expect(kindMatrix(KINDS[2]!, "[").writes).toBe(
      'mat(delim: "[",\n  1, 0, 0;\n  0, 1, 0;\n  0, 0, 1\n)',
    );
    expect(kindMatrix(KINDS[1]!, "(").over).toBeNull();
  });

  it("is found by name with cases and lines lined up, on lines of their own", () => {
    expect(APART.map((one) => one.name)).toEqual([
      "Matrix",
      "Matrix in square brackets",
      "Cases",
      "Lines lined up at =",
    ]);
    expect(APART.every((one) => one.apart)).toBe(true);
    expect(PIECES.some((one) => one.apart)).toBe(false);
    expect(APART.map((one) => one.latex)).toEqual([
      "\\begin{pmatrix}",
      "\\begin{bmatrix}",
      "\\begin{cases}",
      "\\begin{aligned}",
    ]);
  });
});

describe("Typst and LaTeX, side by side", () => {
  it("has 27 rows, of which Typst sets 25", () => {
    expect(ROWS).toHaveLength(27);
    expect(ROWS.filter((one) => one.sets !== null)).toHaveLength(25);
    expect(ROWS.every((one) => one.latex !== "" && one.typst !== "")).toBe(true);
  });
});

describe("the pictures the build makes", () => {
  it("are one for every piece found by name and one for every row Typst sets, each once", () => {
    const all = wanted();
    const keys = all.map((one) => keyOf(one.apart, one.text));
    expect(new Set(keys).size).toBe(keys.length);
    for (const one of FOUND) {
      const picture = pictureOf(one);
      expect(keys, one.name).toContain(keyOf(picture.apart, picture.text));
    }
    for (const one of ROWS) {
      if (one.sets !== null) expect(keys, one.latex).toContain(keyOf(false, one.sets));
    }
    // A piece that alone shows nothing is drawn between two letters.
    expect(pictureOf(pieceNamed("Structures", "Space")).text).toBe("a quad b");
    expect(all.filter((one) => one.apart)).toHaveLength(4);
  });

  it("are kept under a name that does not heed how the text is spaced", () => {
    expect(keyOf(false, "a  quad\n b")).toBe("line:a quad b");
    expect(keyOf(true, " y ")).toBe("apart:y");
  });
});
