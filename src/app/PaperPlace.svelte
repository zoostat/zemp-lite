<script lang="ts">
  // The Paper place (release 0.3, step 12; the Zemp Specification, sections 5 and 8; open
  // decisions #172 and #203): a paper is a Typst file of the project, written here with its
  // page beside it. The place stands on the frame every place stands on: **Project** and
  // **Outline** at its left, the source in the middle in the app's editor, and the page at the
  // right, which the place draws beside the source as the Script place draws its notes. A
  // paper is saved as it is typed, as a script is. With no paper open the place says what
  // Paper is, lists the papers of the project and offers a new one.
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
  import {
    equation,
    figureOf,
    footnote,
    heading,
    lengthWords,
    nextProblem,
    problemsWords,
    reference,
    tableOf,
    wordsOf,
    type Piece,
  } from "../paper/bar";
  import { entriesOf, labelsOf, named } from "../paper/references";
  import { ableWords, check, spellingWords, unableWords, type Checked } from "../paper/spelling";
  import { fetchList } from "../paper/words/lists";
  import { editing, chooseEditing } from "../theme/editing.svelte";
  import InsertMenu, { type Item } from "./InsertMenu.svelte";
  import { comesFrom, lackingWords } from "../paper/exports";
  import { share } from "../paper/fetching";
  import { isBib } from "../paper/template";
  import { staleWords } from "../paper/written";
  import { PAPER_TRAVELS } from "../paper/lazy";
  import {
    PAPERS,
    fetchingWords,
    mendOf,
    particularsOf,
    fileNamed,
    offeredName,
    outlineOf,
    pagesWords,
    rowAt,
    standingWords,
    toldOf,
    type OutlineRow,
  } from "../paper/place";
  import CodeSizes from "./CodeSizes.svelte";
  import { lookForNewer, offline } from "./offline.svelte";
  import { paneOf } from "./panes";
  import Place from "./Place.svelte";
  import ProjectTree from "./ProjectTree.svelte";
  import RunButtons from "./RunButtons.svelte";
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

  // The Scratch project is given its sample paper the first time the place is shown in it.
  $effect(() => {
    if (workspace.ready) untrack(() => void workspace.giveSample());
  });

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
  const widest = $derived(Math.max(0, ...pages.map((page) => page.width)));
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
    for (const index of near) page.want(index);
  });

  // A press on a page finds its place in the source (step 14): where on the page, in points.
  function pressed(event: MouseEvent, index: number): void {
    const sheet = (event.currentTarget as HTMLElement).getBoundingClientRect();
    void workspace.goFromPage(
      index,
      (event.clientX - sheet.left) / scale,
      (event.clientY - sheet.top) / scale,
    );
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
  // The length as one types: the words of the source as it stands, the tables and figures
  // as Typst last numbered them.
  const length = $derived(writing ? lengthWords(wordsOf(writingText), outcome?.figures ?? []) : "");
  const labels = $derived(labelsOf(writingText));
  const entries = $derived(
    references === null ? [] : entriesOf(workspace.buffers[references]?.text ?? ""),
  );
  function put(piece: Piece): void {
    editor?.write(piece);
  }
  const insertItems = $derived.by((): Item[] => {
    if (path === null) return [];
    const paper = path;
    const offered = (kind: "table" | "figure") =>
      workspace.paperOffers
        .filter((offer) => offer.kind === kind)
        .map((offer) => ({
          name: offer.path,
          hint: `written by ${offer.script}, line ${offer.line}`,
          run: () =>
            put(
              kind === "table"
                ? tableOf(paper, offer.path, labels)
                : figureOf(paper, offer.path, labels),
            ),
        }));
    const tables = offered("table");
    const figures = offered("figure");
    const fileName = references?.slice(references.lastIndexOf("/") + 1) ?? "";
    return [
      { name: "Heading", hint: "= Heading", run: () => put(heading()) },
      {
        name: "Table from a script",
        hint: "",
        choices: tables,
        unable: tables.length > 0 ? null : "No script of the project exports a table (a .typ file)",
      },
      {
        name: "Figure from a script",
        hint: "",
        choices: figures,
        unable: figures.length > 0 ? null : "No script of the project exports a figure (a picture)",
      },
      { name: "Equation", hint: "$  $", run: () => put(equation()) },
      { name: "Footnote", hint: "#footnote[]", run: () => put(footnote()) },
      {
        name: "Citation",
        hint: references === null ? "" : `from ${fileName}`,
        choices: entries.map((entry) => ({
          name: entry.key,
          hint: named(entry),
          run: () => put(reference(entry.key)),
        })),
        unable:
          references === null
            ? "The paper's settings name no file of references"
            : entries.length === 0
              ? `${fileName} has no entry yet`
              : null,
      },
      {
        name: "Cross-reference",
        hint: "to a table or figure",
        choices: labels.map((label) => ({ name: label, run: () => put(reference(label)) })),
        unable: labels.length > 0 ? null : "The paper has no label yet, as <tbl-main>",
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
  let spellAsked = 0;
  $effect(() => {
    const text = writingText;
    const within = editor;
    const papers = workspace.papers;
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
          .then((module) => check(module, fetchList, text, before?.list ?? "en-GB"))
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

  // Typst's problems, counted; the button goes to each in turn.
  const problems = $derived(problemsWords(told.length));
  function nextOne(): void {
    if (source === null) return;
    const at =
      workspace.cursor !== null && workspace.cursor.path === source ? workspace.cursor.line : null;
    const index = nextProblem(
      told.map((one) => one.line),
      at,
    );
    const one = index === null ? told[0] : told[index];
    if (one === undefined) return;
    if (one.line !== null) void workspace.goTo(source, one.line);
    else if (one.go !== undefined) void workspace.goTo(one.go.file, one.go.line);
  }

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

  let sides = $state<HTMLElement | null>(null);
  /** The page's share of the place, from where its edge is dragged to. */
  function dragged(x: number): void {
    const box = sides?.getBoundingClientRect();
    if (box === undefined || box.width <= 0) return;
    workspace.setPageShare((box.right - x) / box.width);
  }
</script>

{#snippet project()}
  <ProjectTree {workspace} />
{/snippet}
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
            style:padding-left="{14 + (Math.min(row.level, 6) - 1) * 14}px"
            aria-current={index === under ? "location" : undefined}
            disabled={row.line === null && !pageOpen}
            title={(row.figure?.caption ? `${row.figure.caption} · ` : "") +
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
{#snippet controls()}
  <!-- The row of Paper (open decision #245): the paper, and where its table and figure come
       from; and at the right end New paper and Export PDF. -->
  {#if path !== null}
    <span class="path" data-testid="paper-path"
      ><span class="mono">{path}</span>{#if from !== ""}<span data-testid="paper-from"
          >{` · ${from}`}</span
        >{/if}</span
    >
    {#if settings !== null}
      <!-- The paper's writing, or its settings file, as the source beside the page. -->
      <span class="sources" role="group" aria-label="The source shown beside the page">
        <button
          class="view"
          aria-pressed={source === path}
          onclick={() => void workspace.showPaperSource("writing")}
          title="The paper's writing, {path}">Writing</button
        >
        <button
          class="view"
          aria-pressed={source === settings}
          onclick={() => void workspace.showPaperSource("settings")}
          title="The paper's settings, {settings}: its title, its authors, its page"
          >Settings</button
        >
        {#if references !== null}
          <button
            class="view"
            aria-pressed={source === references}
            onclick={() => void workspace.showPaperSource("references")}
            title="The works the paper cites from, {references}">References</button
          >
        {/if}
      </span>
    {/if}
    <button
      class="word"
      onclick={() => workspace.closePaper()}
      title="Close the paper; it stays in the project">Close</button
    >
  {/if}
  <span class="gap"></span>
  <button
    class="word"
    onclick={begin}
    title="A new paper, made in the folder {PAPERS} of this project">New paper</button
  >
  {#if path !== null}
    <button
      class="word"
      onclick={() => void workspace.exportPdf()}
      title="The paper as a PDF, set by Typst, saved to this computer">Export PDF</button
    >
  {/if}
{/snippet}
{#snippet running()}
  <!-- The end of Paper's row (open decision #263): the code's size and Run, where Script has
       them. Run runs the script, whose table and figure the paper shows. -->
  <CodeSizes />
  <RunButtons {workspace} check={false} />
{/snippet}

<Place
  {workspace}
  name="Paper"
  left={[
    paneOf(workspace, "paper", "project", project),
    paneOf(workspace, "paper", "outline", outline),
  ]}
  right={[paneOf(workspace, "paper", "page", null)]}
  bar={controls}
  end={running}
>
  {#if naming}
    <form class="naming" onsubmit={make} aria-label="A new paper">
      <label for="paper-name">The new paper's name</label>
      <span class="in mono">{PAPERS}/</span>
      <input
        id="paper-name"
        class="mono"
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
      <button class="word strong" type="submit" disabled={making}>Make</button>
      <button class="word" type="button" onclick={() => (naming = false)}>Cancel</button>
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
              <button class="paper mono" onclick={() => void workspace.open(paper)}>{paper}</button>
            </li>
          {/each}
        </ul>
      {:else}
        <p>This project has no paper yet.</p>
      {/if}
      <p>
        <button class="word strong" onclick={begin}>New paper</button>
        <span class="quiet"
          >made in the folder <span class="mono">{PAPERS}</span> of the project</span
        >
      </p>
    </section>
  {:else}
    <div class="sides" bind:this={sides}>
      <section class="source" aria-label="The paper's source">
        {#if buffer?.loaded && shownBuffer?.loaded && source !== null}
          <!-- The bar over the source (open decision #303): Insert, the length, Typst's
               problems; Show in page, Find, Wrap and Spelling. -->
          <div class="bar" role="toolbar" aria-label="The source: insert, find and wrap">
            {#if writing}
              <InsertMenu items={insertItems} />
              <span class="divider" aria-hidden="true"></span>
              <span
                class="length"
                data-testid="paper-length"
                title="The text of the paper: headings, paragraphs and captions; not the code, the equations or the tables"
                >{length}</span
              >
              <span class="divider" aria-hidden="true"></span>
            {/if}
            {#if outcome !== null}
              {#if told.length === 0}
                <span class="clear" data-testid="paper-problems"
                  ><span class="dot" aria-hidden="true"></span>{problems}</span
                >
              {:else}
                <button
                  class="problems"
                  data-testid="paper-problems"
                  title="Go to the next of Typst's problems"
                  onclick={nextOne}>{problems} ›</button
                >
              {/if}
            {/if}
            <span class="gap"></span>
            {#if writing}
              <button
                class="tool"
                disabled={live === null}
                title="Show where the cursor's text is set on the page ({mac ? '⌘J' : 'Ctrl J'})"
                aria-keyshortcuts={mac ? "Meta+J" : "Control+J"}
                onclick={() => void showInPage()}>Show in page</button
              >
            {/if}
            <button
              class="tool"
              title="Find in the source, and replace ({mac ? '⌘F' : 'Ctrl F'})"
              aria-keyshortcuts={mac ? "Meta+F" : "Control+F"}
              onclick={() => editor?.find()}>Find</button
            >
            <button
              class="tool"
              aria-pressed={editing.wrap}
              title={editing.wrap
                ? "Long lines go on under themselves; press to keep each on one line"
                : "Each line is kept on one line, and the source scrolls sideways; press to wrap"}
              onclick={() => chooseEditing("wrap", !editing.wrap)}>Wrap</button
            >
            {#if writing}
              <button
                class="tool"
                data-testid="paper-spelling"
                data-list={spelt?.list ?? ""}
                aria-pressed={editing.spelling}
                title={spellingWords(editing.spelling, spelt, unfetched, offline.newer)}
                onclick={() => chooseEditing("spelling", !editing.spelling)}>Spelling</button
              >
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
              language={source === path ? "typst" : "plain"}
              wrap={editing.wrap}
              findable
              onshow={source === path ? (line, column) => void showInPage(line, column) : undefined}
              onchange={(text) => workspace.edit(source, text)}
              onrun={() => void workspace.run()}
              oncursor={(line) => (workspace.cursor = { path: source, line })}
              said={atLines}
              reveal={workspace.reveal?.path === source ? workspace.reveal : null}
            />
          {/key}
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
                >{outcome === null ? "" : pagesWords(pages.length)}</span
              >
              <span class="gap"></span>
              <button
                class="view"
                aria-pressed={size === "fit"}
                onclick={() => workspace.setPageSize("fit")}
                title="Draw the page to the width of this pane">Fit width</button
              >
              <button
                class="view step"
                aria-label="Smaller page"
                title="A size smaller"
                disabled={percent <= PAGE_SIZE.least}
                onclick={() => workspace.setPageSize(pageSizeStep(percent, -1))}>−</button
              >
              <span class="percent" aria-live="polite" data-testid="paper-size">{percent}%</span>
              <button
                class="view step"
                aria-label="Larger page"
                title="A size larger"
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
          >
            {#if live === null}
              {#if fetching.state === "fetching"}
                <progress
                  max="100"
                  value={fetching.progress === null ? 0 : share(fetching.progress)}
                  aria-label="How much of Typst has been fetched"
                ></progress>
              {:else if fetching.state === "failed"}
                {#if mendOf(fetching) === "load-again"}
                  <button class="word strong" onclick={() => void loadAgain()}>Load again</button>
                {:else}
                  <button class="word strong" onclick={() => workspace.fetchPaper()}
                    >Try again</button
                  >
                {/if}
                {#if particularsOf(fetching) !== null}
                  <!-- What the server answered, for whoever is asked to report it: out of the
                       sentence, and closed until it is opened. -->
                  <details class="particulars" data-testid="paper-fetch-details">
                    <summary>Details</summary>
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
                          onclick={() => void workspace.goTo(source, one.line ?? 1)}
                          title="Go to this line of the source">{one.where}</button
                        >
                      {:else if one.go !== undefined}
                        {@const to = one.go}
                        <button
                          class="where"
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
              {#each pages as page, index (index)}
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
                  {#if live.shown[index] !== undefined}
                    <img
                      src={live.shown[index]}
                      alt="Page {index + 1} of {pages.length}"
                      draggable="false"
                    />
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
          <p class="typst" role="note" aria-live="polite" data-testid="paper-typst">
            {#if fetching.state !== "ready"}
              {fetchingWords(fetching, PAPER_TRAVELS, lasting)}
            {:else if outcome === null}
              Typst {fetching.typst} · setting the paper…
            {:else}
              Typst {fetching.typst} · set in {Math.max(1, Math.round(outcome.ms))} ms{live?.busy
                ? " · setting again…"
                : ""}
            {/if}
          </p>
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
  /* The length gives way first where the source is narrow: its end is cut, not the controls. */
  .length {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .length,
  .clear {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .clear {
    flex: none;
  }
  /* A small green circle, drawn: no text smaller than the app's least size. */
  .clear .dot {
    background: var(--ok);
    border-radius: 50%;
    display: inline-block;
    height: 7px;
    margin-right: 6px;
    vertical-align: 1px;
    width: 7px;
  }
  .problems {
    background: var(--error-soft);
    border: 0;
    border-radius: 6px;
    color: var(--error);
    cursor: pointer;
    flex: none;
    font: inherit;
    font-size: calc(13px * var(--ui-scale, 1));
    font-weight: 600;
    padding: 2px 8px;
    white-space: nowrap;
  }
  .tool {
    background: none;
    border: 0;
    border-radius: 6px;
    color: var(--ink-2);
    cursor: pointer;
    flex: none;
    font: inherit;
    font-size: calc(13.5px * var(--ui-scale, 1));
    padding: 3px 6px;
    white-space: nowrap;
  }
  .tool:hover:not(:disabled) {
    background: var(--soft);
  }
  .tool:disabled {
    color: var(--ink-3);
    cursor: default;
  }
  .tool[aria-pressed="true"] {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .tool:focus-visible,
  .problems:focus-visible {
    outline: 2px solid var(--accent);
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
  .view {
    background: none;
    border: none;
    border-radius: 6px;
    color: var(--ink-2);
    cursor: pointer;
    font: inherit;
    font-size: calc(13.5px * var(--ui-scale, 1));
    padding: 3px 6px;
    text-decoration: underline dashed var(--line-strong);
    text-underline-offset: 4px;
  }
  .view.step {
    min-width: 26px;
    text-decoration: none;
  }
  .view:hover:not(:disabled) {
    background: var(--soft);
  }
  .view:disabled {
    color: var(--ink-3);
    cursor: default;
  }
  .view[aria-pressed="true"] {
    color: var(--accent);
    font-weight: 600;
  }
  .view:focus-visible,
  .where:focus-visible {
    outline: 2px solid var(--accent);
  }
  .pages {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 14px 18px;
  }
  .typst {
    border-top: 1px solid var(--line);
    color: var(--ink-3);
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    padding: 6px 18px;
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
    cursor: pointer;
    width: fit-content;
  }
  .particulars summary:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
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
    border-left: 3px solid var(--accent);
    color: var(--ink);
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
    padding: 2px 0 2px 10px;
  }
  /* A table or a figure whose script has changed since it wrote it: hatched, as a stale
     result is in the Script place, and said in words. */
  .lacking.stale {
    background: repeating-linear-gradient(
      135deg,
      transparent 0 6px,
      color-mix(in srgb, var(--warning) 9%, transparent) 6px 12px
    );
    border-left-color: var(--warning);
    padding: 4px 8px 4px 10px;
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
    border-left: 3px solid var(--error);
    color: var(--ink-2);
    display: flex;
    gap: 8px;
    padding: 2px 0 2px 10px;
  }
  .told li + li {
    margin-top: 4px;
  }
  .told li.warning {
    border-left-color: var(--warning);
  }
  /* The offer to make the file of references the settings name. */
  .make {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: 6px;
    color: var(--accent);
    cursor: pointer;
    font: inherit;
    font-weight: 600;
    margin-left: 4px;
    padding: 1px 8px;
  }
  .unmade {
    color: var(--error);
    margin-left: 6px;
  }
  .told .where {
    background: none;
    border: 0;
    border-radius: 5px;
    color: var(--ink-3);
    flex: none;
    font: inherit;
    padding: 0;
    white-space: nowrap;
  }
  .told button.where {
    color: var(--accent);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  /* The headings of the paper, by level, each with its line; the one the cursor is under marked. */
  .outline {
    list-style: none;
    margin: 0;
    padding: 0 0 10px;
  }
  .go {
    align-items: baseline;
    background: none;
    border: 0;
    color: var(--ink-2);
    cursor: pointer;
    display: flex;
    font: inherit;
    font-size: calc(13.5px * var(--ui-scale, 1));
    gap: 8px;
    padding: 4px 12px 4px 14px;
    text-align: left;
    width: 100%;
  }
  .go:hover:not(:disabled) {
    background: var(--soft);
  }
  .go:disabled {
    cursor: default;
  }
  .go:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .go.on {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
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
    border-radius: 0 0 0 6px;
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
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 500;
    letter-spacing: 0.05em;
    margin: 22px 0 6px;
    text-transform: uppercase;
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
  .paper {
    background: none;
    border: 0;
    border-radius: 6px;
    color: var(--accent);
    cursor: pointer;
    font-size: calc(13.5px * var(--ui-scale, 1));
    padding: 4px 6px;
    text-align: left;
  }
  .paper:hover {
    background: var(--soft);
  }
  .paper:focus-visible,
  .word:focus-visible,
  input:focus-visible {
    outline: 2px solid var(--accent);
  }
  .quiet {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
  }
  p.quiet {
    margin: 0;
    padding: 6px 14px 12px;
  }
  /* The paper's path gives way where the bar is narrow: its end is cut, not its neighbours. */
  .path {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* The switch between the paper's writing and its settings keeps its width. */
  .sources {
    display: inline-flex;
    flex: none;
    gap: 2px;
  }
  .gap {
    flex: 1;
  }
  .word {
    background: none;
    border: 0;
    border-radius: 6px;
    color: var(--ink-2);
    cursor: pointer;
    flex: none;
    font: inherit;
    white-space: nowrap;
    font-size: calc(13.5px * var(--ui-scale, 1));
    padding: 3px 8px;
  }
  .word:hover:not(:disabled) {
    background: var(--soft);
  }
  .word.strong {
    border: 1px solid var(--line-strong);
    color: var(--ink);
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
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: 6px;
    color: var(--ink);
    font-size: calc(13px * var(--ui-scale, 1));
    padding: 4px 8px;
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
