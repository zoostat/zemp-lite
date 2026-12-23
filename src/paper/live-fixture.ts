// A stand-in for Typst, for the tests of a paper set as it is typed (`live.test.ts`) and of
// the page a screen draws from it (`live.svelte.test.ts`).
import type { Typesetter } from "./live";
import type { CellsFound, Figure, Heading, Place, Said, Setting, Spot, Tried } from "./messages";

const encode = (text: string) => new TextEncoder().encode(text);

/**
 * A stand-in for Typst, which reads a paper as lines: `#pagebreak()` begins a page, `#include
 * "x"`, `#image("x")` and `yaml("x")` read a file beside the main one (a path from `/` is from the
 * project's top) and stop the setting at the first that is not held, as Typst does, and
 * `#nosuch()` is refused. It notes everything it is asked.
 */
export class Stand implements Typesetter {
  readonly asked: string[] = [];
  readonly files = new Map<string, string>();
  main = "";
  #pages: string[] = [];
  /** The pages of the trial held; `null` where none is. */
  #trial: string[] | null = null;
  /** A setting waits for this where it is set, so that a test can hold one back. */
  hold: Promise<void> = Promise.resolve();

  open(main: string): Promise<void> {
    this.asked.push(`open ${main}`);
    this.main = main;
    this.files.clear();
    return Promise.resolve();
  }
  today(): Promise<void> {
    this.asked.push("today");
    return Promise.resolve();
  }
  putText(path: string, text: string): Promise<void> {
    this.asked.push(`text ${path}`);
    this.files.set(path, text);
    return Promise.resolve();
  }
  putBytes(path: string, bytes: Uint8Array): Promise<void> {
    this.asked.push(`bytes ${path}`);
    this.files.set(path, new TextDecoder().decode(bytes));
    return Promise.resolve();
  }
  remove(path: string): Promise<boolean> {
    this.asked.push(`remove ${path}`);
    return Promise.resolve(this.files.delete(path));
  }
  /** A font file given: one of the project's own where `own`. */
  font(bytes: Uint8Array, own = false): Promise<unknown> {
    this.asked.push(
      `font ${own ? "of the project" : "carried"} ${new TextDecoder().decode(bytes)}`,
    );
    return Promise.resolve();
  }
  #path(named: string): string {
    if (named.startsWith("/")) return named.slice(1);
    const parts = this.main.split("/").slice(0, -1);
    for (const part of named.split("/")) {
      if (part === "..") parts.pop();
      else parts.push(part);
    }
    return parts.join("/");
  }
  /**
   * What Typst makes of the paper with `text` as its file at `path`: the pages it sets to,
   * or `null` where it refuses the text, with what it says and the files it asked for.
   */
  #made(path: string, text: string) {
    const main = path === this.main ? text : (this.files.get(this.main) ?? "");
    const held = (file: string) => (file === path ? text : this.files.get(file));
    const missing: string[] = [];
    const given: string[] = [];
    const read = (source: string): string | null =>
      source
        .split("\n")
        .map((line): string | null => {
          // A file read: included, drawn, read as settings (`yaml("…")`) or as references.
          const named = /(?:^#include |^#image\(|^#bibliography\(|yaml\()"([^"]+)"/.exec(line)?.[1];
          if (named === undefined) return line;
          const file = this.#path(named);
          const its = held(file);
          if (its === undefined) {
            missing.push(file);
            return null;
          }
          given.push(file);
          // Settings that name a font file of the project (`font-files: x`): the template
          // reads the file, found from the settings' folder, so Typst asks for it.
          const font = /^font-files: (.+)$/m.exec(line.includes("yaml(") ? its : "")?.[1];
          if (font !== undefined) {
            const beside = `${file.slice(0, file.lastIndexOf("/"))}/${font}`;
            if (!this.files.has(beside)) {
              missing.push(beside);
              return null;
            }
            given.push(beside);
          }
          return line.startsWith("#include") ? read(its) : `[${its}]`;
        })
        .reduce<string | null>(
          (all, line) => (all === null || line === null ? null : `${all}${line}\n`),
          "",
        );
    const whole = read(main);
    const at = (line: number, message: string): Said => ({
      severity: "error",
      message,
      hints: [],
      file: this.main,
      line,
      column: 1,
      end_line: line,
      end_column: 2,
      from: 0,
      to: 1,
    });
    // A name cited or referred to (`@name`) that no file read holds as a key (`{name,`) or
    // as a label (`<name>`): Typst's own words of it, at its place.
    const unknown =
      whole === null
        ? undefined
        : [...main.matchAll(/@([\w-]+)/g)].find(
            (one) => !whole.includes(`{${one[1]},`) && !whole.includes(`<${one[1]}>`),
          );
    if (unknown !== undefined) {
      const line = main.split("\n").findIndex((each) => each.includes(unknown[0]));
      return {
        pages: null,
        said: [at(line + 1, `label \`<${unknown[1]}>\` does not exist in the document`)],
        missing: [],
        read: [...new Set(given)].sort(),
      };
    }
    const refused = whole === null || whole.includes("#nosuch()");
    return {
      pages: refused ? null : whole.split("#pagebreak()\n"),
      said: refused
        ? [at(1, missing[0] === undefined ? "unknown variable: nosuch" : "file not found")]
        : [],
      // Typst stops at the first file it lacks.
      missing: missing.slice(0, 1),
      read: [...new Set(given)].sort(),
    };
  }
  async set(): Promise<Setting> {
    this.asked.push("set");
    await this.hold;
    const made = this.#made(this.main, this.files.get(this.main) ?? "");
    if (made.pages !== null) this.#pages = made.pages;
    return {
      ok: made.pages !== null,
      pages: this.#pages.map((): [number, number] => [595, 842]),
      marks: this.#pages.map((page) => `mark:${page}`),
      said: made.said,
      missing: made.missing,
      read: made.read,
    };
  }
  /**
   * A text tried apart from the paper (release 0.4.1, step 16a): its pages are held beside
   * the paper's, which are as they were. The change is outlined on the page that holds its
   * first line, at that line.
   */
  async tryText(path: string, text: string, from: number, to: number): Promise<Tried> {
    this.asked.push(`try ${path} ${from} ${to}`);
    await this.hold;
    const made = this.#made(path, text);
    this.#trial = made.pages;
    const first = text.slice(from, to).split("\n")[0] ?? "";
    const areas = (made.pages ?? []).flatMap(
      (page, index): [number, number, number, number, number][] => {
        const line = page.split("\n").findIndex((each) => first !== "" && each.includes(first));
        return line < 0 ? [] : [[index, 72, 72 + line * 14, 100, 14]];
      },
    );
    return {
      ok: made.pages !== null,
      pages: (made.pages ?? []).map((): [number, number] => [595, 842]),
      marks: (made.pages ?? []).map((page) => `mark:${page}`),
      areas: areas.slice(0, 1),
      said: made.said,
      missing: made.missing,
    };
  }
  triedPage(index: number): Promise<string> {
    this.asked.push(`tried page ${index}`);
    const page = this.#trial?.[index];
    return Promise.resolve(page === undefined ? "" : `<svg>${page}</svg>`);
  }
  untry(): Promise<boolean> {
    this.asked.push("untry");
    const was = this.#trial !== null;
    this.#trial = null;
    return Promise.resolve(was);
  }
  /**
   * The cells of a table (release 0.4.1, step 17b): one rectangle for each `[` of the line
   * the table's first cells stand on, side by side on the first page. None where the text
   * does not set, or no table begins at `at`.
   */
  async cells(path: string, text: string, at: number): Promise<CellsFound> {
    this.asked.push(`cells ${path} ${at}`);
    await this.hold;
    const made = this.#made(path, text);
    if (made.pages === null || !text.startsWith("table(", at)) {
      return { ok: false, cells: [], lines: [] };
    }
    const row =
      text
        .slice(at)
        .split("\n")
        .find((line) => line.trimStart().startsWith("[")) ?? "";
    const count = [...row.matchAll(/\[/g)].length;
    return {
      ok: true,
      cells: Array.from({ length: count }, (_, column): CellsFound["cells"][number] => [
        0,
        72 + column * 50,
        100,
        50,
        20,
        column,
        0,
        1,
        1,
      ]),
      lines: [],
    };
  }
  page(index: number): Promise<string> {
    this.asked.push(`page ${index}`);
    const page = this.#pages[index];
    return Promise.resolve(page === undefined ? "" : `<svg>${page}</svg>`);
  }
  /** A line that begins with `=` is a heading, at its line of the page it is on. */
  outline(): Promise<{ headings: Heading[]; figures: Figure[] }> {
    this.asked.push("outline");
    // A line that begins with `#figure` is a figure, a table where it says so.
    const figures = this.#pages.flatMap((page, index) =>
      page.split("\n").flatMap((line, at): Figure[] =>
        line.startsWith("#figure")
          ? [
              {
                kind: line.includes("table") ? "table" : "image",
                supplement: line.includes("table") ? "Table" : "Figure",
                number: 1,
                caption: null,
                label: null,
                file: this.main,
                line: at + 1,
                page: index,
                x: 72,
                y: 72 + at * 14,
              },
            ]
          : [],
      ),
    );
    return Promise.resolve({
      figures,
      headings: this.#pages.flatMap((page, index) =>
        page.split("\n").flatMap((line, at): Heading[] => {
          const marks = /^(=+) (.*)$/.exec(line);
          return marks === null
            ? []
            : [
                {
                  level: (marks[1] ?? "").length,
                  text: marks[2] ?? "",
                  file: this.main,
                  line: at + 1,
                  page: index,
                  x: 72,
                  y: 72 + at * 14,
                },
              ];
        }),
      ),
    });
  }
  pdf(created: Date | null): Promise<Uint8Array> {
    this.asked.push(`pdf ${created === null ? "with no time" : created.toISOString()}`);
    return Promise.resolve(encode(`%PDF ${this.#pages.join("|")}`));
  }
  /** A point of a page leads to the line at its height, and nowhere from the margin. */
  click(page: number, x: number, y: number): Promise<Place | null> {
    this.asked.push(`click ${page}`);
    if (this.#pages[page] === undefined || x < 72) return Promise.resolve(null);
    const line = Math.floor((y - 72) / 14) + 1;
    return Promise.resolve({ file: this.main, offset: 0, line, column: 1 });
  }
  /** A line of the main file is set at 72 points and 14 to a line down the first page, as `click` reads it. */
  spot(path: string, line: number, column: number): Promise<Spot[]> {
    this.asked.push(`spot ${path} ${line} ${column}`);
    if (path !== this.main || this.#pages.length === 0) return Promise.resolve([]);
    return Promise.resolve([{ page: 0, x: 72, y: 72 + (line - 1) * 14 }]);
  }
}
