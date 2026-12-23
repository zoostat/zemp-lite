// Finding a piece of notation by name (release 0.4.1, step 16b; open decision #437, point 3 of
// the revamp): by its meaning, by Typst's word or, after a backslash, by LaTeX's.
import { describe, expect, it } from "vitest";
import { MOST_SUGGESTED, found, suggestedAt, typedBefore, typstWord } from "./find";
import { PIECES } from "./pieces";

const names = (typed: string, most = 7) => found(typed, most).map((one) => one.name);
const writes = (typed: string, most = 7) => found(typed, most).map((one) => one.writes);

describe("a piece is found", () => {
  it("by its meaning", () => {
    expect(names("variance")).toEqual(["Variance", "Covariance"]);
    expect(names("Vari")).toEqual(["Variance", "Covariance"]);
    expect(names("fitted")[0]).toBe("Fitted value");
    expect(names("less")).toEqual(["less than", "less or equal", "much less than"]);
    expect(names("transpose")).toEqual(["Transpose", "transpose sign"]);
  });

  it("by a later word of its name", () => {
    expect(names("error")).toEqual(["Standard error"]);
    expect(names("probability")).toEqual([
      "Probability",
      "Probability limit",
      "Conditional probability",
      "Converges in probability",
    ]);
  });

  it("by letters anywhere in its name, once three are typed", () => {
    expect(names("kelihood")).toEqual(["Log-likelihood"]);
    expect(names("ke")).toEqual([]);
  });

  it("by Typst's word", () => {
    expect(writes("hat")[0]).toBe("hat(x)");
    expect(writes("overline")[0]).toBe("overline(x)");
    expect(writes("var")[0]).toBe('op("Var")(X)');
    expect(writes("plim")[0]).toBe('op("plim", limits: #true)_(n -> infinity) X_n');
    expect(writes("plus.m")).toEqual(["plus.minus"]);
    expect(writes("dots.")).toEqual(["dots.c", "dots.v", "dots.down"]);
    expect(writes("al")[0]).toBe("alpha");
    expect(writes("mat")[0]).toBe("mat(\n  a_(11), a_(12);\n  a_(21), a_(22)\n)");
  });

  it("by LaTeX's word, after a backslash", () => {
    expect(writes("\\leq")).toEqual(["<="]);
    expect(writes("\\frac")).toEqual(["frac(a, b)"]);
    expect(writes("\\fr")).toEqual(["frac(a, b)"]);
    expect(names("\\begin")).toEqual([
      "Cases",
      "Matrix",
      "Lines lined up at =",
      "Matrix in square brackets",
    ]);
    expect(writes("\\varepsilon")).toEqual(["epsilon", "hat(epsilon)_i"]);
    expect(writes("\\epsilon")).toEqual(["epsilon.alt"]);
    expect(writes("\\mathbb")).toContain("bb(R)");
    expect(writes("\\mathbb")).toContain("RR");
    expect(names("\\hat")).toEqual([
      "Hat",
      "Estimate",
      "Residual",
      "Fitted value",
      "Standard error",
    ]);
  });

  it("only by LaTeX's word after a backslash, and never by it without one", () => {
    // "sum" without a backslash finds by meaning and by Typst's word.
    expect(names("sum")).toEqual(["Sum", "sum sign", "Sum over i"]);
    expect(names("\\sum")).toEqual(["Sum", "sum sign", "Sum over i"]);
    expect(names("\\variance")).toEqual([]);
    expect(names("leq")).toEqual([]);
  });

  it("the nearest first, and of two as near the one with the shorter name", () => {
    expect(names("bar")[0]).toBe("Bar");
    expect(names("hat")[0]).toBe("Hat");
    expect(names("in").slice(0, 2)).toEqual(["element of", "Index"]);
    expect(names("b", 3)).toEqual(["Bar", "Bold", "beta"]);
  });

  it("without regard to capitals, and no more than are asked for", () => {
    expect(names("VARIANCE")).toEqual(["Variance", "Covariance"]);
    expect(found("a", 7)).toHaveLength(7);
    expect(found("a", 3)).toHaveLength(3);
  });

  it("never for nothing typed", () => {
    expect(found("", 7)).toEqual([]);
    expect(found("  ", 7)).toEqual([]);
    expect(found("\\", 7)).toEqual([]);
  });

  it("among the pieces it is asked to look through", () => {
    const greek = PIECES.filter((one) => one.group === "Greek");
    expect(found("sigma", 7, greek).map((one) => one.writes)).toEqual(["sigma", "Sigma"]);
    expect(found("variance", 7, greek)).toEqual([]);
  });

  it("and none is a ready-made equation", () => {
    for (const typed of ["linear", "logit", "bayes", "least", "probit", "likelihood"]) {
      expect(found(typed, 20).every((one) => !one.writes.includes(" = ") || one.apart)).toBe(true);
    }
    expect(names("logit")).toEqual([]);
  });
});

describe("Typst's word for a piece", () => {
  it("is the word it begins with, an operator's its name", () => {
    expect(typstWord("hat(x)")).toBe("hat");
    expect(typstWord('op("Var")(X)')).toBe("var");
    expect(typstWord("plus.minus")).toBe("plus.minus");
    expect(typstWord("<=")).toBe("");
    expect(typstWord("X ~ N(mu, sigma^2)")).toBe("x");
  });
});

describe("what is being typed before the cursor", () => {
  it("is two letters at least, or a backslash and a letter", () => {
    expect(typedBefore("$ y = va")).toBe("va");
    expect(typedBefore("$ y = v")).toBeNull();
    expect(typedBefore("$ y = \\l")).toBe("\\l");
    expect(typedBefore("$ y = \\")).toBeNull();
    expect(typedBefore("$ y = plus.m")).toBe("plus.m");
    expect(typedBefore("$ y = ")).toBeNull();
    expect(typedBefore("$ x_al")).toBe("al");
    expect(typedBefore("$ 2be")).toBe("be");
    expect(typedBefore("")).toBeNull();
  });
});

/** What the list offers where `|` stands in a text: where the letters begin, and the names. */
const offered = (marked: string) => {
  const cursor = marked.indexOf("|");
  const made = suggestedAt(marked.replace("|", ""), cursor);
  return made === null
    ? null
    : { from: made.from, typed: made.typed, names: made.rows.map((one) => one.name) };
};

describe("the list under the cursor", () => {
  it("offers, in an equation, what two letters may begin, and says where they begin", () => {
    expect(offered("$ al| $")).toEqual({ from: 2, typed: "al", names: ["alpha", "for all"] });
    expect(offered("so $x + be|$ holds")).toEqual({ from: 8, typed: "be", names: ["beta"] });
    // On a later line of an equation set apart, and in one with no closing sign yet.
    expect(offered("$ y = a + b x\n  + ga| $")).toEqual({
      from: 18,
      typed: "ga",
      names: ["gamma", "capital gamma"],
    });
    expect(offered("$ al|")?.names).toEqual(["alpha", "for all"]);
    // After a figure or a sign that ends a word, the letters are a word of their own.
    expect(offered("$ 2al| $")?.from).toBe(3);
    expect(offered("$ x_al| $")?.from).toBe(4);
    // Before a bracket, as where a name is typed in front of what it takes.
    expect(offered("$ me|(x) $")?.names).toEqual(["Mean"]);
  });

  it("offers what a backslash and a letter may begin, by LaTeX's word", () => {
    expect(offered("$ \\f| $")).toEqual({
      from: 2,
      typed: "\\f",
      names: ["for all", "Fraction"],
    });
    // LaTeX's word written whole is offered still: Typst's is written only when it is chosen.
    expect(offered("$ \\alpha| $")).toEqual({ from: 2, typed: "\\alpha", names: ["alpha"] });
  });

  it("offers nothing in the text, for one letter, or for a backslash alone", () => {
    expect(offered("the mean al|")).toBeNull();
    expect(offered("$ a| $")).toBeNull();
    expect(offered("$ \\| $")).toBeNull();
    expect(offered("$ zq| $")).toBeNull();
  });

  it("offers nothing in the middle of a word, or in words between quotes", () => {
    expect(offered("$ al|pha $")).toBeNull();
    expect(offered("$ me|_1 $")).toBeNull();
    expect(offered('$ "the al|" $')).toBeNull();
    // Once the quotes are closed the letters are the equation's again.
    expect(offered('$ "the" al| $')).toEqual({ from: 8, typed: "al", names: ["alpha", "for all"] });
  });

  it("offers nothing where the one piece found is written whole already", () => {
    expect(offered("$ alpha| $")).toBeNull();
    // A word that is a piece and begins others is offered with them.
    expect(offered("$ sum| $")?.names).toEqual(["Sum", "sum sign", "Sum over i"]);
  });

  it("offers no more than its most, the nearest first", () => {
    const many = offered("$ ca| $");
    expect(found("ca", 100).length).toBeGreaterThan(MOST_SUGGESTED);
    expect(many?.names).toHaveLength(MOST_SUGGESTED);
    expect(many?.names).toEqual(found("ca", MOST_SUGGESTED).map((one) => one.name));
  });
});
