<script lang="ts">
  // **Insert ▾** over a paper's source (release 0.4, step 22; open decision #303): a heading;
  // a table or a figure a script of the project exports, each named with the script and the
  // line that writes it; an equation; a footnote; a citation of the paper's references; a
  // cross-reference to a table or a figure. An item with choices opens its own list beside
  // it. The arrow keys move through the lists (→ opens one, ← and Escape close it), and focus
  // goes back to the button once an item is chosen or the menu closed.

  import { tick } from "svelte";

  /** A choice of an item's own list: a file, an entry of the references, a label. */
  export interface Choice {
    name: string;
    /** Quiet words after it: the script and line that write a file, an entry's title. */
    hint?: string;
    run: () => void;
  }

  /** An item of the menu: chosen at once, or with its own list of choices. */
  export interface Item {
    name: string;
    /** What it writes, or where its choices come from, quiet at its end. */
    hint: string;
    run?: () => void;
    choices?: Choice[];
    /** Why it cannot be chosen now, said as its title; `null` where it can. */
    unable?: string | null;
  }

  let { items, disabled = false }: { items: Item[]; disabled?: boolean } = $props();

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

  function show(): void {
    if (button === null) return;
    const at = button.getBoundingClientRect();
    place = { left: Math.max(8, Math.min(at.left, window.innerWidth - 560)), top: at.bottom + 4 };
    sub = null;
    open = true;
    void tick().then(() => buttonsOf(list)[0]?.focus());
  }

  function close(back = true): void {
    if (!open) return;
    open = false;
    sub = null;
    if (back) button?.focus();
  }

  function openSub(index: number, focus: boolean): void {
    const item = items[index];
    if (item?.choices === undefined || (item.unable ?? null) !== null) return;
    const row = buttonsOf(list)[index];
    const box = list?.getBoundingClientRect();
    subTop = row !== undefined && box !== undefined ? row.offsetTop : 0;
    sub = index;
    if (focus) void tick().then(() => buttonsOf(side)[0]?.focus());
  }

  function choose(run: (() => void) | undefined): void {
    // The editor takes the focus once it has written: the button is not given it back.
    close(false);
    run?.();
  }

  function keys(event: KeyboardEvent): void {
    const inSide = side?.contains(document.activeElement) ?? false;
    const all = buttonsOf(inSide ? side : list);
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = (index: number) => all[(index + all.length) % all.length]?.focus();
    if (event.key === "Escape" || (event.key === "ArrowLeft" && inSide)) {
      if (inSide) {
        const back = sub;
        sub = null;
        if (back !== null) buttonsOf(list)[back]?.focus();
      } else close();
    } else if (event.key === "ArrowDown") to(at + 1);
    else if (event.key === "ArrowUp") to(at - 1);
    else if (event.key === "Home") to(0);
    else if (event.key === "End") to(all.length - 1);
    else if (event.key === "ArrowRight" && !inSide) openSub(at, true);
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
  {disabled}
  bind:this={button}
  title="Write a heading, a table or a figure from a script, an equation, a footnote, a citation or a cross-reference at the cursor"
  aria-haspopup="menu"
  aria-expanded={open}
  onclick={(event) => {
    event.stopPropagation();
    if (open) close();
    else show();
  }}>Insert ▾</button
>
{#if open}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    class="list"
    role="menu"
    aria-label="Insert"
    bind:this={list}
    style:left="{place.left}px"
    style:top="{place.top}px"
    onkeydown={keys}
  >
    {#each items as item, index (item.name)}
      {@const unable = item.unable ?? null}
      <button
        role="menuitem"
        tabindex="-1"
        aria-disabled={unable !== null}
        aria-haspopup={item.choices === undefined ? undefined : "menu"}
        aria-expanded={item.choices === undefined ? undefined : sub === index}
        class:on={sub === index}
        title={unable ?? undefined}
        onpointerenter={() => {
          if (item.choices !== undefined) openSub(index, false);
          else sub = null;
        }}
        onclick={() => {
          if (unable !== null) return;
          if (item.choices !== undefined) openSub(index, true);
          else choose(item.run);
        }}
        ><span class="name">{item.name}{item.choices === undefined ? "" : " ›"}</span><span
          class="hint">{item.hint}</span
        ></button
      >
    {/each}
    {#if sub !== null && items[sub]?.choices !== undefined}
      {@const item = items[sub]}
      <div class="side" role="menu" aria-label={item?.name} bind:this={side} style:top="{subTop}px">
        {#each item?.choices ?? [] as choice (choice.name)}
          <button role="menuitem" tabindex="-1" onclick={() => choose(choice.run)}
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
  .insert {
    align-items: center;
    background: transparent;
    border: 0;
    border-radius: 7px;
    color: var(--ink-2);
    cursor: pointer;
    display: inline-flex;
    flex: none;
    font: inherit;
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
    height: 26px;
    padding: 0 8px;
    white-space: nowrap;
  }
  .insert:hover:not(:disabled),
  .insert[aria-expanded="true"] {
    background: var(--soft);
    color: var(--ink);
  }
  .insert:disabled {
    color: var(--ink-3);
    cursor: default;
  }
  .insert:focus-visible,
  .list button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .list,
  .side {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: 9px;
    box-shadow: 0 8px 24px rgb(0 0 0 / 16%);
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
  .side {
    left: calc(100% + 4px);
    max-height: 60vh;
    min-width: 280px;
    overflow: auto;
    position: absolute;
  }
  .list button {
    align-items: baseline;
    background: none;
    border: 0;
    border-radius: 6px;
    color: var(--ink);
    cursor: pointer;
    display: flex;
    font: inherit;
    font-size: calc(13.5px * var(--ui-scale, 1));
    gap: 18px;
    justify-content: space-between;
    padding: 6px 10px;
    text-align: left;
    white-space: nowrap;
  }
  .list button:hover,
  .list button:focus,
  .list button.on {
    background: var(--soft);
    outline: none;
  }
  .list button[aria-disabled="true"] {
    color: var(--ink-3);
    cursor: default;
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
