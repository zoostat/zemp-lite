// The equations of a paper's text (release 0.4.1, step 16b; open decision #437): where each
// is, which is set apart, its label and its number, and where the line goes that has Typst
// number them.
import { describe, expect, it } from "vitest";
import {
  NUMBERING,
  equationAt,
  equationLabels,
  equationsOf,
  nextLabel,
  numberOf,
  numberedOf,
  numberingLine,
  numberingOn,
  numberingPlace,
  refersTo,
} from "./equations";

const PAPER = [
  "// A paper.",
  "",
  "= Model",
  "",
  "Wages follow $w_i = beta x_i$, and the cost is \\$5.",
  "",
  "$ y_i = alpha + beta x_i + epsilon_i $ <eq-1>",
  "",
  "$",
  "  hat(beta) = (bold(X)^top bold(X))^(-1) bold(X)^top bold(y)",
  "$",
  "",
  "See @eq-1.",
].join("\n");

/** The equations of a text, each as it is written. */
const written = (text: string) => equationsOf(text).map((one) => text.slice(one.from, one.to + 1));

describe("the equations of a text", () => {
  it("are found each from its opening $ to its closing one", () => {
    expect(written(PAPER)).toEqual([
      "$w_i = beta x_i$",
      "$ y_i = alpha + beta x_i + epsilon_i $",
      "$\n  hat(beta) = (bold(X)^top bold(X))^(-1) bold(X)^top bold(y)\n$",
    ]);
    expect(equationsOf(PAPER).every((one) => one.closed)).toBe(true);
  });

  it("are set apart where a space or a line's end follows the opening $ and stands before the closing one", () => {
    expect(equationsOf(PAPER).map((one) => one.apart)).toEqual([false, true, true]);
    expect(equationsOf("$x $ and $ x$").map((one) => one.apart)).toEqual([false, false]);
  });

  it("carry the label written after them", () => {
    const [inline, first, second] = equationsOf(PAPER);
    expect(inline?.label).toBeNull();
    expect(first?.label).toBe("eq-1");
    expect(PAPER.slice(first?.to, first?.labelTo)).toBe("$ <eq-1>");
    expect(second?.label).toBeNull();
    expect(second?.labelTo).toBe((second?.to ?? 0) + 1);
    // A label on the next line is another thing's.
    expect(equationsOf("$ y $\n<eq-9>")[0]?.label).toBeNull();
    expect(equationLabels(PAPER)).toEqual(["eq-1"]);
  });

  it("are none of a $ in a comment, in raw text, in a text between quotes or after a backslash", () => {
    expect(equationsOf("// costs $5 and $6\nIt costs \\$5 and \\$6.")).toEqual([]);
    expect(equationsOf("`$x$` and ```\n$ y $\n```")).toEqual([]);
    expect(equationsOf('#let price = "$5"\n/* $x$\n $y$ */')).toEqual([]);
  });

  it("are found in the content of a call, and one inside another is the outer one's", () => {
    expect(written("#figure(caption: [The model $y = x$.])")).toEqual(["$y = x$"]);
    expect(written('$ x = #box($y$) + "a $ b" $')).toEqual(['$ x = #box($y$) + "a $ b" $']);
  });

  it("run to the end of the text where one is not closed yet", () => {
    const text = "Now $ x = y\n\nand on";
    const [open] = equationsOf(text);
    expect(open).toMatchObject({
      from: 4,
      to: text.length,
      closed: false,
      apart: true,
      label: null,
    });
  });

  it("are read once for a text, however often they are asked of", () => {
    expect(equationsOf(PAPER)).toBe(equationsOf(PAPER));
    expect(equationsOf(`${PAPER} `)).not.toBe(equationsOf(PAPER));
  });
});

describe("the equation the cursor is in", () => {
  const text = "ab $x + y$ cd $ z $";
  //            0123456789…

  it("is the one whose opening $ is passed and whose closing $ is not", () => {
    expect(equationAt(text, 3)).toBeNull(); // before the opening $
    expect(equationAt(text, 4)?.from).toBe(3); // just after it
    expect(equationAt(text, 9)?.from).toBe(3); // just before the closing $
    expect(equationAt(text, 10)).toBeNull(); // after it
    expect(equationAt(text, 12)).toBeNull();
    expect(equationAt(text, 15)?.from).toBe(14);
    expect(equationAt(text, 0)).toBeNull();
    expect(equationAt(text, text.length)).toBeNull();
  });

  it("is none for a choice that reaches out of the equation it begins in", () => {
    expect(equationAt(text, 4, 9)?.from).toBe(3);
    expect(equationAt(text, 4, 12)).toBeNull();
    expect(equationAt(text, 1, 6)).toBeNull();
  });

  it("is the open one, to the end of the text, while it has no closing $", () => {
    expect(equationAt("a $x", 4)?.closed).toBe(false);
    expect(equationAt("a $", 3)?.from).toBe(2);
  });
});

describe("the line that has Typst number the equations", () => {
  it("is known where the paper has it, and not where its numbering is none", () => {
    expect(numberingOn(PAPER)).toBe(false);
    expect(numberingOn(`${NUMBERING}\n${PAPER}`)).toBe(true);
    expect(numberingOn('#set math.equation(numbering: "(1.1)", supplement: [Eq.])')).toBe(true);
    expect(numberingOn("#set math.equation(numbering: none)")).toBe(false);
    expect(numberingOn("#set math.equation(supplement: [Eq.])")).toBe(false);
    // A line of a comment or of raw text is not the paper's.
    expect(numberingOn(`// ${NUMBERING}`)).toBe(false);
    expect(numberingOn(`/*\n${NUMBERING}\n*/`)).toBe(false);
    expect(numberingOn(`\`\`\`\n${NUMBERING}\n\`\`\``)).toBe(false);
  });

  it("is known by its line", () => {
    expect(numberingLine(PAPER)).toBeNull();
    expect(numberingLine(`${NUMBERING}\n${PAPER}`)).toBe(1);
    expect(numberingLine(`#set text(lang: "en")\n\n${NUMBERING}\n${PAPER}`)).toBe(3);
    expect(numberingLine(`// ${NUMBERING}\n#set math.equation(numbering: none)\n`)).toBeNull();
  });

  it("goes after the paper's #import, #set, #show and #let lines", () => {
    const text = '#import "a.typ": *\n#set text(lang: "en")\n\n= Model\n';
    const place = numberingPlace(text);
    expect(place).toEqual({ at: 41, insert: `${NUMBERING}\n`, line: 3 });
    expect(text.slice(0, place.at) + place.insert + text.slice(place.at)).toBe(
      `#import "a.typ": *\n#set text(lang: "en")\n${NUMBERING}\n\n= Model\n`,
    );
  });

  it("goes after a statement that runs over several lines, and past comments and blank lines among them", () => {
    const text = [
      "// The paper.",
      '#import "a.typ": *',
      "",
      "// Its page.",
      "#set page(",
      "  margin: 2cm,",
      ")",
      "#show heading: set text(",
      "  weight: 600,",
      ")",
      "// What follows is the writing.",
      "",
      "= Model",
    ].join("\n");
    const place = numberingPlace(text);
    expect(place.line).toBe(11);
    expect(place.insert).toBe(`${NUMBERING}\n`);
    expect(text.slice(0, place.at).split("\n").slice(-2)).toEqual([")", ""]);
  });

  it("goes after the comment a paper opens with, a blank line then parting it from the writing", () => {
    const text = "// One.\n// Two.\n= Model\nWords.";
    const place = numberingPlace(text);
    expect(place).toEqual({ at: 16, insert: `${NUMBERING}\n\n`, line: 3 });
    // With a blank line there already, none is added.
    expect(numberingPlace("// One.\n\n= Model")).toEqual({
      at: 8,
      insert: `${NUMBERING}\n`,
      line: 2,
    });
  });

  it("goes at the top of a paper with no such lines and no comment", () => {
    expect(numberingPlace("= Model\nWords.")).toEqual({
      at: 0,
      insert: `${NUMBERING}\n\n`,
      line: 1,
    });
    expect(numberingPlace("")).toEqual({ at: 0, insert: `${NUMBERING}\n`, line: 1 });
    expect(numberingPlace("\n= Model")).toEqual({ at: 0, insert: `${NUMBERING}\n`, line: 1 });
  });

  it("goes on a line of its own at the end of a paper that is nothing but its head", () => {
    expect(numberingPlace('#import "a.typ": *')).toEqual({
      at: 18,
      insert: `\n${NUMBERING}\n`,
      line: 2,
    });
    expect(numberingPlace('#import "a.typ": *\n')).toEqual({
      at: 19,
      insert: `${NUMBERING}\n`,
      line: 2,
    });
  });

  it("is not taken for a statement where the line only looks like one", () => {
    // A #set inside a block of content is not at the paper's head.
    const text = "#block[\n#set text(red)\nWords.\n]\n= Model";
    expect(numberingPlace(text).at).toBe(0);
  });
});

describe("the number of an equation", () => {
  const numbered = `${NUMBERING}\n\n${PAPER}`;

  it("is its count among those set apart, where the paper has them numbered", () => {
    const [inline, first, second] = equationsOf(numbered);
    expect(numberOf(numbered, inline!)).toBeNull();
    expect(numberOf(numbered, first!)).toBe(1);
    expect(numberOf(numbered, second!)).toBe(2);
  });

  it("is none where the paper numbers none", () => {
    const [, first] = equationsOf(PAPER);
    expect(numberOf(PAPER, first!)).toBeNull();
    expect(numberedOf(PAPER)).toEqual([]);
  });

  it("is listed with the label of each equation that has one", () => {
    expect(numberedOf(numbered)).toEqual([{ label: "eq-1", number: 1 }]);
    expect(numberedOf(`${numbered}\n\n$ a $\n\n$ b $ <eq-2>`)).toEqual([
      { label: "eq-1", number: 1 },
      { label: "eq-2", number: 4 },
    ]);
  });
});

describe("an equation's label", () => {
  it("is eq-1, then eq-2, the first that is free", () => {
    expect(nextLabel("")).toBe("eq-1");
    expect(nextLabel(PAPER)).toBe("eq-2");
    expect(nextLabel("$ a $ <eq-1>\n$ b $ <eq-3>")).toBe("eq-2");
    expect(nextLabel("$ a $ <eq-1>\n$ b $ <eq-2>")).toBe("eq-3");
  });

  it("is referred to by @ and its name, counted each time", () => {
    expect(refersTo(PAPER, "eq-1")).toBe(1);
    expect(refersTo("@eq-1 and @eq-1, also #ref(<eq-1>) of $ y $ <eq-1>", "eq-1")).toBe(3);
    // Another label that begins the same is not it.
    expect(refersTo("See @eq-10 and @eq-1a.", "eq-1")).toBe(0);
    expect(refersTo("See @eq-1.", "eq-1")).toBe(1);
    expect(refersTo("See @eq-1: it holds.", "eq-1")).toBe(1);
    expect(refersTo("See @eq-1.a for more.", "eq-1")).toBe(0);
    expect(refersTo("$ y $ <eq-1>", "eq-1")).toBe(0);
  });
});
