// Errors on the line (release 0.4, step 12; open decision #377): the place and the span of
// the underline, from the engine's own record of a finding. The findings below are what the
// engine of Zeff 0.10.0 gives for these scripts, copied from its answers to `check`.
import { describe, expect, it } from "vitest";
import { carried, errorsOf, fixed, pieces, sentenceOf, unitsAt, type LineError } from "./errors";

const PATH = "scripts/main.zeff";

/** A finding as the engine records it. */
function finding(
  code: string,
  message: string,
  span: [number, number, number, number],
  label = "",
  help: string[] = [],
  more: Record<string, unknown> = {},
): Record<string, unknown> {
  const [line, column, end_line, end_column] = span;
  const place = { line, column, end_line, end_column };
  return {
    code,
    severity: "error",
    message,
    file: PATH,
    span: place,
    labels: label === "" ? [] : [{ text: label, primary: true, ...place }],
    help,
    mark: null,
    fixes: [],
    ...more,
  };
}

const under = (text: string, error: { line: number; from: number; to: number }) =>
  (text.split("\n")[error.line - 1] as string).slice(error.from, error.to);

describe("errors on the line (#377, rule 1): the place of the underline", () => {
  it("places a misspelt function where the engine names it, with its words", () => {
    const text = "let d = dataset(wages)\nd.discribe()\n";
    const [error, ...rest] = errorsOf(
      [
        finding(
          "Z0103",
          "no function is called `discribe`",
          [2, 3, 2, 11],
          "not a function of Zeff",
          ["did you mean `describe`?"],
        ),
      ],
      PATH,
      text,
    );
    expect(rest).toEqual([]);
    expect(error).toEqual({
      kind: "error",
      line: 2,
      from: 2,
      endLine: 2,
      to: 10,
      code: "Z0103",
      message: "no function is called `discribe`",
      label: "not a function of Zeff",
      help: ["did you mean `describe`?"],
    });
    expect(under(text, error!)).toBe("discribe");
  });

  it("counts the engine's columns in characters: an accent, a wide letter and a letter of two units before the place", () => {
    // The engine says column 16 of `print("é𝒳日", d.discribe())`: the 16th character. The
    // letter 𝒳 is two of the editor's units, so the underline begins at unit 16, not 15.
    const text = 'let d = dataset(wages)\nprint("é𝒳日", d.discribe())\n';
    const [error] = errorsOf(
      [finding("Z0103", "no function is called `discribe`", [2, 16, 2, 24])],
      PATH,
      text,
    );
    expect([error!.from, error!.to]).toEqual([16, 24]);
    expect(under(text, error!)).toBe("discribe");
    expect(unitsAt('print("é𝒳日", d', 1)).toBe(0);
    expect(unitsAt('print("é𝒳日", d', 9)).toBe(8);
    expect(unitsAt('print("é𝒳日", d', 10)).toBe(10);
    // A column past the line's end is the line's end.
    expect(unitsAt("abc", 9)).toBe(3);
  });

  it("places an error on a later line of its statement, on that line", () => {
    const text = "let m = d.reg(wage ~ educ,\n    se: robustt)\n";
    const [error] = errorsOf(
      [
        finding(
          "Z0402",
          "`robustt` is not one of the allowed words",
          [2, 9, 2, 16],
          "expected one of classical, robust, hc2, hc3",
          ["did you mean `robust`?"],
        ),
      ],
      PATH,
      text,
    );
    expect(error!.line).toBe(2);
    expect(under(text, error!)).toBe("robustt");
    expect(sentenceOf(error!)).toBe(
      "`robustt` is not one of the allowed words: expected one of classical, robust, hc2, hc3",
    );
  });

  it("keeps a place of several lines, and gives an empty place the character at it", () => {
    const text = "let q = (1 +\n    2\nprint(q\n";
    const errors = errorsOf(
      [
        finding("Z0302", "this `(` is never closed", [1, 9, 1, 10], "opened here"),
        finding("Z0399", "a place of two lines", [1, 9, 2, 6]),
        // An empty place in a line, and one at a line's end.
        finding("Z0398", "an empty place", [3, 6, 3, 6]),
        finding("Z0397", "an empty place at the end", [3, 8, 3, 8]),
        finding("Z0396", "an empty place past the end", [3, 40, 3, 40]),
      ],
      PATH,
      text,
    );
    expect(errors.map((one) => [one.code, one.line, one.from, one.endLine, one.to])).toEqual([
      ["Z0302", 1, 8, 1, 9],
      ["Z0399", 1, 8, 2, 5],
      ["Z0398", 3, 5, 3, 6],
      ["Z0397", 3, 6, 3, 7],
      ["Z0396", 3, 6, 3, 7],
    ]);
    expect(under(text, errors[2]!)).toBe("(");
    expect(under(text, errors[3]!)).toBe("q");
  });

  it("marks an empty line by its tint alone, and passes over a place the script does not have", () => {
    const errors = errorsOf(
      [
        finding("Z0301", "an error on an empty line", [2, 1, 2, 1]),
        finding("Z0301", "a line past the last", [9, 1, 9, 4]),
        finding("Z0301", "no place at all", [1, 1, 1, 2], "", [], { span: null }),
      ],
      PATH,
      "let a = 1\n\nlet b = 2",
    );
    expect(errors.map((one) => [one.line, one.from, one.to])).toEqual([[2, 0, 0]]);
  });

  it("takes errors and warnings, each of its kind, of this script alone, in the order of its lines", () => {
    // (From release 0.4, step 13, a warning of the check is amber on its line: #377, rule 4.)
    const errors = errorsOf(
      [
        finding("Z0101", "no variable `edu` in `d`", [3, 8, 3, 11]),
        finding("W0201", "a warning of the check", [1, 1, 1, 4], "", [], { severity: "warning" }),
        finding("Z0103", "in a file it uses", [1, 1, 1, 4], "", [], { file: "scripts/lib.zeff" }),
        finding("Z0103", "no function is called `discribe`", [2, 3, 2, 11]),
        // Two on one line stand in the order of their places.
        finding("Z0103", "no function is called `nosuch`", [3, 13, 3, 19]),
        // Neither an error nor a warning: no line is marked for it.
        finding("N0001", "a note", [1, 1, 1, 2], "", [], { severity: "note" }),
      ],
      PATH,
      "let d = dataset(wages)\nd.discribe()\nd.mean(edu, nosuch(1))\n",
    );
    expect(errors.map((one) => [one.line, one.code, one.from, one.kind])).toEqual([
      [1, "W0201", 0, "warning"],
      [2, "Z0103", 2, "error"],
      [3, "Z0101", 7, "error"],
      [3, "Z0103", 12, "error"],
    ]);
  });

  it("reads a record that is not as expected as nothing, never as an error of its own", () => {
    expect(
      errorsOf([{}, { severity: "error" }, { severity: "error", span: [] }], PATH, "a"),
    ).toEqual([]);
    const [bare] = errorsOf([{ severity: "error", span: { line: 1, column: 1 } }], PATH, "ab");
    expect(bare).toEqual({
      kind: "error",
      line: 1,
      from: 0,
      endLine: 1,
      to: 1,
      code: null,
      message: "",
      label: "",
      help: [],
    });
  });
});

describe("the engine's sentence in pieces: its code apart from its words", () => {
  it("sets what stands between backticks as code, without the backticks", () => {
    expect(pieces("no variable `edu` in `d`")).toEqual([
      { code: false, text: "no variable " },
      { code: true, text: "edu" },
      { code: false, text: " in " },
      { code: true, text: "d" },
    ]);
    expect(pieces("did you mean `describe`?")).toEqual([
      { code: false, text: "did you mean " },
      { code: true, text: "describe" },
      { code: false, text: "?" },
    ]);
    expect(pieces("no backticks at all")).toEqual([{ code: false, text: "no backticks at all" }]);
    expect(pieces("")).toEqual([]);
  });

  it("reads a name written between two backticks, which itself holds one", () => {
    expect(pieces("written in backticks: `` `let` ``; any other name needs none")).toEqual([
      { code: false, text: "written in backticks: " },
      { code: true, text: "`let`" },
      { code: false, text: "; any other name needs none" },
    ]);
  });

  it("leaves a backtick that is never closed as the engine wrote it", () => {
    expect(pieces("this ` is never closed")).toEqual([
      { code: false, text: "this ` is never closed" },
    ]);
  });
});

describe("errors carried to a later text of the script (release 0.4, step 13)", () => {
  const at = (line: number, endLine = line, code = "Z0103"): LineError => ({
    kind: "error",
    line,
    from: 2,
    endLine,
    to: 6,
    code,
    message: "",
    label: "",
    help: [],
  });

  it("moves an error with its line where lines are added or taken out above it", () => {
    const before = "a\nb\nc\nd\n";
    expect(carried([at(3)], before, "new\na\nb\nc\nd\n").map((one) => one.line)).toEqual([4]);
    expect(carried([at(3)], before, "b\nc\nd\n").map((one) => one.line)).toEqual([2]);
    // The same text: every error as it was.
    expect(carried([at(3), at(4)], before, before)).toEqual([at(3), at(4)]);
  });

  it("drops an error whose line was edited or taken out, and one whose lines came apart", () => {
    const before = "a\nb\nc\nd\n";
    expect(carried([at(2), at(3)], before, "a\nB\nc\nd\n").map((one) => one.line)).toEqual([3]);
    expect(carried([at(2)], before, "a\nc\nd\n")).toEqual([]);
    // A place over two lines, with a line put between them, is no longer one place.
    expect(carried([at(2, 3)], before, "a\nb\nnew\nc\nd\n")).toEqual([]);
    expect(carried([at(2, 3)], before, "new\na\nb\nc\nd\n").map((one) => one.line)).toEqual([3]);
  });
});

describe("the one sure replacement of a finding (release 0.5, step 13; #377, the fix link)", () => {
  const text = "use functions::helpers\nlet a = mean(2.0)\nlet ñ = “x”.mean()\n";
  const finding = (fixes: unknown) => ({
    code: "Z0109",
    severity: "error",
    message: "`mean` is both a built-in function and a function of this project",
    file: "scripts/main.zeff",
    span: { line: 2, column: 9, end_line: 2, end_column: 13 },
    labels: [],
    help: [],
    fixes,
  });
  const edit = { line: 2, column: 9, end_line: 2, end_column: 13, replacement: "helpers::mean" };
  const read = (fixes: unknown) =>
    errorsOf([finding(fixes)], "scripts/main.zeff", text)[0]?.fix ?? null;

  it("is the edit of the only fix, with the place it is written over and what stands there", () => {
    expect(read([{ description: "write `helpers::mean`", edits: [edit] }])).toEqual({
      replacement: "helpers::mean",
      line: 2,
      from: 8,
      endLine: 2,
      to: 12,
      was: "mean",
    });
  });

  it("counts its place in characters, as an error's place is counted", () => {
    const far = { line: 3, column: 13, end_line: 3, end_column: 17, replacement: "helpers::mean" };
    expect(read([{ description: "", edits: [far] }])).toMatchObject({
      from: 12,
      to: 16,
      was: "mean",
    });
  });

  it("is none where the record has no fix, several fixes, or a fix of several edits", () => {
    expect(read([])).toBeNull();
    expect(read(undefined)).toBeNull();
    expect(read([{ edits: [edit] }, { edits: [edit] }])).toBeNull();
    expect(read([{ edits: [edit, edit] }])).toBeNull();
    expect(read([{ edits: [] }])).toBeNull();
  });

  it("is none where the edit has no place in the text or nothing to write", () => {
    expect(read([{ edits: [{ ...edit, replacement: "" }] }])).toBeNull();
    expect(read([{ edits: [{ ...edit, line: 9, end_line: 9 }] }])).toBeNull();
    expect(read([{ edits: [{ ...edit, column: "9" }] }])).toBeNull();
    expect(read([{ edits: [{ replacement: "helpers::mean" }] }])).toBeNull();
  });

  it("is written into the text where what it replaces still stands, and nowhere else", () => {
    const fix = read([{ edits: [edit] }])!;
    expect(fixed(text, fix)).toEqual({
      text: "use functions::helpers\nlet a = helpers::mean(2.0)\nlet ñ = “x”.mean()\n",
      from: 31,
      to: 35,
    });
    expect(fixed(text.replace("mean(2.0)", "mode(2.0)"), fix)).toBeNull();
    expect(fixed("let a = 1\n", fix)).toBeNull();
  });

  it("moves with its line when lines are added above, and goes when its line is edited", () => {
    const [error] = errorsOf([finding([{ edits: [edit] }])], "scripts/main.zeff", text);
    const below = `// a note\n${text}`;
    const [moved] = carried([error!], text, below);
    expect(moved).toMatchObject({ line: 3, fix: { line: 3, endLine: 3, from: 8, was: "mean" } });
    expect(fixed(below, moved!.fix!)?.text).toBe(
      below.replace("= mean(2.0)", "= helpers::mean(2.0)"),
    );
    expect(carried([error!], text, text.replace("let a = mean", "let b = mean"))).toEqual([]);
  });
});
