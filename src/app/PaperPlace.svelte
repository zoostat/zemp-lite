<script lang="ts">
  // The Paper place (release 0.3, step 12; the Zemp Specification, sections 5 and 8; open
  // decisions #172 and #203): a paper is a Typst file of the project, written here with its
  // page beside it. The place stands on the frame every place stands on: **Outline** at its
  // left, the source in the middle in the app's editor, and the page at the right, which the
  // place draws beside the source as the Script place draws its notes. A paper is saved as
  // it is typed, as a script is. With no paper open the place says what Paper is, lists the
  // papers of the project and offers a new one.
  //
  // The place has two bars and no row of its own (release 0.4.1, step 14; open decision #403,
  // points 5 to 7). Over the source: **Paper ▾** (the paper's files, a new paper, Export PDF,
  // Close), **View ▾** (the text's size, Wrap, Spelling, the Outline pane and the page),
  // **Outline**, **Insert ▾**, **Find** and **Show in page**. Over the page: the count of
  // pages, **Fit width** and the zoom. There is no **Run**, since the page is set as one
  // types; ⌘↵ and ⌘⇧↵ still run the scripts. The paper's length, the scripts its tables come
  // from and Typst's version and timing stand in the line at the window's foot. What Typst
  // says of the paper, its settings or its references raises a bar at the foot of the text.
  //
  // Typst, which sets the page, is a module of its own: it is fetched the first time a paper
  // is opened, and the page's pane says its size and how far the fetching has gone.
  //
  // The page is live (step 13): the source is set a short pause after the last key and drawn
  // page by page, each page a picture of Typst's own SVG, asked for when it is near the
  // reader's view. It is drawn to the width of its pane, or at a size the reader chooses; a
  // page is always in the light print theme, whichever theme the window is in. Where Typst
  // refuses the text its words stand at their line in the editor and above the pages, and the
  // pages of the text as it last set stay, marked as not of the present text.
  import { tick, untrack } from "svelte";
  import Editor from "../editor/Editor.svelte";
  import type { Makes, TriedText } from "../editor/paper";
  import {
    equationLabels,
    equationsOf,
    nextLabel,
    numberOf,
    numberedOf,
    numberingLine,
  } from "../paper/math/equations";
  import { palette } from "../paper/math/palette.svelte";
  import type { Wrote } from "../paper/math/pieces";
  import {
    equationHere,
    equationOf,
    notationAt,
    numberedHere,
    numberedWords,
    refersWords,
    unableOf,
    unlabelledWords,
    unnumberedHere,
    type Change,
  } from "../paper/math/write";
  import {
    figureOf,
    footnote,
    heading,
    lengthWords,
    reference,
    tableOf,
    wordsOf,
    type Piece,
  } from "../paper/bar";
  import { entriesOf, labelsOf, named } from "../paper/references";
  import {
    acrossPagesAt,
    acrossPagesChange,
    landscapeAt,
    landscapeChange,
    offers,
    tableChange,
    typedAt,
    type Made,
    type Pick,
  } from "../paper/tables/changes";
  import {
    areaAt,
    areasOf,
    cellOf,
    edgesOf,
    filledText,
    fromBytes,
    shapeOf,
  } from "../paper/tables/page";
  import { COLUMNS_MOST, ROWS_MOST, sizeName, sizeWords, typedTable } from "../paper/tables/typed";
  import type { CellArea } from "../paper/live";
  import { ableWords, check, spellingWords, unableWords, type Checked } from "../paper/spelling";
  import { fetchList } from "../paper/words/lists";
  import { bars } from "../theme/bars.svelte";
  import { editing, chooseEditing } from "../theme/editing.svelte";
  import type { Command } from "./commands";
  import { problemOf, turnAfter } from "../paper/problem";
  import { CODE_SIZES } from "../theme/codesize";
  import { codeLarger, codeSize, codeSmaller } from "../theme/codesize.svelte";
  import BarMenu, { type Entry } from "./BarMenu.svelte";
  import EquationBar from "./EquationBar.svelte";
  import TableBar from "./TableBar.svelte";
  import InsertMenu, { type Item } from "./InsertMenu.svelte";
  import SymbolPalette from "./SymbolPalette.svelte";
  import TypstLatexWindow from "./TypstLatexWindow.svelte";
  import { comesFrom, lackingWords } from "../paper/exports";
  import { share } from "../paper/fetching";
  import { isBib, languageOf } from "../paper/template";
  import { coloursOf } from "../project/file-kinds";
  import { staleWords } from "../paper/written";
  import { PAPER_TRAVELS } from "../paper/lazy";
  import {
    PAPERS,
    fetchingWords,
    mendOf,
    particularsOf,
    figureName,
    fileNamed,
    offeredName,
    outlineOf,
    pagesWords,
    rowAt,
    standingWords,
    toldOf,
    triedWords,
    typstWords,
    type OutlineRow,
  } from "../paper/place";
  import { lookForNewer, offline } from "./offline.svelte";
  import { paneOf } from "./panes";
  import Place from "./Place.svelte";
  import ShownFile from "./ShownFile.svelte";
  import Splitter from "./Splitter.svelte";
  import { PAGE_SHARE, PAGE_SIZE, pageSizeStep } from "./views";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    lasting = true,
  }: {
    workspace: Workspace;
    /**
     * Whether the browser keeps projects after the page is loaded again: where it does not (a
     * private window), a reader told to load the page again is told to export first.
     */
    lasting?: boolean;
  } = $props();

  const shown = $derived(workspace.paperShown);
  const path = $derived(shown.kind === "none" ? null : shown.path);
  const buffer = $derived(path === null ? undefined : workspace.buffers[path]);
  // The paper's settings file, where it has one (release 0.4, step 20), and the file the
  // source pane shows: the paper's writing, or its settings, the page beside either.
  const settings = $derived(workspace.paperSettings);
  // Its file of references, where its settings name one that Typst read (step 21).
  const references = $derived(workspace.paperReferences);
  const source = $derived(workspace.paperSource);
  const shownBuffer = $derived(source === null ? undefined : workspace.buffers[source]);
  const pageOpen = $derived(workspace.views.panes.paper.page);
  const fetching = $derived(workspace.paperFetching);
  /**
   * Load the page again, where the browser keeps a newer release than this window's and the
   * host no longer has this window's Typst (release 0.4, step 24a): the project's last writing
   * is finished first, as when the foot's **Newer version ready** is pressed.
   */
  async function loadAgain(): Promise<void> {
    try {
      await workspace.settle();
    } finally {
      window.location.reload();
    }
  }
  const pageShare = $derived(workspace.views.paper.share);

  // A paper the place has open is read when the place is first shown with it.
  $effect(() => {
    if (!workspace.ready || path === null) return;
    if (buffer === undefined) void workspace.readPaper();
  });
  // And Typst is fetched the first time a paper is open. Where the fetching failed it is not
  // begun again of itself (the pane offers **Try again**), but the next paper opened asks
  // afresh. So this looks at which paper is open and at nothing else: beside the reading
  // above it ran again each time the paper's text changed hands, and where the fetching had
  // failed by then, on a slow machine, Typst was asked for a second time (release 0.4, step 28).
  $effect(() => {
    if (!workspace.ready || path === null) return;
    untrack(() => workspace.fetchPaper());
  });
  // The settings file is read with the paper, to be shown and to be set from as it is typed.
  $effect(() => {
    if (!workspace.ready || settings === null) return;
    if (workspace.buffers[settings] === undefined) untrack(() => void workspace.readPaper());
  });
  // And its file of references, once Typst has read one for it.
  $effect(() => {
    if (!workspace.ready || references === null) return;
    if (workspace.buffers[references] === undefined) untrack(() => void workspace.readPaper());
  });

  // The live page: Typst is here and the paper's text is read; no paper, no live page. A
  // settings file made beside the paper, or taken away, has the page made anew.
  $effect(() => {
    void settings;
    if (shown.kind === "paper" && fetching.state === "ready") {
      const open = shown.path;
      untrack(() => workspace.showLive(open));
    } else if (shown.kind === "none") {
      untrack(() => workspace.closeLive());
    }
  });
  const live = $derived(workspace.paperLive?.main === path ? workspace.paperLive : null);
  const outcome = $derived(live?.outcome ?? null);
  const pages = $derived(outcome?.pages ?? []);
  // A change tried on the page (release 0.4.1, step 16a; open decision #437, point 8): while
  // a choice of Insert is pointed at, the pages are drawn as they would be with it written,
  // the change outlined in the accent and brought into view. Moving away puts them back.
  // The paper's own pages, its text and its undo are not touched (`live.svelte.ts`).
  const trial = $derived(live?.trial ?? null);
  /** The trial drawn in place of the paper's pages: one Typst set. */
  const tried = $derived(trial !== null && trial.ok ? trial : null);
  /** The pages drawn: the trial's while one stands, and the paper's own otherwise. */
  const sheets = $derived(tried?.pages ?? pages);
  // Once the choice is clicked the pages stay as they were tried until the paper is set from
  // the text written, and it is a trial no more: no words, and no line round the change.
  const trying = $derived(trial !== null && live?.triedWritten !== true);
  // (A file the change needs is named with the script that writes it: every table and
  // figure the scripts export, whether or not the paper uses it yet.)
  const triedNote = $derived(
    trial === null || !trying
      ? ""
      : triedWords(
          trial,
          workspace.paperOffers.map((offer) => ({ script: offer.script, files: [offer.path] })),
        ),
  );
  // What Typst said, placed: at its line of the file the source pane shows, or named by the
  // file it is of.
  const told = $derived(
    outcome === null || source === null
      ? []
      : toldOf(outcome.said, source, [path, settings, references]),
  );
  const atLines = $derived(
    told.flatMap((one) =>
      one.line === null
        ? []
        : [
            {
              line: one.line,
              severity: one.severity,
              text: one.text,
              ...(one.mend === undefined ? {} : { mend: one.mend }),
            },
          ],
    ),
  );
  // A file of references the settings name that the project does not hold, and no script
  // writes: the pane offers to make it.
  const noReferences = $derived(
    outcome === null
      ? []
      : outcome.absent.filter(
          (file) =>
            isBib(file) && !workspace.paperWriters.some((writer) => writer.files.includes(file)),
        ),
  );
  let unmade = $state("");
  const standing = $derived(
    outcome === null ? "" : standingWords(outcome.ok, outcome.pages.length, told),
  );

  // The files the paper lacks that a script of the project writes: each named with its script
  // (step 15a). The scripts are read again each time the paper is set, and when the place is shown.
  $effect(() => {
    const page = live;
    if (page === null || page.outcome === null) return;
    untrack(() => void workspace.findWriters());
  });
  const lacking = $derived(
    outcome === null ? [] : lackingWords(outcome.absent, workspace.paperWriters),
  );
  // The tables and figures whose script has changed since it wrote them (step 15b).
  const stale = $derived(outcome === null ? [] : staleWords(workspace.paperStale));

  // The size the pages are drawn at: a printed point is 96/72 of a pixel of the screen at 100
  // per cent; to fit, the widest page takes the width of the pane.
  const POINT = 96 / 72;
  let scroller = $state<HTMLElement | null>(null);
  let room = $state(0);
  $effect(() => {
    const within = scroller;
    if (within === null) return;
    const measure = () => {
      const style = getComputedStyle(within);
      room = within.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(within);
    measure();
    return () => watch.disconnect();
  });
  const size = $derived(workspace.views.paper.size);
  const widest = $derived(Math.max(0, ...sheets.map((page) => page.width)));
  /** Pixels of the screen to a point of the page. */
  const scale = $derived(
    size === "fit" ? (room > 0 && widest > 0 ? room / widest : POINT) : (POINT * size) / 100,
  );
  const percent = $derived(Math.round((scale / POINT) * 100));

  // The pages near the reader's view, whose pictures are asked for: now, and each time the
  // paper is set again.
  let near = $state<number[]>([]);
  function watched(node: HTMLElement, index: number) {
    let at = index;
    const watch = new IntersectionObserver(
      (entries) => {
        const inView = entries.some((entry) => entry.isIntersecting);
        near = inView ? [...new Set([...near, at])] : near.filter((one) => one !== at);
      },
      { root: scroller, rootMargin: "900px 0px" },
    );
    watch.observe(node);
    return {
      update(next: number) {
        at = next;
      },
      destroy() {
        watch.disconnect();
        near = near.filter((one) => one !== at);
      },
    };
  }
  $effect(() => {
    const page = live;
    if (page === null || page.outcome === null) return;
    // The pages of a trial are asked for as it comes, and the paper's own as it goes.
    void page.trial;
    for (const index of near) page.want(index);
  });

  // Where the view of the pages stood before a change tried was brought into view: it goes
  // back there once the pointer leaves the menu. And whether the press being made began on
  // the pages while a change was tried on them.
  let viewBefore: { top: number; left: number } | null = null;
  let pressedOnTrial = false;
  /** The paper as it would be with a change made, while what makes it is pointed at. */
  function tryWith(tried: () => TriedText | null | undefined): void {
    if (live === null) return;
    // Only where the pages are in view, and are of the text as it stands. Where they are
    // not, nothing is tried, and nothing that was tried before stays.
    const text = pageOpen && writing && outcome?.ok === true ? (tried() ?? null) : null;
    if (text === null) live.untry();
    else live.try(text.text, text.from, text.to);
  }
  /** With a piece of Insert's written. */
  function tryPiece(piece: Piece): void {
    tryWith(() => editor?.tried(piece));
  }
  /** With a change worked out from the text and the cursor: an equation, its number, a matrix. */
  function tryChange(makes: Makes): void {
    tryWith(() => editor?.triedOf(makes));
  }
  // The place left, or another paper opened, with a change still tried (the keys can do it
  // with the menu open): the trial goes with the menu that made it.
  $effect(() => {
    const page = live;
    return () => page?.untry();
  });
  /**
   * No choice that is tried is pointed at any more: the pages are the paper's own again.
   * `left`, where the pointer has left the menu or the menu is closed: the view goes back
   * where it was.
   */
  function untry(left: boolean): void {
    if (live === null) return;
    live.untry();
    const before = viewBefore;
    if (!left || before === null) return;
    viewBefore = null;
    // Once the paper's own pages are drawn again.
    void tick().then(() => scroller?.scrollTo(before));
  }
  // The change is brought into view where it is not in it, as each trial comes.
  $effect(() => {
    const first = tried?.areas[0];
    const within = scroller;
    if (first === undefined || within === null) return;
    untrack(() => {
      const sheet = within.querySelectorAll<HTMLElement>('[data-testid="paper-page"]')[first.page];
      if (sheet === undefined) return;
      const box = within.getBoundingClientRect();
      const at = sheet.getBoundingClientRect();
      const top = at.top - box.top + within.scrollTop + first.y * scale;
      const left = at.left - box.left + within.scrollLeft + first.x * scale;
      const down =
        top >= within.scrollTop + 8 &&
        top + first.height * scale <= within.scrollTop + within.clientHeight - 8;
      const across =
        left >= within.scrollLeft &&
        left + first.width * scale <= within.scrollLeft + within.clientWidth;
      if (down && across) return;
      viewBefore ??= { top: within.scrollTop, left: within.scrollLeft };
      within.scrollTo({
        top: down ? within.scrollTop : Math.max(0, top - within.clientHeight / 3),
        left: across ? within.scrollLeft : Math.max(0, left - 24),
      });
    });
  });

  // A press on a page finds its place in the source (step 14): where on the page, in points.
  function pressed(event: MouseEvent, index: number): void {
    // The press that closes Insert's menu falls on a page as it was tried, which is gone by
    // the time the press is heard: it leads nowhere.
    if (pressedOnTrial) return;
    const sheet = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = (event.clientX - sheet.left) / scale;
    const y = (event.clientY - sheet.top) / scale;
    // A cell of the table the cursor is in takes the press itself (step 17b).
    if (pressedCell(index, x, y, event.shiftKey)) return;
    void workspace.goFromPage(index, x, y);
  }

  // The Outline: the headings of the paper as it last set, with its tables and figures among
  // them (release 0.3.1, step 10; open decision #245), each going to its place in the source
  // and on the page; the one the cursor is under is marked.
  const rows = $derived(
    outcome === null || path === null
      ? []
      : outlineOf(outcome.headings, path, buffer?.text ?? outcome.text, outcome.figures),
  );
  // Where the paper's tables and figures come from: the scripts that write the files it uses.
  const from = $derived(comesFrom(workspace.paperWriters));
  const under = $derived(
    rowAt(
      rows,
      workspace.cursor !== null && workspace.cursor.path === path ? workspace.cursor.line : null,
    ),
  );
  function goTo(row: OutlineRow): void {
    if (path !== null && row.line !== null) void workspace.goTo(path, row.line, true);
    // On the page: the heading a little under the top of the pane, where its page is drawn.
    const sheet = scroller?.querySelectorAll<HTMLElement>('[data-testid="paper-page"]')[row.page];
    if (scroller === null || sheet === undefined) return;
    const top =
      sheet.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop +
      row.y * scale;
    scroller.scrollTo({ top: Math.max(0, top - 24) });
  }

  // The bar over the source (release 0.4, step 22; open decision #303).
  let editor = $state<ReturnType<typeof Editor> | null>(null);
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  const writing = $derived(source !== null && source === path);
  const writingText = $derived(writing ? (shownBuffer?.text ?? "") : "");
  // The length as one types: the words of the paper's writing as it stands, whichever of
  // its files is shown, the tables and figures as Typst last numbered them.
  const length = $derived(
    buffer?.loaded === true ? lengthWords(wordsOf(buffer.text), outcome?.figures ?? []) : "",
  );
  const labels = $derived(labelsOf(writingText));
  const entries = $derived(
    references === null ? [] : entriesOf(workspace.buffers[references]?.text ?? ""),
  );
  function put(piece: Piece): void {
    // What was tried is written: the view stays at the change.
    viewBefore = null;
    editor?.write(piece);
  }

  // Mathematics (release 0.4.1, step 16b; open decision #437). The equation the cursor is in
  // has a bar of its own under this one, which goes when the cursor leaves it. A piece of
  // notation is written from that bar, from the palette of symbols under the text, or from
  // the list that opens as one types in an equation (`editor/notation.ts`); what each writes,
  // and where, is `paper/math/write.ts`'s.
  let chosen = $state({ from: 0, to: 0 });
  const inside = $derived(writing ? equationOf(writingText, chosen.from, chosen.to) : null);
  // The bar comes and goes when the mouse button is let go, not under it: while the button
  // is down in the source, what is chosen there waits.
  let down = false;
  let awaited: { from: number; to: number } | null = null;
  function selected(from: number, to: number): void {
    if (down) awaited = { from, to };
    else chosen = { from, to };
  }
  function pressedDown(): void {
    if (down) return;
    down = true;
    const up = (): void => {
      down = false;
      for (const kind of ["pointerup", "pointercancel", "blur"]) {
        window.removeEventListener(kind, up, true);
      }
      if (awaited !== null) chosen = awaited;
      awaited = null;
    };
    for (const kind of ["pointerup", "pointercancel", "blur"]) {
      window.addEventListener(kind, up, true);
    }
  }
  // The room the bar takes over the text. The editor is told as the bar comes, goes or goes
  // on to a second line, and keeps the text where it stands on the screen (`Editor.pushed`).
  let over = $state<HTMLElement | null>(null);
  let overWas = 0;
  function settle(): void {
    const now = over?.offsetHeight ?? 0;
    if (now === overWas) return;
    editor?.pushed(now, now - overWas);
    overWas = now;
  }
  // The window made wider or narrower takes the bar on to another line, or back.
  $effect(() => {
    const box = over;
    if (box === null) return;
    const watch = new ResizeObserver(settle);
    watch.observe(box);
    return () => {
      watch.disconnect();
      overWas = 0;
    };
  });
  /** The equation the cursor is in, by its place among the paper's; -1 in the text. */
  const insideAt = $derived.by(() => {
    const one = inside;
    return one === null
      ? -1
      : equationsOf(writingText).findIndex((other) => other.from === one.from);
  });
  /** What the equation's bar says of what was last done in an equation, and in which. */
  let barSaid = $state<{ at: number; words: string } | null>(null);
  // It is said while the cursor stays in that equation.
  $effect(() => {
    if (insideAt === -1) untrack(() => (barSaid = null));
  });
  // The bar's height follows from the equation the cursor is in, its number and what the bar
  // says: the text is settled as soon as one of them has changed what is drawn, before the
  // next press of a button or a key is read.
  $effect(() => {
    const from = [inside === null, insideAt, barSaid?.words, typed === null];
    if (from.length > 0) untrack(settle);
  });
  let latexOpen = $state(false);

  /** Make a change worked out from the text and the cursor: what was tried of it is written. */
  function alter(makes: Makes): { change: Change; text: string } | null {
    viewBefore = null;
    return editor?.change(makes) ?? null;
  }
  const notation =
    (one: Wrote): Makes =>
    (text, from, to) =>
      notationAt(text, from, to, one);
  function writeNotation(one: Wrote): void {
    barSaid = null;
    alter(notation(one));
  }
  /** An equation where the cursor is: Insert's **Equation**, and its key. */
  function writeEquation(): void {
    barSaid = null;
    alter(equationHere);
  }
  /**
   * A numbered equation, or the number of the one the cursor is in: its label is written,
   * and, the first time in a paper, the line that has Typst number the equations. The
   * equation's bar says how to refer to it, and that the line was written.
   */
  function number(): void {
    const made = alter(numberedHere);
    if (made === null) return;
    const now = equationOf(made.text, made.change.anchor, made.change.head);
    if (now === null || now.label === null) return;
    barSaid = {
      at: equationsOf(made.text).findIndex((other) => other.from === now.from),
      words: numberedWords(numberOf(made.text, now), now.label, made.change.numbered),
    };
  }
  /**
   * **Numbered** of the equation's bar: pressed on an equation with a label, the label is
   * taken away. It stays where the text refers to it, and the bar says why. Typst numbers
   * every equation set apart while the paper's line has it do so, with a label or without
   * one: the bar says that this one keeps its number.
   */
  function numbered(): void {
    if (inside === null) return;
    const label = inside.label;
    if (label === null) {
      number();
      return;
    }
    const at = insideAt;
    const refused: { words: string | null } = { words: null };
    const made = alter((text, from, to) => {
      const off = unnumberedHere(text, from, to);
      if (off === null) return null;
      if ("change" in off) return off.change;
      refused.words = refersWords(off.refers, off.label);
      return null;
    });
    const line = made === null ? null : numberingLine(made.text);
    barSaid =
      refused.words !== null
        ? { at, words: refused.words }
        : line !== null
          ? { at, words: unlabelledWords(label, line) }
          : null;
  }

  // A table typed in the paper (release 0.4.1, step 17b; open decision #437, revamped, point
  // 7). The table the cursor is in has a bar of its own in the equation's place, which goes
  // when the cursor leaves the table: in a formula inside a cell the bar is the equation's.
  // Each change is worked out from the text and the cursor when it is made
  // (`paper/tables/changes.ts`), tried on the page while it is pointed at, and made as one
  // edit. A table written in a way that is not read has no bar, and is never written again.
  const typed = $derived(
    writing && inside === null ? typedAt(writingText, chosen.from, chosen.to) : null,
  );
  /** The number Typst gave the table when it last set the paper: found by its label, or else by its line. */
  const tableNumber = $derived.by(() => {
    const now = typed;
    if (now === null) return null;
    const tables = (outcome?.figures ?? []).filter((one) => one.kind === "table");
    const named = now.label === null ? undefined : tables.find((one) => one.label === now.label);
    if (named !== undefined) return named.number;
    const line = now.text.slice(0, now.figure.from).split("\n").length;
    return tables.find((one) => one.file === path && one.line === line)?.number ?? null;
  });
  /** A change of the table the cursor is in; `seen` is told what it makes of the table. */
  const tableMakes =
    (pick: Pick, seen?: (made: Made) => void): Makes =>
    (text, from, to) => {
      const now = typedAt(text, from, to);
      if (now === null) return null;
      const offer = pick(offers(now.table, now.cell, now.other));
      if (offer.make === null) return null;
      const made = offer.make();
      const change = tableChange(now, made, from, to);
      if (change !== null) seen?.(made);
      return change;
    };
  const acrossMakes: Makes = (text, from, to) => {
    const now = typedAt(text, from, to);
    return now === null ? null : acrossPagesChange(now, from, to);
  };
  const turnMakes: Makes = (text, from, to) => {
    const now = typedAt(text, from, to);
    return now === null ? null : landscapeChange(now, from, to);
  };
  /** The cells a change of the table that is tried would make, with the text it is tried in. */
  let touchedTried = $state.raw<{ text: string; cells: { row: number; column: number }[] } | null>(
    null,
  );
  function tryTable(pick: Pick): void {
    let touched: { row: number; column: number }[] = [];
    tryWith(() => {
      const text = editor?.triedOf(tableMakes(pick, (made) => (touched = made.touched))) ?? null;
      touchedTried = text === null ? null : { text: text.text, cells: touched };
      return text;
    });
  }

  // The cells of the cursor's table on the pages (`paper/tables/page.ts`): Typst is asked
  // where they stand once the pages are of the text as it is, and their edges are drawn,
  // dashed, while the cursor stays in the table. A press on a cell then goes to its text.
  let cellsShown = $state.raw<{
    text: string;
    at: number;
    ordinal: number;
    shape: string;
    cells: CellArea[];
  } | null>(null);
  /** What Typst was last asked the cells of: an answer to an earlier asking is let go. */
  let cellsAsked: { text: string; at: number } | null = null;
  $effect(() => {
    const now = typed;
    const page = live;
    const set = outcome;
    const open = pageOpen;
    untrack(() => {
      // Out of the table, or in another: its cells are no longer drawn.
      if (now === null || (cellsShown !== null && cellsShown.ordinal !== now.ordinal)) {
        cellsShown = null;
        cellsAsked = null;
      }
      if (now === null || page === null || !open) return;
      // Only of the text the pages are set from: until then, what is drawn stays.
      if (set?.ok !== true || set.text !== now.text) return;
      const at = now.table.from;
      if (cellsShown !== null && cellsShown.text === now.text && cellsShown.at === at) return;
      if (cellsAsked !== null && cellsAsked.text === now.text && cellsAsked.at === at) return;
      const asked = { text: now.text, at };
      cellsAsked = asked;
      const probe = filledText(now.text, now.table);
      void page.cells(probe.text, probe.at).then((cells) => {
        if (cellsAsked !== asked) return;
        cellsShown = { ...asked, ordinal: now.ordinal, shape: shapeOf(now.table), cells };
      });
    });
  });
  /** The cells of the table of a change that is tried, on the trial's pages. */
  let triedCells = $state.raw<{ text: string; cells: CellArea[] } | null>(null);
  $effect(() => {
    const one = tried;
    const page = live;
    if (one === null || page === null) {
      untrack(() => (triedCells = null));
      return;
    }
    if (untrack(() => triedCells)?.text === one.text) return;
    untrack(() => (triedCells = null));
    // The table the change stands in, or is: a trial of anything else has no cells to draw.
    const now = typedAt(one.text, one.from + 1);
    if (now === null) return;
    const probe = filledText(one.text, now.table);
    let late = false;
    void page.cells(probe.text, probe.at).then((cells) => {
      if (!late) triedCells = { text: one.text, cells };
    });
    return () => {
      late = true;
    };
  });
  // A change that was tried and is written: the cells found for the trial are those of the
  // paper as it now is, and are drawn on without a gap once the paper is set from it.
  $effect(() => {
    const one = tried;
    const found = triedCells;
    const now = typed;
    if (one === null || found === null || now === null || live?.triedWritten !== true) return;
    if (found.text !== one.text || now.text !== one.text) return;
    untrack(() => {
      cellsAsked = null;
      cellsShown = {
        text: now.text,
        at: now.table.from,
        ordinal: now.ordinal,
        shape: shapeOf(now.table),
        cells: found.cells,
      };
    });
  });
  /**
   * The cells drawn on the pages, and those among them that are marked. On the pages of a
   * change that is tried: its table's cells, and the ones the change would make. On the
   * paper's own: the cells of the cursor's table, and those chosen where several are. Cells
   * found for an earlier text are still drawn while the table keeps its shape (a letter typed
   * in a cell), and not once it has another.
   */
  const cellsDrawn = $derived.by((): { cells: CellArea[]; marked: CellArea[] } | null => {
    if (tried !== null) {
      if (triedCells === null || triedCells.text !== tried.text) return null;
      const touched = trying && touchedTried?.text === tried.text ? touchedTried.cells : [];
      return { cells: triedCells.cells, marked: areasOf(triedCells.cells, touched) };
    }
    const now = typed;
    const have = cellsShown;
    if (now === null || have === null || outcome?.ok !== true) return null;
    if (have.ordinal !== now.ordinal) return null;
    if (have.text !== outcome.text && have.shape !== shapeOf(now.table)) return null;
    const several = have.text === now.text && now.selected.length > 1 ? now.selected : [];
    return { cells: have.cells, marked: areasOf(have.cells, several) };
  });
  const cellEdges = $derived(
    cellsDrawn === null ? [] : sheets.map((_page, index) => edgesOf(cellsDrawn.cells, index)),
  );
  /**
   * A press on the page falls on a cell of the table the cursor is in: the cursor goes into
   * that cell, at the letter pressed or else at the end of the cell's text, and with Shift
   * what is chosen reaches from the cursor's cell to it. Whether the press was on such a
   * cell: only where the cells drawn are those of the text as it stands.
   */
  function pressedCell(index: number, x: number, y: number, shift: boolean): boolean {
    const now = typed;
    const have = cellsShown;
    const page = live;
    if (now === null || have === null || page === null || tried !== null) return false;
    if (outcome?.ok !== true || have.text !== now.text || outcome.text !== now.text) return false;
    const area = areaAt(have.cells, index, x, y);
    const cell = area === null ? null : cellOf(now.table, area.column, area.row);
    if (cell === null || cell.to < 0) return false;
    if (shift && now.cell !== null) {
      editor?.select(cell.to, true);
      return true;
    }
    const text = now.text;
    void page.place(index, x, y).then((place) => {
      if (writingText !== text) return;
      const exact = place !== null && place.file === page.main ? fromBytes(text, place.offset) : -1;
      editor?.select(exact >= cell.from && exact <= cell.to ? exact : cell.to);
    });
    return true;
  }

  const insertItems = $derived.by((): Item[] => {
    if (path === null) return [];
    const paper = path;
    const inEquation = inside !== null;
    const IN_EQUATION = "The cursor is in an equation";
    const offered = (kind: "table" | "figure") =>
      workspace.paperOffers
        .filter((offer) => offer.kind === kind)
        .map((offer) => {
          const piece = () =>
            kind === "table"
              ? tableOf(paper, offer.path, labels)
              : figureOf(paper, offer.path, labels);
          return {
            name: offer.path,
            hint: `written by ${offer.script}, line ${offer.line}`,
            run: () => put(piece()),
            tryIt: () => tryPiece(piece()),
          };
        });
    const tables = offered("table");
    const figures = offered("figure");
    const fileName = references?.slice(references.lastIndexOf("/") + 1) ?? "";
    // A label of an equation is referred to where Typst numbers the equations, and is then
    // named with its number. A label of a table or a figure is named as Typst numbered it
    // when it last set the paper ("Table 2"), a table typed here and one from a script
    // counted together in the order they stand; one Typst has not yet set is listed alone.
    const ofEquations = equationLabels(writingText);
    const numberedNow = numberedOf(writingText);
    const setNow = outcome?.figures ?? [];
    const crossed = labels.flatMap((label) => {
      const run = () => put(reference(label));
      if (!ofEquations.includes(label)) {
        const one = setNow.find((other) => other.label === label);
        return [
          one === undefined ? { name: label, run } : { name: label, hint: figureName(one), run },
        ];
      }
      const one = numberedNow.find((other) => other.label === label);
      return one === undefined ? [] : [{ name: label, hint: `Equation ${one.number}`, run }];
    });
    const numbers = inside !== null && inside.apart;
    return [
      {
        name: "Heading",
        hint: "= Heading",
        run: () => put(heading()),
        tryIt: () => tryPiece(heading()),
        unable: inEquation ? IN_EQUATION : null,
      },
      {
        // A table typed here, its size pointed at on the grid, or one a script exports.
        name: "Table",
        hint: "",
        sizes: {
          rows: ROWS_MOST,
          columns: COLUMNS_MOST,
          before: "Headings, then",
          idle: "point at a size",
          said: sizeWords,
          named: sizeName,
          run: (rows, columns) => put(typedTable(rows, columns, labels)),
          tryIt: (rows, columns) => tryPiece(typedTable(rows, columns, labels)),
        },
        head: "From a script",
        choices: tables,
        empty: {
          name: "No script exports a table yet",
          why: "A table is listed here once a script of the project exports one to a .typ file",
        },
        unable: inEquation ? IN_EQUATION : null,
      },
      {
        name: "Figure",
        hint: "",
        head: "From a script",
        choices: figures,
        unable: inEquation
          ? IN_EQUATION
          : figures.length > 0
            ? null
            : "No script of the project exports a figure (a picture)",
      },
      {
        name: "Equation",
        hint: mac ? "⌃=" : "Alt =",
        keys: mac ? "Control+=" : "Alt+=",
        run: writeEquation,
        tryIt: () => tryChange(equationHere),
        unable: inEquation ? "The cursor is in an equation already" : null,
        rule: true,
      },
      {
        name: numbers ? "Number this equation" : "Numbered equation",
        hint: `<${nextLabel(writingText)}>`,
        run: number,
        tryIt: () => tryChange(numberedHere),
        unable: unableOf(inside),
        ...(numbers ? { command: "Paper: number this equation" } : {}),
      },
      {
        name: "Symbol",
        hint: "",
        run: () => {
          palette.open = true;
          editor?.focus();
        },
        command: "Paper: open the symbols",
      },
      {
        name: "Footnote",
        hint: "#footnote[]",
        run: () => put(footnote()),
        tryIt: () => tryPiece(footnote()),
        rule: true,
      },
      {
        name: "Citation",
        hint: references === null ? "" : `from ${fileName}`,
        choices: entries.map((entry) => ({
          name: entry.key,
          hint: named(entry),
          run: () => put(reference(entry.key)),
        })),
        unable: inEquation
          ? "A citation is written in the text, not in an equation"
          : references === null
            ? "The paper's settings name no file of references"
            : entries.length === 0
              ? `${fileName} has no entry yet`
              : null,
      },
      {
        name: "Cross-reference",
        hint: "to a table, a figure or an equation",
        choices: crossed,
        unable: inEquation
          ? "A reference is written in the text, not in an equation"
          : crossed.length > 0
            ? null
            : labels.length > 0
              ? "Typst numbers no equation of this paper yet. Numbered equation writes the line that numbers them"
              : "The paper has no label yet, as <tbl-main>",
      },
      {
        name: "Typst and LaTeX",
        hint: "",
        run: () => (latexOpen = true),
        command: "Paper: Typst and LaTeX",
        rule: true,
      },
    ];
  });

  // Spelling (release 0.4, step 23; open decision #303, point 5): the misspelt words of the
  // paper's text, underlined in its source a short pause after the last key. The reading and
  // the judging are the Paper module's; the word list of the paper's language is fetched the
  // first time it is wanted. What comes back for a text since typed over is let go.
  const SPELL_PAUSE = 400;
  let spelt = $state<Checked | null>(null);
  let unfetched = $state(false);
  // The language the settings file names, as its line would have it: the paper's, where its
  // writing names none (release 0.4.1, step 11). It is kept as a line of text so that Spelling
  // is asked again when the language changes, and not at each letter typed in the settings.
  const settingsLanguage = $derived.by(() => {
    const named = languageOf(
      settings === null ? null : (workspace.buffers[settings]?.text ?? null),
    );
    if (named === null) return null;
    return `lang: ${named.lang}${named.region === null ? "" : `-${named.region}`}`;
  });
  let spellAsked = 0;
  $effect(() => {
    const text = writingText;
    const within = editor;
    const papers = workspace.papers;
    const named = languageOf(settingsLanguage);
    const on = editing.spelling && writing && fetching.state === "ready";
    spellAsked += 1;
    if (!on || papers === null || within === null) {
      untrack(() => {
        spelt = null;
        unfetched = false;
      });
      within?.misspelt("", []);
      return;
    }
    const mine = spellAsked;
    const before = untrack(() => spelt);
    const timer = setTimeout(
      () => {
        void papers
          .module()
          .then((module) => check(module, fetchList, text, before?.list ?? "en-GB", named))
          .then(
            (found) => {
              if (mine !== spellAsked) return;
              spelt = found;
              unfetched = false;
              within.misspelt(text, found.marks);
            },
            () => {
              // The list may be one the host no longer has: it is looked whether a newer
              // release has arrived, which the control and the foot then say (step 24a).
              void lookForNewer();
              if (mine !== spellAsked) return;
              unfetched = true;
              within.misspelt("", []);
            },
          );
      },
      before === null ? 0 : SPELL_PAUSE,
    );
    return () => clearTimeout(timer);
  });
  // Where Spelling is on and can underline nothing, the foot of the window says why, once;
  // and when that has passed, the line, if it still stands there, gives way to one that holds.
  const unable = $derived(editing.spelling ? unableWords(spelt, unfetched, offline.newer) : null);
  let saidUnable: string | null = null;
  $effect(() => {
    const line = unable;
    const on = editing.spelling;
    const found = spelt;
    untrack(() => {
      if (line !== null) {
        workspace.status = line;
        saidUnable = line;
      } else if (saidUnable !== null && (!on || found !== null)) {
        if (workspace.status === saidUnable) workspace.status = ableWords(on, found);
        saidUnable = null;
      }
    });
  });

  // The bar of problems at the foot of the text (open decision #403, point 7): one thing
  // Typst said at a time, what it refuses before what it warns of, with the way to its line.
  let turn = $state(0);
  const shownProblem = $derived(
    outcome === null || source === null
      ? null
      : problemOf(told, turn, source, outcome.pages.length, outcome.ok),
  );
  function nextOne(): void {
    turn = turnAfter(turn < told.length ? turn : 0, told.length);
  }

  // The line at the window's foot (point 5): the paper's length as one types, the scripts its
  // tables and figures come from, and Typst's version and timing. Given while a paper is
  // shown, and taken away when the place is left.
  const footTypst = $derived(typstWords(fetching, outcome?.ms ?? null, live?.busy ?? false));
  $effect(() => {
    const foot = path === null ? null : { length, from, typst: footTypst };
    untrack(() => (workspace.paperFoot = foot));
  });
  $effect(() => () => (workspace.paperFoot = null));

  // What the buttons of the bar over the source do, as lines of ⌘K while a paper is shown
  // (release 0.4.1, step 15; open decision #403, point 9): a button switched off in Settings →
  // Bars is still found there. (New paper, Export PDF, Close, the two panes and the code's
  // size have their lines in every place.)
  const small = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);
  $effect(() => {
    const lines: Command[] = [];
    if (path !== null && source !== null) {
      const shows = (name: string, which: "writing" | "settings" | "references", of: string) => {
        if (source !== of) {
          lines.push({
            name: `Paper: open the ${name}`,
            hint: fileOf(of),
            run: () => void workspace.showPaperSource(which),
          });
        }
      };
      shows("writing", "writing", path);
      if (settings !== null) shows("settings", "settings", settings);
      if (references !== null) shows("references", "references", references);
      lines.push(
        {
          name: "Paper: wrap long lines",
          hint: editing.wrap ? "now on" : "now off",
          run: () => chooseEditing("wrap", !editing.wrap),
        },
        {
          name: "Paper: check spelling",
          hint: editing.spelling ? "now on" : "now off",
          run: () => chooseEditing("spelling", !editing.spelling),
        },
        {
          name: "Paper: find in the source",
          hint: mac ? "⌘F" : "Ctrl F",
          run: () => editor?.find(),
        },
      );
      if (writing) {
        if (live !== null) {
          lines.push({
            name: "Paper: show in page",
            hint: mac ? "⌘J" : "Ctrl J",
            run: () => void showInPage(),
          });
        }
        for (const item of insertItems) {
          // An item that cannot be chosen where the cursor is has no line.
          if ((item.unable ?? null) !== null) continue;
          if (item.run !== undefined) {
            lines.push({
              name: item.command ?? `Paper: insert ${small(item.name)}`,
              hint: item.hint,
              run: item.run,
            });
          }
          for (const choice of item.choices ?? []) {
            lines.push({
              name: `Paper: insert ${small(item.name)} ${choice.name}`,
              hint: choice.hint ?? "",
              run: choice.run,
            });
          }
        }
      }
    }
    untrack(() => (workspace.paperCommands = lines));
  });
  $effect(() => () => (workspace.paperCommands = []));

  // Show in page (⌘J): the page brought to where the cursor's text is set, marked a moment.
  let marked = $state<{ page: number; y: number; count: number } | null>(null);
  let marks = 0;
  async function showInPage(line?: number, column?: number): Promise<void> {
    if (live === null || path === null || source !== path) return;
    const at = line === undefined ? editor?.where() : { line, column: column ?? 1 };
    if (at === null || at === undefined) return;
    if (!pageOpen) workspace.setPane("paper", "page", true);
    const spots = await live.spots(path, at.line, at.column);
    const spot = spots[0];
    if (spot === undefined) {
      workspace.status = `line ${at.line} is not set on the page`;
      return;
    }
    await tick();
    const sheet = scroller?.querySelectorAll<HTMLElement>('[data-testid="paper-page"]')[spot.page];
    if (scroller === null || sheet === undefined) return;
    const top =
      sheet.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop +
      spot.y * scale;
    scroller.scrollTo({ top: Math.max(0, top - scroller.clientHeight / 3) });
    marks += 1;
    const count = marks;
    marked = { page: spot.page, y: spot.y, count };
    scroller.focus({ preventScroll: true });
    setTimeout(() => {
      if (marked?.count === count) marked = null;
    }, 1600);
  }
  /** ⌘J on the page: back to the source, its cursor where it was. */
  function pageKeys(event: KeyboardEvent): void {
    if ((mac ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === "j") {
      event.preventDefault();
      editor?.focus();
    }
  }

  // New paper: its name is asked in a line of the place, and it is made in the folder `paper`.
  let naming = $state(false);
  let name = $state("");
  let problem = $state<string | null>(null);
  let field = $state<HTMLInputElement | null>(null);
  let making = $state(false);

  function begin(): void {
    name = offeredName(workspace.paperFiles);
    problem = null;
    naming = true;
    void tick().then(() => {
      field?.focus();
      field?.select();
    });
  }

  async function make(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (making) return;
    making = true;
    problem = await workspace.newPaper(name);
    making = false;
    if (problem === null) naming = false;
  }

  // ⌘K asks for a new paper through the workspace: each asking is told apart by its count.
  let asked = 0;
  $effect(() => {
    const count = workspace.paperAsked;
    if (count !== asked) {
      asked = count;
      begin();
    }
  });

  // The two panes, whose links are the place's own to draw: **Outline** in the bar over the
  // source and in **View ▾**, the page in **View ▾**.
  const outlinePane = $derived(paneOf(workspace, "paper", "outline", outline));
  const pagePane = $derived(paneOf(workspace, "paper", "page", null));

  // **Paper ▾**: the paper's files, of which the one shown is ticked; a new paper and the
  // PDF; and Close.
  const fileOf = (file: string) => file.slice(file.lastIndexOf("/") + 1);
  const paperEntries = $derived.by((): Entry[] => {
    if (path === null) return [];
    const file = (
      name: string,
      which: "writing" | "settings" | "references",
      of: string,
      title: string,
    ): Entry => ({
      kind: "check",
      one: true,
      name,
      hint: fileOf(of),
      on: source === of,
      title,
      run: () => void workspace.showPaperSource(which),
    });
    return [
      { kind: "head", name: "Open" },
      file("Writing", "writing", path, `The paper's writing, ${path}`),
      ...(settings === null
        ? []
        : [
            file(
              "Settings",
              "settings",
              settings,
              `The paper's settings, ${settings}: its title, its authors, its page`,
            ),
          ]),
      ...(references === null
        ? []
        : [
            file(
              "References",
              "references",
              references,
              `The works the paper cites from, ${references}`,
            ),
          ]),
      { kind: "rule" },
      {
        kind: "item",
        name: "New paper",
        title: `A new paper, made in the folder ${PAPERS} of this project`,
        run: begin,
      },
      {
        kind: "item",
        name: "Export PDF",
        title: "The paper as a PDF, set by Typst, saved to this computer",
        run: () => void workspace.exportPdf(),
      },
      { kind: "rule" },
      {
        kind: "item",
        name: "Close paper",
        title: "Close the paper. It stays in the project",
        run: () => workspace.closePaper(),
      },
    ];
  });

  // **View ▾**: the text's size, and what is on, each ticked.
  const smallest = CODE_SIZES[0];
  const largest = CODE_SIZES[CODE_SIZES.length - 1];
  const viewEntries = $derived<Entry[]>([
    {
      kind: "steps",
      name: "Text size",
      value: String(codeSize.px),
      less: {
        sign: "A−",
        label: "Smaller code text",
        run: codeSmaller,
        unable: codeSize.px === smallest ? "This is the smallest size" : null,
      },
      more: {
        sign: "A+",
        label: "Larger code text",
        run: codeLarger,
        unable: codeSize.px === largest ? "This is the largest size" : null,
      },
    },
    { kind: "rule" },
    {
      kind: "check",
      name: "Wrap long lines",
      on: editing.wrap,
      title: editing.wrap
        ? "Long lines go on under themselves. Choose to keep each on one line"
        : "Each line is kept on one line, and the source scrolls sideways. Choose to wrap",
      run: () => chooseEditing("wrap", !editing.wrap),
    },
    {
      kind: "check",
      name: "Spelling",
      on: editing.spelling,
      title: spellingWords(editing.spelling, spelt, unfetched, offline.newer),
      testid: "paper-spelling",
      fact: spelt?.list ?? "",
      run: () => chooseEditing("spelling", !editing.spelling),
    },
    { kind: "rule" },
    {
      kind: "check",
      name: "Outline pane",
      on: outlinePane.open,
      title: outlinePane.title,
      run: () => outlinePane.set(!outlinePane.open),
    },
    {
      kind: "check",
      name: "The page",
      on: pagePane.open,
      title: pagePane.title,
      run: () => pagePane.set(!pagePane.open),
    },
  ]);

  let sides = $state<HTMLElement | null>(null);
  /** The page's share of the place, from where its edge is dragged to. */
  function dragged(x: number): void {
    const box = sides?.getBoundingClientRect();
    if (box === undefined || box.width <= 0) return;
    workspace.setPageShare((box.right - x) / box.width);
  }
</script>

{#snippet outline()}
  {#if outcome === null}
    <p class="quiet" data-testid="paper-outline">
      The headings, tables and figures of the paper are listed here once its page is set.
    </p>
  {:else if rows.length === 0}
    <p class="quiet" data-testid="paper-outline">
      This paper has no headings, tables or figures. A line begun with <span class="mono">=</span>
      and a space is a heading, and <span class="mono">==</span> a heading under it.
    </p>
  {:else}
    <ul class="outline" data-testid="paper-outline">
      {#each rows as row, index (index)}
        <li>
          <button
            class="go"
            class:on={index === under}
            data-kind="row"
            style:padding-left="{14 + (Math.min(row.level, 6) - 1) * 14}px"
            aria-current={index === under ? "location" : undefined}
            disabled={row.line === null && !pageOpen}
            title={row.line === null && !pageOpen
              ? "This is found only on the page, and the Page pane is closed"
              : (row.figure?.caption ? `${row.figure.caption} · ` : "") +
                (row.line === null
                  ? `Go to page ${row.page + 1}`
                  : row.from === null
                    ? `Go to line ${row.line}, and to page ${row.page + 1}`
                    : `Go to line ${row.line}, which names ${row.from}, and to page ${row.page + 1}`)}
            onclick={() => goTo(row)}
          >
            <span class="title" class:figure={row.figure !== undefined}
              >{row.text === "" ? "(a heading with no words)" : row.text}</span
            >
            <span class="line mono">{row.line ?? ""}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}
<Place {workspace} name="Paper" left={[outlinePane]} right={[pagePane]} bare>
  {#if naming}
    <form class="naming" onsubmit={make} aria-label="A new paper">
      <label for="paper-name">The new paper's name</label>
      <span class="in mono">{PAPERS}/</span>
      <input
        id="paper-name"
        class="mono"
        data-kind="field"
        bind:this={field}
        bind:value={name}
        autocomplete="off"
        spellcheck="false"
        aria-describedby="paper-name-says"
        onkeydown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            naming = false;
          }
        }}
      />
      <button
        class="word strong"
        data-kind="form"
        type="submit"
        disabled={making}
        title={making ? "The paper is being made" : undefined}>Make</button
      >
      <button class="word" data-kind="form" type="button" onclick={() => (naming = false)}
        >Cancel</button
      >
      <span class="says" id="paper-name-says" role="note" aria-live="polite">
        {#if problem !== null}
          <span class="problem">{problem}</span>
        {:else if fileNamed(name) !== ""}
          It will be <span class="mono">{PAPERS}/{fileNamed(name)}</span>.
        {/if}
      </span>
    </form>
  {/if}
  {#if shown.kind === "none"}
    <section class="none" aria-label="No paper is open">
      <h2>Paper</h2>
      <p>
        A paper is written here as a Typst file (<span class="mono">.typ</span>): its source in the
        middle, and at its right the page as Typst sets it. Its tables and figures are those the
        scripts of the project write with <span class="mono">export</span>.
      </p>
      {#if shown.papers.length > 0}
        <h3>The papers of this project</h3>
        <ul>
          {#each shown.papers as paper (paper)}
            <li>
              <button class="paper mono" data-kind="row" onclick={() => void workspace.open(paper)}
                >{paper}</button
              >
            </li>
          {/each}
        </ul>
      {:else}
        <p>This project has no paper yet.</p>
      {/if}
      <p>
        <button class="word strong" data-kind="form" onclick={begin}>New paper</button>
        <span class="quiet"
          >made in the folder <span class="mono">{PAPERS}</span> of the project</span
        >
      </p>
    </section>
  {:else}
    <div class="sides" bind:this={sides}>
      <section class="source" aria-label="The paper's source" onpointerdowncapture={pressedDown}>
        {#if buffer?.loaded && shownBuffer?.loaded && source !== null}
          <!-- The bar over the source (open decision #403, point 5): the two menus, Outline,
               and what #303 put there, Insert, Find and Show in page. -->
          <div class="bar" role="toolbar" aria-label="Paper: its panes and its controls">
            <!-- Each button stands while its switch of Settings → Bars is on (release 0.4.1,
                 step 15; open decision #403, point 9); switched off, what it did is in ⌘K. -->
            <!-- What the source shows, before the bar's menus: no longer in the top bar
                 (release 0.5, step 9; open decision #476, point 2). -->
            <ShownFile {workspace} path={source} />
            {#if bars.paper.paper}
              <BarMenu
                label="Paper"
                entries={paperEntries}
                data-paper={path}
                title="{path}: open its writing, its settings or its references, begin a new paper, export the PDF, or close the paper"
              />
            {/if}
            {#if bars.paper.view}
              <BarMenu
                label="View"
                entries={viewEntries}
                title="The text's size, Wrap, Spelling, the Outline pane and the page"
              />
            {/if}
            {#if bars.paper.outline}
              <button
                class="tool"
                data-kind="view"
                aria-pressed={outlinePane.open}
                title={outlinePane.title}
                onclick={() => outlinePane.set(!outlinePane.open)}>{outlinePane.label}</button
              >
            {/if}
            {#if (bars.paper.paper || bars.paper.view || bars.paper.outline) && ((bars.paper.insert && writing) || bars.paper.find || (bars.paper.show && writing))}
              <span class="divider" aria-hidden="true"></span>
            {/if}
            {#if bars.paper.insert && writing}
              <InsertMenu items={insertItems} onuntry={untry} />
            {/if}
            {#if bars.paper.find}
              <button
                class="tool"
                data-kind="tool"
                title="Find in the source, and replace ({mac ? '⌘F' : 'Ctrl F'})"
                aria-keyshortcuts={mac ? "Meta+F" : "Control+F"}
                onclick={() => editor?.find()}>Find</button
              >
            {/if}
            {#if bars.paper.show && writing}
              <button
                class="tool"
                data-kind="tool"
                disabled={live === null}
                title={live === null
                  ? "The page has not been set yet"
                  : `Show where the cursor's text is set on the page (${mac ? "⌘J" : "Ctrl J"})`}
                aria-keyshortcuts={mac ? "Meta+J" : "Control+J"}
                onclick={() => void showInPage()}>Show in page</button
              >
            {/if}
          </div>
          <!-- The equation's bar (open decision #437, point 2 of the revamp): a row of its
               own while the cursor is in an equation, gone when the cursor leaves it. -->
          <div class="over" bind:this={over}>
            {#if inside !== null}
              <EquationBar
                number={numberOf(writingText, inside)}
                label={inside.label}
                unable={inside.label === null ? unableOf(inside) : null}
                symbols={palette.open}
                said={barSaid !== null && barSaid.at === insideAt ? barSaid.words : ""}
                onwrite={writeNotation}
                ontry={(one) => tryChange(notation(one))}
                onuntry={untry}
                onsymbols={() => (palette.open = !palette.open)}
                onnumbered={numbered}
                ontrynumbered={() => tryChange(numberedHere)}
                onlatex={() => (latexOpen = true)}
                onback={() => editor?.focus()}
              />
            {:else if typed !== null}
              <!-- The table's bar (point 7 of the revamp), in the same place, while the
                   cursor is in a table typed in the paper. -->
              <TableBar
                {typed}
                number={tableNumber}
                across={acrossPagesAt(typed) !== null}
                turned={landscapeAt(typed) !== null}
                onmake={(pick) => alter(tableMakes(pick))}
                ontry={tryTable}
                onacross={() => alter(acrossMakes)}
                ontryacross={() => tryChange(acrossMakes)}
                onturn={() => alter(turnMakes)}
                ontryturn={() => tryChange(turnMakes)}
                onuntry={untry}
              />
            {/if}
          </div>
          {#key source}
            <Editor
              bind:this={editor}
              text={shownBuffer.text}
              label={source === path
                ? "The paper's source"
                : source === settings
                  ? "The paper's settings"
                  : "The paper's references"}
              language={coloursOf(source, true)}
              wrap={editing.wrap}
              findable
              notation={source === path}
              onselect={selected}
              onequation={source === path ? writeEquation : undefined}
              onshow={source === path ? (line, column) => void showInPage(line, column) : undefined}
              onchange={(text) => workspace.edit(source, text)}
              onrun={() => void workspace.run()}
              oncursor={(line) => (workspace.cursor = { path: source, line })}
              said={atLines}
              reveal={workspace.reveal?.path === source ? workspace.reveal : null}
            />
          {/key}
          <!-- The palette of symbols (point 5 of the revamp): docked under the text, and
               open while one types. -->
          {#if writing && palette.open}
            <SymbolPalette onwrite={writeNotation} onback={() => editor?.focus()} />
          {/if}
          {#if shownProblem !== null}
            {@const one = shownProblem}
            <!-- What Typst says, one thing at a time (open decision #403, point 7): where it
                 is, the message, the way there, and the count where there are several. It
                 goes of itself when the problem is put right. -->
            <section
              class="problem-bar {one.severity}"
              aria-label="A problem in the paper"
              data-testid="paper-problem"
            >
              <p class="said" aria-live="polite">
                {#if one.where !== ""}<strong>{one.where}:</strong>{/if}
                <span>{one.text}</span>
                <small>{one.after}</small>
              </p>
              {#if one.use !== null}
                {@const use = one.use}
                <button
                  class="act"
                  data-kind="link"
                  title={use.title}
                  onclick={() => editor?.mend(use.line)}>{use.words}</button
                >
              {/if}
              {#if one.go !== null}
                {@const go = one.go}
                <button
                  class="act"
                  data-kind="link"
                  title={go.title}
                  onclick={() => void workspace.goTo(go.file, go.line)}>{go.words}</button
                >
              {/if}
              {#if one.count !== ""}
                <button
                  class="count"
                  data-kind="tool"
                  title="The next of what Typst says"
                  onclick={nextOne}>{one.count} ›</button
                >
              {/if}
            </section>
          {/if}
        {/if}
        {#if latexOpen}
          <TypstLatexWindow
            onclose={() => {
              latexOpen = false;
              editor?.focus();
            }}
          />
        {/if}
      </section>
      {#if pageOpen}
        <Splitter
          orientation="vertical"
          label="The width of the page"
          value={Math.round(pageShare * 100)}
          least={Math.round(PAGE_SHARE.least * 100)}
          most={Math.round(PAGE_SHARE.most * 100)}
          ondrag={dragged}
          onstep={(direction) => workspace.setPageShare(pageShare - direction * 0.02)}
        />
        <section class="page" aria-label="The page" style:width="{pageShare * 100}%">
          {#if live !== null}
            <div class="tools" role="toolbar" aria-label="The page: its pages and its size">
              <span class="count" data-testid="paper-pages"
                >{outcome === null ? "" : pagesWords(sheets.length)}</span
              >
              <!-- (Said as a note is, as Typst's line is: the window has one status, the engine's.) -->
              <span
                class="trying"
                role="note"
                aria-live="polite"
                data-testid="paper-tried"
                title={triedNote === "" ? undefined : triedNote}>{triedNote}</span
              >
              <span class="gap"></span>
              <button
                class="view"
                data-kind="view"
                aria-pressed={size === "fit"}
                onclick={() => workspace.setPageSize("fit")}
                title="Draw the page to the width of this pane">Fit width</button
              >
              <button
                class="view step"
                data-kind="tool"
                data-sign
                aria-label="Smaller page"
                title={percent <= PAGE_SIZE.least ? "This is the smallest size" : "A size smaller"}
                disabled={percent <= PAGE_SIZE.least}
                onclick={() => workspace.setPageSize(pageSizeStep(percent, -1))}>−</button
              >
              <span class="percent" aria-live="polite" data-testid="paper-size">{percent}%</span>
              <button
                class="view step"
                data-kind="tool"
                data-sign
                aria-label="Larger page"
                title={percent >= PAGE_SIZE.most ? "This is the largest size" : "A size larger"}
                disabled={percent >= PAGE_SIZE.most}
                onclick={() => workspace.setPageSize(pageSizeStep(percent, 1))}>+</button
              >
            </div>
          {/if}
          <!-- The view scrolls, so the keyboard stops at it (the arrow keys move the pages);
               it is named for those who hear the screen read. -->
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
          <div
            class="pages"
            role="group"
            aria-label="The pages of the paper"
            tabindex="0"
            bind:this={scroller}
            data-testid="paper-pages-view"
            onkeydown={pageKeys}
            onpointerdowncapture={() => (pressedOnTrial = tried !== null && trying)}
          >
            {#if live === null}
              {#if fetching.state !== "ready"}
                <p class="fetching" role="note" aria-live="polite" data-testid="paper-fetching">
                  {fetchingWords(fetching, PAPER_TRAVELS, lasting)}
                </p>
              {/if}
              {#if fetching.state === "fetching"}
                <progress
                  max="100"
                  value={fetching.progress === null ? 0 : share(fetching.progress)}
                  aria-label="How much of Typst has been fetched"
                ></progress>
              {:else if fetching.state === "failed"}
                {#if mendOf(fetching) === "load-again"}
                  <button class="word strong" data-kind="form" onclick={() => void loadAgain()}
                    >Load again</button
                  >
                {:else}
                  <button
                    class="word strong"
                    data-kind="form"
                    onclick={() => workspace.fetchPaper()}>Try again</button
                  >
                {/if}
                {#if particularsOf(fetching) !== null}
                  <!-- What the server answered, for whoever is asked to report it: out of the
                       sentence, and closed until it is opened. -->
                  <details class="particulars" data-testid="paper-fetch-details">
                    <summary data-kind="link">Details</summary>
                    <p>{particularsOf(fetching)}</p>
                  </details>
                {/if}
              {/if}
            {:else}
              {#if live.failed !== null}
                <p class="standing refused" role="note">
                  The paper could not be set: {live.failed}
                </p>
              {:else if standing !== ""}
                <p
                  class="standing"
                  class:refused={outcome !== null && !outcome.ok}
                  role="note"
                  aria-live="polite"
                  data-testid="paper-standing"
                >
                  {standing}
                </p>
              {/if}
              {#each stale as words (words)}
                <p class="lacking stale" role="note" data-testid="paper-stale">{words}</p>
              {/each}
              {#each lacking as words (words)}
                <p class="lacking" role="note" data-testid="paper-lacking">{words}</p>
              {/each}
              {#each noReferences as file (file)}
                <p class="lacking" role="note" data-testid="paper-no-references">
                  The settings name <span class="mono">{file}</span> as the paper's file of
                  references, and the project holds no such file.
                  <button
                    class="make"
                    data-kind="form"
                    onclick={async () => {
                      unmade = (await workspace.makeReferences(file)) ?? "";
                    }}>Make {file.slice(file.lastIndexOf("/") + 1)}</button
                  >
                  {#if unmade !== ""}<span class="unmade">{unmade}</span>{/if}
                </p>
              {/each}
              {#if told.length > 0}
                <ul class="told" aria-label="What Typst says of the paper">
                  {#each told as one, index (index)}
                    <li class={one.severity}>
                      {#if one.line !== null && source !== null}
                        <button
                          class="where"
                          data-kind="link"
                          onclick={() => void workspace.goTo(source, one.line ?? 1)}
                          title="Go to this line of the source">{one.where}</button
                        >
                      {:else if one.go !== undefined}
                        {@const to = one.go}
                        <button
                          class="where"
                          data-kind="link"
                          onclick={() => void workspace.goTo(to.file, to.line)}
                          title="Go to this line of {to.file}">{one.where}</button
                        >
                      {:else if one.where !== ""}
                        <span class="where">{one.where}</span>
                      {/if}
                      <span>{one.text}</span>
                    </li>
                  {/each}
                </ul>
              {/if}
              {#each sheets as page, index (index)}
                {@const drawn =
                  tried === null
                    ? { picture: live.shown[index], own: true }
                    : (live.triedShown[index] ?? { picture: undefined, own: false })}
                <!-- A press on the page goes to its place in the source. The page is a picture,
                     and has no parts for the keyboard to stand on: by the keyboard the
                     Outline goes to each heading, in the source and on the page. -->
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
                <figure
                  class="sheet"
                  class:stale={outcome !== null && !outcome.ok}
                  style:width="{page.width * scale}px"
                  style:height="{page.height * scale}px"
                  data-testid="paper-page"
                  title="Press a word, a table or a figure to go to its place in the source"
                  onclick={(event) => pressed(event, index)}
                  use:watched={index}
                >
                  {#if drawn.picture !== undefined}
                    <img
                      src={drawn.picture}
                      alt="Page {index + 1} of {sheets.length}"
                      draggable="false"
                    />
                  {/if}
                  {#if tried !== null && trying && drawn.own}
                    <!-- Round what the change set, once the page drawn is the page of the
                         trial: never on a page of the paper as it was. -->
                    {#each tried.areas as area, at (at)}
                      {#if area.page === index}
                        <span
                          class="tried"
                          data-testid="paper-tried-area"
                          aria-hidden="true"
                          style:left="{area.x * scale}px"
                          style:top="{area.y * scale}px"
                          style:width="{area.width * scale}px"
                          style:height="{area.height * scale}px"
                        ></span>
                      {/if}
                    {/each}
                  {/if}
                  {#if cellsDrawn !== null && drawn.picture !== undefined}
                    <!-- The cells of the cursor's table, or of the table of a change that
                         is tried: each edge once, dashed, and the cells that are marked. -->
                    {@const edges = cellEdges[index] ?? []}
                    {#if edges.length > 0}
                      <svg class="cells" data-testid="paper-cells" aria-hidden="true">
                        {#each edges as edge, at (at)}
                          <line
                            x1={edge.x0 * scale}
                            y1={edge.y0 * scale}
                            x2={edge.x1 * scale}
                            y2={edge.y1 * scale}
                          />
                        {/each}
                      </svg>
                    {/if}
                    {#each cellsDrawn.marked as area, at (at)}
                      {#if area.page === index}
                        <span
                          class="cell-marked"
                          data-testid="paper-cell-marked"
                          aria-hidden="true"
                          style:left="{area.x * scale}px"
                          style:top="{area.y * scale}px"
                          style:width="{area.width * scale}px"
                          style:height="{area.height * scale}px"
                        ></span>
                      {/if}
                    {/each}
                  {/if}
                  {#if outcome !== null && !outcome.ok}
                    <figcaption>not the present text</figcaption>
                  {/if}
                  {#if marked !== null && marked.page === index}
                    {#key marked.count}
                      <span
                        class="marked"
                        data-testid="paper-shown"
                        aria-hidden="true"
                        style:top="{(marked.y - 11) * scale}px"
                        style:height="{15 * scale}px"
                      ></span>
                    {/key}
                  {/if}
                </figure>
              {/each}
            {/if}
          </div>
        </section>
      {/if}
    </div>
  {/if}
</Place>

<style>
  .sides {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .source {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* The room of the equation's bar: none while the cursor is in the text. */
  .over {
    flex: none;
  }
  /* The bar over the source: as tall as the page's row of tools beside it. */
  .bar {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 2px;
    min-height: 34px;
    overflow: hidden;
    padding: 0 8px 0 6px;
  }
  .divider {
    align-self: stretch;
    background: var(--line);
    flex: none;
    margin: 8px 5px;
    width: 1px;
  }
  /* The controls of the bar over the source and of the page's row are drawn by the sheet of
     the controls (release 0.4.1, step 2; open decision #425): toolbar buttons and menus;
     Outline and Fit width, which stay chosen, views. */
  /* The bar of problems, at the foot of the text (open decision #403, point 7): the ground
     of an error or of a warning, a line above it, and no coloured bar down its side (#386).
     It rises into its place, where the reader has not asked for less motion. */
  .problem-bar {
    align-items: flex-start;
    animation: rise 0.2s ease-out;
    background: var(--error-soft);
    border-top: 1px solid var(--error);
    box-sizing: border-box;
    display: flex;
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 4px 14px;
    max-height: 40%;
    overflow: auto;
    padding: 7px 12px 8px;
  }
  .problem-bar.warning {
    background: var(--warning-soft);
    border-top-color: var(--warning);
  }
  /* (It slides and does not fade: words half faded are words too faint to read.) */
  @keyframes rise {
    from {
      transform: translateY(100%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .problem-bar {
      animation: none;
    }
  }
  .said {
    color: var(--ink);
    flex: 1;
    line-height: 1.45;
    margin: 0;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .said strong {
    color: var(--error);
    font-weight: 600;
  }
  .warning .said strong {
    color: var(--warning);
  }
  .said small {
    color: var(--ink-2);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-top: 1px;
  }
  .problem-bar button {
    flex: none;
    white-space: nowrap;
  }
  .problem-bar .count {
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
    height: auto;
    min-height: 0;
    padding-block: 1px;
  }
  /* Where the cursor's text is set on the page, marked a moment (Show in page). */
  .marked {
    animation: marked 1.6s ease-out forwards;
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    left: 0;
    pointer-events: none;
    position: absolute;
    right: 0;
  }
  @keyframes marked {
    0%,
    55% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  .page {
    background: var(--softer);
    border-left: 1px solid var(--line-strong);
    box-sizing: border-box;
    display: flex;
    flex: none;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* The count of pages, and the controls of the page's size, which change only the view. */
  .tools {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 4px;
    min-height: 34px;
    padding: 0 12px 0 18px;
  }
  .count,
  .percent {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
  }
  .percent {
    min-width: 44px;
    text-align: center;
  }
  /* What is said of a change tried on the pages, beside their count: quiet words, cut short
     where the pane is narrow and whole in their title. */
  .trying {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .trying:not(:empty) {
    margin-left: 8px;
  }
  .pages {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 14px 18px;
  }
  /* What is said while Typst is fetched, above how far the fetching has gone. */
  .fetching {
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 0 0 10px;
  }
  progress {
    accent-color: var(--accent);
    display: block;
    height: 6px;
    width: min(100%, 320px);
  }
  .particulars {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    margin-top: 10px;
  }
  .particulars summary {
    width: fit-content;
  }
  .particulars p {
    margin: 4px 0 0;
    overflow-wrap: anywhere;
  }
  .standing {
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
  }
  .standing.refused {
    color: var(--error);
  }
  /* A file the paper lacks that a script writes: what to do, in words. */
  .lacking {
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    color: var(--ink);
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
    padding: 4px 10px;
  }
  /* A table or a figure whose script has changed since it wrote it: hatched, as a stale
     result is in the Script place, and said in words. */
  .lacking.stale {
    background: repeating-linear-gradient(
      135deg,
      transparent 0 6px,
      color-mix(in srgb, var(--warning) 9%, transparent) 6px 12px
    );
  }
  /* What Typst says, each thing with where it is; its own line of the source is gone to. */
  .told {
    font-size: calc(13px * var(--ui-scale, 1));
    list-style: none;
    margin: 0 0 12px;
    max-height: 132px;
    overflow: auto;
    padding: 0;
  }
  .told li {
    border: 1px solid var(--error);
    border-radius: var(--corner);
    color: var(--ink-2);
    display: flex;
    gap: 8px;
    padding: 2px 10px;
  }
  .told li + li {
    margin-top: 4px;
  }
  .told li.warning {
    border-color: var(--warning);
  }
  /* The offer to make the file of references the settings name. */
  .make {
    margin-left: 4px;
  }
  .unmade {
    color: var(--error);
    margin-left: 6px;
  }
  /* Where a thing is: grey words, or a link to its line. */
  .told .where {
    flex: none;
    white-space: nowrap;
  }
  .told span.where {
    color: var(--ink-3);
  }
  /* The headings of the paper, by level, each with its line; the one the cursor is under marked. */
  .outline {
    list-style: none;
    margin: 0;
    padding: 0 0 10px;
  }
  /* A heading is a row of the list, drawn by the sheet of the controls; this lays it out. */
  .go {
    align-items: baseline;
    display: flex;
    gap: 8px;
    padding: 5px 12px 5px 14px;
    width: 100%;
  }
  .go .title {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  /* A table or a figure: its name in the accent's quiet, its caption after it. */
  .go .title.figure {
    font-style: italic;
  }
  .go .line {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
  }
  /* A page: always the light print theme, whichever theme the window is in. */
  .sheet {
    background: #fff;
    cursor: pointer;
    box-shadow:
      0 0 0 1px var(--line-strong),
      0 2px 8px rgb(0 0 0 / 12%);
    margin: 0 auto 16px;
    position: relative;
  }
  /* In dark the white page lay flat on the grey: a soft shadow under it, so that it reads as
     a sheet (open decision #232, P9). */
  :global(:root[data-theme="dark"]) .sheet {
    box-shadow:
      0 0 0 1px rgb(255 255 255 / 8%),
      0 3px 10px rgb(0 0 0 / 55%),
      0 18px 44px rgb(0 0 0 / 60%);
  }
  /* Round a change tried on the page (open decision #437): the accent as a line, with no
     fill, standing a little off what it is round. The page is white in both themes. */
  .tried {
    pointer-events: none;
    position: absolute;
  }
  .tried::after {
    border: 1.5px solid var(--accent-paper);
    border-radius: 2px;
    content: "";
    inset: -4.5px;
    position: absolute;
  }
  /* The cells of the table the cursor is in (open decision #437, revamped, point 7): each
     edge once, dashed, in the accent. A cell chosen among several, and one a change that is
     tried would make, has a line of its own just inside its edges. */
  .cells {
    height: 100%;
    inset: 0;
    overflow: visible;
    pointer-events: none;
    position: absolute;
    width: 100%;
  }
  .cells line {
    stroke: color-mix(in srgb, var(--accent-paper) 55%, transparent);
    stroke-dasharray: 3 2;
    stroke-width: 1;
  }
  .cell-marked {
    box-shadow: inset 0 0 0 1.5px var(--accent-paper);
    pointer-events: none;
    position: absolute;
  }
  .sheet img {
    display: block;
    height: 100%;
    user-select: none;
    width: 100%;
  }
  /* A page of the text as it last set, while Typst refuses the text as it stands: quieter,
     and said to be so. */
  .sheet.stale img {
    opacity: 0.45;
  }
  .sheet figcaption {
    background: var(--error-soft);
    border-radius: 0 0 0 var(--corner);
    color: var(--error);
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 2px 8px;
    position: absolute;
    right: 0;
    top: 0;
  }
  .none {
    margin: 0 auto;
    max-width: 640px;
    overflow: auto;
    padding: 36px 24px;
  }
  .none h2 {
    font-family: Newsreader, Georgia, serif;
    font-size: 26px;
    font-weight: 500;
    margin: 0 0 10px;
  }
  .none h3 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 22px 0 6px;
  }
  .none p {
    color: var(--ink-2);
    line-height: 1.55;
    margin: 0 0 12px;
  }
  .none ul {
    list-style: none;
    margin: 0 0 16px;
    padding: 0;
  }
  /* A paper of the project: a row of the list. */
  .paper {
    padding: 5px 6px;
  }
  .quiet {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
  }
  p.quiet {
    margin: 0;
    padding: 6px 14px 12px;
  }
  .gap {
    flex: 1;
  }
  .naming {
    align-items: center;
    background: var(--softer);
    border-bottom: 1px solid var(--line-strong);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 14px;
  }
  .naming label {
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
  }
  .naming .in {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    margin-right: -4px;
  }
  .naming input {
    width: 220px;
  }
  .says {
    color: var(--ink-3);
    flex-basis: 100%;
    font-size: calc(13px * var(--ui-scale, 1));
    min-height: 18px;
  }
  .problem {
    color: var(--error);
  }
</style>
