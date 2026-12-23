// What a piece of notation writes (release 0.4.1, step 16b; open decision #437, points 8 and
// 9): in the text, in an equation and round words chosen; the labels; the line that numbers
// the equations, written once.
import { describe, expect, it } from "vitest";
import { NUMBERING } from "./equations";
import { APART, PIECES, gridMatrix, pieceNamed, type Notation } from "./pieces";
import {
  applied,
  equationHere,
  notationAt,
  numberedHere,
  numberedUnable,
  numberedWords,
  refersWords,
  unlabelledWords,
  typedAt,
  unnumberedHere,
  type Change,
} from "./write";

/**
 * A text with its cursor: `|` where the cursor is, or two of them round what is chosen. What
 * a change leaves is written the same way.
 */
function marked(text: string): { text: string; from: number; to: number } {
  const from = text.indexOf("|");
  const rest = text.slice(0, from) + text.slice(from + 1);
  const second = rest.indexOf("|", from);
  if (second === -1) return { text: rest, from, to: from };
  return { text: rest.slice(0, second) + rest.slice(second + 1), from, to: second };
}

/** A text as a change leaves it, its cursor or its choice marked. */
function after(text: string, change: Change): string {
  const out = applied(text, change);
  const [from, to] = [Math.min(change.anchor, change.head), Math.max(change.anchor, change.head)];
  return from === to
    ? `${out.slice(0, from)}|${out.slice(from)}`
    : `${out.slice(0, from)}|${out.slice(from, to)}|${out.slice(to)}`;
}

const hat = pieceNamed("Structures", "Hat");
const variance = pieceNamed("Statistics", "Variance");
const alpha = pieceNamed("Greek", "alpha");
const power = pieceNamed("Structures", "Power");
const cases = pieceNamed("Structures", "Cases");

/** A piece written at the cursor a text is marked with. */
const put = (text: string, one: Notation) => {
  const at = marked(text);
  return after(at.text, notationAt(at.text, at.from, at.to, one));
};

describe("a piece written in the text", () => {
  it("goes between $ signs, the part meant to be typed over chosen", () => {
    expect(put("The estimate | is small.", hat)).toBe("The estimate $hat(|x|)$ is small.");
    expect(put("The | of wages", variance)).toBe('The $op("Var")(|X|)$ of wages');
    expect(put("|", power)).toBe("$x^|2|$");
  });

  it("has the cursor after it, before the closing $, where it has no part to type over", () => {
    // The equation is gone on with: the cursor stays in it.
    expect(put("Let | be small.", alpha)).toBe("Let $alpha|$ be small.");
  });

  it("gets a space before it after a word, and one after it before a word", () => {
    expect(put("Let|be small.", alpha)).toBe("Let $alpha|$ be small.");
    expect(put("(|)", alpha)).toBe("($alpha|$)");
    expect(put("so “|”", alpha)).toBe("so “$alpha|$”");
    expect(put("Then |$x$ holds.", alpha)).toBe("Then $alpha|$ $x$ holds.");
    expect(put("Then |.", alpha)).toBe("Then $alpha|$.");
  });

  it("takes the place of what is chosen, where the piece does not go round it", () => {
    expect(put("Let |this| be small.", alpha)).toBe("Let $alpha|$ be small.");
    expect(put("Let |this| be small.", power)).toBe("Let $x^|2|$ be small.");
  });

  it("goes round words that are chosen, with the cursor after it", () => {
    expect(put("The estimate |beta| is small.", hat)).toBe("The estimate $hat(beta)|$ is small.");
    expect(put("|X|", variance)).toBe('$op("Var")(X)|$');
    expect(put("of |a|", pieceNamed("Structures", "Fraction"))).toBe("of $frac(a, b)|$");
    expect(put("so |y|", pieceNamed("Statistics", "Fitted value"))).toBe("so $hat(y)_i|$");
    // Words on two lines are not gone round: they are typed over.
    expect(put("a |b\nc| d", hat)).toBe("a $hat(|x|)$ d");
  });

  it("is set apart after the cursor's paragraph where it is a piece on lines of its own", () => {
    expect(put("One line|\nof a paragraph.\n\nThe next.", cases)).toBe(
      'One line\nof a paragraph.\n\n$ y = cases(\n  1 quad & "if" |x > 0|,\n  0 quad & "otherwise"\n) $\n\nThe next.',
    );
    const matrix: Notation = { ...APART[0]!, ...gridMatrix(2, 2, "(") };
    expect(put("Words.\n|\nMore.", matrix)).toBe(
      "Words.\n\n$ mat(\n  |a_(11)|, a_(12);\n  a_(21), a_(22)\n) $\n\nMore.",
    );
  });
});

describe("a piece written in an equation", () => {
  it("is written as it is, with no $ signs", () => {
    expect(put("so $x + |$ holds", hat)).toBe("so $x + hat(|x|)$ holds");
    expect(put("so $|$ holds", alpha)).toBe("so $alpha|$ holds");
  });

  it("gets a space where it would join the letters before it or after it", () => {
    expect(put("$beta|$", alpha)).toBe("$beta alpha|$");
    expect(put("$|beta$", alpha)).toBe("$alpha| beta$");
    expect(put("$2|$", hat)).toBe("$2 hat(|x|)$");
    expect(put("$f(x)|$", alpha)).toBe("$f(x) alpha|$");
    // A sign needs none, and none is written after an opening bracket.
    expect(put("$x +|$", alpha)).toBe("$x +alpha|$");
    expect(put("$(|)$", alpha)).toBe("$(alpha|)$");
    expect(put("$x|$", pieceNamed("Relations", "less or equal"))).toBe("$x<=|$");
  });

  it("keeps the space after the opening $ and before the closing one of an equation set apart", () => {
    expect(put("$|$", alpha)).toBe("$alpha|$");
    expect(put("$ | $", alpha)).toBe("$ alpha| $");
    expect(put("$ y = |$", alpha)).toBe("$ y = alpha| $");
    expect(put("$| y $", alpha)).toBe("$ alpha| y $");
    expect(put("$\n  y = |\n$", hat)).toBe("$\n  y = hat(|x|)\n$");
  });

  it("goes round what is chosen in it", () => {
    expect(put("$ y = |beta| x $", hat)).toBe("$ y = hat(beta)| x $");
    expect(put("$|X|$", variance)).toBe('$op("Var")(X)|$');
    expect(put("$a|b|c$", hat)).toBe("$a hat(b)| c$");
  });

  it("is written as it is where it is a piece on lines of its own", () => {
    expect(put("$ y = | $", { ...APART[0]!, ...gridMatrix(1, 2, "[") })).toBe(
      '$ y = mat(delim: "[",\n  |a_(11)|, a_(12)\n) $',
    );
  });

  it("is written in an equation that is not closed yet", () => {
    expect(put("so $x + |", alpha)).toBe("so $x + alpha|");
  });
});

describe("a choice that reaches across the edge of an equation", () => {
  it("is left as it is, and the piece written at its end", () => {
    expect(put("a|b $x + y|z$ c", alpha)).toBe("ab $x + y alpha| z$ c");
    expect(put("a $x|y$ b|c", alpha)).toBe("a $xy$ b $alpha|$ c");
    expect(put("$a|b$ and $c|d$", hat)).toBe("$ab$ and $c hat(|x|) d$");
  });

  it("is typed over whole where it holds a whole equation", () => {
    expect(put("a |$x$| b", alpha)).toBe("a $alpha|$ b");
  });
});

describe("every piece of the list", () => {
  it("is written in the text and in an equation, its part to type over chosen", () => {
    for (const one of PIECES) {
      const typed = one.over === null ? "" : one.writes.slice(...one.over);
      const cursor = one.over === null ? `${one.writes}|` : undefined;
      const shown = (out: string) => out.slice(out.indexOf("|") + 1, out.lastIndexOf("|"));
      const inText = put("|", one);
      const inEquation = put("$ | $", one);
      expect(inText.replaceAll("|", ""), one.name).toBe(`$${one.writes}$`.replaceAll("|", ""));
      expect(inEquation.replaceAll("|", ""), one.name).toBe(
        `$ ${one.writes} $`.replaceAll("|", ""),
      );
      if (one.writes.includes("|")) continue; // a bar of the piece's own is no mark
      if (cursor === undefined) {
        expect(shown(inText), one.name).toBe(typed);
        expect(shown(inEquation), one.name).toBe(typed);
      } else {
        expect(inText, one.name).toBe(`$${cursor}$`);
        expect(inEquation, one.name).toBe(`$ ${cursor} $`);
      }
    }
  });

  it("that goes round words goes round them in the text and in an equation", () => {
    for (const one of PIECES) {
      if (one.round === null) continue;
      const whole = `${one.round[0]}beta${one.round[1]}`;
      if (whole.includes("|")) continue;
      expect(put("|beta|", one), one.name).toBe(`$${whole}|$`);
      expect(put("$ |beta| $", one), one.name).toBe(`$ ${whole}| $`);
    }
  });
});

describe("a suggestion written in place of the letters typed", () => {
  const typed = (text: string, one: Notation) => {
    const at = marked(text);
    return after(at.text, typedAt(at.text, at.from, at.to, one));
  };

  it("takes their place, its part to type over chosen", () => {
    expect(typed("$ y = |va| $", variance)).toBe('$ y = op("Var")(|X|) $');
    expect(typed("$|\\fr|$", pieceNamed("Structures", "Fraction"))).toBe("$frac(|a|, b)$");
    expect(typed("$x |al|$", alpha)).toBe("$x alpha|$");
    expect(typed("$2|al|x$", alpha)).toBe("$2 alpha| x$");
  });
});

describe("Equation, of Insert and of its key", () => {
  const equation = (text: string) => {
    const at = marked(text);
    const change = equationHere(at.text, at.from, at.to);
    return change === null ? null : after(at.text, change);
  };

  it("writes $x$ in the sentence, with x chosen", () => {
    expect(equation("The slope | is small.")).toBe("The slope $|x|$ is small.");
    expect(equation("The slope|")).toBe("The slope $|x|$");
  });

  it("writes $ y $ set apart where the cursor's line is empty, with y chosen", () => {
    expect(equation("Words.\n|\nMore.")).toBe("Words.\n\n$ |y| $\n\nMore.");
    expect(equation("|")).toBe("$ |y| $");
    expect(equation("Words.\n\n  |")).toBe("Words.\n\n$ |y| $");
  });

  it("puts $ signs round words that are chosen, and the cursor after them", () => {
    expect(equation("so |y = a + b x| holds")).toBe("so $y = a + b x$| holds");
  });

  it("writes none in an equation", () => {
    expect(equation("so $x|$ holds")).toBeNull();
    expect(equation("so $|x|$ holds")).toBeNull();
    expect(equation("so |$x|$ holds")).toBeNull();
  });
});

describe("Numbered equation", () => {
  const numbered = (text: string) => {
    const at = marked(text);
    const change = numberedHere(at.text, at.from, at.to);
    return change === null ? null : { out: after(at.text, change), change, text: at.text };
  };

  it("writes a new equation set apart with its label, and the line that numbers them", () => {
    const made = numbered('#import "a.typ": *\n\n= Model\n\nWords|.');
    expect(made?.out).toBe(
      `#import "a.typ": *\n${NUMBERING}\n\n= Model\n\nWords.\n\n$ |y| $ <eq-1>`,
    );
    expect(made?.change.numbered).toBe(2);
    // What is outlined where the change is tried is the equation with its label.
    const out = applied(made!.text, made!.change);
    expect(out.slice(made!.change.written.from, made!.change.written.to)).toBe("$ y $ <eq-1>");
  });

  it("writes the line once: the second numbered equation writes its label alone", () => {
    const text = `${NUMBERING}\n\n$ a $ <eq-1>\n\nWords|.`;
    const made = numbered(text);
    expect(made?.out).toBe(`${NUMBERING}\n\n$ a $ <eq-1>\n\nWords.\n\n$ |y| $ <eq-2>`);
    expect(made?.change.numbered).toBeNull();
    expect(made?.change.edits).toHaveLength(1);
    expect(made?.out.split(NUMBERING)).toHaveLength(2);
  });

  it("writes no line where the paper has its own numbering", () => {
    const made = numbered('#set math.equation(numbering: "(1.1)")\n\nWords|.');
    expect(made?.out).toBe('#set math.equation(numbering: "(1.1)")\n\nWords.\n\n$ |y| $ <eq-1>');
  });

  it("numbers the equation the cursor is in, the cursor left where it is", () => {
    const made = numbered("// A paper.\n\n$ y = |a $\n\nWords.");
    expect(made?.out).toBe(`// A paper.\n${NUMBERING}\n\n$ y = |a $ <eq-1>\n\nWords.`);
    expect(made?.change.numbered).toBe(2);
    const out = applied(made!.text, made!.change);
    expect(out.slice(made!.change.written.from, made!.change.written.to)).toBe("$ y = a $ <eq-1>");
    expect(numbered(`${NUMBERING}\n$ a $ <eq-1>\n$\n  b |c|\n$`)?.out).toBe(
      `${NUMBERING}\n$ a $ <eq-1>\n$\n  b |c|\n$ <eq-2>`,
    );
  });

  it("writes the line after the cursor's place where the cursor stands above the paper's head", () => {
    const made = numbered('|\n#import "a.typ": *\n\nWords.');
    expect(made?.out).toBe(`$ |y| $ <eq-1>\n\n#import "a.typ": *\n${NUMBERING}\n\nWords.`);
    expect(made?.change.numbered).toBe(3);
  });

  it("says why an equation cannot be numbered", () => {
    const unable = (text: string) => {
      const at = marked(text);
      return numberedUnable(at.text, at.from, at.to);
    };
    expect(unable("Words|.")).toBeNull();
    expect(unable("$ y| $")).toBeNull();
    expect(unable("so $x|$ holds")).toBe("Only an equation on lines of its own is numbered");
    expect(unable("$ y| $ <eq-1>")).toBe("This equation is numbered already, as @eq-1");
    expect(unable("$ y|")).toBe("This equation has no closing $ yet");
    expect(numbered("so $x|$ holds")).toBeNull();
    expect(numbered("$ y| $ <eq-1>")).toBeNull();
  });

  it("says where the line was written", () => {
    expect(numberedWords(2, "eq-2", null)).toBe(
      "Equation 2 is numbered. Refer to it as @eq-2, or from Cross-reference of Insert.",
    );
    expect(numberedWords(1, "eq-1", 5)).toBe(
      "Equation 1 is numbered. Refer to it as @eq-1, or from Cross-reference of Insert. " +
        "Line 5, written now, has Typst number every equation set apart.",
    );
  });

  it("says that an equation keeps its number when its label is taken away", () => {
    expect(unlabelledWords("eq-1", 5)).toBe(
      "The label <eq-1> is taken away. The equation keeps its number while line 5 has Typst " +
        "number every equation set apart.",
    );
  });
});

describe("Numbered, switched off", () => {
  const off = (text: string) => {
    const at = marked(text);
    const made = unnumberedHere(at.text, at.from, at.to);
    return made !== null && "change" in made ? after(at.text, made.change) : made;
  };

  it("takes the label away, and leaves the line that numbers the equations", () => {
    expect(off(`${NUMBERING}\n\n$ y = |a $ <eq-1>\n\nWords.`)).toBe(
      `${NUMBERING}\n\n$ y = |a $\n\nWords.`,
    );
    expect(off("$ y| $<eq-1> and on")).toBe("$ y| $ and on");
  });

  it("is refused while the text refers to the equation", () => {
    expect(off("$ y| $ <eq-1>\n\nSee @eq-1.")).toEqual({ refers: 1, label: "eq-1" });
    expect(off("$ y| $ <eq-1>\n\nSee @eq-1 and @eq-1.")).toEqual({ refers: 2, label: "eq-1" });
    expect(refersWords(1, "eq-1")).toBe(
      "The text refers to this equation as @eq-1. Take that reference away first.",
    );
    expect(refersWords(2, "eq-1")).toBe(
      "The text refers to this equation as @eq-1, 2 times. Take those references away first.",
    );
  });

  it("is nothing where the cursor's equation has no label, or the cursor is in none", () => {
    expect(off("$ y| $")).toBeNull();
    expect(off("Words|.")).toBeNull();
  });
});

describe("a change", () => {
  it("is edits in the order of the text, none touching another", () => {
    const text = "// A paper.\n\nWords.";
    const change = numberedHere(text, text.length, text.length);
    expect(change?.edits.map((edit) => [edit.from, edit.to])).toEqual([
      [12, 12],
      [19, 19],
    ]);
  });
});
