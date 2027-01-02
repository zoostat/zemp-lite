<script lang="ts">
  // Past runs (release 0.5, step 25; open decision #247, K7; the mockup of 0.5): the runs the
  // engine has recorded in the project, the latest first, and of the run chosen its record,
  // what it printed, and how it differs from the run before it of the same script. The engine
  // reads its own records, as `zeff runs list`, `show` and `diff` read them, and what is
  // shown of a record and of a comparison is the engine's own text. Nothing is run, and
  // nothing is changed.
  import { compareWhy, outputWhy } from "./past-runs";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  const shown = $derived(workspace.pastRuns);
  const chosen = $derived(workspace.pastRunChosen);
  const view = $derived(shown?.view ?? null);
  let dialog = $state<HTMLElement | null>(null);

  // The window has the focus, so that Escape reaches it: when it opens, and again whenever
  // the control that had the focus is gone (the buttons leave when a run is opened, and
  // are off while the engine is asked).
  $effect(() => {
    void view;
    void shown?.asking;
    if (dialog !== null && !dialog.contains(document.activeElement)) dialog.focus();
  });

  const noOutput = $derived(outputWhy(chosen));
  const noCompare = $derived(compareWhy(chosen));
  const waiting = $derived(shown?.asking === true ? "The engine is being asked" : "");

  /** What the window is of, under its name. */
  const about = $derived.by(() => {
    if (view === null) return "from the run records of this project";
    if (view.kind === "compared") {
      return `${view.first.script}, the run of ${view.first.began} against the run of ${view.second.began}`;
    }
    return `${view.run.script}, the run of ${view.run.began}${view.kind === "output" ? ", as it was then. Nothing is run again" : ""}`;
  });

  function back(): void {
    if (shown !== null) shown.view = null;
  }

  function help(): void {
    workspace.closePastRuns();
    void workspace.showHelpStop({ kind: "using", page: "past-runs" });
  }
</script>

{#if shown !== null}
  <div class="veil" role="presentation" onclick={() => workspace.closePastRuns()}></div>
  <div
    class="past"
    role="dialog"
    aria-modal="true"
    aria-label="Past runs"
    tabindex="-1"
    bind:this={dialog}
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (view === null) workspace.closePastRuns();
        else back();
      }
    }}
  >
    <header>
      <h2>
        {view === null
          ? "Past runs"
          : view.kind === "record"
            ? "The record of a run"
            : view.kind === "output"
              ? "What a run printed"
              : "Two runs compared"}
      </h2>
      <span class="grow"></span>
      {#if view !== null}
        <button data-kind="tool" onclick={back}>Back to the runs</button>
      {/if}
      <button data-kind="tool" onclick={() => workspace.closePastRuns()}>Close</button>
    </header>
    <p class="about" data-testid="past-about">{about}</p>
    {#if shown.problem !== ""}
      <p class="about" role="alert" data-testid="past-problem">{shown.problem}</p>
    {/if}
    {#if view === null}
      {#if shown.reading}
        <p class="about" role="status">
          {workspace.running
            ? "A run is going. The list comes when it has ended, with its record."
            : "The engine is reading the records."}
        </p>
      {:else if shown.runs.length === 0}
        <p class="about" data-testid="past-none">
          No run is recorded in this project yet. A run of a whole script leaves a record: press
          Run, and it is listed here.
        </p>
      {:else}
        <ol class="runs" aria-label="The runs, the latest first" data-testid="past-list">
          {#each shown.runs as run (run.name)}
            <li>
              <button
                data-kind="row"
                aria-pressed={run.name === shown.chosen}
                onclick={() => (shown.chosen = run.name)}
                ondblclick={() => void workspace.openPastRun("record")}
              >
                <span class="began">{run.began}</span>
                <span class="mono script">{run.script}</span>
                <span class="went">{run.went}</span>
                <span class="num took">{run.took}</span>
                <span class="engine">{run.engine}</span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}
      <footer>
        <button
          data-kind="form"
          disabled={noOutput !== "" || waiting !== ""}
          title={noOutput !== "" ? noOutput : waiting !== "" ? waiting : undefined}
          onclick={() => void workspace.openPastRun("output")}>Open its output</button
        >
        <button
          data-kind="form"
          disabled={chosen === null || waiting !== ""}
          title={chosen === null ? "Choose a run first" : waiting !== "" ? waiting : undefined}
          onclick={() => void workspace.openPastRun("record")}>Its record</button
        >
        <button
          data-kind="form"
          disabled={noCompare !== "" || waiting !== ""}
          title={noCompare !== ""
            ? noCompare
            : waiting !== ""
              ? waiting
              : "With the run before it of the same script"}
          onclick={() => void workspace.openPastRun("compared")}>Compare with the run before</button
        >
        <span class="grow"></span>
        <button data-kind="link" onclick={help}>What a run record holds</button>
      </footer>
    {:else if view.kind === "output"}
      {#if !view.whole}
        <p class="about" data-testid="past-changed">
          The script has changed since this run, so each statement is named by the lines it had
          then, and only those that printed or said something are listed.
        </p>
      {/if}
      <div class="printed" data-testid="past-output">
        {#each view.parts as part, at (at)}
          <section class:skipped={!part.ran}>
            {#if part.source !== null}
              <pre class="mono source">{part.source}</pre>
            {:else}
              <h3>{part.at}</h3>
            {/if}
            {#if !part.ran}<p class="about">not run</p>{/if}
            {#if part.printed !== ""}<pre class="mono out">{part.printed}</pre>{/if}
            {#if part.said !== ""}<pre class="mono said">{part.said}</pre>{/if}
          </section>
        {/each}
        {#if view.parts.length === 0}
          <p class="about">The run printed nothing and said nothing.</p>
        {/if}
      </div>
    {:else}
      <pre class="mono text" data-testid="past-text">{view.text}</pre>
    {/if}
  </div>
{/if}

<style>
  .veil {
    background: rgb(0 0 0 / 0.25);
    inset: 0;
    position: fixed;
    z-index: 40;
  }
  .past {
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-shadow: var(--menu-shadow);
    display: flex;
    flex-direction: column;
    gap: 8px;
    left: 50%;
    max-height: 84vh;
    max-width: 94vw;
    outline: none;
    padding: 14px 18px 16px;
    position: fixed;
    top: 8vh;
    transform: translateX(-50%);
    width: 760px;
    z-index: 41;
  }
  header,
  footer {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .grow {
    flex: 1;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  h3 {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  .about {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
  }
  .runs {
    border: 1px solid var(--line);
    border-radius: var(--corner);
    flex: 1;
    list-style: none;
    margin: 0;
    min-height: 90px;
    overflow: auto;
    padding: 0;
  }
  .runs li + li {
    border-top: 1px solid var(--line);
  }
  .runs button {
    column-gap: 12px;
    display: grid;
    font-size: calc(13px * var(--ui-scale, 1));
    grid-template-columns: 12.5em minmax(0, 1fr) auto auto;
    padding: 5px 10px;
    row-gap: 1px;
    text-align: left;
    width: 100%;
  }
  /* The moment may take two lines: it stands beside both lines of the run, and parts neither. */
  .began {
    font-weight: 600;
    grid-column: 1;
    grid-row: 1 / span 2;
  }
  .script {
    grid-column: 2;
    grid-row: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .went {
    color: var(--ink-2);
    grid-column: 2;
    grid-row: 2;
  }
  .took,
  .engine {
    color: var(--ink-2);
    grid-row: 1;
  }
  .took {
    grid-column: 3;
    text-align: right;
  }
  .engine {
    grid-column: 4;
  }
  .text,
  .printed {
    background: var(--soft);
    border-radius: var(--corner);
    flex: 1;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    min-height: 120px;
    overflow: auto;
    padding: 10px 12px;
  }
  .text {
    white-space: pre;
  }
  .printed {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .printed section {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .printed pre {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    white-space: pre;
  }
  .source {
    font-weight: 600;
  }
  .out,
  .said {
    border-left: 2px solid var(--line-strong);
    padding-left: 10px;
  }
  .said {
    color: var(--ink-2);
  }
  .skipped .source {
    color: var(--ink-2);
    font-weight: 400;
  }
</style>
