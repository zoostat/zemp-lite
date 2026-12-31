import { describe, expect, it } from "vitest";
import { changedIn, compared, linesOf, type Row } from "./compare";

/** The rows in short: each line's number on both sides, and a mark where the two differ. */
const short = (rows: Row[]): string[] =>
  rows.map((row) => `${row.was?.line ?? "-"}${row.changed ? "*" : "="}${row.now?.line ?? "-"}`);
/** Each side's text again, from the rows. */
const sides = (rows: Row[]): [string[], string[]] => [
  rows.flatMap((row) => (row.was === null ? [] : [row.was.text])),
  rows.flatMap((row) => (row.now === null ? [] : [row.now.text])),
];

describe("the lines of a text", () => {
  it("are one where it is empty, and none more for the end of its last line", () => {
    expect(linesOf("")).toEqual([""]);
    expect(linesOf("a")).toEqual(["a"]);
    expect(linesOf("a\n")).toEqual(["a"]);
    expect(linesOf("a\n\n")).toEqual(["a", ""]);
    expect(linesOf("a\r\nb\r\n")).toEqual(["a", "b"]);
  });
});

describe("the lines marked between two texts", () => {
  it("are none where the two are the same", () => {
    const rows = compared("a\nb\nc\n", "a\nb\nc\n");
    expect(short(rows)).toEqual(["1=1", "2=2", "3=3"]);
    expect(changedIn(rows)).toBe(0);
  });

  it("are the line that was changed, level with what it became", () => {
    const rows = compared(
      'let w = import("data/x.csv")\nw.describe()\n',
      'let w = import("data/y.csv")\nw.describe()\n',
    );
    expect(short(rows)).toEqual(["1*1", "2=2"]);
    expect(rows[0]).toEqual({
      was: { line: 1, text: 'let w = import("data/x.csv")' },
      now: { line: 1, text: 'let w = import("data/y.csv")' },
      changed: true,
    });
  });

  it("are a line added, which stands beside nothing, and the lines after it stay level", () => {
    expect(short(compared("a\nc\n", "a\nb\nc\n"))).toEqual(["1=1", "-*2", "2=3"]);
    expect(short(compared("a\nb\n", "a\nb\nc\nd\n"))).toEqual(["1=1", "2=2", "-*3", "-*4"]);
    expect(short(compared("b\n", "a\nb\n"))).toEqual(["-*1", "1=2"]);
  });

  it("are a line taken away, beside nothing", () => {
    expect(short(compared("a\nb\nc\n", "a\nc\n"))).toEqual(["1=1", "2*-", "3=2"]);
    expect(short(compared("a\nb\nc\n", "c\n"))).toEqual(["1*-", "2*-", "3=1"]);
  });

  it("are several lines changed, first beside first, and what one side has more of beside nothing", () => {
    expect(short(compared("a\nb\nc\nz\n", "a\nx\ny\nw\nv\nz\n"))).toEqual([
      "1=1",
      "2*2",
      "3*3",
      "-*4",
      "-*5",
      "4=6",
    ]);
    expect(short(compared("a\nb\nc\nd\nz\n", "a\nx\nz\n"))).toEqual([
      "1=1",
      "2*2",
      "3*-",
      "4*-",
      "5=3",
    ]);
  });

  it("are changes in two places, with what the texts share between them level", () => {
    const rows = compared("a\nb\nc\nd\ne\n", "a\nB\nc\nd\nE\nf\n");
    expect(short(rows)).toEqual(["1=1", "2*2", "3=3", "4=4", "5*5", "-*6"]);
    expect(changedIn(rows)).toBe(3);
  });

  it("find a line that moved as one taken away and one added", () => {
    expect(short(compared("a\nb\nc\n", "b\nc\na\n"))).toEqual(["1*-", "2=1", "3=2", "-*3"]);
  });

  it("are every line where one text is empty or the two share nothing", () => {
    expect(short(compared("", "a\nb\n"))).toEqual(["1*1", "-*2"]);
    expect(short(compared("a\nb\n", ""))).toEqual(["1*1", "2*-"]);
    expect(short(compared("a\nb\n", "c\nd\n"))).toEqual(["1*1", "2*2"]);
    expect(short(compared("", ""))).toEqual(["1=1"]);
  });

  it("take a text with a last line's end and one without as the same lines", () => {
    expect(changedIn(compared("a\nb", "a\nb\n"))).toBe(0);
  });

  it("give every line of both texts once, in order, whatever the two are", () => {
    const texts = [
      "",
      "a",
      "a\nb",
      "b\na",
      "a\na\nb",
      "a\nb\na\nb",
      "x\na\ny\nb\nz",
      "b\nb\nb",
      "a\n\nb\n\n",
    ];
    for (const was of texts) {
      for (const now of texts) {
        const rows = compared(was, now);
        expect(sides(rows), `${JSON.stringify(was)} to ${JSON.stringify(now)}`).toEqual([
          linesOf(was),
          linesOf(now),
        ]);
        // A level that is not marked is of the same line on both sides.
        for (const row of rows) {
          if (!row.changed) expect(row.was?.text).toBe(row.now?.text);
          else expect(row.was?.text === row.now?.text && row.was !== null).toBe(false);
        }
        expect(changedIn(rows) === 0).toBe(linesOf(was).join("\n") === linesOf(now).join("\n"));
      }
    }
  });

  it("mark all that lies between where two texts differ in more lines than are sought through", () => {
    const was = Array.from({ length: 1_200 }, (_, at) => `was ${at}`);
    const now = Array.from({ length: 1_200 }, (_, at) =>
      at % 2 === 0 ? `now ${at}` : `was ${at}`,
    );
    const rows = compared(
      ["first", ...was, "last"].join("\n"),
      ["first", ...now, "last"].join("\n"),
    );
    expect(rows.length).toBe(1_202);
    // The 600 lines that differ lie among 599 that do not, which are marked with them: all
    // but the first line and the last two, which the texts share at their ends.
    expect(changedIn(rows)).toBe(1_199);
    expect(rows[0]?.changed).toBe(false);
    expect(rows[1_200]?.changed).toBe(false);
    expect(rows[1_201]?.changed).toBe(false);
  });

  it("find two changes far apart in two long texts", () => {
    const many = Array.from({ length: 30_000 }, (_, at) => `line ${at}`);
    const later = [...many.slice(0, 15_000), "new", ...many.slice(15_000)];
    later[20_000] = "changed";
    const rows = compared(many.join("\n"), later.join("\n"));
    expect(rows.length).toBe(30_001);
    expect(changedIn(rows)).toBe(2);
    expect(rows[15_000]).toEqual({ was: null, now: { line: 15_001, text: "new" }, changed: true });
  });
});
