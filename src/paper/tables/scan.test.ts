// Where a bracket of a paper's text is closed (release 0.4.1, step 17b): the rules by which
// Typst tells text, mathematics and code apart, for as much as a table's cells are written
// in, and the answer "cannot tell" for the rest.
import { describe, expect, it } from "vitest";
import { argumentsOf, codeClose, formulaClose, nameEnd, textClose } from "./scan";

/** Where the text that the first `[` opens is closed; -1 where that cannot be told. */
const closes = (text: string) => textClose(text, text.indexOf("[") + 1);

describe("the square bracket that closes a text", () => {
  it("is the first that stands in nothing else", () => {
    expect(closes("[]")).toBe(1);
    expect(closes("[a] b]")).toBe(2);
    expect(closes("x [a\nb] c")).toBe(6);
  });

  it.each([
    ["a bracket inside it", "[a [b] c]"],
    ["a bracket a backslash escapes", "[a \\] b]"],
    ["a letter written by its number", "[a \\u{5D} b]"],
    ["raw text", "[a `]` b]"],
    ["raw text between three backticks", "[a ```x ] `` y``` b]"],
    ["raw text with nothing in it", "[a `` b]"],
    ["a comment to the end of its line", "[a // ]\n b]"],
    ["a comment between its two signs, with another inside", "[a /* ] /* ] */ ] */ b]"],
    ["a formula", "[$a]$ b]"],
    ["a formula with quotes that hold its sign", '[$ "]$" ] \\$ ] $ b]'],
    ["a web address", "[see https://a.org/b[1](2) c]"],
    ["a web address at a sentence's end", "[see http://a.org/b. c]"],
    // As Typst reads it: the square bracket ends the address and closes its round one.
    ["a web address a square bracket ends", "[https://a.org/(b]"],
    ["a name of a script", "[#w4_sv to 1]"],
    ["a call with a text between quotes", '[#f("]", 2) b]'],
    ["a call with square brackets after it", "[#f(1)[x][y] b]"],
    ["a field and a call on it", '[#x.at("]").len() b]'],
    ["code between round brackets", "[#(a + (b)) b]"],
    ["code between braces", '[#{ let a = "]"; a } b]'],
    ["a text between quotes after the sign", '[#"]" b]'],
    ["strong and emphasised words", "[*a* _b_ c]"],
    ["a reference with its own words", "[@fig[the first] b]"],
  ])("passes over %s", (_, text) => {
    expect(closes(text)).toBe(text.lastIndexOf("]"));
  });

  it("is not looked for after the comment's end where a comment holds one", () => {
    expect(closes("[a // x\n] // ]")).toBe(8);
  });

  it.each([
    ["a text never closed", "[a"],
    ["raw text never closed", "[a `b]"],
    ["a formula never closed", "[$a]"],
    ["a comment never closed", "[a /* b]"],
    ["a call never closed", "[#f(a]"],
    ["a statement after the sign", "[#if x [a] else [b]]"],
    ["a number after the sign", "[#1]"],
    ["the sign with nothing after it", "[# a]"],
    ["an address with a bracket left open", "[https://a.org/(b c]"],
    ["a letter's number never closed", "[\\u{5D]"],
  ])("cannot be told with %s", (_, text) => {
    expect(closes(text)).toBe(-1);
  });
});

describe("the sign that closes a formula", () => {
  it("is the first outside quotes, code and comments, and not one a backslash escapes", () => {
    expect(formulaClose("$a$", 1)).toBe(2);
    const text = '$ "$" \\$ #f($x$) /* $ */ a $ b';
    expect(formulaClose(text, 1)).toBe(text.lastIndexOf("$"));
    expect(formulaClose("$a [ ( b$", 1)).toBe(8);
    expect(formulaClose("$a", 1)).toBe(-1);
  });
});

describe("the bracket that closes code", () => {
  it("is found past brackets, quotes, texts, formulas, raw text and comments", () => {
    const text = '(a, (b), ")", [)], $)$, `)`, /* ) */ c) x';
    expect(codeClose(text, 1, "(")).toBe(text.lastIndexOf(")"));
    expect(codeClose("{ f(1) }", 1, "{")).toBe(7);
  });

  it("cannot be told where another kind of bracket closes first", () => {
    expect(codeClose("(a]", 1, "(")).toBe(-1);
    expect(codeClose("(a", 1, "(")).toBe(-1);
    expect(codeClose('(a "b)', 1, "(")).toBe(-1);
  });
});

describe("the things between the brackets of a call", () => {
  const parts = (text: string) =>
    argumentsOf(text, 1, text.length - 1)?.map((one) => text.slice(one.from, one.to)) ?? null;

  it("are told apart at the commas that stand in nothing else", () => {
    expect(parts('(a, b: (1, 2), [c, d], "e,f", $g,h$,)')).toEqual([
      "a",
      "b: (1, 2)",
      "[c, d]",
      '"e,f"',
      "$g,h$",
    ]);
    expect(parts("()")).toEqual([]);
    expect(parts("(\n  a,\n  b\n)")).toEqual(["a", "b"]);
  });

  it("cannot be told with nothing between two commas, a comment among them, or a bracket astray", () => {
    expect(parts("(a,, b)")).toBeNull();
    expect(parts("(a, // c\n b)")).toBeNull();
    expect(parts("(a, /* c */ b)")).toBeNull();
    expect(parts("(a, b], c)")).toBeNull();
    expect(parts("(a, [b, c)")).toBeNull();
  });
});

describe("a name", () => {
  it("runs over letters, figures, underscores and hyphens, and begins with none of the last two kinds", () => {
    expect(nameEnd("table.cell", 0)).toBe(5);
    expect(nameEnd("row-gutter: 1", 0)).toBe(10);
    expect(nameEnd("_x1 y", 0)).toBe(3);
    expect(nameEnd("über(", 0)).toBe(4);
    expect(nameEnd("1a", 0)).toBe(0);
    expect(nameEnd("-a", 0)).toBe(0);
  });
});
