// Find in project (release 0.4.1, step 9; open decision #399, the finding): the three ways of
// matching, an expression that cannot be read, the grouping by file, and the folders left out.
import { describe, expect, it } from "vitest";
import {
  MOST,
  UNREADABLE,
  counted,
  findIn,
  matchesIn,
  reading,
  searched,
  type Ways,
} from "./find-project";

const PLAIN: Ways = { words: false, cased: false, regex: false };

/** The matches of a text, each as `line:column` and the letters matched. */
function hits(text: string, typed: string, ways: Partial<Ways> = {}): string[] {
  const all = { ...PLAIN, ...ways };
  const read = reading(typed, all);
  if (read === null || "problem" in read) throw new Error("not read");
  return matchesIn(text, read, all).matches.map(
    (one) => `${one.line}:${one.column} ${one.shown.slice(one.from, one.to)}`,
  );
}

describe("what is typed is found", () => {
  const text = "let wage = 1\nlet Wages = wage + wage_low\n# the WAGE of each\n";

  it("as the letters typed, in either case, wherever they stand", () => {
    expect(hits(text, "wage")).toEqual([
      "1:4 wage",
      "2:4 Wage",
      "2:12 wage",
      "2:19 wage",
      "3:6 WAGE",
    ]);
  });

  it("as whole words: not inside a longer word, and `_` is a letter of a name", () => {
    expect(hits(text, "wage", { words: true })).toEqual(["1:4 wage", "2:12 wage", "3:6 WAGE"]);
    // A word is told by the letters of every language, and by figures.
    expect(hits("größe größer x2 x", "größe", { words: true })).toEqual(["1:0 größe"]);
    expect(hits("x2 x x_1", "x", { words: true })).toEqual(["1:3 x"]);
    // What is typed need not be one word: its two ends are held.
    expect(hits("a + b, aa + b, a + bb", "a + b", { words: true })).toEqual(["1:0 a + b"]);
  });

  it("with case: capitals are told from small letters", () => {
    expect(hits(text, "wage", { cased: true })).toEqual(["1:4 wage", "2:12 wage", "2:19 wage"]);
    expect(hits(text, "WAGE", { cased: true })).toEqual(["3:6 WAGE"]);
    expect(hits(text, "wage", { cased: true, words: true })).toEqual(["1:4 wage", "2:12 wage"]);
  });

  it("as a regular expression, each line by itself", () => {
    expect(hits(text, "wage(s|_low)", { regex: true })).toEqual(["2:4 Wages", "2:19 wage_low"]);
    // `^` and `$` are a line's ends, and no match runs over two lines.
    expect(hits("a\nab\nb a\n", "^a", { regex: true })).toEqual(["1:0 a", "2:0 a"]);
    expect(hits("one\ntwo\n", "e\\s*t", { regex: true })).toEqual([]);
    // A letter of any language, where the expression is read as Unicode.
    expect(hits("né 12", "\\p{L}+", { regex: true })).toEqual(["1:0 né"]);
    // With the other two ways.
    expect(hits(text, "w\\w+", { regex: true, cased: true, words: true })).toEqual([
      "1:4 wage",
      "2:12 wage",
      "2:19 wage_low",
    ]);
  });

  it("with the signs of an expression as letters, where it is not one", () => {
    expect(hits("f(x) = a.b * [c]", "(x)")).toEqual(["1:1 (x)"]);
    expect(hits("f(x) = a.b * [c]", "a.b * [c]")).toEqual(["1:7 a.b * [c]"]);
    expect(hits("axb a.b", "a.b")).toEqual(["1:4 a.b"]);
    expect(hits("C:\\data\\x", "\\data")).toEqual(["1:2 \\data"]);
  });

  it("a match of nothing is no match, and the search ends", () => {
    expect(hits("aab b", "a*", { regex: true })).toEqual(["1:0 aa"]);
    expect(hits("abc\n\nabc", "^", { regex: true })).toEqual([]);
  });

  it("lines are counted whichever way they end", () => {
    expect(hits("a\r\nb\rc\nb", "b")).toEqual(["2:0 b", "4:0 b"]);
  });
});

describe("what is typed is read", () => {
  it("nothing typed is nothing to find", () => {
    expect(reading("", PLAIN)).toBeNull();
    expect(reading("", { ...PLAIN, regex: true })).toBeNull();
  });

  it("an expression that cannot be read is said plainly, in the app's own words", () => {
    for (const bad of ["(", "[a-", "*a", "a{2,1}", "(?<n", "\\"]) {
      expect(reading(bad, { ...PLAIN, regex: true }), bad).toEqual({ problem: UNREADABLE });
    }
    expect(UNREADABLE).toMatch(/^That is not an expression that can be read\./);
    // The same letters are found as they are, where they are not an expression.
    expect(hits("f(x", "(")).toEqual(["1:1 ("]);
  });

  it("an expression the older reading takes is taken", () => {
    // `\-` is no escape in the reading as Unicode; it is a hyphen in the older one.
    expect(hits("a-b", "a\\-b", { regex: true })).toEqual(["1:0 a-b"]);
  });
});

describe("a long line is shown about its match", () => {
  it("cut at both ends, with the match still marked", () => {
    const line = `${"x".repeat(300)}needle${"y".repeat(300)}`;
    const read = reading("needle", PLAIN) as RegExp;
    const [one] = matchesIn(line, read, PLAIN).matches;
    expect(one?.column).toBe(300);
    expect(one?.shown.length).toBeLessThanOrEqual(162);
    expect(one?.shown.startsWith("…")).toBe(true);
    expect(one?.shown.endsWith("…")).toBe(true);
    expect(one?.shown.slice(one.from, one.to)).toBe("needle");
  });

  it("a match near the end of a long line still begins near the left of what is shown", () => {
    const line = `${"x".repeat(300)}needle`;
    const read = reading("needle", PLAIN) as RegExp;
    const [one] = matchesIn(line, read, PLAIN).matches;
    expect(one?.shown).toBe(`…${"x".repeat(40)}needle`);
    expect([one?.from, one?.to]).toEqual([41, 47]);
  });

  it("a short line is shown whole", () => {
    const read = reading("b", PLAIN) as RegExp;
    expect(matchesIn("  a b c", read, PLAIN).matches).toEqual([
      { line: 1, column: 4, shown: "  a b c", from: 4, to: 5 },
    ]);
  });

  it("a match longer than the line shown is marked as far as it is shown", () => {
    const line = "a".repeat(400);
    const read = reading("a+", { ...PLAIN, regex: true }) as RegExp;
    const [one] = matchesIn(line, read, PLAIN).matches;
    expect(one?.shown).toBe(`${"a".repeat(160)}…`);
    expect([one?.from, one?.to]).toEqual([0, 160]);
  });
});

describe("the files that are searched", () => {
  it("scripts, papers and text files; not data, pictures, or the engine's and Zemp's own folders", () => {
    for (const path of [
      "scripts/main.zeff",
      "paper/report.typ",
      "paper/report.yml",
      "paper/references.bib",
      "notes.txt",
      "README.md",
      "zeff.toml",
      "deep/in/a/folder/x.ZEFF",
    ]) {
      expect(searched(path), path).toBe(true);
    }
    for (const path of [
      "data/wages.csv",
      "output/figure.svg",
      "output/table.tex",
      "data/big.parquet",
      ".zeff/cache/main.zeff",
      ".zemp/view.toml",
      "scripts/main.zeff.bak",
    ]) {
      expect(searched(path), path).toBe(false);
    }
  });
});

describe("what is found is grouped by file", () => {
  const files = [
    { path: "scripts/second.zeff", text: "let b = wage\n" },
    { path: "paper/report.typ", text: "= Wage\nThe wage is high.\n" },
    { path: "scripts/main.zeff", text: "let wage = 1\nwage\n" },
    { path: "data/wages.csv", text: "wage\n1\n" },
    { path: ".zemp/view.toml", text: "wage\n" },
    { path: "notes.txt", text: "nothing here\n" },
  ];

  it("each file with its matches in the order of its lines, the files in the order of their paths", () => {
    const read = reading("wage", PLAIN) as RegExp;
    const found = findIn(files, read, PLAIN);
    expect(found.groups.map((group) => [group.path, group.matches.map((one) => one.line)])).toEqual(
      [
        ["paper/report.typ", [1, 2]],
        ["scripts/main.zeff", [1, 2]],
        ["scripts/second.zeff", [1]],
      ],
    );
    expect([found.count, found.files, found.more]).toEqual([5, 3, false]);
    expect(counted(found)).toBe("5 matches in 3 files");
  });

  it("is counted in words", () => {
    const one = findIn(files, reading("high", PLAIN) as RegExp, PLAIN);
    expect(counted(one)).toBe("1 match in 1 file");
    const none = findIn(files, reading("absent", PLAIN) as RegExp, PLAIN);
    expect(none.groups).toEqual([]);
    expect(counted(none)).toBe("Nothing found");
  });

  it("lists the first of very many, and counts them all", () => {
    const many = [
      { path: "a.txt", text: "x\n".repeat(MOST - 10) },
      { path: "b.txt", text: "x\n".repeat(30) },
      { path: "c.txt", text: "x\n".repeat(5) },
    ];
    const found = findIn(many, reading("x", PLAIN) as RegExp, PLAIN);
    expect(found.groups.map((group) => [group.path, group.matches.length])).toEqual([
      ["a.txt", MOST - 10],
      ["b.txt", 10],
    ]);
    expect([found.count, found.files, found.more]).toEqual([MOST + 25, 3, true]);
    expect(counted(found)).toBe(`${MOST + 25} matches in 3 files, the first ${MOST} listed`);
  });
});
