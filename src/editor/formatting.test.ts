// Format the script (release 0.5, step 37; open decision #376): the changes made of the
// language server's edits, where the cursor goes, what is chosen, and the words for a script
// that is left as it is.
import { describe, expect, it } from "vitest";
import {
  applied,
  changesOf,
  chosenIn,
  chosenWords,
  finer,
  refusalOf,
  type Edit,
} from "./formatting";

const edit = (from: [number, number], to: [number, number], newText: string): Edit => ({
  range: {
    start: { line: from[0], character: from[1] },
    end: { line: to[0], character: to[1] },
  },
  newText,
});

describe("the changes of a layout", () => {
  const text = "let  a=1\nlet b = 2\nprint( a )";
  const edits = [edit([2, 0], [2, 10], "print(a)\n"), edit([0, 0], [1, 0], "let a = 1\n")];

  it("are the server's edits by their offsets, from the first to the last", () => {
    const changes = changesOf(text, edits);
    expect(changes).toEqual([
      { from: 0, to: 9, insert: "let a = 1\n" },
      { from: 19, to: 29, insert: "print(a)\n" },
    ]);
    expect(applied(text, changes)).toBe("let a = 1\nlet b = 2\nprint(a)\n");
    expect(applied(text, [])).toBe(text);
  });

  it("take a place past the last line as the text's end", () => {
    expect(changesOf("a\n", [edit([1, 0], [9, 0], "b\n")])).toEqual([
      { from: 2, to: 2, insert: "b\n" },
    ]);
  });
});

describe("the changes cut down to the spaces and commas that differ", () => {
  const cut = (text: string, insert: string, from = 0, to = text.length) =>
    finer(text, [{ from, to, insert }]);

  it("leave every piece of code where it stands", () => {
    const text = "let  m=f(a, b)\nprint( m )\n";
    const after = "let m = f(\n    a,\n    b,\n)\nprint(m)\n";
    const changes = cut(text, after);
    expect(applied(text, changes)).toBe(after);
    // None of them takes a character of the code away or puts one in.
    for (const { from, to, insert } of changes) {
      expect(text.slice(from, to) + insert).toMatch(/^[\s,]*$/);
    }
    // The second statement is not touched before its bracket: what stands beside it stays.
    expect(changes.some(({ from, to }) => from <= 15 && to >= 15)).toBe(false);
  });

  it("are none where nothing differs, and take in the text's end", () => {
    expect(cut("let a = 1\n", "let a = 1\n")).toEqual([]);
    expect(cut("a", "a\n")).toEqual([{ from: 1, to: 1, insert: "\n" }]);
    expect(cut("a\n\n\n", "a\n")).toEqual([{ from: 2, to: 4, insert: "" }]);
  });

  it("replace the lines whole where a piece has moved", () => {
    const moved = { from: 0, to: 9, insert: "f(a) // x" };
    expect(finer("f(a // x\n)", [moved])).toEqual([moved]);
  });
});

describe("what is chosen", () => {
  it("is the code, without the blank ends: whole lines end at the start of the line after", () => {
    const text = "let a = 1\nlet b = 2\nlet c = 3\n";
    const two = chosenIn(text, 0, 20);
    expect(two).toEqual({
      range: { start: { line: 0, character: 0 }, end: { line: 1, character: 9 } },
      blank: false,
    });
    expect(chosenWords(two!)).toBe("lines 1 to 2, which are selected");
    expect(chosenWords(chosenIn(text, 9, 14)!)).toBe("line 2, which is selected");
  });

  it("is nothing where the cursor only stands, and blank where only spaces are chosen", () => {
    expect(chosenIn("a\n\nb", 1, 1)).toBeNull();
    expect(chosenIn("a\n\n  b", 1, 4)?.blank).toBe(true);
  });
});

describe("why a script is left as it is", () => {
  it("is the engine's reason, with its line", () => {
    const said =
      "file:///project/scripts/main.zeff was not formatted, since it does not parse (line 3, expected `)` (or a comma))";
    expect(refusalOf(said)).toEqual({
      words: "not formatted, for line 3: expected `)` (or a comma)",
      line: 3,
    });
  });

  it("is said in the app's words for a selection that shares a line, and never left unsaid", () => {
    const apart =
      "file:///project/a.zeff was not formatted, since the selection cannot be formatted apart from the rest of the script. This is a bug in Zeff, not in your script (Z9001)";
    expect(refusalOf(apart).words).toBe(
      "not formatted: the lines selected share a line with other code, so select that code too",
    );
    expect(refusalOf("x was not formatted, since it cannot be read").words).toBe(
      "not formatted: it cannot be read",
    );
    expect(refusalOf(null)).toEqual({
      words: "not formatted: the engine gave no layout for it",
      line: null,
    });
  });
});
