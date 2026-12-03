<script lang="ts">
  // The foot of the window, a status bar of parts (release 0.3.2, step 11; open decision #263,
  // as amended on 1 December 2026, option A): one bar of 26 pixels, the same in every place,
  // each part set off from the next by a hairline. From left to right: the console, which
  // runs a statement without adding it to the script; the run, a light and one sentence;
  // beside it a button for its error or its warnings, which goes to the line, or **Run** where
  // the script has been edited since; space, where what was last done is said while no part
  // says it; the export; and the engine, named once. The bar grows upward into a drawer of
  // what was typed in the console and what came of it; Escape shrinks it again.
  //
  // Until 0.3.2 the foot was a line of words: "in sync" after a dot, the run, its warnings, a
  // sentence on the browser's storage, "done". What each part says is `foot.ts`'s.
  import { closing } from "../theme/brackets.svelte";
  import {
    drawnStatus,
    footError,
    footExport,
    footRun,
    footWarnings,
    type Footed,
    type FootLink,
  } from "./foot";
  import { isMac } from "./mac";
  import { typedIn } from "./pairs";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  const mac = isMac();
  // How the page stands to its last run. The engine is also busy while a document is set or
  // a file saved, which is no run: then the status says what it does, and the run is at rest.
  const footed = $derived<Footed>({
    run: workspace.lastRun,
    running:
      workspace.running &&
      (workspace.status === "checking" ||
        workspace.status === "running" ||
        workspace.lastRun?.state === "running"),
    checking: workspace.status === "checking",
    edited: workspace.edited,
    refusal: workspace.refusedErrors > 0 ? workspace.refusal : null,
    checked: workspace.checkedSummary,
  });
  const run = $derived(footRun(footed));
  const error = $derived(footError(footed));
  const warnings = $derived(footWarnings(footed));
  // The export: what is said of the project's keeping, with the whole of it on resting there.
  const kept = $derived(footExport(workspace.reminder));

  /** Go to the line a button of the bar speaks of, in Script, from whichever place. */
  function goTo(link: FootLink): void {
    void workspace.goTo(link.script, link.line ?? 1, true);
  }

  let typing = $state("");
  let box = $state<HTMLInputElement | null>(null);
  let drawer = $state<HTMLElement | null>(null);

  /** Put the keyboard in the console: what ⌃` and the palette do. */
  export function focus(): void {
    box?.focus();
  }

  function key(event: KeyboardEvent): void {
    // Brackets and quotes closed as they are typed, as in the script (open decision #254).
    if (closing.on && !event.metaKey && !event.ctrlKey && !event.altKey && !event.isComposing) {
      const field = event.currentTarget as HTMLInputElement;
      const now = typedIn(
        {
          value: field.value,
          from: field.selectionStart ?? field.value.length,
          to: field.selectionEnd ?? field.value.length,
        },
        event.key,
      );
      if (now !== null) {
        event.preventDefault();
        field.value = now.value;
        typing = now.value;
        field.setSelectionRange(now.from, now.to);
        return;
      }
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      // ⌘↵ copies the line into the script at the cursor; the line is recalled by ↑.
      event.preventDefault();
      const line = typing;
      if (line.trim() !== "" && !line.trim().startsWith(":")) typing = "";
      void workspace.copyIntoScript(line);
    } else if (event.key === "Enter" && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      const line = typing;
      typing = "";
      void workspace.enter(line);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      typing = workspace.history.up(typing);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      typing = workspace.history.down(typing);
    } else if (event.key === "Tab" && typing.trim() !== "") {
      // Tab completes from the language server, as if the statement followed the script.
      event.preventDefault();
      const asked = typing;
      void workspace.completeConsole(asked).then((done) => {
        if (typing === asked) typing = done;
      });
    } else if (event.key === "Escape") {
      event.preventDefault();
      workspace.consoleOpen = false;
      box?.blur();
    }
  }

  // **Try in the console**, under an example of a help page (release 0.3.1, step 11b; open
  // decision #245): the statement asked for stands in the field, the cursor at its end, for
  // the reader to change and to run with Return.
  $effect(() => {
    const asked = workspace.consoleAsked;
    if (asked === null || box === null) return;
    workspace.consoleAsked = null;
    typing = asked;
    const field = box;
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(asked.length, asked.length);
    });
  });

  // The newest line of the drawer is kept in view.
  $effect(() => {
    void workspace.entries.length;
    void workspace.entries.at(-1)?.state;
    if (drawer !== null) drawer.scrollTop = drawer.scrollHeight;
  });
</script>

<footer class="bottom">
  {#if workspace.consoleOpen && workspace.entries.length > 0}
    <div class="drawer" bind:this={drawer} role="log" aria-label="Console output">
      {#each workspace.entries as entry, at (at)}
        <div class="entry {entry.state}" data-testid="entry">
          <div class="asked mono">
            <span aria-hidden="true">›</span>
            {entry.statement}{#if !entry.statement.startsWith(":")}<span class="apart"
                >not in the script</span
              >{/if}
          </div>
          {#if entry.state === "running"}<div class="told">running…</div>{/if}
          {#if entry.printed !== ""}<pre
              class="mono"
              data-testid="console-printed">{entry.printed}</pre>{/if}
          {#each entry.said as one, index (index)}
            <div class="said {one.kind}">
              <span class="kind">{one.kind}</span>
              {#if one.code !== null}<span class="code mono">{one.code}</span>{/if}
              <span>{one.sentence}</span>
              {#each one.help as help (help)}<div class="help">{help}</div>{/each}
            </div>
          {/each}
          {#if entry.told !== ""}<div class="told">{entry.told}</div>{/if}
        </div>
      {/each}
    </div>
  {/if}
  <div class="line">
    <div class="part console">
      <span class="prompt mono" aria-hidden="true">›</span>
      <input
        class="mono"
        bind:this={box}
        bind:value={typing}
        onkeydown={key}
        onfocus={() => (workspace.consoleOpen = true)}
        disabled={!workspace.ready}
        aria-label="Console: a statement to run without adding it to the script"
        placeholder="Type a statement"
        title="Type a statement and press Return: it runs without being added to the script. ⌃` puts the cursor here."
        autocomplete="off"
        spellcheck="false"
      />
      <kbd class="mono" aria-hidden="true">⌃`</kbd>
    </div>
    <!-- The run: a light and one sentence. Pressed, where there is a run, its facts. -->
    {#if workspace.lastRun === null}
      <span class="part run {run.light}" data-testid="foot-run" data-state={run.state}>
        <i aria-hidden="true"></i><strong>{run.head}</strong>{#if run.rest !== ""}<span class="rest"
            >{` · ${run.rest}`}</span
          >{/if}
      </span>
    {:else}
      <button
        class="part run {run.light}"
        data-testid="foot-run"
        data-state={run.state}
        aria-haspopup="dialog"
        title="The run's facts: the engine, the seed, where the time and the memory went"
        onclick={() => (workspace.panel = workspace.panel === "facts" ? null : "facts")}
        ><i aria-hidden="true"></i><strong>{run.head}</strong>{#if run.rest !== ""}<span
            class="rest">{` · ${run.rest}`}</span
          >{/if}</button
      >
    {/if}
    {#if run.state === "edited"}
      <!-- Edited since the run: the results are out of date, and Run is beside the words. -->
      <button
        class="part act"
        data-testid="foot-rerun"
        aria-label="Run the script"
        disabled={!workspace.ready}
        title="Run the script · ⌘⇧↵ (Ctrl in place of ⌘ on Windows and Linux)"
        onclick={() => void workspace.run()}
        >Run <kbd class="mono" aria-hidden="true">{mac ? "⌘⇧↵" : "Ctrl ⇧ ↵"}</kbd></button
      >
    {/if}
    {#if error !== null}
      <button
        class="part error"
        data-testid="foot-error"
        title="Go to the line of the error, in Script"
        onclick={() => goTo(error)}>{error.words} ›</button
      >
    {:else if warnings !== null}
      <button
        class="part warned"
        data-testid="warnings"
        title="Go to the first warning, in Script"
        onclick={() => goTo(warnings)}>{warnings.words} ›</button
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
        <button class="export" onclick={() => void workspace.exportProject()}>Export project</button
        >
      </span>
    {/if}
    <span class="part engine" data-testid="foot-engine"
      ><span>Zeff {workspace.engineVersion ?? "…"}</span><span class="where"
        >&#32;· in this browser</span
      ></span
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
    font-size: 12.5px;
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
  button.part,
  .export {
    background: none;
    border-radius: 0;
    color: inherit;
    cursor: pointer;
    font: inherit;
  }
  button.part:hover:not(:disabled) {
    background: var(--soft);
  }
  button.part:focus-visible,
  .export:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  /* The console: about a quarter of the bar, and never less than a statement needs. */
  .console {
    flex: 0 1 320px;
    gap: 7px;
    min-width: 210px;
    padding-left: 10px;
  }
  .prompt {
    color: var(--accent);
    font-weight: 700;
  }
  input {
    background: transparent;
    border: 0;
    color: var(--ink);
    flex: 1 1 0;
    font-size: 12.5px;
    min-width: 0;
    outline: none;
    padding: 0;
  }
  input::placeholder {
    color: var(--ink-3);
  }
  .console kbd {
    color: var(--ink-3);
    font-size: 12.5px;
  }
  /* The run: its light, a few words in bold, and the rest. */
  .part.run {
    color: var(--ink-2);
    gap: 0;
  }
  .run i {
    background: var(--ink-3);
    border-radius: 50%;
    display: block;
    flex: none;
    height: 8px;
    margin-right: 9px;
    width: 8px;
  }
  .rest,
  .where {
    white-space: pre;
  }
  .run strong {
    color: var(--ink);
    font-weight: 700;
  }
  .run.green i {
    background: var(--ok);
  }
  .run.amber i {
    background: var(--warning);
  }
  .run.red i {
    background: var(--error);
  }
  .run.blue i {
    animation: pulse 1.4s ease-in-out infinite;
    background: var(--accent);
  }
  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .run.blue i {
      animation: none;
    }
  }
  /* Run, beside a script edited since its run. */
  .part.act {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 700;
  }
  button.part.act:hover:not(:disabled) {
    background: var(--accent-soft);
    text-decoration: underline;
  }
  .act kbd {
    font-size: 12.5px;
    font-weight: 400;
  }
  /* The run's warnings and its error: buttons that go to the line. */
  .part.warned {
    background: var(--warning-soft);
    color: var(--warning);
    font-weight: 700;
  }
  .part.error {
    background: var(--error-soft);
    color: var(--error);
    font-weight: 700;
  }
  button.part.warned:hover:not(:disabled) {
    background: var(--warning-soft);
    text-decoration: underline;
  }
  button.part.error:hover:not(:disabled) {
    background: var(--error-soft);
    text-decoration: underline;
  }
  /* Space, which takes what room there is; what was last done is said in it, quietly, and
     cut short where it is long, its whole in its title. */
  .space {
    flex: 1 1 0;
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
    gap: 8px;
  }
  .kept .amber {
    color: var(--warning);
  }
  .kept .export {
    border: 0;
    color: var(--accent);
    font-weight: 700;
    padding: 0;
  }
  .export:hover {
    text-decoration: underline;
  }
  .engine {
    color: var(--ink-2);
    gap: 0;
    padding-right: 10px;
  }
  /* Under 1,100 pixels the engine is named and no more, so that the bar fits 1,024 (#243). */
  @media (max-width: 1099px) {
    .engine .where {
      display: none;
    }
  }
  /* Where the pointer is a finger the bar's controls are taller than the bar is drawn for. */
  @media (pointer: coarse) {
    .line {
      height: 38px;
    }
  }
  .drawer {
    border-bottom: 1px solid var(--line);
    max-height: 40vh;
    overflow: auto;
    padding: 8px 18px 10px;
  }
  .entry {
    padding: 4px 0;
  }
  /* Statements brought from an example of Help stand on their own lines, as they were run. */
  .asked {
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) - 1px);
    white-space: pre-wrap;
  }
  .asked span {
    color: var(--ink-3);
  }
  pre {
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) - 1px);
    line-height: 1.6;
    margin: 2px 0 0 16px;
    overflow-x: auto;
  }
  .apart {
    color: var(--ink-3);
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-size: 12.5px;
    margin-left: 10px;
  }
  .said,
  .told {
    margin: 2px 0 0 16px;
  }
  .told {
    white-space: pre-wrap;
  }
  .said {
    color: var(--ink-2);
  }
  .said .kind {
    font-weight: 600;
  }
  .said.warning .kind,
  .said.warning .code {
    color: var(--warning);
  }
  .said.error .kind,
  .said.error .code {
    color: var(--error);
  }
  .help::before {
    content: "help: ";
    font-weight: 500;
  }
</style>
