import { describe, expect, it } from "vitest";
import type { Told } from "./place";
import { inTurn, problemOf, turnAfter } from "./problem";

const PAPER = "paper/study.typ";
const SETTINGS = "paper/study.yml";

const error = (more: Partial<Told>): Told => ({
  severity: "error",
  line: null,
  where: "",
  text: "the text is refused",
  ...more,
});

describe("the bar of a paper's problems", () => {
  it("is not there where Typst said nothing", () => {
    expect(problemOf([], 0, PAPER, 2, true)).toBeNull();
  });

  it("says a problem of the file shown with the file's name and its line, and goes to the line", () => {
    const one = problemOf(
      [error({ line: 5, where: "line 5", text: "unknown variable: abc" })],
      0,
      PAPER,
      2,
      false,
    );
    expect(one).toEqual({
      severity: "error",
      where: "study.typ, line 5",
      text: "unknown variable: abc",
      use: null,
      go: {
        file: PAPER,
        line: 5,
        words: "Go to line 5",
        title: "Put the cursor on line 5 of study.typ",
      },
      count: "",
      after:
        "The page shows the paper as it last set. This bar goes when the problem is put right.",
    });
  });

  it("opens the paper's other file at the line where the problem is there", () => {
    const one = problemOf(
      [
        error({
          where: "paper/study.yml, line 7",
          text: "`paper` is `a4` or `us-letter`",
          go: { file: SETTINGS, line: 7 },
        }),
      ],
      0,
      PAPER,
      1,
      false,
    );
    expect(one?.where).toBe("study.yml, line 7");
    expect(one?.go).toEqual({
      file: SETTINGS,
      line: 7,
      words: "Open study.yml at line 7",
      title: "Show paper/study.yml beside the page, its cursor on line 7",
    });
    expect(one?.use).toBeNull();
  });

  it("offers the nearest name one press away, where a name of the file shown is not there", () => {
    const told = [
      error({
        line: 5,
        where: "line 5",
        text: "there is no work with the key card2002",
        mend: { was: "card2002", now: "card2001" },
      }),
    ];
    expect(problemOf(told, 0, PAPER, 2, false)?.use).toEqual({
      line: 5,
      words: "Use card2001",
      title: "Write card2001 in the place of card2002 on line 5",
    });
    // No name near: the line is gone to, and nothing is offered.
    expect(
      problemOf(
        [error({ line: 5, where: "line 5", mend: { was: "zzz", now: null } })],
        0,
        PAPER,
        2,
        false,
      )?.use,
    ).toBeNull();
    // In the paper's other file the name is offered there, at its line.
    const other = problemOf(
      [
        {
          severity: "warning",
          line: null,
          where: "paper/study.yml, line 3",
          text: "`font-sise` is not a setting",
          go: { file: SETTINGS, line: 3 },
          mend: { was: "font-sise", now: "font-size" },
        },
      ],
      0,
      PAPER,
      2,
      true,
    );
    expect(other?.use).toBeNull();
    expect(other?.go?.words).toBe("Open study.yml at line 3");
  });

  it("names a place it cannot go to as Typst gave it, and no place where Typst gave none", () => {
    const table = problemOf(
      [error({ where: "output/returns.typ, line 3", text: "unclosed delimiter" })],
      0,
      PAPER,
      2,
      false,
    );
    expect(table?.where).toBe("output/returns.typ, line 3");
    expect(table?.go).toBeNull();
    const none = problemOf([error({})], 0, PAPER, 2, false);
    expect(none?.where).toBe("");
    expect(none?.go).toBeNull();
  });

  it("takes what Typst refuses before what it warns of, and counts them where there are several", () => {
    const told: Told[] = [
      { severity: "warning", line: 2, where: "line 2", text: "first warning" },
      error({ line: 9, where: "line 9", text: "the error" }),
      { severity: "warning", line: 4, where: "line 4", text: "second warning" },
    ];
    expect(inTurn(told).map((one) => one.text)).toEqual([
      "the error",
      "first warning",
      "second warning",
    ]);
    expect(problemOf(told, 0, PAPER, 2, false)).toMatchObject({
      text: "the error",
      count: "1 of 3",
    });
    expect(problemOf(told, 1, PAPER, 2, false)).toMatchObject({
      severity: "warning",
      text: "first warning",
      count: "2 of 3",
    });
    expect(problemOf(told, 2, PAPER, 2, false)?.count).toBe("3 of 3");
    // An index past the end, as when a problem was put right: the first again.
    expect(problemOf(told, 3, PAPER, 2, false)?.count).toBe("1 of 3");
    expect(problemOf(told, -1, PAPER, 2, false)?.count).toBe("1 of 3");
  });

  it("goes round the problems in turn", () => {
    expect(turnAfter(0, 3)).toBe(1);
    expect(turnAfter(1, 3)).toBe(2);
    expect(turnAfter(2, 3)).toBe(0);
    expect(turnAfter(7, 3)).toBe(0);
    expect(turnAfter(0, 1)).toBe(0);
    expect(turnAfter(0, 0)).toBe(0);
  });

  it("says what the page shows meanwhile", () => {
    const refused = [error({ line: 1, where: "line 1" })];
    expect(problemOf(refused, 0, PAPER, 0, false)?.after).toBe(
      "No page is set yet. This bar goes when the problem is put right.",
    );
    const warned: Told[] = [{ severity: "warning", line: 1, where: "line 1", text: "a warning" }];
    expect(problemOf(warned, 0, PAPER, 2, true)?.after).toBe(
      "The page is set all the same. This bar goes when the problem is put right.",
    );
    // A warning beside an error: the text is refused, so the page is the last that set.
    expect(problemOf([...warned, ...refused], 1, PAPER, 2, false)?.after).toBe(
      "The page shows the paper as it last set. This bar goes when the problem is put right.",
    );
  });
});
