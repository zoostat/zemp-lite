<script lang="ts" module>
  import type { Bracket } from "../paper/math/pieces";

  // The brackets last chosen, for the window: the next matrix is offered in them.
  let kept: Bracket = "(";
</script>

<script lang="ts">
  // **Matrix ▾** of the equation's bar (release 0.4.1, step 16b; open decision #437, point 2
  // of the revamp): a grid of up to six rows by six columns on which the size is pointed at,
  // the brackets (round, square, bars), and three matrices of a kind (a column vector, n × n
  // with dots, the identity). A size or a kind pointed at is tried on the page, as a choice
  // of Insert is (step 16a), and written by the click. The arrow keys move over the grid and
  // on to the brackets and the kinds; Escape closes the menu and gives the button the focus.
  import { tick } from "svelte";
  import { pointing } from "../help/pointer";
  import MathPicture from "./MathPicture.svelte";
  import {
    BRACKETS,
    KINDS,
    MATRIX_MOST,
    gridMatrix,
    kindMatrix,
    pictureOf,
    pieceNamed,
    saidOf,
    type Wrote,
  } from "../paper/math/pieces";

  let {
    onwrite,
    ontry,
    onuntry,
  }: {
    /** A matrix is chosen: it is written where the cursor is. */
    onwrite: (one: Wrote) => void;
    /** A matrix is pointed at: the pages are drawn as they would be with it written. */
    ontry: (one: Wrote) => void;
    /** None is pointed at any more; `left`, where the pointer has left the menu or it is closed. */
    onuntry: (left: boolean) => void;
  } = $props();

  const matrix = pieceNamed("Structures", "Matrix");
  const shown = pictureOf(matrix);
  const SIZES = Array.from({ length: MATRIX_MOST * MATRIX_MOST }, (_one, index) => ({
    rows: Math.floor(index / MATRIX_MOST) + 1,
    columns: (index % MATRIX_MOST) + 1,
  }));

  let open = $state(false);
  let bracket = $state<Bracket>(kept);
  /** The size pointed at, or the one the keys are at. */
  let at = $state<{ rows: number; columns: number } | null>(null);
  let button = $state<HTMLButtonElement | null>(null);
  let menu = $state<HTMLElement | null>(null);
  let place = $state({ left: 0, top: 0 });

  const all = (name: string) => [...(menu?.querySelectorAll<HTMLElement>(`.${name}`) ?? [])];

  function point(rows: number, columns: number): void {
    at = { rows, columns };
    ontry(gridMatrix(rows, columns, bracket));
  }
  /** What is pointed at is answered, and not what opened under a pointer at rest. */
  const pointed = pointing();
  function kindPointed(kind: (typeof KINDS)[number]): void {
    at = null;
    ontry(kindMatrix(kind, bracket));
  }
  /** At the brackets, where nothing is tried: the pages are the paper's own. */
  function unpoint(): void {
    at = null;
    onuntry(false);
  }

  /** `byKeys`, where the menu is opened from the keyboard: the keys are then at its first size. */
  function show(byKeys = false): void {
    if (button === null) return;
    const box = button.getBoundingClientRect();
    place = {
      left: Math.max(8, Math.min(box.left, window.innerWidth - 240)),
      top: box.bottom + 4,
    };
    at = null;
    open = true;
    void tick().then(() => {
      all("size")[0]?.focus();
      if (byKeys && open) point(1, 1);
    });
  }

  /** `chosen`, where the menu closes because a matrix was chosen: what was tried is then written. */
  function close(back = true, chosen = false): void {
    if (!open) return;
    open = false;
    at = null;
    if (!chosen) onuntry(true);
    if (back) button?.focus();
  }

  function choose(one: Wrote): void {
    // The editor takes the focus once it has written.
    close(false, true);
    onwrite(one);
  }

  function brackets(next: Bracket): void {
    bracket = next;
    kept = next;
  }

  /** The keys come to a size, to the brackets or to a kind: it has the focus, and is tried where it can be. */
  function toSize(index: number): void {
    const size = SIZES[index];
    if (size === undefined) return;
    all("size")[index]?.focus();
    point(size.rows, size.columns);
  }
  function toBracket(index: number): void {
    all("bracket")[Math.max(0, Math.min(index, BRACKETS.length - 1))]?.focus();
    unpoint();
  }
  function toKind(index: number): void {
    const kind = KINDS[index];
    if (kind === undefined) return;
    all("kind")[index]?.focus();
    kindPointed(kind);
  }

  function keys(event: KeyboardEvent): void {
    const on = document.activeElement as HTMLElement | null;
    const size = all("size").indexOf(on as HTMLElement);
    const inBrackets = all("bracket").indexOf(on as HTMLElement);
    const kind = all("kind").indexOf(on as HTMLElement);
    const chosenBracket = BRACKETS.findIndex((one) => one.bracket === bracket);
    const key = event.key;
    if (key === "Escape") close();
    else if (key === "Tab") {
      close(false);
      return;
    } else if (size >= 0) {
      const column = size % MATRIX_MOST;
      if (key === "ArrowRight") toSize(column < MATRIX_MOST - 1 ? size + 1 : size);
      else if (key === "ArrowLeft") toSize(column > 0 ? size - 1 : size);
      else if (key === "ArrowUp") toSize(size >= MATRIX_MOST ? size - MATRIX_MOST : size);
      else if (key === "ArrowDown") {
        if (size + MATRIX_MOST < SIZES.length) toSize(size + MATRIX_MOST);
        else toBracket(chosenBracket);
      } else if (key === "Home") toSize(size - column);
      else if (key === "End") toSize(size - column + MATRIX_MOST - 1);
      else return;
    } else if (inBrackets >= 0) {
      if (key === "ArrowRight") toBracket(inBrackets + 1);
      else if (key === "ArrowLeft") toBracket(inBrackets - 1);
      else if (key === "ArrowUp") toSize(SIZES.length - MATRIX_MOST);
      else if (key === "ArrowDown") toKind(0);
      else return;
    } else if (kind >= 0) {
      if (key === "ArrowDown") toKind(Math.min(kind + 1, KINDS.length - 1));
      else if (key === "ArrowUp") {
        if (kind > 0) toKind(kind - 1);
        else toBracket(chosenBracket);
      } else return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (open && !menu?.contains(target) && !button?.contains(target)) close(false);
  }}
  onresize={() => close(false)}
/>

<button
  class="matrix"
  data-kind="tool"
  data-sign
  bind:this={button}
  aria-label="Matrix"
  aria-haspopup="menu"
  aria-expanded={open}
  title="{saidOf(matrix)}: its size on a grid, and its brackets"
  onclick={(event) => {
    event.stopPropagation();
    if (open) close();
    // A click made from the keyboard has no count of presses.
    else show(event.detail === 0);
  }}
  ><MathPicture apart={shown.apart} text={shown.text} high={21} /><span
    class="caret"
    aria-hidden="true">▾</span
  ></button
>
{#if open}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    class="menu"
    data-menu
    data-testid="matrix-menu"
    role="menu"
    aria-label="Matrix"
    bind:this={menu}
    style:left="{place.left}px"
    style:top="{place.top}px"
    onkeydown={keys}
    onpointerleave={() => {
      at = null;
      onuntry(true);
    }}
  >
    <div class="head">
      <span>Size</span>
      <b data-testid="matrix-size">{at === null ? "Point at it" : `${at.rows} × ${at.columns}`}</b>
    </div>
    <div class="sizes" role="presentation" onpointerleave={unpoint}>
      {#each SIZES as size (`${size.rows} ${size.columns}`)}
        <button
          class="size"
          class:in={at !== null && size.rows <= at.rows && size.columns <= at.columns}
          data-kind="form"
          data-fit
          role="menuitem"
          tabindex="-1"
          aria-label="{size.rows} by {size.columns}"
          onpointerenter={(event) => pointed(event, () => point(size.rows, size.columns))}
          onpointermove={(event) => pointed(event, () => point(size.rows, size.columns))}
          onclick={() => choose(gridMatrix(size.rows, size.columns, bracket))}
        ></button>
      {/each}
    </div>
    <div class="brackets">
      <span>Brackets</span>
      {#each BRACKETS as one (one.bracket)}
        <button
          class="bracket"
          data-kind="view"
          role="menuitemradio"
          tabindex="-1"
          aria-checked={bracket === one.bracket}
          aria-label={one.name}
          title="In {one.name}"
          onclick={() => brackets(one.bracket)}>{one.sign}</button
        >
      {/each}
    </div>
    <div class="rule" role="separator"></div>
    {#each KINDS as kind (kind.name)}
      <button
        class="kind"
        data-kind="item"
        role="menuitem"
        tabindex="-1"
        onpointerenter={(event) => pointed(event, () => kindPointed(kind))}
        onpointermove={(event) => pointed(event, () => kindPointed(kind))}
        onclick={() => choose(kindMatrix(kind, bracket))}>{kind.name}</button
      >
    {/each}
  </div>
{/if}

<style>
  /* The button and the menu's choices are drawn by the sheet of the controls (open decision
     #425). What is here places them, and draws the grid's small boxes at the size of a cell. */
  button.matrix {
    color: var(--ink);
    gap: 3px;
    min-width: 30px;
    padding: 0 5px;
    width: auto;
  }
  .menu {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 8px 5px 5px;
    position: fixed;
    width: 232px;
    z-index: 40;
  }
  .head,
  .brackets {
    align-items: center;
    color: var(--ink-2);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 0 9px;
  }
  .head {
    justify-content: space-between;
  }
  .head b {
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }
  .sizes {
    display: grid;
    gap: 4px;
    grid-template-columns: repeat(6, 30px);
    margin: 6px 0 8px;
    padding: 0 9px;
  }
  .sizes button {
    height: 22px;
    padding: 0;
    width: 30px;
  }
  /* The sizes up to the one pointed at. */
  .sizes button.in {
    background: var(--accent-soft);
    border-color: var(--accent);
  }
  .brackets {
    gap: 2px;
  }
  .brackets span {
    margin-right: 8px;
  }
  .rule {
    background: var(--line);
    height: 1px;
    margin: 6px 4px 5px;
  }
</style>
