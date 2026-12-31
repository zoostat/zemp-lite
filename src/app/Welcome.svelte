<script lang="ts" module>
  /** A question about a project, asked in its row of the start screen. */
  export interface Asking {
    kind: "rename" | "duplicate" | "delete";
    folder: string;
  }
</script>

<script lang="ts">
  // The projects screen (Zemp Specification, section 5; open decision #245, as completed on 28
  // November 2026; redrawn at release 0.3.1, step 12b, from the screen of #220, item 4). With
  // no project open: at the left a column of what can be done (a new project, a project's
  // zip, and a folder, which waits for the desktop app) with, at its
  // foot, the note on where the work is kept, the space the browser says the site uses and
  // **Export all projects**; and the projects of this browser as a table, the one opened last
  // first, each with its scripts, how its last run went, its size, when it was opened and
  // exported, and **Open**, **Export** and ⋯ at its end. A field over the table keeps the
  // rows whose name or script holds what is typed. Under the table stand the example projects
  // (release 0.4.1, step 19; open decision #433, as amended): five of the studies, drawn at
  // random when the page is loaded, each downloaded, opened or copied afresh from its row, and
  // **More**, which opens the page **Example projects**. That page is this screen with all
  // the studies in the place of the reader's projects, and **‹ All projects** to come back.
  // Under the examples three links lead into Help. There is no Scratch project (release
  // 0.4.1, step 20c; open decision #433, as amended, point 3): a browser with no project says
  // "None yet" in place of the table, and one it holds from an earlier release is a row as any
  // other. No watermark stands behind (it went at release 0.4.1, step 4). On a shared computer (release
  // 0.4, step 17; open decision #304) a second note under the first says that projects
  // belong to the browser, not to a person, with **Finish on a shared computer**: a band
  // above the table, a box on each row, and three steps, to save the projects ticked, then
  // remove them, then a closing line. A private window's second note says it is the safest
  // way.
  import { tick, untrack } from "svelte";
  import { adoptZip, zipRefusal } from "../project/from-zip";
  import type { Keeping } from "../project/keeping";
  import {
    ProjectError,
    when,
    type ProjectInfo,
    type ProjectRow,
    type Projects,
  } from "../project/projects";
  import { addressOf } from "../help/address";
  import Named from "../theme/Named.svelte";
  import FrontBar from "./FrontBar.svelte";
  import { filtered, lastRun, scriptNames, scriptsCount, sizeOf, usedOf } from "./projects-list";
  import RowMenu from "./RowMenu.svelte";
  import { exportedWords, exportedZip, exportedZips } from "./export-all";
  import { ENGINE } from "./version";
  import { lastBegun } from "./last-begun";
  import { SCRATCH_STAYS } from "../project/scratch-old";
  import Versions from "./Versions.svelte";
  import NetworkNote from "./NetworkNote.svelte";
  import { keptBytes } from "./offline.svelte";
  import { withoutTheApp } from "./offline";
  import { mayRemove, namesOf, projectsWord, toRemove, unsaved, type Pass } from "./finish";
  import { usualSettings } from "./finish.svelte";
  import Examples from "./Examples.svelte";
  import { STUDIES } from "../studies/list";
  import type { Mine } from "../studies/mine";
  import { FIVE } from "../studies/shown";
  import type { Studies } from "../studies/studies";

  let {
    projects,
    studies,
    mine,
    examples = false,
    lasting,
    keeping,
    naming: asked = false,
    onopen,
    onmade,
    ask = null,
    finishing: finishAsked = false,
    opening = "",
  }: {
    projects: Projects;
    /** The studies of the example projects, as this browser keeps them. */
    studies: Studies;
    /** Which project is the reader's own of each study. */
    mine: Mine;
    /** Whether the screen shows the page **Example projects** in the place of the projects. */
    examples?: boolean;
    /** Whether the screen opens asking for a new project's name. */
    naming?: boolean;
    /** Whether the browser keeps the projects after the tab is closed. */
    lasting: boolean;
    /** Whether the browser has agreed to keep the storage for good, or may clear it. */
    keeping: Keeping;
    onopen: (folder: string) => void;
    /** A project was made here: the browser is then asked to keep the storage. */
    onmade: () => void;
    /** A line the screen says as it opens, where the Start screen was not there to say it. */
    opening?: string;
    /** A question about a project the screen opens with: asked from ⌘K in that project. */
    ask?: Asking | null;
    /** Whether the screen opens with the band of a shared computer: asked from ⌘K. */
    finishing?: boolean;
  } = $props();

  let recent = $state<ProjectRow[]>([]);
  // svelte-ignore state_referenced_locally
  let naming = $state(asked);
  let name = $state("");
  let problem = $state("");
  const now = Date.now();

  // Whether the list has been read yet. Until it has, the screen shows neither the list nor
  // the card of a first visit: a visitor with projects is never told there is none.
  let read = $state(false);

  // The list is read after each thing done to a project, and only the reading begun last is
  // shown: one begun before a project was deleted may end after the one that followed.
  const readRows = lastBegun(
    () => projects.rows(),
    (rows) => (recent = rows),
  );
  async function refresh(): Promise<void> {
    try {
      await readRows();
    } finally {
      read = true;
    }
    void measured();
    // A project that is gone leaves no note of having been an example's (see `Mine`).
    void mine.tidy().catch(() => {});
  }
  void refresh();

  // The page Example projects and the way back (#433, amended, point 2). Each is an address of
  // its own, so the browser's Back comes back too. The column begins at its top each time,
  // and the button that leads back to where the reader was has the keyboard: **More** on the
  // way back, which brings the examples into view again. Where the reader came back to finish
  // on a shared computer, the band of finishing has it.
  let column = $state<HTMLElement | null>(null);
  let back = $state<HTMLButtonElement | null>(null);
  let more = $state<HTMLButtonElement | null>(null);
  let wasExamples: boolean | null = null;
  $effect(() => {
    const now = examples;
    if (wasExamples !== null && wasExamples !== now) {
      if (column !== null) column.scrollTop = 0;
      void tick().then(() => {
        if (now) back?.focus();
        else if (untrack(() => finishing)) document.getElementById("finish-heading")?.focus();
        else more?.focus();
      });
    }
    wasExamples = now;
  });
  /** How many studies there are, as a sentence begins with it. */
  const HOW_MANY =
    ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][
      STUDIES.length
    ] ?? String(STUDIES.length);
  /** A study became a project here: the browser is asked to keep it, and the list is read again. */
  function studyMade(): void {
    onmade();
    void refresh();
  }

  // The space the browser says the site uses: asked of the browser, and left out of the note
  // where it gives no number.
  let used = $state<ReturnType<typeof usedOf>>(null);
  async function measured(): Promise<void> {
    try {
      // The browser's figure is for the whole site: what the keeper holds of the app itself
      // (release 0.4, step 18) is not the projects', and is taken off.
      const [estimate, app] = await Promise.all([navigator.storage?.estimate?.(), keptBytes()]);
      used = usedOf(withoutTheApp(estimate, app));
    } catch {
      used = null;
    }
  }

  // The field over the table: the rows whose name, or a script's name, holds what is typed.
  let finding = $state("");
  const rows = $derived(filtered(recent, finding));
  // This browser has no project: the screen says so in place of the table, and the examples
  // stand under the words.
  const first = $derived(read && recent.length === 0);

  async function create(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    try {
      const made = await projects.create(name);
      onmade();
      onopen(made.folder);
    } catch (error) {
      problem =
        error instanceof ProjectError
          ? error.message
          : `The project could not be made: ${String(error)}`;
    }
  }

  /** What the screen last did with a project, said where a reader of the screen hears it. */
  let said = $state(untrack(() => opening));

  // A project being renamed, duplicated or deleted: asked in its
  // own row of the list (open decision #208; the owner's answers to questions 1 and 4).
  // svelte-ignore state_referenced_locally
  let asking = $state<Asking | null>(ask);
  /** The name typed, for a rename or a copy. */
  let answer = $state("");
  /** Why it cannot be done, as a sentence. */
  let refusal = $state("");
  /** How many files the project asked about holds, once counted. */
  let files = $state<number | null>(null);
  $effect(() => {
    const now = asking;
    refusal = "";
    files = null;
    if (now !== null && now.kind === "delete") {
      void projects.count(now.folder).then((count) => {
        if (asking === now) files = count;
      });
    }
  });

  /** What can be done with a project, from its row. */
  function actionsOf(project: ProjectInfo) {
    const ask = (kind: Asking["kind"]) => () => (asking = { kind, folder: project.folder });
    return [
      { name: "Rename", run: ask("rename") },
      { name: "Duplicate", run: ask("duplicate") },
      { name: "Export project", run: () => void exportOne(project) },
      { name: "Delete", run: ask("delete") },
    ];
  }

  /** The name a field first shows, all of it selected, ready to be typed over. */
  function whole(node: HTMLInputElement): void {
    answer = node.value;
    node.focus();
    node.select();
  }

  async function answered(event: SubmitEvent, project: ProjectInfo): Promise<void> {
    event.preventDefault();
    if (asking === null) return;
    try {
      if (asking.kind === "rename") {
        const now = await projects.rename(project.folder, answer);
        said = `${project.name} renamed to ${now.name}`;
      } else {
        const copy = await projects.duplicate(project.folder, answer);
        onmade();
        said = `${project.name} copied as ${copy.name}`;
      }
      asking = null;
      await refresh();
    } catch (error) {
      refusal = error instanceof ProjectError ? error.message : String(error);
    }
  }

  async function removed(project: ProjectInfo): Promise<void> {
    try {
      await projects.remove(project.folder);
      said = `${project.name} deleted`;
      asking = null;
      await refresh();
    } catch (error) {
      refusal = error instanceof ProjectError ? error.message : String(error);
    }
  }

  function leave(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      asking = null;
    }
  }

  function keep(node: HTMLButtonElement): void {
    node.focus();
  }

  /** Give a project to the computer as a zip, without opening it: the zip's name, or none. */
  const exported = (info: ProjectInfo) => exportedZip(projects, info);

  /** **Export** of a row, and **Export project** of its menu. */
  async function exportOne(info: ProjectInfo): Promise<void> {
    try {
      const name = await exported(info);
      if (name !== null) said = `${info.name} exported as ${name}`;
      await refresh();
    } catch (error) {
      said = error instanceof Error ? error.message : String(error);
    }
  }

  /**
   * **Export all projects**: every project of this browser, whatever the field over the
   * table keeps, each as a zip of its own, one after another.
   */
  let exporting = $state(false);
  async function exportAll(): Promise<void> {
    if (exporting) return;
    exporting = true;
    try {
      const names = await exportedZips(projects, recent, (words) => (said = words));
      said = exportedWords([...names.values()]);
      await refresh();
    } catch (error) {
      said = error instanceof Error ? error.message : String(error);
    } finally {
      exporting = false;
    }
  }

  let zipChooser = $state<HTMLInputElement | null>(null);
  /** Why a zip chosen was not opened, in a sentence. */
  let zipProblem = $state("");

  /**
   * Open a zip as a new project (open decisions #208 and #117): a project's zip, as **Export
   * project** writes one, or a replication package, as `zeff export replication` writes one.
   * The zip is read and proved whole before anything is written, and what cannot be opened
   * is said in a sentence.
   */
  async function openZip(file: File): Promise<void> {
    zipProblem = "";
    try {
      const device = (navigator as { deviceMemory?: number }).deviceMemory;
      const archive = new Uint8Array(await file.arrayBuffer());
      const made = await adoptZip(projects, archive, file.name, device);
      onmade();
      onopen(made.folder);
    } catch (error) {
      zipProblem = zipRefusal(error);
    }
  }

  async function zipChosen(): Promise<void> {
    const file = zipChooser?.files?.[0];
    if (zipChooser !== null) zipChooser.value = "";
    if (file !== undefined) await openZip(file);
  }

  // A zip dropped on the page is opened as one chosen is (release 0.5, step 30; open decision
  // #117). Only a drag of files is taken, so that a text dragged within the page is left alone.
  /** Whether files are being dragged over the page. */
  let dropping = $state(false);
  // A drag enters and leaves each part of the page it passes over, so the parts it is in are
  // counted: it has left the window when it is in none.
  let within = 0;
  const carriesFiles = (event: DragEvent): boolean =>
    [...(event.dataTransfer?.types ?? [])].includes("Files");

  function dragEntered(event: DragEvent): void {
    if (!carriesFiles(event)) return;
    within += 1;
    dropping = true;
  }

  function dragOver(event: DragEvent): void {
    if (!carriesFiles(event)) return;
    // Taken, so that the browser does not open the file in the place of the app.
    event.preventDefault();
    if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "copy";
  }

  function dragLeft(event: DragEvent): void {
    if (!carriesFiles(event)) return;
    within = Math.max(0, within - 1);
    if (within === 0) dropping = false;
  }

  async function dropped(event: DragEvent): Promise<void> {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    within = 0;
    dropping = false;
    const files = [...(event.dataTransfer?.files ?? [])];
    const zip = files.find((file) => /\.zip$/i.test(file.name));
    if (zip !== undefined) {
      await openZip(zip);
    } else if (files.length > 0) {
      zipProblem = `What is dropped here is opened as a project, so it must be a zip: a project's zip or a replication package. ${files[0]?.name ?? ""} is not one.`;
    }
  }

  function focus(node: HTMLInputElement): void {
    node.focus();
  }

  /**
   * A press on a row opens its project, unless it is on a control of the row; while finishing
   * on a shared computer, it ticks the row or takes its tick off.
   */
  function rowPressed(event: MouseEvent, folder: string): void {
    const at = event.target as HTMLElement | null;
    if (at?.closest("button, a, input, form, [role='menu']") !== null) return;
    if (finishing) tickOne(folder, !ticked.includes(folder));
    else onopen(folder);
  }

  // Finishing on a shared computer (#304, point 2): the band, the projects ticked in the table
  // by their folders, the zips saved in this pass, and, once removed, the names removed.
  // svelte-ignore state_referenced_locally
  let finishing = $state(finishAsked);
  let ticked = $state<string[]>([]);
  let saved = $state<Record<string, string>>({});
  let settingsBack = $state(false);
  let working = $state(false);
  let removedNow = $state<string[] | null>(null);
  let settingsWent = $state(false);
  const pass: Pass = $derived({
    ticked: new Set(ticked),
    saved: new Map(Object.entries(saved)),
  });
  /** Every project of this browser, in the table's order, whatever the field keeps. */
  const order = $derived(recent.map((project) => project.folder));
  const nameOf = (folder: string) =>
    recent.find((project) => project.folder === folder)?.name ?? folder;
  const tickedNames = $derived(order.filter((folder) => ticked.includes(folder)).map(nameOf));
  const toSave = $derived(unsaved(pass, order));
  const savedZips = $derived(
    order.flatMap((folder) =>
      ticked.includes(folder) && folder in saved ? [saved[folder] ?? ""] : [],
    ),
  );

  /** The band's heading takes the focus, where a reader of the screen hears it. */
  const toBand = () => void tick().then(() => document.getElementById("finish-heading")?.focus());
  // Asked from ⌘K: the screen opens with the band (the screen is made anew for each asking).
  // svelte-ignore state_referenced_locally
  if (finishAsked) toBand();

  function startFinishing(): void {
    finishing = true;
    // The band stands over the reader's projects: from the page of examples, the screen goes
    // back to them, and the band has the keyboard once it is there.
    if (examples) window.location.hash = "";
    else toBand();
  }

  function stopFinishing(): void {
    finishing = false;
    ticked = [];
    saved = {};
    removedNow = null;
  }

  function tickOne(folder: string, on: boolean): void {
    removedNow = null;
    ticked = on ? [...ticked, folder] : ticked.filter((one) => one !== folder);
  }

  /** Step 1: each project ticked and not yet saved, as a zip as Export project writes it. */
  async function saveTicked(): Promise<void> {
    if (working) return;
    working = true;
    try {
      for (const folder of toSave) {
        const info = recent.find((project) => project.folder === folder);
        if (info === undefined) continue;
        said = `Saving ${info.name} as a zip`;
        const name = await exportedZip(projects, info);
        if (name === null) {
          said = `${info.name} could not be saved: it is no longer in this browser`;
          return;
        }
        saved = { ...saved, [folder]: name };
      }
      said = `Saved: ${namesOf(savedZips)}`;
      await refresh();
    } catch (error) {
      said = error instanceof Error ? error.message : String(error);
    } finally {
      working = false;
    }
  }

  /** Step 2: the projects ticked and saved in this pass, off this browser; no other. */
  async function removeTicked(): Promise<void> {
    const going = toRemove(pass, order);
    if (working || going.length === 0) return;
    working = true;
    const names: string[] = [];
    try {
      for (const folder of going) {
        const name = nameOf(folder);
        await projects.remove(folder);
        names.push(name);
      }
      settingsWent = settingsBack;
      if (settingsBack) usualSettings();
      said = `${projectsWord(names.length)} removed from this browser: ${namesOf(names)}`;
    } catch (error) {
      said = error instanceof Error ? error.message : String(error);
    } finally {
      ticked = [];
      saved = {};
      removedNow = names;
      working = false;
      await refresh();
    }
  }

  // **How to keep work apart ›**: the page of Help "On a shared computer" (release 0.4, step 27).
  const APART = addressOf({ kind: "using", page: "on-a-shared-computer" });

  // The three links under the examples (release 0.4.1, step 20c, after the mockup of 0.5):
  // into Help, which opens with no project open (step 20b). The first is the engine's own
  // page of the language on projects.
  const WHAT = addressOf({ kind: "language", name: "Projects, scripts and seeds" });
  const COMING = addressOf({ kind: "coming" });
  const KEYS = addressOf({ kind: "using", page: "keyboard-shortcuts" });
</script>

<!-- What is asked of a project, under its row: a new name, or whether to delete it. -->
{#snippet question(project: ProjectRow, now: Asking)}
  {#if now.kind === "rename" || now.kind === "duplicate"}
    <form class="row" onsubmit={(event) => void answered(event, project)}>
      <input
        data-kind="field"
        value={now.kind === "rename" ? project.name : `${project.name} copy`}
        use:whole
        aria-label={now.kind === "rename"
          ? `The new name of ${project.name}`
          : `The name of the copy of ${project.name}`}
        autocomplete="off"
        maxlength="80"
        oninput={(event) => {
          answer = event.currentTarget.value;
          refusal = "";
        }}
        onkeydown={leave}
      />
      <button data-kind="filled" type="submit"
        >{now.kind === "rename" ? "Rename" : "Duplicate"}</button
      >
      <button type="button" data-kind="form" onclick={() => (asking = null)}>Cancel</button>
    </form>
  {:else}
    <div class="confirm" role="group" aria-label={`Delete ${project.name}?`}>
      <p>
        Delete {project.name}{files === null || files === 0
          ? ""
          : files === 1
            ? " and the file in it"
            : ` and the ${files} files in it`}? It cannot be brought back.
      </p>
      <div class="row">
        <button data-kind="form" onkeydown={leave} onclick={() => void exportOne(project)}
          >Export project first</button
        >
        <button data-kind="form" data-danger onkeydown={leave} onclick={() => void removed(project)}
          >Delete</button
        >
        <button data-kind="form" use:keep onkeydown={leave} onclick={() => (asking = null)}
          >Keep</button
        >
      </div>
    </div>
  {/if}
  {#if refusal}<p class="problem" role="alert">{refusal}</p>{/if}
{/snippet}

<!-- Finish on a shared computer (#304, point 2): in the page, above the table, not a dialog.
     Three steps: save the projects ticked; only then remove them, with the settings' box; and
     the closing line. -->
{#snippet band()}
  {@const count = ticked.length}
  {@const done = removedNow !== null && count === 0}
  <section class="finish" aria-labelledby="finish-heading">
    <div class="finish-head">
      <h3 id="finish-heading" tabindex="-1">Finish on a shared computer</h3>
      <button data-kind="tool" onclick={stopFinishing}>Close</button>
    </div>
    <p class="finish-about">
      Tick your own projects in the table, save them, then take them off this browser so the next
      person does not see them. Nothing is removed until it has been saved.
    </p>
    <ol class="steps">
      <li class="step" class:now={!done && (count === 0 || toSave.length > 0)}>
        <h4><i>{count > 0 && toSave.length === 0 ? "✓" : "1."}</i>Save your projects</h4>
        {#if count === 0}
          <p>
            {recent.length === 0
              ? "This browser keeps no project."
              : "Tick yours in the table: the browser cannot tell whose is whose."}
          </p>
        {:else}
          {#if savedZips.length > 0}
            <p>Saved as {savedZips.length === 1 ? "a zip" : `${savedZips.length} zips`}:</p>
            <ul class="zips" data-testid="finish-zips">
              {#each savedZips as zip (zip)}<li class="mono">{zip}</li>{/each}
            </ul>
          {/if}
          {#if toSave.length > 0}
            <p>
              {count} ticked: {namesOf(tickedNames)}. Each is saved as a zip, to your USB stick,
              drive or downloads.
            </p>
            <button
              data-kind="filled"
              disabled={working}
              title={working ? "The projects ticked are being saved or removed" : undefined}
              onclick={() => void saveTicked()}>Save {projectsWord(toSave.length)}</button
            >
          {/if}
        {/if}
      </li>
      <li class="step" class:now={mayRemove(pass)}>
        <h4><i>{done ? "✓" : "2."}</i>Take them off this browser</h4>
        <p>
          {count === 0 ? "The projects ticked are" : `The ${projectsWord(count)} ticked are`} removed
          from this browser. The zips you saved keep them.
        </p>
        <label class="check">
          <input
            type="checkbox"
            bind:checked={settingsBack}
            disabled={working}
            title={working ? "The projects ticked are being saved or removed" : undefined}
          />
          Also put the settings back to the usual ones
        </label>
        {#if done}
          <p class="removed" data-testid="finish-removed">
            Removed: {namesOf(removedNow ?? [])}
          </p>
        {:else}
          <button
            data-kind="form"
            data-danger
            disabled={!mayRemove(pass) || working}
            title={working
              ? "The projects ticked are being saved or removed"
              : mayRemove(pass)
                ? "Remove the projects ticked from this browser"
                : "Save the projects ticked first: nothing is removed until it has been saved"}
            onclick={() => void removeTicked()}
            >{count === 0 ? "Remove" : `Remove ${projectsWord(count)}`}</button
          >
        {/if}
      </li>
      <li class="step" class:now={done}>
        <h4><i>3.</i>Done</h4>
        {#if done}
          <p data-testid="finish-done">
            <b>Nothing of yours is left in this browser{settingsWent ? "" : " but the settings"}.</b
            >
            You can close the tab. Next time, open your zip with
            <b>Open project</b>, here or on any computer.
          </p>
        {:else}
          <p>Close the tab when this says so.</p>
        {/if}
      </li>
    </ol>
  </section>
{/snippet}

<!-- A zip dropped anywhere on the window is opened (open decision #117). -->
<svelte:window
  ondragenter={dragEntered}
  ondragover={dragOver}
  ondragleave={dragLeft}
  ondrop={dropped}
/>

<div class="screen">
  <FrontBar heading>
    <span class="report"
      >Something wrong? In a project, press ⌘K and choose <b>Report a problem</b></span
    >
    <!-- Help and Settings need no project (release 0.4.1, step 20b; open decision #433, as
         amended, point 3): each opens from here, at its own address. -->
    <nav class="apart" aria-label="Help and Settings">
      <a data-kind="link" href="#/help">Help</a>
      <a data-kind="link" href="#/settings">Settings</a>
    </nav>
  </FrontBar>
  <main class="body" class:dropping>
    <section class="side" aria-label="Start">
      <h2 class="over">Start</h2>
      {#if naming}
        <form class="naming" onsubmit={create}>
          <label for="project-name">The name of the new project</label>
          <input
            id="project-name"
            data-kind="field"
            bind:value={name}
            use:focus
            autocomplete="off"
            maxlength="80"
            oninput={() => (problem = "")}
          />
          <div class="row">
            <button data-kind="filled" type="submit">Create</button>
            <button
              type="button"
              data-kind="form"
              onclick={() => {
                naming = false;
                problem = "";
              }}>Cancel</button
            >
          </div>
          {#if problem}<p class="problem" role="alert"><Named text={problem} /></p>{/if}
        </form>
      {:else}
        <button class="act" data-kind="row" onclick={() => (naming = true)}>
          <span class="what">New project</span>
          <span class="about">An empty project with a first script</span>
        </button>
      {/if}
      <button class="act" data-kind="row" onclick={() => zipChooser?.click()}>
        <span class="what">Open project</span>
        <span class="about"
          >A project's zip or a replication package: choose it, or drop it on this page</span
        >
      </button>
      <button
        class="act off"
        data-kind="row"
        disabled
        title="A folder on this computer is opened by the desktop app, not in a browser"
      >
        <span class="what">Open folder <span class="tag">(desktop app)</span></span>
        <span class="about">A project folder on this computer</span>
      </button>
      <input
        bind:this={zipChooser}
        type="file"
        accept=".zip,application/zip"
        hidden
        onchange={zipChosen}
        aria-label="A project's zip to open"
      />
      {#if zipProblem}<p class="problem" role="alert"><Named text={zipProblem} /></p>{/if}

      <div class="store" class:not={!lasting} data-testid="kept">
        <p>
          {#if lasting}
            <b>Kept in this browser.</b>
            {#if used !== null}<span data-testid="used">{used.words}.</span>{/if}
            Clearing the site's data removes the projects{keeping === "kept"
              ? ", and the browser has agreed not to clear it on its own"
              : ", and the browser may clear it when the computer runs short of room"}. Export the
            ones you keep.
          {:else}
            <b class="warn">Not kept.</b> This browser gives a page no private storage, so a project lasts
            only until this tab is closed. Export the ones you keep.
          {/if}
        </p>
        {#if lasting && used !== null && used.share !== null}
          <!-- How much of what the browser allows is used: the words above say the amount. -->
          <div class="usage" aria-hidden="true" data-testid="usage">
            <i style:width="{Math.max(2, Math.round(used.share * 100))}%"></i>
          </div>
        {/if}
        <button
          data-kind="tool"
          disabled={recent.length === 0 || exporting}
          title={recent.length === 0
            ? "There is no project to export"
            : exporting
              ? "The zips are being made"
              : "Save every project of this browser to this computer, each as a zip of its own"}
          onclick={() => void exportAll()}>Export all projects</button
        >
      </div>
      {#if lasting}
        <div class="shared" data-testid="shared-note">
          <p>
            <b>A shared computer?</b> Projects belong to this browser, not to a person: anyone who uses
            it sees them.
          </p>
          <button data-kind="view" aria-pressed={finishing} onclick={startFinishing}
            >Finish on a shared computer</button
          >
          <a class="quiet" data-kind="link" href={APART}>How to keep work apart ›</a>
        </div>
      {:else}
        <div class="shared private" data-testid="shared-note">
          <p>
            <b>On a shared computer</b> a private window is the safest way: nothing is left behind.
            Export your project before you close the tab, and open its zip next time with
            <b>Open project</b>.
          </p>
        </div>
      {/if}
    </section>

    <div class="main" bind:this={column}>
      {#if examples}
        <p class="back">
          <button bind:this={back} data-kind="tool" onclick={() => (window.location.hash = "")}
            >‹ All projects</button
          >
        </p>
        <section class="examples all" aria-labelledby="examples-heading">
          <h2 id="examples-heading">Example projects</h2>
          <p class="sub about">
            {HOW_MANY} complete studies: the data, the scripts, the figures and tables they write, and
            a paper that tells the history of the question and what was found. None is in this browser
            until you download it. From then on it works without a network, and it is yours to change.
          </p>
          <Examples list={STUDIES} {studies} {mine} {lasting} {onopen} onmade={studyMade} />
        </section>
      {:else}
        <section aria-label="Your projects">
          <div class="head">
            <div>
              <h2>Your projects</h2>
              <p class="sub" data-testid="project-count">
                {#if !read}
                  &nbsp;
                {:else if first}
                  None yet. Make a new one, or download one of the examples below and change it as
                  you like.
                {:else if recent.length === 1}
                  1 project. Press its row to open it.
                {:else}
                  {recent.length} projects, the last opened first. Press a row to open it.
                {/if}
              </p>
            </div>
            {#if read && !first}
              <input
                class="find"
                data-kind="field"
                type="search"
                bind:value={finding}
                aria-label="Find a project"
                placeholder="Find a project"
                autocomplete="off"
                spellcheck="false"
              />
            {/if}
          </div>
          {#if finishing}
            {@render band()}
          {/if}
          <!-- The table stands only where there is a project to list: with none, the words
               above say so and the examples follow. -->
          {#if read && !first}
            <table class="projects" class:finishing>
              <thead>
                <tr>
                  {#if finishing}<th scope="col" class="tick"><span class="hid">Ticked</span></th
                    >{/if}
                  <th scope="col">Project</th>
                  <th scope="col">Last run</th>
                  <th scope="col" class="num">Size</th>
                  <th scope="col">Opened</th>
                  <th scope="col">Exported</th>
                  <th scope="col"><span class="hid">What can be done</span></th>
                </tr>
              </thead>
              <tbody>
                {#each rows as project (project.folder)}
                  {@const ran = lastRun(project.ran)}
                  <!-- The keyboard opens a project by its name or by Open; the row answers the pointer. -->
                  <tr
                    class="project"
                    class:sel={finishing && ticked.includes(project.folder)}
                    onclick={(event) => rowPressed(event, project.folder)}
                  >
                    {#if finishing}
                      <td class="tick">
                        <input
                          type="checkbox"
                          aria-label="Tick {project.name}"
                          checked={ticked.includes(project.folder)}
                          disabled={working}
                          title={working
                            ? "The projects ticked are being saved or removed"
                            : undefined}
                          onchange={(event) => tickOne(project.folder, event.currentTarget.checked)}
                        />
                      </td>
                    {/if}
                    <th scope="row">
                      <!-- How many scripts it has; their names on resting over it (release
                           0.5, step 9; open decision #476, point 1). -->
                      <button
                        class="name"
                        data-kind="row"
                        title={project.scripts.length === 0
                          ? undefined
                          : scriptNames(project.scripts)}
                        onclick={() => onopen(project.folder)}
                      >
                        <b>{project.name}</b>
                        <small data-testid="row-scripts">{scriptsCount(project.scripts)}</small>
                      </button>
                      {#if project.earlier}
                        <!-- A Scratch project of a release before 0.4.1 that is still here
                             (open decision #456, point 3). -->
                        <small class="earlier" data-testid="row-earlier">{SCRATCH_STAYS}</small>
                      {/if}
                    </th>
                    <td><span class="chip {ran.tone}">{ran.words}</span></td>
                    <td class="num">{sizeOf(project.size)}</td>
                    <td>{when(project.opened, now)}</td>
                    <td>
                      {#if project.exported === null}
                        <span class="chip none">never</span>
                      {:else}
                        <span class="chip ok">{when(project.exported, now)}</span>
                      {/if}
                    </td>
                    <td class="acts">
                      <button data-kind="tool" onclick={() => onopen(project.folder)}
                        >Open <span class="hid">{project.name}</span></button
                      >
                      <button data-kind="tool" onclick={() => void exportOne(project)}
                        >Export <span class="hid">{project.name}</span></button
                      >
                      <RowMenu label="Actions for {project.name}" actions={actionsOf(project)} />
                    </td>
                  </tr>
                  {#if asking !== null && asking.folder === project.folder}
                    <tr class="asked">
                      <td colspan={finishing ? 7 : 6}>{@render question(project, asking)}</td>
                    </tr>
                  {/if}
                {/each}
                {#if rows.length === 0}
                  <tr class="nothing">
                    <td colspan={finishing ? 7 : 6} data-testid="none-found"
                      >No project is called “{finding.trim()}”, and none has a script of that name.</td
                    >
                  </tr>
                {/if}
              </tbody>
            </table>
          {/if}
          <p class="said" role="status"><Named text={said} /></p>
        </section>

        <section class="examples" aria-labelledby="examples-heading">
          <h2 id="examples-heading">Example projects</h2>
          <p class="sub about">
            Complete studies: the data, the scripts, the figures and tables they write, and a paper.
            None is in this browser until you download it.
          </p>
          <Examples list={FIVE} {studies} {mine} {lasting} {onopen} onmade={studyMade} />
          <p class="more">
            <button
              bind:this={more}
              data-kind="form"
              title="All the example projects"
              onclick={() => (window.location.hash = "#/examples")}>More</button
            >
          </p>
        </section>

        <!-- Three links into Help, which opens with no project (after the mockup of 0.5). -->
        <nav class="learn" aria-label="Where to begin">
          <p><a data-kind="link" href={WHAT}>What a project is</a></p>
          <p><a data-kind="link" href={COMING}>Coming from R or Stata</a></p>
          <p><a data-kind="link" href={KEYS}>Keyboard shortcuts</a></p>
        </nav>
      {/if}
    </div>
  </main>

  <footer class="bottom">
    <span class="state">No project open</span>
    <span class="gap"></span>
    <NetworkNote />
    <a class="counted" data-kind="link" href="/counted.html">What is counted</a>
    <span class="engine" data-testid="foot-engine"><Versions engine={ENGINE} /></span>
  </footer>
</div>

<style>
  .screen {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    position: relative;
  }
  .report {
    color: var(--ink-3);
    font-size: calc(13.5px * var(--ui-scale, 1));
  }
  .report b {
    color: var(--ink-2);
  }
  .apart {
    display: flex;
    font-size: calc(13.5px * var(--ui-scale, 1));
    gap: 14px;
  }
  /* Two columns: what can be done, and the projects; each moves by itself where it is long. */
  .body {
    display: grid;
    flex: 1;
    grid-template-columns: 260px minmax(0, 1fr);
    min-height: 0;
  }
  /* Files dragged over the page: the page says it takes them. */
  .body.dropping {
    outline: 2px dashed var(--accent);
    outline-offset: -6px;
  }
  .side {
    background: color-mix(in srgb, var(--softer) 88%, transparent);
    border-right: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    overflow: auto;
    padding: 22px 18px 16px;
  }
  /* Each part keeps its full height, and the pane scrolls as one where the window is too short
     (release 0.5, step 9; open decision #476, point 1): none is squeezed under the next. */
  .side > :global(*) {
    flex: none;
  }
  /* A plain heading, in sentence case (release 0.4.1, step 4; open decision #386, point 2). */
  .over {
    color: var(--ink-2);
    font: inherit;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 0 6px;
  }
  /* An entry of the Start list is a row of the sheet of the controls (release 0.4.1, step 2;
     open decision #425): a ground under the pointer, and the first no different from the
     others. Here it is placed, and what it holds is set. */
  .act {
    display: block;
    padding: 9px 12px;
    text-align: left;
    width: 100%;
  }
  .what {
    display: block;
    font-size: calc(14.5px * var(--ui-scale, 1));
    font-weight: 700;
  }
  .about {
    color: var(--ink-2);
    display: block;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.4;
    /* A short line wraps evenly, never one word alone on its last row (#232, P8). */
    text-wrap: balance;
  }
  /* The entry that waits for the desktop app: its words keep their contrast, and the dashed
     tag says why it does nothing here. */
  .act.off .what,
  .act.off .about {
    color: var(--ink-3);
  }
  /* What qualifies a name stands in brackets after it, in plain words: no box round it. */
  .tag {
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    white-space: nowrap;
  }
  .naming {
    background: var(--window);
    border: 1px solid var(--accent);
    border-radius: var(--corner);
    box-sizing: border-box;
    padding: 10px 12px 12px;
  }
  .naming label {
    display: block;
    font-size: calc(14.5px * var(--ui-scale, 1));
    font-weight: 700;
    margin-bottom: 8px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  /* The fields and the buttons of this screen are drawn by the sheet of the controls: a
     field, the one filled button of a form, form buttons, toolbar buttons. Here they are only
     placed. */
  .naming input {
    margin-bottom: 8px;
    min-width: 0;
    width: 100%;
  }
  .problem {
    color: var(--warning);
    font-size: calc(14px * var(--ui-scale, 1));
    margin: 8px 0 0;
  }
  /* Where the work is kept: after the Start list, not held to the foot of the window. */
  .store {
    border-top: 1px solid var(--line);
    margin-top: 12px;
    padding-top: 14px;
  }
  .store p {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.5;
    margin: 0;
  }
  .store b {
    color: var(--ink);
  }
  .store b.warn {
    color: var(--warning);
  }
  .usage {
    background: var(--line);
    border-radius: var(--corner);
    height: 6px;
    margin: 8px 0 2px;
    overflow: hidden;
  }
  .usage i {
    background: var(--ok);
    display: block;
    height: 100%;
  }
  /* The button's words stand under the words above it: its own padding is taken back. */
  .store button {
    margin: 6px 0 0 -9px;
  }
  /* The second note: a shared computer (#304, points 1 and 3). */
  .shared {
    background: var(--accent-soft);
    border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
    border-radius: var(--corner);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    margin-top: 10px;
    padding: 9px 10px;
  }
  .shared.private {
    background: var(--warning-soft);
    border-color: color-mix(in srgb, var(--warning) 45%, transparent);
  }
  .shared p {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0;
  }
  .shared b {
    color: var(--ink);
  }
  .shared button {
    margin: 5px 0 0 -8px;
  }
  .shared .quiet {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-top: 2px;
  }
  /* The band of Finish on a shared computer, above the table. */
  .finish {
    background: var(--accent-soft);
    border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
    margin: 0 0 14px;
    padding: 12px 16px 14px;
  }
  .finish-head {
    align-items: baseline;
    display: flex;
    justify-content: space-between;
  }
  .finish h3 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 0 4px;
  }
  .finish h3:focus {
    outline: none;
  }
  .finish-about {
    color: var(--ink-2);
    margin: 0 0 10px;
  }
  .steps {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .step {
    background: var(--window);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: 10px 12px;
  }
  .step.now {
    border-color: var(--accent);
  }
  .step h4 {
    align-items: center;
    display: flex;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 8px;
    margin: 0;
  }
  /* A step's number is a plain figure with its stop, not a badge. */
  .step h4 i {
    flex: none;
    font-style: normal;
  }
  .step p {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0;
  }
  .step p b {
    color: var(--ink);
  }
  .zips {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding-left: 18px;
  }
  .check {
    align-items: center;
    color: var(--ink-2);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 6px;
  }
  .step .removed {
    color: var(--ok);
    font-weight: 600;
  }
  th.tick,
  td.tick {
    padding-right: 0;
    width: 28px;
  }
  td.tick input {
    height: 16px;
    margin: 0;
    width: 16px;
  }
  /* A row ticked: a bar of the accent at its left, which leaves every word as legible. */
  tr.project.sel > td.tick {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .main {
    box-sizing: border-box;
    min-height: 0;
    min-width: 0;
    overflow: auto;
    padding: 24px 32px 20px;
  }
  .head {
    align-items: end;
    display: flex;
    gap: 16px;
    justify-content: space-between;
    margin-bottom: 14px;
  }
  h2 {
    font:
      500 30px/1.1 "Newsreader",
      serif;
    margin: 0 0 4px;
  }
  .sub {
    color: var(--ink-2);
    font-size: calc(14px * var(--ui-scale, 1));
    margin: 0;
  }
  .find {
    flex: 0 1 300px;
    min-width: 150px;
  }
  .find::placeholder {
    color: var(--ink-3);
  }
  table {
    border-collapse: collapse;
    font-size: calc(14px * var(--ui-scale, 1));
    width: 100%;
  }
  thead th {
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    padding: 8px 12px;
    text-align: left;
    white-space: nowrap;
  }
  tbody th,
  tbody td {
    border-bottom: 1px solid var(--line);
    font-weight: 400;
    padding: 10px 12px;
    text-align: left;
    vertical-align: middle;
    white-space: nowrap;
  }
  thead th.num,
  tbody td.num {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  tr.project {
    cursor: pointer;
  }
  tr.project:hover > * {
    background: var(--soft);
  }
  /* The name takes the room the other columns leave, and is cut where it has too little. */
  tbody th {
    max-width: 0;
    padding: 4px 6px;
    width: 100%;
  }
  /* A project's name is a row of the sheet of the controls, as high as its cell makes it. */
  .name {
    display: block;
    min-height: 0;
    padding: 6px;
    text-align: left;
    width: 100%;
  }
  .name b,
  .name small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name b {
    font-size: calc(15.5px * var(--ui-scale, 1));
    font-weight: 600;
  }
  .name small {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .earlier {
    color: var(--ink-2);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    padding: 0 6px 6px;
  }
  /* A state of a project is said in plain words, not in a chip: grey, and a warning or an
     error in its own colour (release 0.4.1, step 4; open decision #386, point 2). */
  .chip {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    font-weight: 400;
  }
  .chip.warning {
    color: var(--warning);
  }
  .chip.error {
    color: var(--error);
  }
  td.acts {
    padding-right: 4px;
    text-align: right;
  }
  .acts button {
    margin-left: 2px;
  }
  .acts :global(.more) {
    margin-left: 6px;
    vertical-align: middle;
  }
  /* A question about a project, under its row. */
  tr.asked td {
    background: var(--soft);
    padding: 10px 14px 12px;
    white-space: normal;
  }
  .asked .row {
    align-items: center;
  }
  .asked input {
    flex: 1;
    min-width: 0;
  }
  .confirm p {
    font-size: calc(15px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0 0 8px;
  }
  tr.nothing td {
    color: var(--ink-2);
    padding: 16px 12px;
    white-space: normal;
  }
  .said {
    color: var(--ink-2);
    font-size: calc(14px * var(--ui-scale, 1));
    margin: 8px 12px 0;
    min-height: 1.45em;
  }
  /* The example projects, under the reader's own, and on a page of their own. */
  .examples {
    margin-top: 34px;
  }
  .examples.all {
    margin-top: 0;
  }
  p.about {
    line-height: 1.45;
    margin-bottom: 14px;
    max-width: 820px;
  }
  .more {
    margin: 4px 0 0 12px;
  }
  .back {
    margin: -6px 0 12px -8px;
  }
  /* Three links under the examples: where to begin. */
  .learn {
    margin-top: 30px;
    max-width: 640px;
  }
  .learn p {
    margin: 0 0 10px 12px;
  }
  /* Said to a screen reader and not drawn: whose Open and whose Export a button is. */
  .hid {
    clip-path: inset(50%);
    height: 1px;
    overflow: hidden;
    position: absolute;
    white-space: nowrap;
    width: 1px;
  }
  .bottom {
    align-items: center;
    background: var(--window);
    border-top: 1px solid var(--line);
    color: var(--ink-3);
    display: flex;
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 18px;
    padding: 9px 32px;
  }
  .gap {
    flex: 1;
  }
  .bottom .engine {
    color: var(--ink-2);
  }
  /* A narrower window: a narrower left column, and less room round the table. */
  @media (max-width: 1180px) {
    .body {
      grid-template-columns: 236px minmax(0, 1fr);
    }
    .main {
      padding: 20px 20px 16px;
    }
    tbody td,
    thead th {
      padding-left: 8px;
      padding-right: 8px;
    }
  }
</style>
