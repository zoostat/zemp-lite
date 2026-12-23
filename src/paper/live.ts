// A paper set as it is typed (release 0.3, step 13): the source is given to Typst, the files
// the paper reads are taken from the project as Typst asks for them, and the pages that set
// are kept to be drawn, each asked of the module only where it is not the page already held.
// This file is the logic, with the module and the project behind two small interfaces so that
// a test can stand in for either; what a screen draws from it is in `live.svelte.ts`.
import type { CellsFound, Figure, Heading, Place, Said, Setting, Spot, Tried } from "./messages";
import { checked, entriesOf, labelsOf } from "./references";
import {
  ARTICLE,
  ARTICLE_TEXT,
  LIST,
  LIST_TEXT,
  MAIN,
  isBib,
  isFont,
  isOwn,
  mainOf,
  placed,
  unreadSaid,
} from "./template";

/** As much of the module as a paper's setting uses. */
export interface Typesetter {
  open(main: string): Promise<void>;
  today(day: Date): Promise<void>;
  putText(path: string, text: string): Promise<void>;
  putBytes(path: string, bytes: Uint8Array): Promise<void>;
  remove(path: string): Promise<boolean>;
  set(): Promise<Setting>;
  page(index: number): Promise<string>;
  outline(): Promise<{ headings: Heading[]; figures: Figure[] }>;
  click(page: number, x: number, y: number): Promise<Place | null>;
  spot(path: string, line: number, column: number): Promise<Spot[]>;
  pdf(created: Date | null): Promise<Uint8Array>;
  /** Give a font file; `own` for one of the project's, which is the open paper's alone. */
  font(bytes: Uint8Array, own?: boolean): Promise<unknown>;
  /** Try a text for a file of the paper, apart from the paper; a page of the trial; let it go. */
  tryText(path: string, text: string, from: number, to: number): Promise<Tried>;
  triedPage(index: number): Promise<string>;
  untry(): Promise<boolean>;
  /** Where the cells of a table stand on the pages of a text, set apart with nothing kept. */
  cells(path: string, text: string, at: number): Promise<CellsFound>;
}

/** A file of the project, as its bytes; `null` where the project holds none at that path. */
export type Read = (path: string) => Promise<Uint8Array | null>;

/** A page of the paper as it last set. */
export interface Page {
  /** Its width and height, in points. */
  width: number;
  height: number;
  /** Its mark: two pages of one mark are drawn the same. */
  mark: string;
}

/** A paper as it last set, and what Typst said of the text as it now stands. */
export interface Outcome {
  /** The text that was set, or refused. */
  text: string;
  /** Whether Typst set that text: where it did not, the pages are those of the text before. */
  ok: boolean;
  pages: Page[];
  /** The headings of those pages, in the paper's order. */
  headings: Heading[];
  /** The tables and figures of those pages, in the paper's order. */
  figures: Figure[];
  /** What Typst said: its errors where it refused the text, and its warnings. */
  said: Said[];
  /** The files of references the paper reads, by their paths: those it cites from. */
  references: string[];
  /** The files the paper asks for that the project does not hold, by their paths. */
  absent: string[];
  /** How long Typst took over the setting, the reading of the project's files apart, in milliseconds. */
  ms: number;
}

/** A rectangle on a page of the paper: the page from 0, and points from the page's top left. */
export interface Area {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A cell of a table on a page (release 0.4.1, step 17b; open decision #437, revamped, point
 * 7): its rectangle, and the column and row Typst set it at with the columns and rows it
 * takes. The rest of a cell that began on a page before is a rectangle of no cell: its
 * column and row are -1.
 */
export interface CellArea extends Area {
  column: number;
  row: number;
  columns: number;
  rows: number;
}

/**
 * A change tried on the page (release 0.4.1, step 16a; open decision #437, point 8): the
 * paper as it would be with a text that is not written, set apart from the paper, which
 * stays as it last set.
 */
export interface Trial {
  /** The text tried, and the part of it that is the change, counted as a text's letters are. */
  text: string;
  from: number;
  to: number;
  /** Whether Typst set the text: where it did not, there are no pages of it. */
  ok: boolean;
  /** The pages it set to. One whose mark is a page of the paper's is that page. */
  pages: Page[];
  /** A rectangle round each thing the change set, in the paper's order. */
  areas: Area[];
  /** What Typst said of the text tried. */
  said: Said[];
  /** The files it asks for that the project does not hold, by their paths. */
  absent: string[];
  /** How long Typst took over it, the reading of the project's files apart, in milliseconds. */
  ms: number;
}

/** How many times a paper is set again for the files it asks for, before it is left as it is. */
export const ROUNDS = 24;

/**
 * Whether a file is given to Typst as text and not as bytes: a source it may `#include`, and
 * a file of references, so that what Typst says of a line of it has its line.
 */
const isSource = (path: string) => /\.typ$/i.test(path) || isBib(path);

const decoder = new TextDecoder();

/**
 * What is said of a paper, with what is said of the lines of its settings file in the order of
 * those lines, whoever said it (Typst, or Zemp Lite of a name the template does not read).
 * What is said of anything else stays where it was.
 */
function inLines(said: readonly Said[], settings: string): Said[] {
  const of = (one: Said) => one.file === settings && one.line !== null;
  const ordered = said.filter(of).sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  let next = 0;
  return said.map((one) => (of(one) ? (ordered[next++] ?? one) : one));
}
/** A file's bytes as text; `null` where they are not text (UTF-8). */
function textOf(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/**
 * The settings file of a paper (release 0.4, step 20): its path in the project, and its text
 * as the window holds it, or `null` where the window has not read it, when it is read from
 * the project as Typst asks for it.
 */
export interface Settings {
  path: string;
  text: string | null;
}

/**
 * One paper in the module. Settings are made one at a time, in the order asked; where the text
 * changes while one is being made, the next is of the text as it then stands.
 */
export class Live {
  readonly #module: Typesetter;
  readonly #read: Read;
  readonly #now: () => number;
  /** The paper's main file, by its path in the project. */
  readonly main: string;
  /**
   * The paper's settings file, by its path in the project, where it has one: the paper is
   * then set by the Article template (`template.ts`). `null` for a paper set as it is written.
   */
  readonly settings: string | null;
  /**
   * The text of files of the paper as the window holds them, by their paths: the settings
   * file and a file of references, typed in beside the page. What the window holds is the
   * file, and is given to Typst in place of what the project holds.
   */
  readonly #typed = new Map<string, string>();
  /** The files Typst holds as text, each as it was last given, by whichever way. */
  readonly #texts = new Map<string, string>();
  /** The files of the project the paper has been given, by their paths. */
  readonly #given = new Set<string>();
  /**
   * The font files of the project given to Typst as fonts, by their paths (release 0.4.1,
   * step 12): those the settings name in `font-files`, which the template reads so that Typst
   * asks for them.
   */
  readonly #fonts = new Set<string>();
  /** The files the last setting asked for and the project did not hold, by their paths. */
  #lacked: string[] = [];
  /** The files the last setting read: those the paper uses as it now stands. */
  #used: string[] = [];
  /** The files given that the project has since written again: read again at the next setting. */
  readonly #rewritten = new Set<string>();
  /** The pages held, each by its mark: what the module was asked for and need not be again. */
  readonly #drawn = new Map<string, string>();
  /** The marks of the pages of the last setting, in their order: what the module now holds. */
  #current: string[] = [];
  /** The headings of those pages; `null` before the paper has been asked for them. */
  #headings: Heading[] | null = null;
  #figures: Figure[] = [];
  /** The trial the module holds, whose pages it can still be asked for; `null` where it holds none. */
  #tried: Trial | null = null;
  #opened: Promise<void> | null = null;
  #last: Promise<unknown> = Promise.resolve();

  constructor(
    module: Typesetter,
    read: Read,
    main: string,
    now: () => number = () => performance.now(),
    settings: Settings | null = null,
  ) {
    this.#module = module;
    this.#read = read;
    this.main = main;
    this.#now = now;
    this.settings = settings?.path ?? null;
    if (settings !== null && settings.text !== null) this.#typed.set(settings.path, settings.text);
  }

  /**
   * The paper is opened in the module the first time it is set, with the reader's day. A
   * paper with a settings file is opened by the app's own main file, which reads the
   * settings, applies the template and includes the paper; that file and the template are
   * given with it.
   */
  #open(): Promise<void> {
    this.#opened ??= (async () => {
      if (this.settings === null) {
        await this.#module.open(this.main);
      } else {
        await this.#module.open(MAIN);
        await this.#module.putText(MAIN, mainOf(this.main, this.settings));
        await this.#module.putText(ARTICLE, ARTICLE_TEXT);
        await this.#module.putText(LIST, LIST_TEXT);
      }
      await this.#module.today(new Date());
    })();
    return this.#opened;
  }

  /**
   * A file's text changed in the window (the settings file, or a file of references): it is
   * given at the next setting, where the paper has the file or asks for it.
   */
  typed(path: string, text: string): void {
    this.#typed.set(path, text);
  }

  /** Whether a file typed in the window is one this paper is set from: its settings, or a file it was given. */
  takes(path: string): boolean {
    return (
      path === this.settings ||
      (isBib(path) && (this.#given.has(path) || this.#lacked.includes(path)))
    );
  }

  /** One after another: what is asked waits for what was asked before it, whatever became of that. */
  #inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.#last.then(work, work);
    this.#last = next.catch(() => undefined);
    return next;
  }

  /**
   * Set the paper from this text. The files Typst asks for and the paper does not hold are
   * looked for in the project; those found are given and the paper set again, until Typst
   * asks for nothing more that the project holds. What it asks for that the project does not
   * hold is left to Typst's own words, and named in `absent`.
   */
  set(text: string): Promise<Outcome> {
    return this.#inTurn(() => this.#setNow(text, true));
  }

  /** The paper as the module holds it is let go: it is opened afresh at the next setting. */
  #forget(): void {
    this.#opened = null;
    this.#given.clear();
    this.#texts.clear();
    this.#fonts.clear();
    this.#drawn.clear();
    this.#current = [];
    this.#headings = null;
    this.#figures = [];
    this.#tried = null;
    this.#lacked = [];
    this.#used = [];
  }

  async #setNow(text: string, again: boolean): Promise<Outcome> {
    {
      await this.#open();
      await this.#module.putText(this.main, text);
      // The settings, and a file of references the paper has, as the window holds them,
      // where they have changed since Typst had them.
      for (const [path, typed] of this.#typed) {
        if (path !== this.settings && !this.#given.has(path)) continue;
        if (this.#texts.get(path) === typed) continue;
        this.#given.add(path);
        this.#texts.set(path, typed);
        await this.#module.putText(path, typed);
      }
      // A file given before that the project has written again since (a run exported it) is
      // read again; one that is gone from the project is gone from the paper.
      for (const path of [...this.#rewritten]) {
        this.#rewritten.delete(path);
        // What the window holds of a file is the file: it is written to the project from the
        // window, not read back from it.
        if (this.#typed.has(path)) continue;
        const bytes = await this.#read(path);
        if (bytes === null) {
          this.#given.delete(path);
          this.#texts.delete(path);
          await this.#module.remove(path);
        } else {
          await this.#give(path, bytes);
        }
      }
      let ms = 0;
      let setting: Setting;
      const absent = new Set<string>();
      for (let round = 0; ; round += 1) {
        const before = this.#now();
        setting = await this.#module.set();
        ms += this.#now() - before;
        const wanted = setting.missing.filter((path) => !absent.has(path));
        if (wanted.length === 0 || round >= ROUNDS) break;
        let found = 0;
        for (const path of wanted) {
          // A file the window holds typed is given as it stands there.
          const typed = this.#typed.get(path);
          const bytes = typed === undefined ? await this.#read(path) : null;
          if (typed === undefined && bytes === null) {
            absent.add(path);
            continue;
          }
          found += 1;
          if (typed !== undefined) {
            this.#given.add(path);
            this.#texts.set(path, typed);
            await this.#module.putText(path, typed);
          } else if (bytes !== null) await this.#give(path, bytes);
        }
        // Nothing more to give: Typst's words of what is not there stand.
        if (found === 0) break;
      }
      // A font file given that the settings no longer name is still among Typst's faces for
      // this paper. So the paper is opened afresh, with the fonts it now names, and set
      // again: a paper is set from what its files now say, whatever was typed before. (Only
      // where Typst set the paper: one it refused may not have come to its fonts.)
      if (again && setting.ok && [...this.#fonts].some((path) => !setting.read.includes(path))) {
        this.#forget();
        return this.#setNow(text, false);
      }
      const pages = setting.pages.map(([width, height], index) => ({
        width,
        height,
        mark: setting.marks[index] ?? `${index}`,
      }));
      // The headings of the pages that stand: asked again only where the pages have changed.
      const marks = pages.map((page) => page.mark);
      if (this.#headings === null || marks.join() !== this.#current.join()) {
        const outline = await this.#module.outline();
        this.#headings = outline.headings;
        this.#figures = outline.figures;
      }
      this.#current = marks;
      // A page that is no longer among the paper's is no longer held.
      for (const mark of [...this.#drawn.keys()]) {
        if (!marks.includes(mark)) this.#drawn.delete(mark);
      }
      this.#lacked = [...setting.missing];
      // The files of the project the paper reads: the paper's own file, which Typst reads
      // through the app's main file where there are settings, and the app's own files are
      // not among them.
      this.#used = setting.read.filter((path) => path !== this.main && !isOwn(path));
      // What the paper may name: the entries of the files of references it reads, and the
      // labels its own text and the sources it includes write.
      const references = this.#used.filter(isBib);
      // With what Typst said, what Zemp Lite says of the settings file itself: a name the
      // template does not read, at its line (release 0.4.1, step 12).
      const settingsText = this.settings === null ? null : (this.#texts.get(this.settings) ?? null);
      const placedSaid =
        this.settings === null
          ? setting.said
          : inLines(
              [
                ...placed(setting.said, this.settings, settingsText),
                ...unreadSaid(this.settings, settingsText),
              ],
              this.settings,
            );
      const said = checked(placedSaid, {
        references: references.map((path) => ({
          path,
          entries: entriesOf(this.#texts.get(path) ?? ""),
        })),
        labels: [
          ...new Set([
            ...labelsOf(text),
            ...this.#used
              .filter((path) => /\.typ$/i.test(path))
              .flatMap((path) => labelsOf(this.#texts.get(path) ?? "")),
          ]),
        ],
      });
      return {
        text,
        ok: setting.ok,
        pages,
        headings: this.#headings,
        figures: this.#figures,
        said,
        references,
        absent: [...setting.missing],
        ms,
      };
    }
  }

  /**
   * Give a file of the project to the paper: a source as text, anything else as bytes. The
   * settings file and a file of references are given as text, so that what Typst says of a
   * line of one has its line; one that is not text is given as it is, for Typst to say so.
   */
  async #give(path: string, bytes: Uint8Array): Promise<void> {
    this.#given.add(path);
    const text =
      path === this.settings
        ? decoder.decode(bytes)
        : isSource(path)
          ? /\.typ$/i.test(path)
            ? decoder.decode(bytes)
            : textOf(bytes)
          : null;
    if (text === null) {
      this.#texts.delete(path);
      // A font file of the project's own: its faces are given to Typst for this paper, and
      // the file itself too, since the template reads it. (Each call takes its bytes.)
      if (isFont(path)) {
        this.#fonts.add(path);
        await this.#module.font(bytes.slice(), true);
      }
      await this.#module.putBytes(path, bytes);
    } else {
      this.#texts.set(path, text);
      await this.#module.putText(path, text);
    }
  }

  /**
   * Try a text for the paper, apart from it (release 0.4.1, step 16a): Typst sets the paper
   * as it would be with `text`, whose letters `from` to `to` are the change. Nothing of the
   * paper as it last set is touched: its pages, its headings, its places and its PDF are its
   * own, and the next setting is of the paper's text. A file the text tried asks for is read
   * from the project and given, as for a setting; a paper that does not name the file does
   * not read it.
   */
  tried(text: string, from: number, to: number): Promise<Trial> {
    return this.#inTurn(async () => {
      await this.#open();
      this.#tried = null;
      let ms = 0;
      let told: Tried;
      const absent = new Set<string>();
      for (let round = 0; ; round += 1) {
        const before = this.#now();
        told = await this.#module.tryText(this.main, text, from, to);
        ms += this.#now() - before;
        const wanted = told.missing.filter((path) => !absent.has(path));
        if (wanted.length === 0 || round >= ROUNDS) break;
        let found = 0;
        for (const path of wanted) {
          const typed = this.#typed.get(path);
          // A font file is a paper's by its settings, which a change tried does not touch.
          const bytes = typed !== undefined || isFont(path) ? null : await this.#read(path);
          if (typed === undefined && bytes === null) {
            absent.add(path);
            continue;
          }
          found += 1;
          if (typed !== undefined) {
            this.#given.add(path);
            this.#texts.set(path, typed);
            await this.#module.putText(path, typed);
          } else if (bytes !== null) await this.#give(path, bytes);
        }
        if (found === 0) break;
      }
      const trial: Trial = {
        text,
        from,
        to,
        ok: told.ok,
        pages: told.pages.map(([width, height], index) => ({
          width,
          height,
          mark: told.marks[index] ?? `${index}`,
        })),
        areas: told.areas.map(([page, x, y, width, height]) => ({ page, x, y, width, height })),
        said: told.said,
        absent: [...told.missing],
        ms,
      };
      this.#tried = told.ok ? trial : null;
      return trial;
    });
  }

  /**
   * A page of a trial, as Typst's own SVG; `null` where the module holds that page no longer
   * (another trial was made, or this one was let go), or the trial has no such page. The page
   * is known by its mark, as the paper's own are, and not by the trial being the very thing
   * that was handed out: a screen may hold a trial wrapped, or a copy of it.
   */
  triedDrawn(trial: Trial, index: number): Promise<string | null> {
    const page = trial.pages[index];
    if (page === undefined) return Promise.resolve(null);
    return this.#inTurn(async () => {
      if (this.#tried?.pages[index]?.mark !== page.mark) return null;
      const svg = await this.#module.triedPage(index);
      return svg === "" ? null : svg;
    });
  }

  /**
   * Where the cells of a table stand on the pages (release 0.4.1, step 17b): `text` is the
   * paper's text, or one that is tried, with the table given a fill, and `at` is where the
   * table's `table(` begins in it. Typst sets it apart from the paper and keeps nothing of
   * it: the paper, and a trial that is shown, are as they were. The rectangles are those of
   * the pages the text sets to without the fill, which moves nothing. None where Typst
   * refuses the text or finds no table there.
   */
  cells(text: string, at: number): Promise<CellArea[]> {
    return this.#inTurn(async () => {
      await this.#open();
      const told = await this.#module.cells(this.main, text, at);
      if (!told.ok) return [];
      return told.cells.map(([page, x, y, width, height, column, row, columns, rows]) => ({
        page,
        x,
        y,
        width,
        height,
        column,
        row,
        columns,
        rows,
      }));
    });
  }

  /** Let the trial go: the module holds its pages no longer. The paper is as it was. */
  untry(): Promise<void> {
    return this.#inTurn(async () => {
      if (this.#tried === null) return;
      this.#tried = null;
      await this.#module.untry();
    });
  }

  /**
   * Files of the project were written (a run exported them, or took them away). Whether any
   * is a file of this paper as it now stands: one it reads, or one it asked for and the
   * project did not hold. A file the paper was given, read now or not, is read again from the
   * project the next time the paper is set.
   */
  written(paths: readonly string[]): boolean {
    let concerned = false;
    for (const path of paths) {
      if (this.#given.has(path)) this.#rewritten.add(path);
      if (this.#used.includes(path) || this.#lacked.includes(path)) concerned = true;
    }
    return concerned;
  }

  /**
   * The files of the project the paper uses, as it now stands: those its last setting read,
   * and those it asked for and lacks. A file it read once and names no more is not among them.
   */
  get files(): string[] {
    return [...new Set([...this.#used, ...this.#lacked])].sort();
  }

  /**
   * A page of the paper as it last set, as Typst's own SVG: asked of the module once for a
   * mark, and from what is held afterwards. `pages` are those of the outcome the page is of;
   * `null` where the paper has been set again since and the page is no longer that one.
   */
  drawn(pages: readonly Page[], index: number): Promise<string | null> {
    const page = pages[index];
    if (page === undefined) return Promise.resolve(null);
    const held = this.#drawn.get(page.mark);
    if (held !== undefined) return Promise.resolve(held);
    return this.#inTurn(async () => {
      const again = this.#drawn.get(page.mark);
      if (again !== undefined) return again;
      // The paper was set again while this waited its turn: the module's page at this place
      // is another's.
      if (this.#current[index] !== page.mark) return null;
      const svg = await this.#module.page(index);
      if (svg === "") return null;
      this.#drawn.set(page.mark, svg);
      return svg;
    });
  }

  /**
   * Where in the sources a point of a page came from (a click on it): `x` and `y` in points
   * from the page's top left. `null` where it leads to no place of the paper, or where the
   * paper has been set again since and the page is no longer that one.
   */
  place(pages: readonly Page[], index: number, x: number, y: number): Promise<Place | null> {
    const page = pages[index];
    if (page === undefined) return Promise.resolve(null);
    return this.#inTurn(async () =>
      this.#current[index] === page.mark ? this.#module.click(index, x, y) : null,
    );
  }

  /**
   * Where a line of a source is set on the pages (**Show in page**): the line and the column
   * counted from 1. Empty where none of it is set, or where the paper has been set again
   * since and its pages are no longer those of `pages`.
   */
  spots(pages: readonly Page[], path: string, line: number, column: number): Promise<Spot[]> {
    if (pages.length === 0) return Promise.resolve([]);
    return this.#inTurn(async () =>
      pages.every((page, index) => this.#current[index] === page.mark)
        ? this.#module.spot(path, line, column)
        : [],
    );
  }

  /**
   * The PDF of the paper as it last set, as Typst writes it, with no time in it: the same
   * bytes whenever and wherever it is written. `pages` are those of the outcome it is asked
   * of; `null` where the paper has been set again since, or has no page.
   */
  pdf(pages: readonly Page[]): Promise<Uint8Array | null> {
    if (pages.length === 0) return Promise.resolve(null);
    return this.#inTurn(async () =>
      pages.map((page) => page.mark).join() === this.#current.join()
        ? this.#module.pdf(null)
        : null,
    );
  }

  /** The files of the project the paper has been given, in the order of their paths. */
  get given(): string[] {
    return [...this.#given].sort();
  }
}
