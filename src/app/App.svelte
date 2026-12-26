<script lang="ts">
  // One window, one project (Zemp Specification, section 4). With no project open the window
  // shows the welcome screen; the project it has open is named in its address, after `#/p/`,
  // so that a reload comes back to the same project and a second tab can hold another.
  import { browserEngine, engineFiles, keepEngineFiles } from "../engine/browser";
  import { HELD } from "../engine/files";
  import { aheadOf, answeredByKeeper, lineOf, sparing, whenIdle } from "../paper/ahead";
  import { Papers } from "../paper/lazy";
  import { MemoryFolder, OpfsFolder } from "../project/folder";
  import { keepingOf, type Keeping } from "../project/keeping";
  import { Projects, type Project } from "../project/projects";
  import { SCRATCH_REMOVED } from "../project/scratch-old";
  import { Mine } from "../studies/mine";
  import { Studies } from "../studies/studies";
  import { browserStorage } from "../theme/theme.svelte";
  import { apartOf, type Apart } from "./apart";
  import ComputerNotice from "./ComputerNotice.svelte";
  import { goOn, tabStorage, tooNarrow, wentOn } from "./narrow";
  import NoProject from "./NoProject.svelte";
  import { keepApp, offline } from "./offline.svelte";
  import Start from "./Start.svelte";
  import { ENGINE_SHA256, VERSION } from "./version";
  import Welcome, { type Asking } from "./Welcome.svelte";
  import Workspace from "./Workspace.svelte";

  // Projects are kept in the browser's private file system; a browser that gives the page
  // none (a private window) keeps them for the life of the tab, and the welcome screen says so.
  let lasting = $state(true);
  // Whether the browser has agreed to keep that storage for good, or may clear it (Zemp
  // Specification, section 10; #117): it is asked once, when the first project is made.
  let keeping = $state<Keeping>("may-clear");
  const ASKED = "zemp-asked-to-keep";
  let projects = $state<Projects | null>(null);
  // The studies of the example projects are kept beside the projects, in the same storage
  // (release 0.4.1, step 19; open decision #433): a study is fetched from this page's own
  // address when its reader asks for it, and never before.
  let studies = $state<Studies | null>(null);
  let mine = $state<Mine | null>(null);

  /** A project was made: the browser is asked to keep the storage, the first time. */
  async function made(): Promise<void> {
    let ask = true;
    try {
      ask = localStorage.getItem(ASKED) === null;
      localStorage.setItem(ASKED, "1");
    } catch {
      // A browser that keeps no note is asked each time, which costs nothing.
    }
    keeping = await keepingOf(navigator.storage, lasting, ask);
  }
  // A window narrower than Zemp Lite is laid out for is told so, over the app, until the
  // visitor goes on or the window is made wider (open decision #243).
  let width = $state(window.innerWidth);
  let went = $state(wentOn(tabStorage()));
  function onwards(): void {
    goOn(tabStorage());
    went = true;
  }
  const engine = browserEngine();
  // The engine's language server runs in a worker of its own, so that typing never waits on a run.
  const language = browserEngine();
  // The Paper module: its files fetched ahead once the app has started, or when a paper is
  // first opened; then one module for the window.
  const papers = new Papers();

  /** The folder the address names, or `null`. */
  function named(): string | null {
    const found = /^#\/p\/([^/]+)$/.exec(window.location.hash);
    return found === null ? null : decodeURIComponent(found[1] as string);
  }

  // A first visit opens on the Start screen, which fetches, checks and starts the engine; the
  // browser then keeps the engine, and the next visit opens straight on the welcome screen.
  // What was opened is noted by the engine's digest, so that a new engine is started afresh.
  const STARTED = "zemp-started";
  const opened = `${VERSION} ${ENGINE_SHA256 ?? ""}`;
  function startedBefore(): boolean {
    try {
      return localStorage.getItem(STARTED) === opened;
    } catch {
      return false;
    }
  }
  let started = $state(startedBefore());
  /** Whether this load opened on the Start screen. */
  const startShown = !startedBefore();
  /** Whether this load removed an earlier release's Scratch project, which held nothing of its reader's. */
  let scratchRemoved = $state(false);
  function onstarted(): void {
    try {
      localStorage.setItem(STARTED, opened);
    } catch {
      // A browser that keeps nothing opens on the Start screen each time.
    }
    started = true;
  }

  // Once the app has started the browser is asked to keep it, so that it opens with no
  // network (release 0.4, step 18; open decision #247, K2): not before, since a first visit
  // is then still fetching the engine, which the keeping would fetch beside it.
  $effect(() => {
    if (started) keepApp();
  });

  // The engine's help pages and its sample datasets come after the start (release 0.5, step
  // 4; open decision #384, point 2): once the app has started and the page is at rest they
  // are fetched quietly, held to the build's digests, and given to the window's two engines
  // (an engine whose worker starts later is given what the window holds). Nothing is fetched
  // ahead where the browser is saving data: a page of Help or a script that wants one has it
  // fetched then. Where they did not come (no network), they are asked for again when the
  // browser says the network is back.
  let files: "not-yet" | "coming" | "here" = "not-yet";
  async function filesAhead(): Promise<void> {
    if (files !== "not-yet") return;
    files = "coming";
    try {
      await engineFiles.ahead();
      files = "here";
    } catch {
      files = "not-yet";
      return;
    }
    for (const one of [engine, language]) {
      for (const which of HELD) void one.bring(which).catch(() => undefined);
    }
    void keepEngineFiles();
  }
  $effect(() => {
    if (!started || sparing(lineOf(navigator))) return;
    void whenIdle().then(filesAhead);
    const again = () => void filesAhead();
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  });
  // A file fetched before the browser's keeper answered this page is asked for once more
  // through it, so that it is kept for work with no network; nothing travels twice.
  $effect(() => {
    const kept = offline.kept;
    if (kept !== "kept") return;
    void answeredByKeeper(kept).then(keepEngineFiles);
  });

  // And once the browser has done keeping it, the Paper module's files are fetched ahead, when
  // the page is at rest, unless the browser is saving data (release 0.4, step 19; open decision
  // #384, point 1): they pass through the keeper, which keeps them with the rest.
  let ahead = false;
  $effect(() => {
    const kept = offline.kept;
    if (ahead || aheadOf(started, kept, lineOf(navigator)) !== "fetch") return;
    ahead = true;
    void (async () => {
      await answeredByKeeper(kept);
      await whenIdle();
      await papers.fetchAhead();
    })();
  });

  let project = $state<Project | null>(null);
  let ready = $state(false);
  /** The welcome screen is to open with the new project's name asked for (`#/new`). */
  let naming = $state(false);
  /** The welcome screen is to show the page Example projects (`#/examples`). */
  let examples = $state(false);
  /**
   * Help or Settings, which need no project (release 0.4.1, step 20b; open decision #433, as
   * amended, point 3), as the address names one (`#/help/…`, `#/settings`): with no project
   * open, the place the window shows, with no project.
   */
  let apart = $state<Apart | null>(null);
  /**
   * The same, where the address was given while a project was open: that project shows the
   * place, once, and sets this down.
   */
  let apartAsked = $state<Apart | null>(null);

  async function follow(): Promise<void> {
    if (projects === null) {
      const kept = await OpfsFolder.open();
      lasting = kept !== null;
      const folder = kept ?? new MemoryFolder();
      projects = new Projects(folder, browserStorage());
      // The Scratch project of a release before 0.4.1 with nothing of its reader's in it is
      // removed, at the first start of this release in this browser, and one line says so
      // once (release 0.5, step 6; open decision #456, point 3): on the Start screen, or on
      // the screen of projects where this load showed no Start screen.
      try {
        scratchRemoved = await projects.removeUnchangedScratch(VERSION);
      } catch {
        // What could not be read is not removed.
      }
      // The notes of the Scratch project of earlier releases are read by nothing now.
      projects.forgetOldNotes();
      // A study is asked of the server itself, not of the browser's own store of what it has
      // fetched, so that a file that once came wrong is not handed back when it is asked for
      // again. (A study the keeper keeps is answered by the keeper, with no network.)
      studies = new Studies(folder, (url) => fetch(url, { cache: "reload" }));
      mine = new Mine(studies, projects, browserStorage());
      keeping = await keepingOf(navigator.storage, lasting, false);
    }
    naming = window.location.hash === "#/new";
    examples = window.location.hash === "#/examples";
    // An address of Help or of Settings. Given while a project is open, the project shows the
    // place and stays open: the address becomes the project's own again without a step of the
    // browser's history. (Until release 0.4.1, step 20b, an address of Help opened the Scratch
    // project, made first where the browser had none, whatever project was open.)
    const asked = apartOf(window.location.hash);
    if (asked !== null && project !== null) {
      apartAsked = asked;
      window.history.replaceState(null, "", `#/p/${encodeURIComponent(project.info.folder)}`);
      return;
    }
    // Given with no project open, the window shows the place with no project.
    const folder = named();
    if (
      (project !== null && project.info.folder !== folder) ||
      (apart !== null && asked === null)
    ) {
      // The project closes, or the window with no project does: the workers are ended, which
      // returns their memory to the browser.
      engine.close();
      language.close();
      papers.close();
    }
    apart = asked;
    project = folder === null ? null : await projects.open(folder);
    if (folder !== null && project === null) {
      // The address names a project that is not here.
      window.location.hash = "";
    }
    ready = true;
  }

  window.addEventListener("hashchange", () => void follow());
  void follow();

  function open(folder: string): void {
    asked = null;
    finishAsked = false;
    window.location.hash = `#/p/${encodeURIComponent(folder)}`;
  }

  /**
   * A question about the project open, asked from ⌘K in it (to rename, duplicate, delete it):
   * the project is closed and the start screen opens with the question in its row.
   */
  let asked = $state<Asking | null>(null);
  /** Finish on a shared computer, asked from ⌘K in a project (open decision #304, point 2). */
  let finishAsked = $state(false);
  function finish(): void {
    asked = null;
    finishAsked = true;
    window.location.hash = "";
  }
  function ask(kind: Asking["kind"]): void {
    if (project === null) return;
    asked = { kind, folder: project.info.folder };
    window.location.hash = "";
  }
</script>

<svelte:window bind:innerWidth={width} />

{#if tooNarrow(width) && !went}
  <ComputerNotice {width} ongo={onwards} />
{/if}
{#if !started}
  <Start {engine} onopen={onstarted} note={scratchRemoved ? SCRATCH_REMOVED : null} />
{:else if !ready || projects === null || studies === null || mine === null}
  <p class="waiting" role="status">Opening…</p>
{:else if project === null && apart !== null}
  <NoProject
    at={apart}
    {engine}
    {language}
    {projects}
    {lasting}
    {keeping}
    onclose={() => (window.location.hash = "")}
  />
{:else if project === null}
  {#key naming}
    <Welcome
      {projects}
      {studies}
      {mine}
      {examples}
      {lasting}
      {keeping}
      {naming}
      ask={asked}
      finishing={finishAsked}
      opening={scratchRemoved && !startShown ? SCRATCH_REMOVED : ""}
      onopen={open}
      onmade={() => void made()}
    />
  {/key}
{:else}
  {#key project.info.folder}
    <Workspace
      {project}
      {engine}
      {language}
      {papers}
      {keeping}
      {projects}
      {lasting}
      apart={apartAsked}
      onapart={() => (apartAsked = null)}
      onask={ask}
      onfinish={finish}
      onclose={() => {
        asked = null;
        finishAsked = false;
        window.location.hash = "";
      }}
    />
  {/key}
{/if}

<style>
  .waiting {
    color: var(--ink-3);
    padding: 24px;
  }
</style>
