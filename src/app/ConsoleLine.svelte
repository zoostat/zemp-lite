<script lang="ts">
  // The foot of the window, a status bar of parts (release 0.3.2, step 11; open decision #263,
  // as amended on 1 December 2026, option A): one bar of 26 pixels, the same in every place,
  // each part set off from the next by a hairline. From left to right: the console while it is
  // closed, one line that opens its pane (release 0.5, step 32; until then the line itself was
  // typed on here, and grew into a drawer); the run, one sentence (its light
  // went at release 0.4.1, step 4, with the other dots: open decision #425, point 4);
  // beside it a button that counts the errors and warnings on the script's lines and opens
  // the next (release 0.4, step 13), and **Run** where
  // the script has been edited since; space, where what was last done is said while no part
  // says it; the export; and the engine, named once.
  //
  // Until 0.3.2 the foot was a line of words: "in sync" after a dot, the run, its warnings, a
  // sentence on the browser's storage, "done". What each part says is `foot.ts`'s.
  import { drawnStatus, footCount, footExport, footedOf, footRun, type Footed } from "./foot";
  import { isMac } from "./mac";
  import NetworkNote from "./NetworkNote.svelte";
  import Versions from "./Versions.svelte";
  import { offline } from "./offline.svelte";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    onconsole,
  }: {
    workspace: Workspace;
    /** The console's line was pressed: its pane opens, with the keyboard on it. */
    onconsole: () => void;
  } = $props();

  const mac = isMac();
  // How the page stands to its last run. The engine is also busy while a document is set or
  // a file saved, which is no run: then the status says what it does, and the run is at rest.
  const footed = $derived<Footed>(footedOf(workspace));
  const run = $derived(footRun(footed));
  // The errors and warnings on the script's lines, counted (open decision #377, rule 7).
  const count = $derived(footCount(workspace.problemCount, footed.running));
  // The export: what is said of the project's keeping, with the whole of it on resting there.
  const kept = $derived(footExport(workspace.reminder));
  const paper = $derived(workspace.paperFoot);
</script>

<footer class="bottom">
  <div class="line">
    {#if !workspace.consoleOpen}
      <!-- The console, closed: one line, which opens its pane (open decision #435, point 1). -->
      <button
        class="part console mono"
        data-kind="tool"
        data-fit
        data-testid="foot-console"
        disabled={!workspace.ready}
        aria-label="Console: a statement to run without adding it to the script"
        title={workspace.ready
          ? "Open the console, to ask a question of the script. ⌃` opens it from anywhere"
          : "The engine is still starting"}
        onclick={onconsole}
        ><span class="prompt" aria-hidden="true">›</span><span class="ask">Type a statement</span
        ></button
      >
    {/if}
    {#if paper !== null}
      <!-- In Paper (open decision #403, point 5): the paper's length, the scripts its tables
           and figures come from, and Typst's version and timing. -->
      {#if paper.length !== ""}
        <span
          class="part paper"
          data-testid="paper-length"
          title="The text of the paper: headings, paragraphs and captions. The code, the equations and the tables are not counted{paper.from ===
          ''
            ? ''
            : `. Its ${paper.from}`}"><span class="cut">{paper.length}</span></span
        >
      {/if}
      {#if paper.from !== ""}
        <span
          class="part paper from"
          data-testid="paper-from"
          title="The scripts that write the tables and figures the paper uses"
          ><span class="cut">{paper.from}</span></span
        >
      {/if}
      <span class="part paper" role="note" aria-live="polite" data-testid="paper-typst"
        ><span class="cut">{paper.typst}</span></span
      >
    {/if}
    <!-- The run: one sentence. Pressed, where there is a run, its facts. -->
    {#if workspace.lastRun === null}
      <span class="part run" data-testid="foot-run" data-state={run.state}>
        <strong>{run.head}</strong>{#if run.rest !== ""}<span class="rest">{run.rest}</span>{/if}
      </span>
    {:else}
      <button
        class="part run"
        data-kind="tool"
        data-fit
        data-testid="foot-run"
        data-state={run.state}
        aria-haspopup="dialog"
        title="The run's facts: the engine, the seed, where the time and the memory went"
        onclick={() => (workspace.panel = workspace.panel === "facts" ? null : "facts")}
        ><strong>{run.head}</strong>{#if run.rest !== ""}<span class="rest">{run.rest}</span
          >{/if}</button
      >
    {/if}
    {#if run.state === "edited"}
      <!-- Edited since the run: the results are out of date, and Run is beside the words. -->
      <button
        class="part act"
        data-kind="tool"
        data-fit
        data-testid="foot-rerun"
        aria-label="Run the script"
        disabled={!workspace.ready}
        title={workspace.ready
          ? `Run the script (${mac ? "⌘⇧↵" : "Ctrl ⇧ ↵"})`
          : "The engine is still starting"}
        onclick={() => void workspace.run()}>Run</button
      >
    {/if}
    {#if count !== null}
      <!-- Pressed, or F8 from any place: the next error or warning in turn, opened in Script. -->
      <button
        class="part {count.kind === 'error' ? 'error' : 'warned'}"
        data-kind="tool"
        data-fit
        data-testid="foot-count"
        title="Open the next error or warning in turn, in Script (F8, and ⇧F8 the one before)"
        onclick={() => void workspace.nextProblem()}>{count.words} ›</button
      >
    {/if}
    <!-- Space; what was last done is said here while no part of the bar says it. -->
    <span class="part space"
      ><span
        class="status"
        class:unsaid={!drawnStatus(workspace.status)}
        role="status"
        title={workspace.status}>{workspace.status}</span
      ></span
    >
    {#if kept !== null}
      <span class="part kept" data-testid="reminder" title={workspace.reminder}>
        <span class:amber={kept.amber} data-testid="exported">{kept.words}</span>
        <button
          class="export"
          data-kind="tool"
          data-fit
          onclick={() => void workspace.exportProject()}>Export project</button
        >
      </span>
    {/if}
    {#if !offline.network || offline.newer}
      <span class="part net"><NetworkNote before={() => workspace.settle()} /></span>
    {/if}
    <span class="part engine" data-testid="foot-engine"
      ><Versions engine={workspace.engineVersion} gives /></span
    >
  </div>
</footer>

<style>
  .bottom {
    background: var(--softer);
    border-top: 1px solid var(--line);
    color: var(--ink-3);
    flex: none;
    min-width: 0;
  }
  /* One bar of parts, each set off from the one before it by a hairline. */
  .line {
    align-items: stretch;
    box-sizing: border-box;
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    height: 26px;
    overflow: hidden;
    white-space: nowrap;
  }
  .part {
    align-items: center;
    border: 0;
    border-left: 1px solid var(--line);
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    gap: 6px;
    margin: 0;
    padding: 0 12px;
  }
  .part:first-child {
    border-left: 0;
  }
  /* A part that is pressed (the run, Run beside it, the count, the export) is a toolbar button
     as high as the bar, drawn by the sheet of the controls (release 0.4.1, step 2; open
     decision #425): no ground until the pointer is on it. Its words are the bar's, a shade
     quieter than a toolbar's. */
  button.part:not(:disabled, .warned, .error),
  .export {
    color: var(--ink-2);
  }
  /* The console: about a quarter of the bar, and never less than a statement needs. It
     gives way before the words of a paper do. */
  /* What gives way where the bar is short of room, in turn: the console down to its least
     width, then Zemp Lite's version (`.engine`, which then names the engine alone), and only
     then the words of the status. The turns are weights, each a million times the next: a
     part is asked for a share of what is wanting, and the words of a version leave whole as
     soon as their part loses anything a browser can measure, so the share asked of that part
     while the console still has width to give must be less than that (a sixty-fourth of a
     pixel). */
  .console {
    flex: 0 1000000000 320px;
    gap: 7px;
    min-width: 210px;
    padding-left: 10px;
  }
  .prompt {
    color: var(--accent);
    font-weight: 700;
  }
  .ask {
    color: var(--ink-3);
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* The run: a few words in bold, and the rest. */
  .part.run {
    color: var(--ink-2);
    gap: 0;
  }
  .rest {
    white-space: pre;
  }
  .run strong {
    color: var(--ink);
    font-weight: 700;
  }
  /* The count of errors and warnings, which goes to the next of them: in the colour of its
     state, as words alone, with no tinted cell (release 0.4.1, step 4; the plain style). */
  .part.warned {
    color: var(--warning);
    font-weight: 700;
  }
  .part.error {
    color: var(--error);
    font-weight: 700;
  }
  /* Space, which takes what room there is; what was last done is said in it, quietly, and
     cut short where it is long, its whole in its title. */
  .space {
    flex: 1 1 auto;
    justify-content: flex-end;
    min-width: 0;
  }
  .status {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* What a part of the bar says already is not drawn a second time; a screen reader is still
     told it, as the end of a run. */
  .status.unsaid {
    clip-path: inset(50%);
    height: 1px;
    position: absolute;
    width: 1px;
  }
  /* The export: a word or two on the project's keeping, and the one thing to press. */
  .kept {
    gap: 4px;
    padding-right: 4px;
  }
  .kept .amber {
    color: var(--warning);
  }
  .engine {
    color: var(--ink-2);
    flex: 0 1000 auto;
    gap: 0;
    padding-right: 10px;
  }
  /* A paper's length, where its tables come from, and Typst: quiet words, cut short at
     their end where the window is narrow. */
  .part.paper {
    color: var(--ink-2);
    flex: 0 1 auto;
    min-width: 0;
  }
  .part.paper[data-testid="paper-typst"] {
    flex: none;
  }
  .cut {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Where the tables come from is said in a wide window alone; the length's title has it. */
  @media (max-width: 1399px) {
    .part.paper.from {
      display: none;
    }
  }
  /* Where the pointer is a finger the bar's controls are taller than the bar is drawn for. */
  @media (pointer: coarse) {
    .line {
      height: 38px;
    }
  }
</style>
