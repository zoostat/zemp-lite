<script lang="ts">
  // The palette of symbols (release 0.4.1, step 16b; open decision #437, point 5 of the
  // revamp): a strip docked under a paper's text, opened by **Symbols** of the equation's bar
  // or by **Symbol** of Insert, which stays open while one types. Its groups: Statistics
  // first, Structures, Greek, Relations, Operators, Arrows, Sets. Each piece is drawn as Typst
  // sets it; pointing at one gives its name, its group, its Typst and its LaTeX at the foot
  // of the strip; a search field finds across the groups; a click writes the piece where the
  // cursor is, between $ signs where the cursor is in the text.
  //
  // The Tab key comes to one piece of the strip, and the arrow keys move from it to the others.
  import MathPicture from "./MathPicture.svelte";
  import { found } from "../paper/math/find";
  import { palette } from "../paper/math/palette.svelte";
  import {
    GROUPS,
    PIECES,
    factsOf,
    groupName,
    pictureOf,
    saidOf,
    type Notation,
  } from "../paper/math/pieces";

  let {
    onwrite,
    onback,
  }: {
    /** A piece is chosen: it is written where the cursor is. */
    onwrite: (one: Notation) => void;
    /** The strip is left by Escape: the cursor is in the text again. */
    onback: () => void;
  } = $props();

  /** How many pieces a search shows at most. */
  const MOST = 80;
  let typed = $state("");
  const searching = $derived(typed.trim() !== "");
  const shown = $derived(
    searching ? found(typed, MOST, PIECES) : PIECES.filter((one) => one.group === palette.group),
  );
  /** The piece pointed at, or the one the keys are at. */
  let pointed = $state<Notation | null>(null);
  const facts = $derived(pointed === null ? null : factsOf(pointed));
  /** The piece the Tab key comes to, by its place among those shown. */
  let stop = $state(0);
  let grid = $state<HTMLElement | null>(null);

  /** The piece a row up or down from one: the nearest to it across, in the row next to its own. */
  function inRow(cells: HTMLElement[], from: number, down: boolean): number {
    const own = cells[from]?.getBoundingClientRect();
    if (own === undefined) return from;
    const middle = own.left + own.width / 2;
    let best = from;
    let row: number | null = null;
    let gap = Infinity;
    cells.forEach((cell, index) => {
      const box = cell.getBoundingClientRect();
      const beyond = down ? box.top > own.top + 1 : box.top < own.top - 1;
      if (!beyond) return;
      // The nearest row that way is the first met going down, and the last met going up.
      if (row === null || (down ? box.top < row - 1 : box.top > row + 1)) {
        row = box.top;
        gap = Infinity;
      }
      if (Math.abs(box.top - row) > 1) return;
      const far = Math.abs(box.left + box.width / 2 - middle);
      if (far < gap) {
        gap = far;
        best = index;
      }
    });
    return best;
  }

  function keys(event: KeyboardEvent): void {
    const cells = [...(grid?.querySelectorAll<HTMLElement>(".piece") ?? [])];
    const on = cells.indexOf(document.activeElement as HTMLElement);
    if (on < 0) return;
    let next: number;
    if (event.key === "ArrowRight") next = Math.min(on + 1, cells.length - 1);
    else if (event.key === "ArrowLeft") next = Math.max(on - 1, 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = cells.length - 1;
    else if (event.key === "ArrowDown") next = inRow(cells, on, true);
    else if (event.key === "ArrowUp") next = inRow(cells, on, false);
    else if (event.key === "Escape") {
      event.preventDefault();
      onback();
      return;
    } else return;
    event.preventDefault();
    cells[next]?.focus();
  }
</script>

<section class="palette" aria-label="Symbols" data-testid="symbols">
  <div class="groups" role="toolbar" aria-label="Symbols: their groups">
    {#each GROUPS as group (group)}
      <button
        data-kind="view"
        aria-pressed={!searching && palette.group === group}
        title={groupName(group)}
        onclick={() => {
          palette.group = group;
          typed = "";
          stop = 0;
        }}>{group}</button
      >
    {/each}
    <span class="gap"></span>
    <button
      data-kind="tool"
      data-sign
      aria-label="Close the symbols"
      title="Close the symbols"
      onclick={() => (palette.open = false)}>×</button
    >
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="pieces"
    role="group"
    aria-label={searching ? "The symbols found" : groupName(palette.group)}
    data-testid="symbols-pieces"
    bind:this={grid}
    onkeydown={keys}
  >
    {#each shown as one, index (`${one.group} ${one.name}`)}
      {@const set = pictureOf(one)}
      <button
        class="piece"
        data-kind="row"
        tabindex={index === Math.min(stop, shown.length - 1) ? 0 : -1}
        aria-label={one.name}
        title={saidOf(one)}
        onpointerenter={() => (pointed = one)}
        onpointerleave={() => (pointed = null)}
        onfocus={() => {
          pointed = one;
          stop = index;
        }}
        onblur={() => (pointed = null)}
        onclick={() => onwrite(one)}
        ><MathPicture apart={set.apart} text={set.text} letters={16} high={30} wide={120} /></button
      >
    {:else}
      <p class="none">Nothing goes by that name.</p>
    {/each}
  </div>
  <div class="foot">
    <input
      class="search"
      data-kind="field"
      bind:value={typed}
      oninput={() => (stop = 0)}
      onkeydown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        typed = "";
        onback();
      }}
      placeholder="Search: delta, \leq"
      title="Search every group, by meaning, by Typst's word or, after a backslash, by LaTeX's"
      aria-label="Search the symbols"
      autocomplete="off"
      spellcheck="false"
    />
    <!-- Two lines of one height, whatever is pointed at: the pieces over them do not move. -->
    <p class="about" data-testid="symbols-about">
      {#if facts === null}
        <span class="line">Click one to write it at the cursor. Point at one for what it is.</span>
      {:else}
        <span class="line">
          <b>{facts.name}</b>
          <span>{facts.group}</span>
        </span>
        <span class="line">
          <span>writes <code>{facts.writes}</code></span>
          {#if facts.latex !== ""}<span>LaTeX <code>{facts.latex}</code></span>{/if}
        </span>
      {/if}
    </p>
  </div>
</section>

<style>
  /* A strip under the text, of one height: the text above it scrolls in the room left. Its
     controls are drawn by the sheet of the controls (open decision #425). */
  .palette {
    background: var(--window);
    border-top: 1px solid var(--line-strong);
    display: flex;
    flex: none;
    flex-direction: column;
    height: 212px;
    min-height: 0;
  }
  .groups {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 2px;
    min-height: 34px;
    overflow-x: auto;
    padding: 0 8px 0 6px;
    scrollbar-width: none;
  }
  .gap {
    flex: 1;
  }
  .pieces {
    align-content: flex-start;
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 2px;
    min-height: 0;
    overflow: auto;
    padding: 6px 8px;
  }
  /* A piece as Typst sets it, in a cell as wide as it needs. */
  .piece {
    align-items: center;
    cursor: pointer;
    display: flex;
    flex: none;
    height: 38px;
    justify-content: center;
    min-width: 42px;
    padding: 0 8px;
  }
  .none {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 6px 4px;
  }
  .foot {
    align-items: center;
    border-top: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 14px;
    min-height: 46px;
    padding: 0 8px;
  }
  .search {
    flex: none;
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
    width: 170px;
  }
  .about {
    color: var(--ink-2);
    display: flex;
    flex: 1;
    flex-direction: column;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 1px;
    justify-content: center;
    line-height: 1.4;
    margin: 0;
    min-width: 0;
  }
  .about .line {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .about .line > * + * {
    margin-left: 14px;
  }
  .about b {
    color: var(--ink);
    font-weight: 600;
  }
  /* What is to be typed is shown key by key: the face joins no two signs into one. */
  .about code {
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-variant-ligatures: none;
  }
</style>
