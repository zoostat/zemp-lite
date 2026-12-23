// The live page of a paper, as a screen draws it (release 0.3, step 13): what the paper last
// set to, what Typst says of the text as it stands, and each page as a picture, asked for
// when it is near the reader's view. The source is set a short pause after the last key. The
// logic is in `live.ts`; this keeps the state a place draws from.
//
// A change tried on the page (release 0.4.1, step 16a; open decision #437, point 8) is kept
// beside all of that and touches none of it: the paper as it would be with a text that is not
// written, drawn while a choice is pointed at, and gone when the pointer moves away.
import {
  Live,
  type CellArea,
  type Outcome,
  type Read,
  type Settings,
  type Trial,
  type Typesetter,
} from "./live";
import type { Place, Spot } from "./messages";

/** The pause after the last key before the paper is set, in milliseconds. */
export const PAUSE = 200;

/**
 * The pause after a choice is pointed at before the paper is tried with it, in milliseconds:
 * of many choices passed over quickly, only the one the pointer rests on is tried.
 */
export const TRY_PAUSE = 120;

/** How many of the pages a change stands on are drawn before its trial is shown. */
const DRAWN_FIRST = 4;

/**
 * What is drawn at a place of a trial's pages: a picture, and whether it is that page's own.
 * Until its own has come, a place keeps what was drawn there before.
 */
export interface TriedShown {
  picture: string | undefined;
  own: boolean;
}

/** A text to try, and the part of it that is the change. */
interface Wanted {
  text: string;
  from: number;
  to: number;
}

export class LivePage {
  readonly #live: Live;
  /** The paper's main file, by its path in the project. */
  readonly main: string;
  /** The paper's settings file, by its path, where it is set from one; `null` otherwise. */
  readonly settings: string | null;
  /** The paper as it last set, with what Typst said of the text then; `null` before the first. */
  outcome = $state<Outcome | null>(null);
  /** Whether a text typed is waiting to be set, or being set. */
  busy = $state(false);
  /** Why the paper could not be set at all (the module's worker failed), or `null`. */
  failed = $state<string | null>(null);
  /** The pictures of the pages held, each by its page's mark, as addresses a picture is drawn from. */
  pictures = $state<Record<string, string>>({});
  /**
   * The picture drawn at each place of the paper, from 0: the page's own once it has come, and
   * until then the one last drawn there, so that a page being set again does not go blank.
   */
  shown = $state<(string | undefined)[]>([]);
  /** Every address made and not yet let go. */
  #made: string[] = [];
  /**
   * From a text given (a key pressed) to its setting told, in milliseconds, for the last text
   * set: the pause, the wait for a setting before it, and Typst's own time.
   */
  took = $state<number | null>(null);
  #text: string;
  #timer: ReturnType<typeof setTimeout> | null = null;
  #since = 0;
  /** The marks of the pages asked for and not yet come. */
  #asked: string[] = [];
  /** Those waiting for the paper to be set from its text as it stands (`settled`). */
  #waiting: (() => void)[] = [];
  #closed = false;

  /**
   * A paper of the project, with its text as it stands: it is set at once. With `settings`,
   * its settings file, it is set by the Article template from them.
   */
  constructor(
    module: Typesetter,
    read: Read,
    main: string,
    text: string,
    settings: Settings | null = null,
  ) {
    this.#live = new Live(module, read, main, undefined, settings);
    this.main = main;
    this.settings = settings?.path ?? null;
    if (settings !== null && settings.text !== null) this.#typed[settings.path] = settings.text;
    this.#text = text;
    this.#since = performance.now();
    this.busy = true;
    void this.#set();
  }

  /** The text changed: it is set a short pause after the last change. */
  edit(text: string): void {
    if (this.#closed || text === this.#text) return;
    this.#text = text;
    // A change written as it was tried stays on the pages until the paper is set from it:
    // they are the pages it will set to. Any other trial is of a text that is no more.
    this.#unwant();
    if (this.trial !== null) {
      if (this.trial.ok && this.trial.text === text) this.triedWritten = true;
      else this.#drop();
    }
    this.#soon();
  }

  /**
   * The files of references the paper cites from, by their paths (release 0.4, step 21):
   * those its last setting read. They stay while a text Typst refuses reads none, so that a
   * file being typed in is not taken from under its writer.
   */
  references = $state<string[]>([]);

  /** The text of the paper's other files as the window holds them, by their paths. */
  #typed: Record<string, string> = {};
  /** Counts each change of those files: a setting is of the files as they stood at its count. */
  #changes = 0;

  /** Whether a file typed in the window is one this paper is set from: its settings, or a file of references it reads. */
  takes(path: string): boolean {
    return !this.#closed && this.#live.takes(path);
  }

  /**
   * The text of the paper's settings file, or of a file of references it reads, changed in
   * the window: the paper is set from it a short pause after.
   */
  editFile(path: string, text: string): void {
    if (this.#closed || !this.#live.takes(path) || text === this.#typed[path]) return;
    this.#typed[path] = text;
    this.#changes += 1;
    this.#live.typed(path, text);
    // A change tried was tried with the file as it was.
    this.untry();
    this.#soon();
  }

  /** The settings file's text changed: the paper is set from it a short pause after. */
  editSettings(text: string): void {
    if (this.settings !== null) this.editFile(this.settings, text);
  }

  /** The paper is set a short pause after the last change of its text or its settings. */
  #soon(): void {
    if (!this.busy || this.#timer !== null) this.#since = performance.now();
    this.busy = true;
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      this.#timer = null;
      void this.#set();
    }, PAUSE);
  }

  /**
   * Set the paper again from its text as it stands, at once: a file it reads has changed (a
   * run wrote it), or one it lacked may now be there.
   */
  again(): void {
    if (this.#closed) return;
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    this.#since = performance.now();
    this.busy = true;
    void this.#set();
  }

  async #set(): Promise<void> {
    const text = this.#text;
    const changes = this.#changes;
    const since = this.#since;
    let outcome: Outcome;
    try {
      outcome = await this.#live.set(text);
    } catch (error) {
      if (this.#closed) return;
      this.failed = error instanceof Error ? error.message : String(error);
      this.busy = false;
      this.#unwant();
      if (this.trial !== null) this.#drop();
      this.#tell();
      return;
    }
    if (this.#closed) return;
    this.failed = null;
    this.outcome = outcome;
    if (outcome.ok || outcome.references.length > 0) this.references = outcome.references;
    // The pictures of pages that are no longer the paper's are no longer held by their marks;
    // one still drawn at a place stays there until its place is taken.
    const marks = outcome.pages.map((page) => page.mark);
    this.pictures = Object.fromEntries(
      Object.entries(this.pictures).filter(([mark]) => marks.includes(mark)),
    );
    this.#asked = this.#asked.filter((mark) => marks.includes(mark));
    const trial = this.trial;
    if (trial !== null && this.triedWritten && outcome.text === trial.text) {
      // The paper is set from the text that was tried: the trial's pages are the paper's
      // pages, and their pictures pass to it by their marks, with nothing drawn again.
      for (const [mark, url] of Object.entries(this.#triedPictures)) {
        if (!marks.includes(mark) || this.pictures[mark] !== undefined) continue;
        this.pictures = { ...this.pictures, [mark]: url };
        this.#made.push(url);
        this.#triedMade = this.#triedMade.filter((one) => one !== url);
      }
      this.#drop();
    } else if (trial !== null && !this.triedWritten) {
      // The paper was set again under a change that is tried (a run wrote a file it reads):
      // the change is tried again, on the paper as it now is.
      this.#ask({ text: trial.text, from: trial.from, to: trial.to });
    }
    this.#place();
    // A text typed while this one was being set waits for its own pause, or is being set.
    if (this.#text === text && this.#changes === changes && this.#timer === null) {
      this.busy = false;
      this.took = performance.now() - since;
      this.#tell();
    }
  }

  /**
   * A page is near the reader's view: its picture is asked for, once for its mark. The page
   * draws it when `pictures` holds it.
   */
  want(index: number): void {
    const trial = this.trial;
    if (!this.#closed && trial !== null && trial.ok) {
      this.#wantTried(trial, index);
      return;
    }
    const outcome = this.outcome;
    const page = outcome?.pages[index];
    if (this.#closed || outcome === null || page === undefined) return;
    if (this.pictures[page.mark] !== undefined || this.#asked.includes(page.mark)) return;
    this.#asked.push(page.mark);
    const come = () => (this.#asked = this.#asked.filter((mark) => mark !== page.mark));
    void this.#live.drawn(outcome.pages, index).then(
      (svg) => {
        come();
        if (svg === null || this.#closed) return;
        // Only a page still among the paper's is kept.
        if (!this.outcome?.pages.some((one) => one.mark === page.mark)) return;
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        this.#made.push(url);
        this.pictures = { ...this.pictures, [page.mark]: url };
        this.#place();
      },
      () => {
        come();
      },
    );
  }

  /**
   * What is drawn at each place: the page's own picture where it has come, and otherwise what
   * was drawn there before. An address drawn nowhere and held for no page is let go.
   */
  #place(): void {
    const pages = this.outcome?.pages ?? [];
    this.shown = pages.map((page, index) => this.pictures[page.mark] ?? this.shown[index]);
    const live = [...this.shown, ...Object.values(this.pictures)];
    for (const url of this.#made) {
      if (!live.includes(url)) URL.revokeObjectURL(url);
    }
    this.#made = this.#made.filter((url) => live.includes(url));
    // A place of a trial that has not its own picture yet draws the paper's.
    if (this.trial !== null) this.#placeTried();
  }

  /**
   * A change tried on the pages (release 0.4.1, step 16a): the paper as it would be with a
   * text that is not written, and where on its pages the change stands. `null` where none is
   * tried. One that Typst refuses has no pages: the paper's own are drawn, and what Typst
   * said of it is here. The paper's own state (`outcome`, `shown`, `pictures`) is never
   * touched by a trial.
   *
   * It is kept as it was made, not wrapped for the screen: a page of a trial is asked of the
   * module by the trial itself (`Live.triedDrawn`), and a wrapped one is another thing to it,
   * for which no page would ever be drawn. A trial is never changed, only put in place of.
   */
  trial = $state.raw<Trial | null>(null);
  /** What is drawn at each place of the trial's pages, from 0; empty where none is drawn. */
  triedShown = $state<TriedShown[]>([]);
  /** The pictures of the trial's own pages, each by its mark. */
  #triedPictures: Record<string, string> = {};
  /** Every address made for a trial and not yet let go, or passed to the paper. */
  #triedMade: string[] = [];
  /** The marks of the trial's pages asked for and not yet come. */
  #triedAsked: string[] = [];
  /** The change pointed at last, waiting to be tried. */
  #wanted: Wanted | null = null;
  /** The change the module is being asked to try. */
  #flying: Wanted | null = null;
  #tryTimer: ReturnType<typeof setTimeout> | null = null;
  /** Counts each pointing at, moving away and typing: a trial is shown only if none came since it was asked. */
  #turn = 0;
  /**
   * Whether the text tried has been written (the choice was clicked): the trial's pages then
   * stay, as the pages the paper is about to set to, until the paper is set from that text.
   * It is a trial no more: nothing is said of it, and no line is drawn round the change.
   */
  triedWritten = $state(false);

  /**
   * A choice is pointed at: the paper is tried with `text`, whose letters `from` to `to` are
   * the change, a short pause after the last one pointed at. Nothing of the paper is touched,
   * and nothing is set again when the pointer moves away (`untry`). Of many pointed at in
   * quick succession only the last is tried, and one is tried at a time.
   */
  try(text: string, from: number, to: number): void {
    if (this.#closed) return;
    const same = (one: Wanted | null) =>
      one !== null && one.text === text && one.from === from && one.to === to;
    // It is the one waiting, the one being tried, or the one shown.
    if (same(this.#wanted)) return;
    if (this.#wanted === null && same(this.#flying)) return;
    if (this.#wanted === null && this.#flying === null && same(this.trial) && !this.triedWritten)
      return;
    this.#ask({ text, from, to });
  }

  #ask(wanted: Wanted): void {
    this.#turn += 1;
    this.#wanted = wanted;
    if (this.#tryTimer !== null) clearTimeout(this.#tryTimer);
    this.#tryTimer = setTimeout(() => {
      this.#tryTimer = null;
      void this.#tryNow();
    }, TRY_PAUSE);
  }

  /** Nothing waits to be tried, and what is being tried will not be shown. */
  #unwant(): void {
    this.#turn += 1;
    this.#wanted = null;
    if (this.#tryTimer !== null) clearTimeout(this.#tryTimer);
    this.#tryTimer = null;
  }

  /**
   * Nothing is pointed at any more: the pages are the paper's own again, as they were, with
   * nothing set again. A change that has been written stays until the paper is set from it.
   */
  untry(): void {
    if (this.#closed) return;
    this.#unwant();
    if (this.trial !== null && !this.triedWritten) this.#drop();
  }

  async #tryNow(): Promise<void> {
    // One at a time: the one being tried looks for what is wanted when it has come.
    if (this.#flying !== null || this.#closed) return;
    const wanted = this.#wanted;
    if (wanted === null) return;
    this.#wanted = null;
    this.#flying = wanted;
    const turn = this.#turn;
    const fetched: Record<string, string> = {};
    let trial: Trial | null = null;
    try {
      // A change is tried on the paper as it stands: a text just typed is set first.
      await this.settled();
      if (turn === this.#turn && !this.#closed) {
        trial = await this.#live.tried(wanted.text, wanted.from, wanted.to);
        // The pages the change stands on are drawn before the trial is shown, so that the
        // line round the change never stands on a page of the paper as it was.
        const first = trial.areas
          .map((area) => area.page)
          .filter((page, at, all) => all.indexOf(page) === at)
          .slice(0, DRAWN_FIRST);
        for (const index of first) {
          if (turn !== this.#turn || this.#closed) break;
          await this.#pictured(trial, index, fetched);
        }
      }
    } catch {
      trial = null;
    }
    this.#flying = null;
    if (this.#closed) {
      for (const url of Object.values(fetched)) URL.revokeObjectURL(url);
      return;
    }
    if (trial === null || turn !== this.#turn) {
      // Another was pointed at meanwhile, which is tried now, or none is, and the module
      // need hold this one no longer.
      this.#placeTried();
      if (this.#wanted === null) void this.#live.untry().catch(() => undefined);
      else if (this.#tryTimer === null) void this.#tryNow();
      return;
    }
    // The pictures of the trial before it that are pages of this one too are kept.
    const marks = trial.pages.map((page) => page.mark);
    this.#triedPictures = {
      ...Object.fromEntries(
        Object.entries(this.#triedPictures).filter(([mark]) => marks.includes(mark)),
      ),
      ...fetched,
    };
    this.#triedAsked = [];
    this.triedWritten = false;
    this.trial = trial;
    this.#placeTried();
  }

  /**
   * The picture of a page of a trial, asked of the module where neither the paper nor the
   * trial holds one of its mark: put in `into` by its mark where it came.
   */
  async #pictured(trial: Trial, index: number, into: Record<string, string>): Promise<void> {
    const page = trial.pages[index];
    if (page === undefined) return;
    const held = this.pictures[page.mark] ?? this.#triedPictures[page.mark] ?? into[page.mark];
    if (held !== undefined) return;
    const svg = await this.#live.triedDrawn(trial, index).catch(() => null);
    if (svg === null || this.#closed) return;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    this.#triedMade.push(url);
    into[page.mark] = url;
  }

  /** A page of the trial is near the reader's view: its picture is asked for, once for its mark. */
  #wantTried(trial: Trial, index: number): void {
    const page = trial.pages[index];
    if (page === undefined) return;
    const held = this.pictures[page.mark] ?? this.#triedPictures[page.mark];
    if (held !== undefined || this.#triedAsked.includes(page.mark)) return;
    this.#triedAsked.push(page.mark);
    const into: Record<string, string> = {};
    void this.#pictured(trial, index, into).then(() => {
      if (this.#closed) return;
      const url = into[page.mark];
      // Only for the trial still shown: the picture of one that is gone is let go.
      if (this.trial === trial) {
        this.#triedAsked = this.#triedAsked.filter((mark) => mark !== page.mark);
        if (url !== undefined) this.#triedPictures = { ...this.#triedPictures, [page.mark]: url };
      }
      this.#placeTried();
    });
  }

  /**
   * What is drawn at each place of the trial: the page's own picture where it has come, and
   * otherwise the picture of the trial before it that was drawn there, or the paper's. An
   * address made for a trial that is drawn nowhere and held for no page is let go.
   */
  #placeTried(): void {
    const trial = this.trial;
    const before = this.triedShown;
    this.triedShown =
      trial === null || !trial.ok
        ? []
        : trial.pages.map((page, index) => {
            const own = this.pictures[page.mark] ?? this.#triedPictures[page.mark];
            if (own !== undefined) return { picture: own, own: true };
            // A picture of the paper's is read from the paper each time: it may be let go.
            const was = before[index]?.picture;
            const kept = was !== undefined && this.#triedMade.includes(was) ? was : undefined;
            return { picture: kept ?? this.shown[index], own: false };
          });
    const live = [
      ...this.triedShown.map((one) => one.picture),
      ...Object.values(this.#triedPictures),
    ];
    for (const url of this.#triedMade) {
      if (!live.includes(url)) URL.revokeObjectURL(url);
    }
    this.#triedMade = this.#triedMade.filter((url) => live.includes(url));
  }

  /** The trial is gone from the pages, and the module holds it no longer. */
  #drop(): void {
    this.trial = null;
    this.triedWritten = false;
    this.#triedPictures = {};
    this.#triedAsked = [];
    this.#placeTried();
    void this.#live.untry().catch(() => undefined);
  }

  /**
   * Files of the project were written (a run exported them): where any is a file of this
   * paper, the paper is set again at once, with the file as it now is.
   */
  wrote(paths: readonly string[]): void {
    if (!this.#closed && this.#live.written(paths)) this.again();
  }

  /** The files of the project the paper reads: those it was given, and those it lacks. */
  get files(): string[] {
    return this.#live.files;
  }

  /**
   * Where in the sources a point of a page came from: `x` and `y` in points from the page's
   * top left. `null` where it leads nowhere, or the page is no longer that one.
   */
  async place(index: number, x: number, y: number): Promise<Place | null> {
    // A change that was written is drawn as it was tried until the paper is set from it: a
    // point of its page is asked of the paper once it is.
    if (this.triedWritten) await this.settled();
    const outcome = this.outcome;
    if (this.#closed || outcome === null) return null;
    return this.#live.place(outcome.pages, index, x, y).catch(() => null);
  }

  /**
   * Where the cells of a table stand on the pages of a text (release 0.4.1, step 17b): the
   * paper's own, or one that is tried, with the table given a fill and `at` where the table
   * begins. Nothing of the paper or of a trial is touched. None where Typst finds no table
   * there, or the paper is left.
   */
  async cells(text: string, at: number): Promise<CellArea[]> {
    if (this.#closed) return [];
    return this.#live.cells(text, at).catch(() => []);
  }

  /**
   * Where a line of a source is set on the pages, once the paper has been set from its text
   * as it stands (**Show in page**): the line and the column counted from 1. Empty where none
   * of it is set, or the paper is left.
   */
  async spots(path: string, line: number, column: number): Promise<Spot[]> {
    await this.settled();
    const outcome = this.outcome;
    if (this.#closed || outcome === null) return [];
    return this.#live.spots(outcome.pages, path, line, column).catch(() => []);
  }

  /**
   * The PDF of the paper as it stands, once it has been set from its present text: Typst's
   * own file, with no time in it. `null` where Typst refuses the text, or the paper is left.
   */
  async pdf(): Promise<Uint8Array | null> {
    await this.settled();
    const outcome = this.outcome;
    if (this.#closed || outcome === null || !outcome.ok || this.failed !== null) return null;
    return this.#live.pdf(outcome.pages);
  }

  /** Resolves once the paper has been set from its text as it stands, or is left. */
  settled(): Promise<void> {
    if (!this.busy || this.#closed) return Promise.resolve();
    return new Promise((resolve) => this.#waiting.push(resolve));
  }

  #tell(): void {
    const waiting = this.#waiting;
    this.#waiting = [];
    for (const resolve of waiting) resolve();
  }

  /** The paper is left: its pictures are let go, and nothing more is set. */
  close(): void {
    this.#closed = true;
    this.#tell();
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#tryTimer !== null) clearTimeout(this.#tryTimer);
    this.#tryTimer = null;
    this.#wanted = null;
    for (const url of [...this.#made, ...this.#triedMade]) URL.revokeObjectURL(url);
    this.#made = [];
    this.#triedMade = [];
    this.#triedPictures = {};
    this.pictures = {};
    this.shown = [];
    this.trial = null;
    this.triedWritten = false;
    this.triedShown = [];
  }
}
