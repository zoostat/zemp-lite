<script lang="ts">
  // **Insert ▾** over a paper's source (release 0.4, step 22; open decision #303): a heading;
  // a table or a figure a script of the project exports, each named with the script and the
  // line that writes it; an equation; a footnote; a citation of the paper's references; a
  // cross-reference to a table or a figure. An item with choices opens its own list beside
  // it. The arrow keys move through the lists (→ opens one, ← and Escape close it), and focus
  // goes back to the button once an item is chosen or the menu closed.
  //
  // From release 0.4.1, step 16b (open decision #437, point 1 of the revamp) the menu is in
  // parts, a rule between them: what is set on lines of its own from a script; an equation,
  // a numbered one and the symbols; what is written in a sentence; and Typst and LaTeX.
  //
  // A choice that can be tried on the page (release 0.4.1, step 16a; open decision #437,
  // point 8) is tried while the pointer or the keys are at it: the pages are drawn as they
  // would be with it written. At a choice that is not tried, and once the pointer leaves the
  // menu or the menu is closed, the pages are the paper's own again. Nothing is written
  // before the click.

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

  /** An item of the menu: chosen at once, or with its own list of choices. */
  export interface Item {
    name: string;
    /** What it writes, or where its choices come from, quiet at its end. */
    hint: string;
    run?: () => void;
    /** As a choice's: for an item chosen at once. */
    tryIt?: () => void;
    choices?: Choice[];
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

  const buttonsOf = (within: HTMLElement | null) => [
    ...(within?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
  ];

  /** The choice the pointer or the keys are at is tried on the page; at one that is not tried, the pages go back. */
  function point(tryIt: (() => void) | undefined): void {
    if (tryIt !== undefined) tryIt();
    else onuntry?.(false);
  }
  /** What trying an item does: nothing for one that cannot be chosen now. */
  const tryOf = (item: Item | undefined) =>
    item === undefined || (item.unable ?? null) !== null ? undefined : item.tryIt;

  /** `byKeys`, where the menu is opened from the keyboard: the keys are then at its first choice. */
  function show(byKeys = false): void {
    if (button === null) return;
    const at = button.getBoundingClientRect();
    place = { left: Math.max(8, Math.min(at.left, window.innerWidth - 560)), top: at.bottom + 4 };
    sub = null;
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
    if (!chosen) onuntry?.(true);
    if (back) button?.focus();
  }

  function openSub(index: number, focus: boolean, byKeys = false): void {
    const item = items[index];
    if (item?.choices === undefined || (item.unable ?? null) !== null) return;
    const row = buttonsOf(list)[index];
    const box = list?.getBoundingClientRect();
    subTop = row !== undefined && box !== undefined ? row.offsetTop : 0;
    sub = index;
    if (focus)
      void tick().then(() => {
        buttonsOf(side)[0]?.focus();
        if (byKeys && sub === index) point(item.choices?.[0]?.tryIt);
      });
  }

  function choose(run: (() => void) | undefined): void {
    // The editor takes the focus once it has written: the button is not given it back.
    close(false, true);
    run?.();
  }

  function keys(event: KeyboardEvent): void {
    const inSide = side?.contains(document.activeElement) ?? false;
    const all = buttonsOf(inSide ? side : list);
    const at = all.indexOf(document.activeElement as HTMLElement);
    // The choice the keys come to is tried, as one the pointer comes to is.
    const to = (index: number) => {
      const next = (index + all.length) % all.length;
      all[next]?.focus();
      point(
        inSide
          ? sub === null
            ? undefined
            : items[sub]?.choices?.[next]?.tryIt
          : tryOf(items[next]),
      );
    };
    if (event.key === "Escape" || (event.key === "ArrowLeft" && inSide)) {
      if (inSide) {
        const back = sub;
        sub = null;
        if (back !== null) buttonsOf(list)[back]?.focus();
        point(undefined);
      } else close();
    } else if (event.key === "ArrowDown") to(at + 1);
    else if (event.key === "ArrowUp") to(at - 1);
    else if (event.key === "Home") to(0);
    else if (event.key === "End") to(all.length - 1);
    else if (event.key === "ArrowRight" && !inSide) openSub(at, true, true);
    else if (event.key === "Tab") {
      close(false);
      return;
    } else return;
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
    : "Write a heading, a table or a figure from a script, an equation, a symbol, a footnote, a citation or a cross-reference at the cursor"}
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
    onpointerleave={() => onuntry?.(true)}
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
        aria-haspopup={item.choices === undefined ? undefined : "menu"}
        aria-expanded={item.choices === undefined ? undefined : sub === index}
        class:on={sub === index}
        title={unable ?? undefined}
        onpointerenter={() => {
          if (item.choices !== undefined) openSub(index, false);
          else sub = null;
          point(tryOf(item));
        }}
        onclick={(event) => {
          if (unable !== null) return;
          if (item.choices !== undefined) openSub(index, true, event.detail === 0);
          else choose(item.run);
        }}
        ><span class="name">{item.name}{item.choices === undefined ? "" : " ›"}</span><span
          class="hint">{item.hint}</span
        ></button
      >
    {/each}
    {#if sub !== null && items[sub]?.choices !== undefined}
      {@const item = items[sub]}
      <div
        class="side"
        data-menu
        role="menu"
        aria-label={item?.name}
        bind:this={side}
        style:top="{subTop}px"
      >
        {#each item?.choices ?? [] as choice (choice.name)}
          <button
            data-kind="item"
            role="menuitem"
            tabindex="-1"
            onpointerenter={() => point(choice.tryIt)}
            onclick={() => choose(choice.run)}
            ><span class="name mono">{choice.name}</span>{#if choice.hint !== undefined}<span
                class="hint">{choice.hint}</span
              >{/if}</button
          >
        {/each}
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
  .list button {
    align-items: baseline;
    flex: none;
    gap: 18px;
    justify-content: space-between;
    padding-block: 5px;
  }
  /* The choice the keys are at, and the one whose list stands open beside it. */
  .list button:focus,
  .list button.on {
    background: var(--hover);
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
