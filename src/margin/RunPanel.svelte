<script lang="ts">
  // What floats over the window about the last run (the margin editor's design, 7.12 and
  // 7.16.5): the run's facts, opened from the results bar, and what the run said, opened from
  // the state at the foot. Every word and number is the engine's but the times, which the
  // interface measures between the engine's messages until the engine reports them, and says
  // so. Escape closes it, and the focus goes back where it was.
  import { onMount } from "svelte";
  import Name from "../theme/Name.svelte";
  import type { Workspace } from "../app/workspace-state.svelte";
  import { blocks, said, took, type Said } from "../output/run";
  import { counted } from "./notes";

  let {
    workspace,
    kind,
    onclose,
  }: {
    workspace: Workspace;
    kind: "facts" | "said";
    onclose: () => void;
  } = $props();

  const run = $derived(workspace.lastRun);
  const lines = $derived(run === null ? [] : run.text.split("\n"));
  /** The first line of a statement's text, trimmed, for a list. */
  const lineText = (line: number) => (lines[line - 1] ?? "").trim();

  // Where the time went: the statements by the time they took, each with its share of the run.
  const times = $derived(
    run === null
      ? []
      : run.statements
          .filter((one) => one.ms !== null && one.mark === undefined)
          .map((one) => ({ line: one.line, ms: one.ms as number }))
          .sort((a, b) => b.ms - a.ms),
  );
  const total = $derived(times.reduce((sum, one) => sum + one.ms, 0));
  // Where the memory went: the frames by the bytes the engine counts for them.
  const memory = $derived(
    run === null
      ? []
      : run.info
          .flatMap((one) =>
            one.memory === null ? [] : [{ line: one.line, name: one.name ?? "", ...one.memory }],
          )
          .sort((a, b) => b.own - a.own),
  );
  // Which results were read from the result cache and not computed (release 0.5, step 27):
  // the engine says it of each statement.
  const cached = $derived(
    run === null ? [] : run.info.filter((one) => one.cached === true).map((one) => one.line),
  );
  // Where the seed is set: the engine's dependency graph knows, so it is asked.
  let seeds = $state<number[] | null>(null);
  onMount(() => {
    if (kind !== "facts" || run === null) return;
    void workspace.session
      .dependencies(run.script, run.text)
      .then((graph) => (seeds = graph.filter((one) => one.seeds).map((one) => one.line)))
      .catch(() => (seeds = []));
  });

  // What the run said: every message, in the order of the script, statistical warnings apart.
  const messages = $derived.by(() => {
    if (run === null) return [] as Said[];
    const all = [...said(run.beforeRaw), ...blocks(run).flatMap((one) => one.said)];
    return all.filter(
      (one, at) =>
        all.findIndex((other) => other.raw === one.raw && other.line === one.line) === at,
    );
  });
  // The line of the statement each message was said under, where the message names none: the
  // line its code's page in Help leads back to.
  const under = $derived.by(() => {
    const lines: Record<string, number> = {};
    if (run === null) return lines;
    for (const block of blocks(run)) {
      if (block.line === null) continue;
      for (const one of block.said) lines[one.raw] ??= block.line;
    }
    return lines;
  });
  const statistical = $derived(messages.filter((one) => one.code?.startsWith("W1") ?? false));
  const others = $derived(messages.filter((one) => !(one.code?.startsWith("W1") ?? false)));

  let panel = $state<HTMLElement | null>(null);
  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    panel?.focus();
    return () => before?.focus();
  });
  function key(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onclose();
    }
  }
  const go = (line: number) => {
    if (run !== null) void workspace.goTo(run.script, line);
    onclose();
  };
</script>

<div
  class="panel"
  role="dialog"
  tabindex="-1"
  aria-label={kind === "facts" ? "The run's facts" : "What the run said"}
  data-testid={kind === "facts" ? "run-record" : "run-said"}
  bind:this={panel}
  onkeydown={key}
>
  <header>
    <h2>{kind === "facts" ? "The run" : "What the run said"}</h2>
    <button data-kind="tool" onclick={onclose}>Close</button>
  </header>
  {#if run === null}
    <p class="quiet">Nothing has run yet.</p>
  {:else if kind === "facts"}
    <p>
      engine Zeff {workspace.engineVersion ?? "…"}, run {run.number} at {run.clock}{run.ms === null
        ? ""
        : `, ${took(run.ms)}`}{run.partial === null ? "" : ", of part of the script"}
    </p>
    <p data-testid="seeds">
      {#if seeds === null}
        …
      {:else if seeds.length === 0}
        No statement sets the seed.
      {:else}
        The seed is set at line{seeds.length === 1 ? "" : "s"}
        {#each seeds as line, at (line)}{at > 0 ? ", " : " "}<button
            data-kind="link"
            onclick={() => go(line)}>{line}</button
          >{/each}.
      {/if}
    </p>
    <p data-testid="from-cache">
      {#if cached.length === 0}
        Every statement was computed.
      {:else}
        Read from the cache and not computed: line{cached.length === 1 ? "" : "s"}
        {#each cached as line, at (line)}{at > 0 ? ", " : " "}<button
            data-kind="link"
            onclick={() => go(line)}>{line}</button
          >{/each}.
      {/if}
    </p>
    <h3>Where the time went</h3>
    <ol class="list" data-testid="times">
      {#each times as one (one.line)}
        <li>
          <button data-kind="link" onclick={() => go(one.line)}>line {one.line}</button>
          <span class="mono what">{lineText(one.line)}</span>
          <span class="num">{took(one.ms)}</span>
          <span class="num quiet">{total > 0 ? `${Math.round((100 * one.ms) / total)}%` : ""}</span>
        </li>
      {/each}
    </ol>
    <h3>Where the memory went</h3>
    {#if memory.length === 0}
      <p class="quiet">No frame was bound.</p>
    {:else}
      <ol class="list" data-testid="memory">
        {#each memory as one (one.line)}
          <li>
            <button data-kind="link" onclick={() => go(one.line)}>line {one.line}</button>
            <span class="mono what">{one.name}</span>
            <span class="num">{counted(one.own)} bytes</span>
            {#if one.kept > 0}<span class="num quiet">keeping {counted(one.kept)} of a parent</span
              >{/if}
          </li>
        {/each}
      </ol>
    {/if}
    <p class="quiet small">
      The times are measured by <Name /> between the engine's messages. The bytes are the engine's count.
      A run of the whole script leaves a record in the project, with its seeds, its warnings and the files
      it read and wrote.
      <button
        data-kind="link"
        data-testid="facts-past-runs"
        onclick={() => {
          onclose();
          void workspace.openPastRuns();
        }}>Past runs</button
      >
      lists them.
    </p>
  {:else}
    {#if messages.length === 0}
      <p class="quiet">The run said nothing.</p>
    {/if}
    {#each [{ title: "Statistical warnings", list: statistical }, { title: "Warnings, notes and errors", list: others }] as group (group.title)}
      {#if group.list.length > 0}
        <h3>{group.title}</h3>
        <ol
          class="list"
          data-testid={group.title === "Statistical warnings" ? "statistical" : "said-list"}
        >
          {#each group.list as one, at (at)}
            <li class={one.kind}>
              <span class="kind">{one.kind}</span>
              {#if one.code !== null}<span class="mono code">{one.code}</span>{/if}
              <span class="what">{one.sentence}</span>
              {#if one.code !== null}
                {@const code = one.code}
                <button
                  data-kind="link"
                  onclick={() => {
                    void workspace.explainAt(code, one.line ?? under[one.raw] ?? null);
                    onclose();
                  }}>Explain</button
                >
                {#if code.startsWith("Z9")}
                  <button
                    data-kind="form"
                    onclick={() => {
                      void workspace.reportProblem();
                      onclose();
                    }}>Report a problem</button
                  >
                {/if}
              {/if}
              {#if one.line !== null}
                {@const line = one.line}
                <button data-kind="link" onclick={() => go(line)}>line {line}</button>
              {/if}
            </li>
          {/each}
        </ol>
      {/if}
    {/each}
  {/if}
</div>

<style>
  /* The panel's buttons are drawn by the sheet of the controls (release 0.4.1, step 2; open
     decision #425): Close a toolbar button, a way to a line or to Help a link. */
  .panel {
    background: var(--window);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    color: var(--ink);
    font-size: calc(13.5px * var(--ui-scale, 1));
    max-height: min(70vh, 620px);
    max-width: min(720px, calc(100vw - 32px));
    overflow: auto;
    padding: 12px 18px 16px;
    position: fixed;
    right: 24px;
    top: 96px;
    width: 640px;
    z-index: 30;
  }
  .panel:focus {
    outline: none;
  }
  header {
    align-items: center;
    display: flex;
    justify-content: space-between;
  }
  h2 {
    font-family: Newsreader, Georgia, serif;
    font-size: 20px;
    font-weight: 400;
    margin: 0;
  }
  h3 {
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 14px 0 4px;
  }
  p {
    margin: 6px 0;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .list li {
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 10px;
    padding: 3px 0;
  }
  .what {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .num {
    font-variant-numeric: tabular-nums;
  }
  .quiet {
    color: var(--ink-3);
  }
  .small {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-top: 12px;
  }
  .kind {
    font-weight: 600;
  }
  .warning .kind,
  .warning .code {
    color: var(--warning);
  }
  .error .kind,
  .error .code {
    color: var(--error);
  }
  .note .kind {
    color: var(--ink-2);
  }
</style>
