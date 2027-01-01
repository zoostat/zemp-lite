<script lang="ts">
  // **Insert ▾** over a paper's source (release 0.4, step 22; open decision #303): a heading;
  // a table or a figure a script of the project exports, each named with the script and the
  // line that writes it; an equation; a footnote; a citation of the paper's references; a
  // cross-reference to a table or a figure. An item with choices opens its own list beside
  // it. The arrow keys move through the lists (→ opens one, ← and Escape close it), and focus
  // goes back to the button once an item is chosen or the menu closed.
  //
  // From release 0.4.1, step 16b (open decision #437, point 1 of the revamp) the menu is in
  // parts, a rule between them: a heading, a table and a figure, each set on lines of its
  // own; an equation, a numbered one and the symbols; what is written in a sentence; and
  // Typst and LaTeX.
  //
  // **Table** (step 17a; point 6 of the revamp) opens a grid on which a table's size is
  // pointed at, its rows counted under a row of headings, over the tables a script exports.
  // The arrow keys move over the grid, ↓ from its last row goes on to the list under it and
  // ← in its first column closes it. A size pointed at is tried on the page as a choice is.
  //
  // A choice that can be tried on the page (release 0.4.1, step 16a; open decision #437,
  // point 8) is tried while the pointer or the keys are at it: the pages are drawn as they
  // would be with it written. At a choice that is not tried, and once the pointer leaves the
  // menu or the menu is closed, the pages are the paper's own again. Nothing is written
  // before the click.

  import { pointerCame, pointerMoved } from "../help/pointer";
  import { tick } from "svelte";

  /** A choice of an item's own list: a file, an entry of the references, a label. */
  export interface Choice {
    name: string;
    /** Quiet words after it: the script and line that write a file, an entry's title. */
    hint?: string;
    run: () => void;
    /** Draws the pages as they would be with it written; none where the choice is not tried. */
    tryIt?: () => void;
  }

  /** A grid on which a size is pointed at and chosen, at the head of an item's own list. */
  export interface Sizes {
    /** The most rows and columns it offers. */
    rows: number;
    columns: number;
    /** The words before the size, and those in the size's place while none is pointed at. */
    before: string;
    idle: string;
    /** A size as it is said beside the grid, and as a box of the grid is named. */
    said: (rows: number, columns: number) => string;
    named: (rows: number, columns: number) => string;
    run: (rows: number, columns: number) => void;
    /** Draws the pages as they would be with a table of this size written. */
    tryIt: (rows: number, columns: number) => void;
  }

  /** An item of the menu: chosen at once, or with its own list of choices. */
  export interface Item {
    name: string;
    /** What it writes, or where its choices come from, quiet at its end. */
    hint: string;
    run?: () => void;
    /** As a choice's: for an item chosen at once. */
    tryIt?: () => void;
    choices?: Choice[];
    /** A grid of sizes over its choices: Table's. */
    sizes?: Sizes;
    /** The heading over its choices, saying where they come from. */
    head?: string;
    /**
     * What stands in the choices' place where there are none and the item can still be
     * opened: a greyed line, and what would list a choice there, said as its title.
     */
    empty?: { name: string; why: string };
    /** Why it cannot be chosen now, said as its title; `null` where it can. */
    unable?: string | null;
    /** Whether a rule stands above it: it begins a part of the menu. */
    rule?: boolean;
    /** The key that does the same, as a screen reader is told it (`Control+=`). */
    keys?: string;
    /** Its line of ⌘K, where that is not "Paper: insert" and its name. */
    command?: string;
  }

  let {
    items,
    disabled = false,
    why,
    onuntry,
  }: {
    items: Item[];
    disabled?: boolean;
    /** Why the button is unavailable, said as its tooltip while it is greyed. */
    why?: string;
    /**
     * No choice that is tried is pointed at any more: the pages go back to the paper's own.
     * `left`, where the pointer has left the menu or the menu is closed, and not where it is
     * at another of the menu's choices.
     */
    onuntry?: (left: boolean) => void;
  } = $props();

  let open = $state(false);
  /** The item whose list is open beside the menu, by its index. */
  let sub = $state<number | null>(null);
  let button = $state<HTMLButtonElement | null>(null);
  let list = $state<HTMLElement | null>(null);
  let side = $state<HTMLElement | null>(null);
  let place = $state({ left: 0, top: 0 });
  let subTop = $state(0);
  /** The size of the grid that is pointed at, or that the keys are at. */
  let at = $state<{ rows: number; columns: number } | null>(null);

  const buttonsOf = (within: HTMLElement | null) => [
    ...(within?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
  ];
  /** Whether an item has a list of its own to open: choices, or a grid of sizes. */
  const opens = (item: Item | undefined) =>
    item !== undefined && (item.choices !== undefined || item.sizes !== undefined);
  /** The boxes of a grid, a row of it after another. */
  const boxesOf = (sizes: Sizes) =>
    Array.from({ length: sizes.rows * sizes.columns }, (_one, index) => ({
      rows: Math.floor(index / sizes.columns) + 1,
      columns: (index % sizes.columns) + 1,
    }));

  /** The choice the pointer or the keys are at is tried on the page; at one that is not tried, the pages go back. */
  function point(tryIt: (() => void) | undefined): void {
    if (tryIt !== undefined) tryIt();
    else onuntry?.(false);
  }
  /** What is under the pointer came to lie there, and the pointer has not moved since. */
  let resting = false;
  /**
   * The pointer is at a choice, which `act` answers: as it comes, or, where the menu opened
   * under a pointer at rest, as soon as it moves. Until then the keys have the menu.
   */
  function pointed(event: PointerEvent, act: () => void): void {
    if (event.type === "pointerenter") resting = !pointerCame(event);
    else if (!resting || !pointerMoved()) return;
    else resting = false;
    if (!resting) act();
  }
  /** What trying an item does: nothing for one that cannot be chosen now. */
  const tryOf = (item: Item | undefined) =>
    item === undefined || (item.unable ?? null) !== null ? undefined : item.tryIt;
  /** A size of the grid is pointed at: the boxes up to it are marked, and it is tried. */
  function pointSize(sizes: Sizes, rows: number, columns: number): void {
    at = { rows, columns };
    sizes.tryIt(rows, columns);
  }
  /** The pointer is at a choice of the list beside the menu. */
  function choicePointed(tryIt: (() => void) | undefined): void {
    at = null;
    point(tryIt);
  }
  /** No size is pointed at any more, and the pointer is still in the menu. */
  function unpointSize(): void {
    at = null;
    onuntry?.(false);
  }

  /** `byKeys`, where the menu is opened from the keyboard: the keys are then at its first choice. */
  function show(byKeys = false): void {
    if (button === null) return;
    const box = button.getBoundingClientRect();
    place = { left: Math.max(8, Math.min(box.left, window.innerWidth - 560)), top: box.bottom + 4 };
    sub = null;
    at = null;
    open = true;
    void tick().then(() => {
      buttonsOf(list)[0]?.focus();
      if (byKeys && open) point(tryOf(items[0]));
    });
  }

  /** `chosen`, where the menu closes because a choice was made: what was tried is then written, not taken back. */
  function close(back = true, chosen = false): void {
    if (!open) return;
    open = false;
    sub = null;
    at = null;
    if (!chosen) onuntry?.(true);
    if (back) button?.focus();
  }

  function openSub(index: number, focus: boolean, byKeys = false): void {
    const item = items[index];
    if (item === undefined || !opens(item) || (item.unable ?? null) !== null) return;
    const row = mainOf()[index];
    const box = list?.getBoundingClientRect();
    subTop = row !== undefined && box !== undefined ? row.offsetTop : 0;
    if (sub !== index) at = null;
    sub = index;
    if (focus)
      void tick().then(() => {
        buttonsOf(side)[0]?.focus();
        if (!byKeys || sub !== index) return;
        // The keys are at the first of the list: its first size, or its first choice.
        if (item.sizes !== undefined) pointSize(item.sizes, 1, 1);
        else point(item.choices?.[0]?.tryIt);
      });
  }
  /** The pointer is at an item of the menu: its list opens beside it, or another's closes. */
  function itemPointed(item: Item, index: number): void {
    if (opens(item)) openSub(index, false);
    else sub = null;
    at = null;
    point(tryOf(item));
  }
  /** The side list is closed, and the keys are back at the item that opened it. */
  function closeSub(): void {
    const back = sub;
    sub = null;
    at = null;
    if (back !== null) mainOf()[back]?.focus();
    point(undefined);
  }

  function choose(run: (() => void) | undefined): void {
    // The editor takes the focus once it has written: the button is not given it back.
    close(false, true);
    run?.();
  }

  /** The items of the menu itself, without those of the list open beside it. */
  const mainOf = () => buttonsOf(list).filter((one) => !(side?.contains(one) ?? false));

  /** A size is chosen. It is read before the menu closes, and the list it stood in goes. */
  function chooseSize(sizes: Sizes, rows: number, columns: number): void {
    choose(() => sizes.run(rows, columns));
  }

  function keys(event: KeyboardEvent): void {
    const on = document.activeElement as HTMLElement;
    const inSide = side?.contains(on) ?? false;
    const item = sub === null ? undefined : items[sub];
    const sizes = inSide ? item?.sizes : undefined;
    // In the list beside the menu: the boxes of its grid first, then its choices.
    const all = inSide ? buttonsOf(side) : mainOf();
    const boxes = sizes === undefined ? 0 : sizes.rows * sizes.columns;
    const now = all.indexOf(on);
    const key = event.key;
    // What the keys come to is tried, as what the pointer comes to is.
    const to = (index: number) => {
      const next = (index + all.length) % all.length;
      // At an end of the grid the keys stay, and nothing is tried a second time.
      if (next === now) return;
      all[next]?.focus();
      if (!inSide) point(tryOf(items[next]));
      else if (sizes !== undefined && next < boxes) {
        pointSize(sizes, Math.floor(next / sizes.columns) + 1, (next % sizes.columns) + 1);
      } else {
        at = null;
        point(item?.choices?.[next - boxes]?.tryIt);
      }
    };
    if (key === "Tab") {
      close(false);
      return;
    }
    if (key === "Escape") {
      if (inSide) closeSub();
      else close();
    } else if (sizes !== undefined && now >= 0 && now < boxes) {
      // On the grid: the four arrows move over it, a row or a column at a time.
      const column = now % sizes.columns;
      if (key === "ArrowLeft") {
        if (column > 0) to(now - 1);
        else closeSub();
      } else if (key === "ArrowRight") to(column < sizes.columns - 1 ? now + 1 : now);
      else if (key === "ArrowUp") to(now >= sizes.columns ? now - sizes.columns : now);
      else if (key === "ArrowDown") {
        if (now + sizes.columns < boxes) to(now + sizes.columns);
        else if (all.length > boxes) to(boxes);
      } else if (key === "Home") to(now - column);
      else if (key === "End") to(now - column + sizes.columns - 1);
      else return;
    } else if (key === "ArrowLeft" && inSide) closeSub();
    else if (key === "ArrowDown") {
      // Under a grid the list does not turn round to the grid's first box.
      if (boxes === 0 || now + 1 < all.length) to(now + 1);
    } else if (key === "ArrowUp") {
      // From the first choice under a grid, up to the grid's last row.
      if (boxes > 0 && sizes !== undefined && now === boxes) to(boxes - sizes.columns);
      else to(now - 1);
    } else if (key === "Home") to(boxes);
    else if (key === "End") to(all.length - 1);
    else if (key === "ArrowRight" && !inSide) openSub(now, true, true);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (open && !list?.contains(target) && !side?.contains(target) && !button?.contains(target))
      close(false);
  }}
  onresize={() => close(false)}
/>

<button
  class="insert"
  data-kind="tool"
  {disabled}
  bind:this={button}
  title={disabled && why !== undefined
    ? why
    : "Write a heading, a table, a figure from a script, an equation, a symbol, a footnote, a citation or a cross-reference at the cursor"}
  aria-haspopup="menu"
  aria-expanded={open}
  onclick={(event) => {
    event.stopPropagation();
    if (open) close();
    // A click made from the keyboard has no count of presses.
    else show(event.detail === 0);
  }}>Insert ▾</button
>
{#if open}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    class="list"
    class:beside={sub !== null}
    data-menu
    role="menu"
    aria-label="Insert"
    bind:this={list}
    style:left="{place.left}px"
    style:top="{place.top}px"
    onkeydown={keys}
    onpointerleave={() => {
      at = null;
      onuntry?.(true);
    }}
  >
    {#each items as item, index (item.name)}
      {@const unable = item.unable ?? null}
      {#if item.rule === true}<div class="rule" role="separator"></div>{/if}
      <button
        data-kind="item"
        role="menuitem"
        tabindex="-1"
        aria-disabled={unable !== null}
        aria-keyshortcuts={item.keys}
        aria-haspopup={opens(item) ? "menu" : undefined}
        aria-expanded={opens(item) ? sub === index : undefined}
        class:on={sub === index}
        title={unable ?? undefined}
        onpointerenter={(event) => pointed(event, () => itemPointed(item, index))}
        onpointermove={(event) => pointed(event, () => itemPointed(item, index))}
        onclick={(event) => {
          if (unable !== null) return;
          if (opens(item)) openSub(index, true, event.detail === 0);
          else choose(item.run);
        }}
        ><span class="name">{item.name}{opens(item) ? " ›" : ""}</span><span class="hint"
          >{item.hint}</span
        ></button
      >
    {/each}
    {#if sub !== null && opens(items[sub])}
      {@const item = items[sub]}
      {@const sizes = item?.sizes}
      {@const choices = item?.choices ?? []}
      <div
        class="side"
        data-menu
        role="menu"
        aria-label={item?.name}
        bind:this={side}
        style:top="{subTop}px"
      >
        {#if sizes !== undefined}
          <div class="head">
            <span>{sizes.before}</span>
            <b data-testid="insert-size"
              >{at === null ? sizes.idle : sizes.said(at.rows, at.columns)}</b
            >
          </div>
          <div
            class="sizes"
            role="presentation"
            style:grid-template-columns="repeat({sizes.columns}, 30px)"
            onpointerleave={unpointSize}
          >
            {#each boxesOf(sizes) as box (`${box.rows} ${box.columns}`)}
              <button
                class="size"
                class:in={at !== null && box.rows <= at.rows && box.columns <= at.columns}
                data-kind="form"
                data-fit
                role="menuitem"
                tabindex="-1"
                aria-label={sizes.named(box.rows, box.columns)}
                onpointerenter={(event) =>
                  pointed(event, () => pointSize(sizes, box.rows, box.columns))}
                onpointermove={(event) =>
                  pointed(event, () => pointSize(sizes, box.rows, box.columns))}
                onclick={() => chooseSize(sizes, box.rows, box.columns)}
              ></button>
            {/each}
          </div>
          <div class="rule" role="separator"></div>
        {/if}
        {#if item?.head !== undefined}<div class="headed" aria-hidden="true">{item.head}</div>{/if}
        <div
          class="choices"
          role={item?.head === undefined ? "presentation" : "group"}
          aria-label={item?.head}
        >
          {#each choices as choice (choice.name)}
            <button
              data-kind="item"
              role="menuitem"
              tabindex="-1"
              onpointerenter={(event) => pointed(event, () => choicePointed(choice.tryIt))}
              onpointermove={(event) => pointed(event, () => choicePointed(choice.tryIt))}
              onclick={() => choose(choice.run)}
              ><span class="name mono">{choice.name}</span>{#if choice.hint !== undefined}<span
                  class="hint">{choice.hint}</span
                >{/if}</button
            >
          {/each}
          {#if choices.length === 0 && item?.empty !== undefined}
            <button
              data-kind="item"
              role="menuitem"
              tabindex="-1"
              aria-disabled="true"
              title={item.empty.why}><span class="name">{item.empty.name}</span></button
            >
          {/if}
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  /* The button, the two lists and their choices are drawn by the sheet of the controls
     (release 0.4.1, step 2; open decision #425): a toolbar button, a menu, and its items.
     What is here places them, and lays a choice out as its name and its hint. */
  .list,
  .side {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    padding: 5px;
    z-index: 40;
  }
  .list {
    min-width: 262px;
    position: fixed;
  }
  /* The gap between the two lists is the menu's too: a pointer that crosses it has not left
     the menu, and what was tried on the page is not taken back on the way. */
  .list.beside::after {
    bottom: 0;
    content: "";
    left: 100%;
    position: absolute;
    top: 0;
    width: 4px;
  }
  .side {
    left: calc(100% + 4px);
    max-height: 60vh;
    min-width: 280px;
    overflow: auto;
    position: absolute;
  }
  .choices {
    display: flex;
    flex-direction: column;
  }
  .list button[data-kind="item"] {
    align-items: baseline;
    flex: none;
    gap: 18px;
    justify-content: space-between;
    padding-block: 5px;
  }
  /* The choice the keys are at, and the one whose list stands open beside it. */
  .list button[data-kind="item"]:focus,
  .list button.on {
    background: var(--hover);
  }
  /* A table's size: the words over the grid, and the grid's small boxes, each of a cell. */
  /* Inset as an item's words are, so that the grid and its words stand in the items' line. */
  .head,
  .headed {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 3px 10px 0;
  }
  /* One phrase: "Headings, then 3 rows, 4 columns". */
  .head {
    align-items: baseline;
    display: flex;
    gap: 0.35em;
  }
  .head b {
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }
  .headed {
    padding-bottom: 3px;
  }
  .sizes {
    display: grid;
    gap: 4px;
    justify-content: start;
    margin: 6px 0 4px;
    padding: 0 10px;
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
  .list button[aria-disabled="true"] {
    color: var(--ink-3);
    cursor: default;
  }
  .rule {
    background: var(--line);
    flex: none;
    height: 1px;
    margin: 4px 4px;
  }
  .hint {
    color: var(--ink-3);
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12px * var(--ui-scale, 1));
  }
  .side .hint {
    font-family: inherit;
  }
  .mono {
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
</style>
