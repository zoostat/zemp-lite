<script lang="ts">
  // Find in project (release 0.4.1, step 9; open decision #399, the finding): a window with a
  // field, the three ways of matching, and what is found, grouped by file, each match with its
  // line. ↓ and ↑ move through the matches, ↵ or a press opens the file at the line, and Esc
  // closes the window. Nothing is replaced.
  //
  // The files are read once, as the window opens; what is typed is then searched in them as
  // it is typed (`find-project.ts`). What was typed last, and its ways, stay while the project
  // is open: the window opened again shows the same matches, for the next of them.
  import { onMount, tick } from "svelte";
  import { LARGEST, counted, findIn, reading, type Found, type Match } from "./find-project";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  /** The texts of the files that are searched; `null` until they are read. */
  let texts = $state<{ path: string; text: string }[] | null>(null);
  /** The files too large to be searched. */
  let large = $state<string[]>([]);
  let field = $state<HTMLInputElement | null>(null);
  let list = $state<HTMLElement | null>(null);
  /** The match the keys are on, counted through all that are listed. */
  let at = $state(0);

  const ways = $derived(workspace.finding);
  const read = $derived(reading(ways.typed, ways));
  const problem = $derived(read !== null && "problem" in read ? read.problem : "");
  const found = $derived<Found | null>(
    texts === null || read === null || "problem" in read ? null : findIn(texts, read, ways),
  );
  /** Every match listed, in the order drawn, each with its file. */
  const flat = $derived<{ path: string; match: Match }[]>(
    (found?.groups ?? []).flatMap((group) =>
      group.matches.map((match) => ({ path: group.path, match })),
    ),
  );
  /** Where each file's first match is among them all. */
  const starts = $derived.by(() => {
    const first: number[] = [];
    let before = 0;
    for (const group of found?.groups ?? []) {
      first.push(before);
      before += group.matches.length;
    }
    return first;
  });

  onMount(() => {
    field?.focus();
    field?.select();
    void workspace.textsToSearch().then((all) => {
      texts = all.files;
      large = all.large;
    });
  });

  function close(): void {
    workspace.closeFind();
  }

  function changed(): void {
    at = 0;
    if (list !== null) list.scrollTop = 0;
  }

  function set(way: "words" | "cased" | "regex"): void {
    workspace.finding = { ...ways, [way]: !ways[way] };
    changed();
    field?.focus();
  }

  function goes(to: { path: string; match: Match } | undefined): void {
    if (to === undefined) return;
    // The editor counts a line's columns from 1; a match's is counted from 0.
    void workspace.goTo(to.path, to.match.line, false, to.match.column + 1);
  }

  /**
   * The pointer marks the match it is moved onto. A match that comes under a pointer at rest
   * (the window opened where the pointer was, or the list moved by the keys) is not marked by
   * it: the first event only says where the pointer is.
   */
  let rested: { x: number; y: number } | null = null;
  function pointed(event: PointerEvent, here: number): void {
    const moved = rested !== null && (rested.x !== event.clientX || rested.y !== event.clientY);
    rested = { x: event.clientX, y: event.clientY };
    if (moved) at = here;
  }

  function keys(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (flat.length === 0) return;
      const by = event.key === "ArrowDown" ? 1 : -1;
      at = Math.max(0, Math.min(flat.length - 1, at + by));
      void tick().then(() =>
        list?.querySelector("[aria-selected='true']")?.scrollIntoView({ block: "nearest" }),
      );
    } else if (event.key === "Enter" && event.target === field) {
      event.preventDefault();
      goes(flat[at]);
    }
  }

  /**
   * The parts of a sentence that names a control between `**` and a sign between backticks:
   * the name is set bold and the sign as code, and the marks themselves are not shown.
   */
  function parts(sentence: string): { text: string; as: "bold" | "code" | "plain" }[] {
    return sentence
      .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
      .filter((piece) => piece !== "")
      .map((piece) =>
        piece.startsWith("**")
          ? { text: piece.slice(2, -2), as: "bold" as const }
          : piece.startsWith("`")
            ? { text: piece.slice(1, -1), as: "code" as const }
            : { text: piece, as: "plain" as const },
      );
  }
</script>

<!-- A press outside the window closes it; the keyboard closes it with Escape. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" onclick={(event) => event.target === event.currentTarget && close()}>
  <div
    class="box"
    role="dialog"
    aria-modal="true"
    aria-label="Find in project"
    tabindex="-1"
    data-testid="find"
    onkeydown={keys}
  >
    <header>
      <h2>Find in project</h2>
      <span class="gap"></span>
      <button data-kind="tool" onclick={close}>Close</button>
    </header>
    <div class="ask">
      <input
        bind:this={field}
        class="what"
        data-kind="field"
        type="text"
        value={ways.typed}
        oninput={(event) => {
          workspace.finding = { ...ways, typed: event.currentTarget.value };
          changed();
        }}
        placeholder="Find in scripts, papers and text files"
        role="combobox"
        aria-label="Find in the project"
        aria-expanded="true"
        aria-controls="find-list"
        aria-activedescendant={flat.length > 0 ? `find-${at}` : undefined}
        aria-invalid={problem !== ""}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
      />
      <div class="ways" role="group" aria-label="How it is matched">
        <button data-kind="view" aria-pressed={ways.words} onclick={() => set("words")}
          >Whole words</button
        >
        <button data-kind="view" aria-pressed={ways.cased} onclick={() => set("cased")}
          >Match case</button
        >
        <button data-kind="view" aria-pressed={ways.regex} onclick={() => set("regex")}
          >Regular expression</button
        >
      </div>
    </div>
    {#if problem !== ""}
      <p class="said problem" role="alert">
        {#each parts(problem) as part, index (index)}{#if part.as === "bold"}<b>{part.text}</b
            >{:else if part.as === "code"}<code>{part.text}</code>{:else}{part.text}{/if}{/each}
      </p>
    {:else}
      <p class="said" role="status" data-testid="find-count">
        {#if ways.typed === ""}
          Type what to find. Scripts, papers and text files are searched. Data is not.
        {:else if found === null}
          Reading the files
        {:else}
          {counted(found)}
        {/if}
      </p>
    {/if}
    <div class="list" bind:this={list} id="find-list" role="listbox" aria-label="What was found">
      {#each found?.groups ?? [] as group, index (group.path)}
        <div class="group" role="group" aria-labelledby="find-file-{index}">
          <div class="file" id="find-file-{index}">
            <span class="mono">{group.path}</span>
            <em>{group.matches.length === 1 ? "1 match" : `${group.matches.length} matches`}</em>
          </div>
          {#each group.matches as match, within (within)}
            {@const here = (starts[index] ?? 0) + within}
            <!-- The keyboard chooses from the field above; the list answers the pointer. -->
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <div
              id="find-{here}"
              class="match"
              role="option"
              tabindex="-1"
              data-kind="item"
              data-path={group.path}
              data-line={match.line}
              aria-selected={here === at}
              aria-label="{group.path}, line {match.line}: {match.shown}"
              onclick={() => goes({ path: group.path, match })}
              onpointermove={(event) => pointed(event, here)}
            >
              <span class="no">{match.line}</span>
              <span class="text mono"
                >{match.shown.slice(0, match.from)}<mark
                  >{match.shown.slice(match.from, match.to)}</mark
                >{match.shown.slice(match.to)}</span
              >
            </div>
          {/each}
        </div>
      {/each}
    </div>
    {#if large.length > 0}
      <p class="said large" data-testid="find-large">
        Not searched, being larger than {(LARGEST / 1_000_000).toFixed(0)} MB:
        {#each large as path, index (path)}{index > 0 ? ", " : ""}<span class="mono">{path}</span
          >{/each}.
      </p>
    {/if}
  </div>
</div>

<style>
  /* The window of all the files gives this one its place, its size and its edge. */
  .veil {
    align-items: flex-start;
    background: rgb(0 0 0 / 0.25);
    display: flex;
    inset: 0;
    justify-content: center;
    padding-top: 8vh;
    position: fixed;
    z-index: 40;
  }
  .box {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    display: flex;
    flex-direction: column;
    height: min(460px, 84vh);
    max-width: 94vw;
    outline: none;
    width: 620px;
  }
  header {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 6px;
    padding: 8px 10px;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 8px 0 6px;
  }
  .gap {
    flex: 1;
  }
  .ask {
    align-items: center;
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 6px;
    padding: 10px 10px 6px;
  }
  .what {
    flex: 1 1 200px;
    font-family: var(--mono);
    min-width: 120px;
  }
  .ways {
    display: flex;
    flex: none;
    gap: 2px;
  }
  .said {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0;
    padding: 0 16px 8px;
  }
  .said.problem {
    color: var(--warning);
  }
  .said code {
    font-family: var(--mono);
    font-size: inherit;
  }
  .said.large {
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
    padding-top: 8px;
  }
  .list {
    border-top: 1px solid var(--line);
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 6px 8px;
  }
  .group + .group {
    margin-top: 6px;
  }
  /* A file's name over its matches: it stays in view while its matches pass under it. */
  .file {
    align-items: baseline;
    background: var(--window);
    color: var(--ink);
    display: flex;
    font-size: calc(13px * var(--ui-scale, 1));
    font-weight: 600;
    gap: 10px;
    padding: 6px 10px 4px;
    position: sticky;
    top: -6px;
    z-index: 1;
  }
  .file em {
    color: var(--ink-3);
    font-size: calc(12px * var(--ui-scale, 1));
    font-style: normal;
    font-weight: 400;
  }
  /* A match is a choice of a menu, drawn by the sheet: its line's number, then the line. */
  .match {
    cursor: pointer;
    gap: 10px;
  }
  .no {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    min-width: 34px;
    text-align: right;
  }
  .text {
    font-size: calc(12.5px * var(--ui-scale, 1));
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: pre;
  }
  mark {
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    border-radius: 2px;
    color: inherit;
  }
  .mono {
    font-family: var(--mono);
  }
</style>
