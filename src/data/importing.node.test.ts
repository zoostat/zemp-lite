// A test that runs the engine itself, under Node, so it is named `.node.test.ts` and
// type-checked with the tools; it needs the worker built (`npm run build:worker`).
//
// The import preview on the engine (release 0.5, step 19). For every choice the window
// offers, on files delimited each way, the statement the window writes is run, and the frame
// it reads is the one the preview showed: the same names, the same types, the same cells, and
// the same words of the reader. A preview leaves the last run's frames and results as they
// were. A file that cannot be read is said in the engine's words, which are those the run of
// the statement gives. And a name the language keeps is refused in the engine's sentence.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { wholeEngine } from "../../tools/engine-lib.mjs";
import type { Previewed } from "../engine/messages";
import {
  AS_READ,
  SEPARATORS,
  SHOWN,
  callOf,
  firstError,
  nameFor,
  readerSaid,
  statementOf,
  type Choices,
} from "./importing";

interface Project {
  add_file(path: string, bytes: Uint8Array): void;
  run(script: string, text: string, deviceBytes: number): string;
  check(script: string, text: string): string;
  preview(script: string, call: string, rows: number, look: string, member: string): string;
  rows(
    name: string,
    offset: number,
    limit: number,
    sort: string,
    desc: boolean,
    filtered: boolean,
    search: string,
  ): string;
  printed_at(script: string, text: string, width: number): string;
  vars(script: string, text: string): string;
}
const engine = () => wholeEngine<{ Project: new (name: string) => Project }>();

const SCRIPT = "scripts/main.zeff";
const bytes = (text: string) => new TextEncoder().encode(text);

/** A small table written with a separator: a name of two words, a missing value, a date. */
const table = (separator: string): string =>
  [
    ["Worker ID", "Region Name", "hired", "wage"],
    ["1001", "north", "2019-03-04", "23.5"],
    ["1002", "south", "2020-11-16", "NA"],
    ["1003", "north", "2018-07-02", "31.25"],
  ]
    .map((row) => row.join(separator))
    .join("\n") + "\n";

const FILES: Record<string, string> = {
  "data/comma.csv": table(","),
  "data/semicolon.csv": table(";"),
  "data/tab.tsv": table("\t"),
  "data/bar.csv": table("|"),
  "data/long.csv": `id,x\n${Array.from({ length: 30 }, (_, at) => `${at + 1},${at / 4}`).join("\n")}\n`,
  "data/empty.csv": "",
  "data/ragged.csv": "a,b\n1,2\n3,4,5\n",
};

interface Page {
  variables: { name: string; type: string; missing: number; right: boolean }[];
  rows: string[][];
  total: number;
}

function project(): Project {
  const made = new (engine().Project)("demo");
  for (const [path, text] of Object.entries(FILES)) made.add_file(path, bytes(text));
  // A file in Latin-1, which is not UTF-8.
  made.add_file("data/latin.csv", new Uint8Array([110, 10, 74, 111, 115, 0xe9, 10]));
  return made;
}

const preview = (made: Project, call: string, rows = SHOWN): Previewed =>
  JSON.parse(made.preview(SCRIPT, call, rows, "", "")) as Previewed;

/** What the engine said, message by message, without the place and the excerpt of the script. */
const words = (text: string) =>
  readerSaid(text).map((one) => [one.kind, one.code, one.sentence, one.help]);

describe("the import preview on the engine", () => {
  beforeAll(() => {
    engine();
  });

  it("shows, for every choice on every file, what the statement written then reads", () => {
    const choices: Choices[] = SEPARATORS.flatMap((one) =>
      [true, false].flatMap((header) =>
        (["keep", "snake"] as const).map((names) => ({
          ...AS_READ,
          separator: one.is,
          other: "|",
          header,
          names,
        })),
      ),
    );
    expect(choices).toHaveLength(24);
    let read = 0;
    const unread: string[] = [];
    for (const path of ["data/comma.csv", "data/semicolon.csv", "data/tab.tsv", "data/bar.csv"]) {
      for (const chosen of choices) {
        const call = callOf(path, chosen);
        const shown = preview(project(), call);
        // The statement, run in a project of its own.
        const ran = project();
        const statement = statementOf("pay", path, chosen);
        expect(statement).toBe(`let pay = ${call}`);
        const done = JSON.parse(ran.run(SCRIPT, `${statement}\n`, 0)) as {
          exit_code: number;
          stderr: string;
        };
        expect(shown.ok, call).toBe(done.exit_code === 0);
        expect(words(shown.said), call).toEqual(words(done.stderr));
        if (!shown.ok) {
          unread.push(call);
          continue;
        }
        read += 1;
        const page = JSON.parse(ran.rows("pay", 0, SHOWN, "", false, false, "")) as Page;
        expect(shown.total, call).toBe(page.total);
        expect(shown.variables, call).toEqual(
          page.variables.map(({ name, type, missing, right }) => ({ name, type, missing, right })),
        );
        expect(
          shown.rows.map((row) => row.map((cell) => cell ?? "NA")),
          call,
        ).toEqual(page.rows);
      }
    }
    // A separator that is not the file's gives one column, and the file is read all the
    // same. A space is the one that cannot read these files: the names in their first row
    // hold spaces, so that row has more fields than the others, and the engine refuses it
    // in the preview as in the run.
    expect(read).toBe(4 * 20);
    expect(unread).toHaveLength(4 * 4);
    expect(unread.every((call) => call.includes('delim: " "'))).toBe(true);
  });

  it("reads each file as it stands by the path alone, and tells a missing value from a text", () => {
    for (const path of ["data/comma.csv", "data/semicolon.csv", "data/tab.tsv"]) {
      const shown = preview(project(), callOf(path, AS_READ));
      expect(shown.variables, path).toEqual([
        { name: "Worker ID", type: "Int", missing: 0, right: true },
        { name: "Region Name", type: "Str", missing: 0, right: false },
        { name: "hired", type: "Date", missing: 0, right: false },
        { name: "wage", type: "Float", missing: 1, right: true },
      ]);
      expect(shown.rows[1], path).toEqual(["1002", "south", "2020-11-16", null]);
    }
    // No more rows than the window shows, of however many the file has.
    const long = preview(project(), callOf("data/long.csv", AS_READ));
    expect([long.rows.length, long.total]).toEqual([SHOWN, 30]);
    // The choices that make the file its columns again, where the reader does not find them.
    const bar = { ...AS_READ, separator: "other", other: "|" } as const;
    expect(preview(project(), callOf("data/bar.csv", AS_READ)).variables).toHaveLength(1);
    expect(preview(project(), callOf("data/bar.csv", bar)).variables).toHaveLength(4);
    const snake = preview(project(), callOf("data/comma.csv", { ...AS_READ, names: "snake" }));
    expect(snake.variables.map((one) => one.name)).toEqual([
      "worker_id",
      "region_name",
      "hired",
      "wage",
    ]);
    const headless = preview(project(), callOf("data/comma.csv", { ...AS_READ, header: false }));
    expect(headless.variables.map((one) => one.name)).toEqual(["v1", "v2", "v3", "v4"]);
    expect(headless.total).toBe(4);
  });

  it("leaves the last run's frames and results as they were", () => {
    const made = project();
    const text =
      'let pay = import("data/comma.csv")\nlet few = pay.head(2)\nfew\nprint(pay.mean(wage))\n';
    const done = JSON.parse(made.run(SCRIPT, text, 0)) as { exit_code: number };
    expect(done.exit_code).toBe(0);
    const page = () => [
      made.rows("pay", 0, 50, "", false, false, ""),
      made.rows("few", 0, 50, "wage", true, false, "north"),
      made.printed_at(SCRIPT, text, 80),
      made.vars(SCRIPT, text),
    ];
    const before = page();
    expect(before[0]).toContain('"total": 3');
    for (const call of [
      callOf("data/semicolon.csv", AS_READ),
      callOf("data/comma.csv", { ...AS_READ, header: false, names: "snake" }),
      callOf("data/empty.csv", AS_READ),
      callOf("data/none.csv", AS_READ),
    ]) {
      preview(made, call);
    }
    expect(page()).toEqual(before);
    // The frame a preview read is no frame of the page.
    expect(made.rows("zemp_import_preview", 0, 5, "", false, false, "")).toContain('"error"');
  });

  it("says a file that cannot be read in the engine's words, which the statement's run gives too", () => {
    const codes: Record<string, string> = {
      "data/empty.csv": "Z0605",
      "data/ragged.csv": "Z0607",
      "data/latin.csv": "Z0608",
      "data/none.csv": "Z0715",
    };
    for (const [path, code] of Object.entries(codes)) {
      const call = callOf(path, AS_READ);
      const shown = preview(project(), call);
      expect([shown.ok, shown.total, shown.variables, shown.rows], path).toEqual([
        false,
        0,
        [],
        [],
      ]);
      const said = readerSaid(shown.said);
      expect(
        said.map((one) => [one.kind, one.code]),
        path,
      ).toEqual([["error", code]]);
      expect(said[0]?.sentence, path).toMatch(/\S/);
      const done = JSON.parse(project().run(SCRIPT, `let pay = ${call}\n`, 0)) as {
        exit_code: number;
        stderr: string;
      };
      expect(done.exit_code).not.toBe(0);
      expect(words(shown.said), path).toEqual(words(done.stderr));
    }
    // The engine's advice comes with it: the next choice to make.
    const empty = readerSaid(preview(project(), callOf("data/empty.csv", AS_READ)).said);
    expect(empty[0]?.help.join(" ")).toContain("header: false");
    // A separator the engine does not take is the engine's to refuse.
    const two = { ...AS_READ, separator: "other", other: "ab" } as const;
    const refused = readerSaid(preview(project(), callOf("data/comma.csv", two)).said);
    expect(refused.map((one) => [one.code, one.sentence])).toEqual([
      ["Z0401", '`delim:` takes one character, not "ab"'],
    ]);
  });

  it("asks the engine whether a name can be written, and offers names that can", () => {
    const made = project();
    const refusal = (name: string): string | null => {
      const checked = JSON.parse(made.check(SCRIPT, `let ${name} = 0\n`)) as {
        exit_code: number;
        said: string;
      };
      return checked.exit_code === 0 ? null : firstError(checked.said);
    };
    expect(refusal("log")).toBe("`log` is a name of `core` and cannot be rebound");
    expect(refusal("model")).toBe("`model` is a reserved word and cannot be a name");
    // What the window then offers in its place is taken.
    expect(refusal("log_data")).toBeNull();
    expect(refusal("model_data")).toBeNull();
    for (const path of Object.keys(FILES)) expect(refusal(nameFor(path)), path).toBeNull();
    expect(refusal(nameFor("data/2024 pay (final).csv"))).toBeNull();
  });
});

/** The engine's own test workbooks (`tests/workbooks/SOURCES.md`): release 0.5, step 20. */
const BOOKS = [
  "made.xlsx",
  "made_1904.xlsx",
  "cached.xlsx",
  "deaths.xlsx",
  "deaths.xls",
  "book.ods",
];

describe("the import preview of a workbook on the engine", () => {
  const kept = new Map<string, Uint8Array>();
  beforeAll(() => {
    engine();
    for (const book of BOOKS) {
      const at = new URL(`../../tests/workbooks/${book}`, import.meta.url);
      kept.set(book, new Uint8Array(readFileSync(at)));
    }
  });

  const holding = (book: string): Project => {
    const made = new (engine().Project)("demo");
    made.add_file(`data/${book}`, kept.get(book)!);
    return made;
  };
  const read = (book: string, some: Partial<Choices> = {}): Previewed => {
    const path = `data/${book}`;
    const call = callOf(path, { ...AS_READ, ...some });
    return JSON.parse(holding(book).preview(SCRIPT, call, SHOWN, path, "")) as Previewed;
  };

  it("shows, for every sheet and choice of every workbook, what the statement written then reads", () => {
    let whole = 0;
    for (const book of BOOKS) {
      const path = `data/${book}`;
      const { sheets } = read(book);
      expect(sheets.length, book).toBeGreaterThan(0);
      for (const sheet of [null, ...sheets]) {
        for (const range of ["", "A2:C4", "B2", "zz"]) {
          for (const header of [true, false]) {
            for (const names of ["keep", "snake"] as const) {
              const chosen: Choices = { ...AS_READ, sheet, range, header, names };
              const statement = statementOf("pay", path, chosen);
              const shown = read(book, chosen);
              const ran = holding(book);
              const done = JSON.parse(ran.run(SCRIPT, `${statement}\n`, 0)) as {
                exit_code: number;
                stderr: string;
              };
              expect(shown.ok, statement).toBe(done.exit_code === 0);
              expect(words(shown.said), statement).toEqual(words(done.stderr));
              expect(shown.sheets, statement).toEqual(sheets);
              if (range === "zz") expect(shown.ok, statement).toBe(false);
              if (!shown.ok) continue;
              whole += 1;
              const page = JSON.parse(ran.rows("pay", 0, SHOWN, "", false, false, "")) as Page;
              expect(shown.total, statement).toBe(page.total);
              expect(shown.variables, statement).toEqual(
                page.variables.map(({ name, type, missing, right }) => ({
                  name,
                  type,
                  missing,
                  right,
                })),
              );
              expect(
                shown.rows.map((row) => row.map((cell) => cell ?? "NA")),
                statement,
              ).toEqual(page.rows);
            }
          }
        }
      }
    }
    // Most of the choices read cells: the test is not of refusals alone.
    expect(whole).toBeGreaterThan(100);
  });

  it("reads dates by the workbook's own calendar, and passes on the reader's notes", () => {
    const day = (book: string) => {
      const shown = read(book);
      const at = shown.variables.findIndex((one) => one.name === "day");
      expect(shown.variables[at]?.type, book).toBe("Date");
      return shown.rows[0]?.[at];
    };
    // The same numbers in the cells, counted from 1900 and from 1904.
    expect(day("made.xlsx")).toBe("1900-03-01");
    expect(day("made_1904.xlsx")).toBe("1904-03-02");
    expect(day("book.ods")).toBe("2023-03-15");
    expect(read("made_1904.xlsx").said).toContain("its dates counted from 1904");
    for (const book of ["deaths.xlsx", "deaths.xls"]) {
      const { said } = read(book);
      expect(said, book).toContain("10 formulas are read as the values the spreadsheet saved");
      expect(said, book).toContain("1 merged area (B4:E4) read as the value of its first cell");
    }
    // The table of that sheet, by its cells.
    const table = read("deaths.xls", { range: "A5:F15" });
    expect(table.variables.map((one) => one.name)).toEqual([
      "Name",
      "Profession",
      "Age",
      "Has kids",
      "Date of birth",
      "Date of death",
    ]);
    expect(table.total).toBe(10);
  });
});

/** Files of the engine's own tests (`tests/data-files/SOURCES.md`): release 0.5, step 21. */
const DATA_FILES = ["haven_118.dta", "r_frame.arrow", "r_factors.parquet", "r_wide.parquet"];

describe("the import preview of Parquet, Arrow and Stata files on the engine", () => {
  const kept = new Map<string, Uint8Array>();
  beforeAll(() => {
    engine();
    for (const file of DATA_FILES) {
      const at = new URL(`../../tests/data-files/${file}`, import.meta.url);
      kept.set(file, new Uint8Array(readFileSync(at)));
    }
  });
  const holding = (path: string, some: Uint8Array): Project => {
    const made = new (engine().Project)("demo");
    made.add_file(path, some);
    return made;
  };

  it("shows, for each choice of each file, what the statement written then reads", () => {
    let chosen = 0;
    for (const file of DATA_FILES) {
      const path = `data/${file}`;
      const whole = preview(holding(path, kept.get(file)!), callOf(path, AS_READ));
      expect(whole.ok, whole.said).toBe(true);
      const all = whole.variables.map((one) => one.name);
      for (const columns of [null, [all[0]!], [all[0]!, all.at(-1)!]]) {
        for (const names of ["keep", "snake"] as const) {
          const choices: Choices = { ...AS_READ, columns, names };
          const shown = preview(holding(path, kept.get(file)!), callOf(path, choices));
          const ran = holding(path, kept.get(file)!);
          const statement = statementOf("pay", path, choices);
          const done = JSON.parse(ran.run(SCRIPT, `${statement}\n`, 0)) as {
            exit_code: number;
            stderr: string;
          };
          expect([shown.ok, done.exit_code], statement).toEqual([true, 0]);
          expect(words(shown.said), statement).toEqual(words(done.stderr));
          const page = JSON.parse(ran.rows("pay", 0, SHOWN, "", false, false, "")) as Page;
          expect(shown.total, statement).toBe(page.total);
          expect(
            shown.variables.map((one) => [one.name, one.type, one.missing, one.right]),
            statement,
          ).toEqual(page.variables.map((one) => [one.name, one.type, one.missing, one.right]));
          expect(
            shown.rows.map((row) => row.map((cell) => cell ?? "NA")),
            statement,
          ).toEqual(page.rows);
          if (statement.includes("columns:")) {
            chosen += 1;
            expect(shown.variables, statement).toHaveLength(columns!.length);
          }
        }
      }
    }
    // Two choices of columns, with the names kept and made, on the three files that take them.
    expect(chosen).toBe(3 * 2 * 2);
  });

  it("has a Stata file's labels, value labels and missing codes, by variable", () => {
    const path = "data/haven_118.dta";
    const shown = preview(holding(path, kept.get("haven_118.dta")!), callOf(path, AS_READ));
    const of = (name: string) => shown.variables.find((one) => one.name === name);
    expect(of("level")?.labels?.map(([, label]) => label)).toContain("low");
    expect(of("level")?.missingCodes?.[0]).toMatch(/^\.[a-z]$/);
    expect(shown.variables.filter((one) => one.label !== undefined)).toHaveLength(2);
    expect(of("whole")).not.toHaveProperty("labels");
    // The cells are the engine's: a value with a label is shown by it.
    const at = shown.variables.findIndex((one) => one.name === "level");
    expect(shown.rows[0]?.[at]).toBe("low");
  });

  it("refuses a damaged file of each format in the engine's words", () => {
    for (const file of ["haven_118.dta", "r_frame.arrow", "r_factors.parquet"]) {
      const path = `data/${file}`;
      const cut = kept.get(file)!.slice(0, 700);
      const refused = preview(holding(path, cut), callOf(path, AS_READ));
      expect(refused.ok, file).toBe(false);
      const said = readerSaid(refused.said);
      expect(
        said.map((one) => one.code),
        file,
      ).toEqual(["Z0612"]);
      expect(said[0]?.sentence, file).toMatch(
        /^`data\/.* is not a whole (Stata|Arrow|Parquet) file$/,
      );
    }
  });
});

describe("the import preview of JSON, fixed-width and packed files on the engine", () => {
  // Release 0.5, step 22; the files are the engine's own (`tests/data-files/SOURCES.md`).
  const bytesOf = (file: string) =>
    new Uint8Array(readFileSync(new URL(`../../tests/data-files/${file}`, import.meta.url)));
  const holding = (file: string): Project => {
    const made = new (engine().Project)("demo");
    made.add_file(`data/${file}`, bytesOf(file));
    return made;
  };
  const looked = (file: string, choices: Choices): Previewed =>
    JSON.parse(
      holding(file).preview(
        SCRIPT,
        callOf(`data/${file}`, choices),
        SHOWN,
        `data/${file}`,
        choices.member ?? "",
      ),
    ) as Previewed;

  /** Each file with choices the window makes of it, and the variables it is then read as. */
  const READ: [file: string, choices: Partial<Choices>, names: string[]][] = [
    ["records.json", {}, []],
    ["lines.jsonl", {}, ["id", "text", "place.x", "place.y", "tags"]],
    ["path.json", { records: "data.items" }, []],
    ["path.json", { records: "data.items", names: "snake" }, []],
    ["people.fwf", { fields: "5, 3" }, ["v1", "v2"]],
    ["people.fwf", { fields: "5, 3, -4", fieldNames: "id, age" }, ["id", "age"]],
    [
      "positions.fwf",
      { fieldsBy: "positions", fields: "1-10, 11-14, 1-4", fieldNames: "day, code, year" },
      ["day", "code", "year"],
    ],
    ["people.csv.gz", {}, ["id", "name", "wage", "start"]],
    ["folder.zip", { member: "data/people.csv" }, ["id", "name", "wage", "start"]],
    ["several.zip", { member: "people.csv", several: true }, []],
    ["several.zip", { member: "scores.json", several: true }, []],
    [
      "several.zip",
      { member: "notes.txt", several: true, fixed: true, fields: "3, 4" },
      ["v1", "v2"],
    ],
  ];

  it("shows, for each file and choice, what the statement written then reads", () => {
    engine();
    for (const [file, some, names] of READ) {
      const choices: Choices = { ...AS_READ, ...some };
      const statement = statementOf("pay", `data/${file}`, choices);
      const shown = looked(file, choices);
      const ran = holding(file);
      const done = JSON.parse(ran.run(SCRIPT, `${statement}\n`, 0)) as {
        exit_code: number;
        stderr: string;
      };
      expect([shown.ok, done.exit_code], `${statement}\n${shown.said}`).toEqual([true, 0]);
      expect(words(shown.said), statement).toEqual(words(done.stderr));
      const page = JSON.parse(ran.rows("pay", 0, SHOWN, "", false, false, "")) as Page;
      expect(shown.total, statement).toBe(page.total);
      expect(
        shown.variables.map((one) => [one.name, one.type, one.missing, one.right]),
        statement,
      ).toEqual(page.variables.map((one) => [one.name, one.type, one.missing, one.right]));
      expect(
        shown.rows.map((row) => row.map((cell) => cell ?? "NA")),
        statement,
      ).toEqual(page.rows);
      if (names.length > 0) expect(shown.variables.map((one) => one.name)).toEqual(names);
    }
  });

  it("names what there is to choose from: the files of an archive, the arrays, the lines", () => {
    engine();
    const several = looked("several.zip", AS_READ);
    expect(several.members).toEqual(["firms.csv", "people.csv", "scores.json", "notes.txt"]);
    expect(several.ok).toBe(false);
    // The Mac's own folder beside the files is no file of the archive.
    expect(looked("folder.zip", AS_READ).members).toEqual(["data/people.csv"]);
    const path = looked("path.json", AS_READ);
    expect([path.ok, path.arrays]).toEqual([false, ["data.items"]]);
    expect(looked("records.json", AS_READ)).not.toHaveProperty("arrays");
    const text = new TextDecoder().decode(bytesOf("people.fwf"));
    const lines = text.split("\n").filter((line) => line.trim() !== "");
    const people = looked("people.fwf", AS_READ);
    expect(people.lines).toEqual(lines.slice(0, SHOWN));
    expect(people.longest).toBe(Math.max(...lines.map((line) => line.length)));
  });

  it("refuses a damaged file of each in the engine's words", () => {
    engine();
    const refused = (file: string, bytes: Uint8Array, some: Partial<Choices> = {}): Previewed => {
      const made = new (engine().Project)("demo");
      const at = `data/${file}`;
      made.add_file(at, bytes);
      const call = callOf(at, { ...AS_READ, ...some });
      return JSON.parse(made.preview(SCRIPT, call, SHOWN, at, some.member ?? "")) as Previewed;
    };
    const cut = (file: string, to: number) => bytesOf(file).slice(0, to);
    for (const [file, bytes] of [
      ["records.json", cut("records.json", 100)],
      ["lines.jsonl", cut("lines.jsonl", 40)],
      ["several.zip", cut("several.zip", 300)],
      ["cut.csv.gz", bytesOf("cut.csv.gz")],
    ] as const) {
      const read = refused(file, bytes);
      expect(read.ok, file).toBe(false);
      expect(
        readerSaid(read.said).map((one) => one.code),
        file,
      ).toEqual(["Z0612"]);
    }
    // A width the engine does not take is its own to refuse.
    const none = refused("people.fwf", bytesOf("people.fwf"), { fields: "5, 0" });
    expect(readerSaid(none.said)[0]?.code).toBe("Z0401");
  });
});
