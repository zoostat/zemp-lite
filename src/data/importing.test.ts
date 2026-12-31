// The import preview without its window (release 0.5, step 19): the statement for each
// choice, the name a file's frame is offered, and what is read of the engine's words.
import { describe, expect, it } from "vitest";
import {
  AS_READ,
  type Choices,
  SEPARATORS,
  callOf,
  firstError,
  isPlainText,
  markedAt,
  nameFor,
  nameRefusal,
  previews,
  readerOf,
  readerSaid,
  rowsShown,
  statementOf,
  stoppedOn,
  stretches,
  turned,
  unready,
} from "./importing";

const chosen = (some: Partial<Choices>): Choices => ({ ...AS_READ, ...some });

describe("the statement of an import", () => {
  it("is the path alone where the file is read as it stands", () => {
    expect(callOf("data/pay.csv", AS_READ)).toBe('import("data/pay.csv")');
    expect(statementOf("pay", "data/pay.csv", AS_READ)).toBe('let pay = import("data/pay.csv")');
  });

  it("names each separator chosen, as the language writes the character", () => {
    const written = SEPARATORS.map((one) =>
      callOf("data/pay.csv", chosen({ separator: one.is, other: "|" })),
    );
    expect(written).toEqual([
      'import("data/pay.csv")',
      'import("data/pay.csv", delim: ",")',
      'import("data/pay.csv", delim: ";")',
      'import("data/pay.csv", delim: "\\t")',
      'import("data/pay.csv", delim: " ")',
      'import("data/pay.csv", delim: "|")',
    ]);
  });

  it("writes another character as it was typed, for the engine to judge", () => {
    const other = (typed: string) => callOf("d.csv", chosen({ separator: "other", other: typed }));
    expect(other("")).toBe('import("d.csv", delim: "")');
    expect(other('"')).toBe('import("d.csv", delim: "\\"")');
    expect(other("\\")).toBe('import("d.csv", delim: "\\\\")');
    expect(other("ab")).toBe('import("d.csv", delim: "ab")');
    // A character typed is not the separator while another choice is made.
    expect(callOf("d.csv", chosen({ separator: "comma", other: "|" }))).toBe(
      'import("d.csv", delim: ",")',
    );
  });

  it("names the sheet and the cells of a workbook, in the order of the function's page", () => {
    // Release 0.5, step 20.
    const of = (some: Partial<Choices>) => callOf("data/pay.xlsx", chosen(some));
    expect(of({})).toBe('import("data/pay.xlsx")');
    expect(of({ sheet: "Wave 2" })).toBe('import("data/pay.xlsx", sheet: "Wave 2")');
    expect(of({ sheet: 'The "best"' })).toBe('import("data/pay.xlsx", sheet: "The \\"best\\"")');
    expect(of({ range: " A3:F500 " })).toBe('import("data/pay.xlsx", range: "A3:F500")');
    expect(of({ range: "  " })).toBe('import("data/pay.xlsx")');
    expect(of({ sheet: "Wave 2", range: "B3", header: false, names: "snake" })).toBe(
      'import("data/pay.xlsx", header: false, sheet: "Wave 2", range: "B3", names: snake)',
    );
    // Each kind of file has its own choices: none of the other kind is written.
    expect(of({ separator: "comma" })).toBe('import("data/pay.xlsx")');
    expect(callOf("data/pay.csv", chosen({ sheet: "Wave 2", range: "B3" }))).toBe(
      'import("data/pay.csv")',
    );
  });

  it("names the columns chosen of a Parquet or an Arrow file, and none of another", () => {
    // Release 0.5, step 21.
    const some = chosen({ columns: ["id", "Worker ID"], header: false, sheet: "a" });
    expect(callOf("data/pay.parquet", some)).toBe(
      'import("data/pay.parquet", columns: [id, `Worker ID`])',
    );
    expect(callOf("data/pay.arrow", chosen({ columns: ["id"], names: "snake" }))).toBe(
      'import("data/pay.arrow", columns: [id], names: snake)',
    );
    expect(callOf("data/pay.dta", some)).toBe('import("data/pay.dta")');
  });

  it("refuses a file the engine stopped on in one sentence", () => {
    const said = (path: string) =>
      readerSaid(stoppedOn(path)).map((one) => [one.kind, one.sentence]);
    expect(said("data/pay.arrow")).toEqual([
      [
        "error",
        "`data/pay.arrow` is damaged or not a whole Arrow file: the engine stopped on it, and was started again",
      ],
    ]);
    expect(said("data/pay.csv")).toEqual([
      ["error", "the engine stopped on `data/pay.csv`, and was started again"],
    ]);
  });

  it("says a file with no names in its first row, and names made snake_case", () => {
    expect(callOf("data/pay.csv", chosen({ header: false }))).toBe(
      'import("data/pay.csv", header: false)',
    );
    expect(callOf("data/pay.csv", chosen({ names: "snake" }))).toBe(
      'import("data/pay.csv", names: snake)',
    );
  });

  it("writes every choice made, in the order of the function's page", () => {
    const all = chosen({ separator: "semicolon", header: false, names: "snake" });
    expect(statementOf(" north ", "data/pay.csv", all)).toBe(
      'let north = import("data/pay.csv", delim: ";", header: false, names: snake)',
    );
  });

  it("writes the path as a text of the language", () => {
    expect(callOf('data/the "new" pay.csv', AS_READ)).toBe('import("data/the \\"new\\" pay.csv")');
    expect(callOf("data/année 2024.csv", AS_READ)).toBe('import("data/année 2024.csv")');
  });
});

describe("the name a file's frame is offered", () => {
  it("is the file's own, made a name", () => {
    expect(nameFor("data/pay.csv")).toBe("pay");
    expect(nameFor("data/raw/Wages 2024 (final).csv")).toBe("Wages_2024_final");
    expect(nameFor("data/wages.2024.tsv")).toBe("wages_2024");
    expect(nameFor("data/2024-pay.csv")).toBe("data_2024_pay");
    expect(nameFor("data/année.csv")).toBe("ann_e");
    expect(nameFor("data/---.csv")).toBe("data");
    expect(nameFor("pay.CSV")).toBe("pay");
  });

  it("is refused by its form in the app's words, and is otherwise the engine's to judge", () => {
    expect(nameRefusal("pay_2024")).toBeNull();
    expect(nameRefusal("  pay ")).toBeNull();
    expect(nameRefusal("")).toBe("Type the name the script will know the data by.");
    expect(nameRefusal("2pay")).toBe(
      "A name is letters, digits and _, and does not begin with a digit.",
    );
    expect(nameRefusal("my pay")).not.toBeNull();
    // A word the language keeps has a name's form: the engine says it is none.
    expect(nameRefusal("model")).toBeNull();
  });
});

describe("the files the preview opens for", () => {
  it("are the delimited files and the workbooks by their names", () => {
    expect(["data/pay.csv", "data/PAY.CSV", "data/pay.tsv"].map(previews)).toEqual([
      true,
      true,
      true,
    ]);
    expect(
      ["data/notes.txt", "data/pay.sav", "scripts/main.zeff", "csv", "xlsx"].map(previews),
    ).toEqual([false, false, false, false, false]);
    const books = ["data/pay.xlsx", "data/PAY.XLSX", "data/pay.xlsm", "data/pay.xls", "pay.ods"];
    expect(books.map(previews)).toEqual([true, true, true, true, true]);
    expect(books.map((one) => readerOf(one))).toEqual(books.map(() => "book"));
    expect(readerOf("data/pay.csv")).toBe("text");
    // Release 0.5, step 21.
    const columns = ["pay.parquet", "pay.pq", "pay.arrow", "PAY.FEATHER"];
    expect(columns.map((one) => readerOf(one))).toEqual(columns.map(() => "columns"));
    expect(readerOf("data/pay.dta")).toBe("stata");
    expect([...columns, "data/pay.dta"].every(previews)).toBe(true);
    expect(readerOf("data/pay.sav")).toBeNull();
  });
});

describe("what the engine said of a file", () => {
  const read =
    "note: data/pay.csv read as text delimited by `;`: 3 rows × 2 variables, types guessed. Delimited text carries no labels, value labels or categories (line 1)\n" +
    "note: delimiter `;` detected from the first line (line 1)\n" +
    "warning[W0603]: the file was read as one column, and every value in it holds a space\n" +
    " --> scripts/main.zeff:1:27\n" +
    '  = help: read the file with `delim: " "`\n';

  it("is given message by message, without the line of the statement that read it", () => {
    expect(readerSaid(read).map((one) => [one.kind, one.code, one.sentence, one.help])).toEqual([
      [
        "note",
        null,
        "data/pay.csv read as text delimited by `;`: 3 rows × 2 variables, types guessed. Delimited text carries no labels, value labels or categories",
        [],
      ],
      ["note", null, "delimiter `;` detected from the first line", []],
      [
        "warning",
        "W0603",
        "the file was read as one column, and every value in it holds a space",
        ['read the file with `delim: " "`'],
      ],
    ]);
    expect(firstError(read)).toBeNull();
  });

  it("gives the first error as its one sentence", () => {
    const refused =
      "error[Z0105]: `log` is a name of `core` and cannot be rebound\n --> scripts/main.zeff:1:5\n";
    expect(firstError(refused)).toBe("`log` is a name of `core` and cannot be rebound");
  });
});

describe("how many rows are shown", () => {
  it("is said of how many the file has", () => {
    expect(rowsShown(8, 18412)).toBe("the first 8 of 18,412 rows");
    expect(rowsShown(3, 3)).toBe("all 3 rows");
    expect(rowsShown(1, 1)).toBe("its 1 row");
    expect(rowsShown(0, 0)).toBe("no rows");
  });
});

describe("JSON, fixed-width and packed files (release 0.5, step 22)", () => {
  const chosen = (some: Partial<Choices>): Choices => ({ ...AS_READ, ...some });

  it("are known by their names, a packed file by the one inside", () => {
    expect(["a.json", "a.jsonl", "a.NDJSON", "a.fwf"].map((one) => readerOf(one))).toEqual([
      "json",
      "lines",
      "lines",
      "fixed",
    ]);
    expect(readerOf("data/pay.csv.gz")).toBe("text");
    expect(readerOf("data/all.zip")).toBeNull();
    expect(readerOf("data/all.zip", "in/pay.dta")).toBe("stata");
    expect(["a.json", "a.fwf", "a.csv.gz", "a.txt.gz", "a.zip"].every(previews)).toBe(true);
    // A plain text is opened as text, and reaches the preview by Import.
    expect(["a.txt", "a.DAT"].map(previews)).toEqual([false, false]);
    expect(["a.txt", "a.DAT", "a.csv", "a.txt.gz"].map(isPlainText)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("write the file of an archive only where it holds several", () => {
    const one = chosen({ member: "in/pay.csv", names: "snake" });
    expect(callOf("data/all.zip", one)).toBe('import("data/all.zip", names: snake)');
    expect(callOf("data/all.zip", { ...one, several: true, separator: "tab" })).toBe(
      'import("data/all.zip", file: "in/pay.csv", delim: "\\t", names: snake)',
    );
    // A member chosen is of an archive alone.
    expect(callOf("data/pay.csv", { ...one, several: true })).toBe(
      'import("data/pay.csv", names: snake)',
    );
  });

  it("write where the records lie, and the fields with their names", () => {
    expect(callOf("a.json", chosen({ records: "data.items" }))).toBe(
      'import("a.json", records: "data.items")',
    );
    const widths = chosen({ fixed: true, fields: "5,-2 8", fieldNames: "id, age," });
    expect(callOf("a.txt", widths)).toBe(
      'import("a.txt", widths: [5, -2, 8], names: ["id", "age"])',
    );
    expect(callOf("a.txt", { ...widths, fixed: false })).toBe('import("a.txt")');
    const positions = chosen({ fieldsBy: "positions", fields: "1 - 5, 7, 8-15", names: "snake" });
    expect(callOf("a.fwf", positions)).toBe(
      'import("a.fwf", positions: [[1, 5], [7, 7], [8, 15]])',
    );
  });

  it("are not read before there is something to read", () => {
    expect(unready("a.fwf", AS_READ)).toBe("Say first where the fields lie");
    expect(unready("a.txt", AS_READ)).toBeNull();
    expect(unready("a.fwf", chosen({ fields: "5, x" }))).toMatch(/whole numbers/);
    expect(unready("a.fwf", chosen({ fieldsBy: "positions", fields: "5-" }))).toMatch(
      /such as 1-5/,
    );
    expect(unready("a.fwf", chosen({ fields: "5, -2" }))).toBeNull();
    expect(unready("a.parquet", chosen({ columns: [] }))).toBe("Choose a column to read first");
  });

  it("have their fields marked by a press, and taken back by another", () => {
    const at = (widths: number[], place: number) => markedAt(widths, 20, place);
    expect(at([], 5)).toEqual([5, 15]);
    expect(at([5, 15], 8)).toEqual([5, 3, 12]);
    expect(at([5, 3, 12], 8)).toEqual([5, 15]);
    expect(at([5, -3, 12], 7)).toEqual([5, -2, -1, 12]);
    expect(at([5, -3, 12], 8)).toEqual([5, 15]);
    // Past the last field given, a field up to there and one to the end of the longest line.
    expect(at([5], 8)).toEqual([5, 3, 12]);
    expect(at([5, 15], 0)).toEqual([5, 15]);
    expect(at([5, 15], 20)).toEqual([5, 15]);
  });

  it("have each character in its field, and the two ways of giving fields say the same", () => {
    const widths = chosen({ fields: "2, -1, 3" });
    const as = [
      { from: 0, to: 2, field: 0 },
      { from: 2, to: 3, field: null },
      { from: 3, to: 6, field: 1 },
      { from: 6, to: 8, field: null },
    ];
    expect(stretches(widths, 8)).toEqual(as);
    const positions = turned("2, -1, 3", "positions");
    expect(positions).toBe("1-2, 4-6");
    expect(stretches(chosen({ fieldsBy: "positions", fields: positions }), 8)).toEqual(as);
    expect(turned(positions, "widths")).toBe("2, -1, 3");
    expect(turned("1-4, 2-3", "widths")).toBe("");
  });

  it("give the frame the name of the file inside", () => {
    expect(nameFor("data/people.csv.gz")).toBe("people");
    expect(nameFor("in/2024 wages.csv")).toBe("data_2024_wages");
  });
});
