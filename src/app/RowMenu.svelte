<script lang="ts">
  // The menu of a row (release 0.2.2, step 3: a project's row of the start screen; step 4: a
  // file's or a folder's row of the Project pane). A small button at the row's end, named for
  // its row and a stop of the Tab key; pressed, it lists what can be done with the row. The
  // arrow keys move through the list, Escape and a press elsewhere close it, and focus goes
  // back to the button. An item that does not apply to a row is not in its list.

  import { tick } from "svelte";

  export interface RowAction {
    name: string;
    run: () => void;
    /**
     * The keys that do the same, where it has them (release 0.3.2, step 10: **Export
     * project**, ⇧⌘E): shown at the item's end and told to a screen reader, and no part of
     * the item's words.
     */
    keys?: string;
    /**
     * The group it is listed under, where the list has groups (release 0.4, step 7: the
     * frames of **Frames ▾** under their script and the time of its run): a heading before
     * the first item of each group, and the items of a group a group to a screen reader.
     */
    group?: string;
    /** Whether its group is of a script edited since its run: the heading is hatched and says so. */
    stale?: boolean;
  }

  let {
    label,
    actions,
    symbol = "⋯",
    words,
    outlined = false,
    disabled = false,
    why,
    wide = false,
  }: {
    label: string;
    actions: RowAction[];
    /** What the button shows: three dots for "more", a plus for "add". */
    symbol?: string;
    /**
     * Words in place of a symbol (release 0.3.1, step 4: **Projects ▾** of the top bar): the
     * button is then a word of its bar, named by what it says, and `label` names its list.
     */
    words?: string;
    /**
     * Whether the worded button has an outline (release 0.3.2, step 9: **Export ▾** of
     * Script's row, which stands among controls that have one), and whether it is unavailable.
     */
    outlined?: boolean;
    disabled?: boolean;
    /**
     * Why the button is unavailable, said as its tooltip while it is greyed (release 0.4.1,
     * step 4; open decision #425, point 4: a greyed control says why).
     */
    why?: string;
    /**
     * Whether the list is wide enough for a line of several facts (release 0.4, step 6: the
     * scripts of **Every script ▾**, each with its count of plots and the time of its run).
     */
    wide?: boolean;
  } = $props();

  /** The items in their groups, in order; one group with no heading where none is named. */
  const sets = $derived.by(() => {
    const all: { name: string | null; stale: boolean; actions: RowAction[] }[] = [];
    for (const action of actions) {
      const name = action.group ?? null;
      const last = all.at(-1);
      if (last !== undefined && last.name === name) last.actions.push(action);
      else all.push({ name, stale: action.stale === true, actions: [action] });
    }
    return all;
  });

  let open = $state(false);
  let button = $state<HTMLButtonElement | null>(null);
  let list = $state<HTMLElement | null>(null);
  /**
   * Where the list stands: under the button, or over it where the window has no room below,
   * and always inside the window. One of `top` and `bottom` is set, in pixels from that edge.
   */
  let place = $state<{ left: number; top: number | null; bottom: number | null; most: number }>({
    left: 0,
    top: 0,
    bottom: null,
    most: 0,
  });

  function items(): HTMLElement[] {
    return [...(list?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  }

  function show(): void {
    if (button === null) return;
    const at = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(at.left, window.innerWidth - (wide ? 368 : 228)));
    // The room the list needs: its items, each about 32 pixels, and its own edge.
    const needs = actions.length * 32 + sets.filter((set) => set.name !== null).length * 28 + 12;
    const below = window.innerHeight - at.bottom - 12;
    const above = at.top - 12;
    place =
      below >= needs || below >= above
        ? { left, top: at.bottom + 4, bottom: null, most: Math.max(below, 64) }
        : { left, top: null, bottom: window.innerHeight - at.top + 4, most: Math.max(above, 64) };
    open = true;
    // The first item is where the keyboard begins: once the list is drawn, which `tick` waits
    // for (a moment sooner, on a slow machine, there was no item yet to take the focus).
    void tick().then(() => items()[0]?.focus());
  }

  function close(back = true): void {
    if (!open) return;
    open = false;
    if (back) button?.focus();
  }

  function keys(event: KeyboardEvent): void {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = (index: number) => all[(index + all.length) % all.length]?.focus();
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown") to(at + 1);
    else if (event.key === "ArrowUp") to(at - 1);
    else if (event.key === "Home") to(0);
    else if (event.key === "End") to(all.length - 1);
    else if (event.key === "Tab") {
      close(false);
      return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** Keys as a screen reader is told them: `⇧⌘E` and `Ctrl ⇧ E` are `Meta+Shift+E` and `Control+Shift+E`. */
  function shortcut(keys: string): string {
    const letter = keys.replace(/[⇧⌘\s]|Ctrl/g, "");
    return `${keys.includes("⌘") ? "Meta" : "Control"}+${keys.includes("⇧") ? "Shift+" : ""}${letter}`;
  }

  function choose(action: RowAction): void {
    close();
    action.run();
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (open && !list?.contains(target) && !button?.contains(target)) close(false);
  }}
  onresize={() => close(false)}
/>

{#if actions.length > 0}
  <button
    class={words === undefined ? "more" : "worded"}
    class:outlined
    data-kind="tool"
    data-sign={words === undefined ? "" : undefined}
    {disabled}
    bind:this={button}
    aria-label={words === undefined ? label : undefined}
    title={disabled && why !== undefined ? why : label}
    aria-haspopup="menu"
    aria-expanded={open}
    onclick={(event) => {
      event.stopPropagation();
      if (open) close();
      else show();
    }}
  >
    {#if words === undefined}<span aria-hidden="true">{symbol}</span>{:else}{words}{/if}
  </button>
  {#if open}
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div
      class="list"
      class:wide
      data-menu
      role="menu"
      aria-label={label}
      bind:this={list}
      style:left="{place.left}px"
      style:top={place.top === null ? null : `${place.top}px`}
      style:bottom={place.bottom === null ? null : `${place.bottom}px`}
      style:max-height="{place.most}px"
      onkeydown={keys}
    >
      {#snippet item(action: RowAction)}
        <button
          data-kind="item"
          role="menuitem"
          tabindex="-1"
          data-keys={action.keys}
          aria-label={action.keys === undefined ? undefined : action.name}
          aria-keyshortcuts={action.keys === undefined ? undefined : shortcut(action.keys)}
          onclick={() => choose(action)}>{action.name}</button
        >
      {/snippet}
      {#each sets as set, at (at)}
        {#if set.name === null}
          {#each set.actions as action (action.name)}{@render item(action)}{/each}
        {:else}
          <div
            role="group"
            aria-label={set.stale ? `${set.name}, edited since its run` : set.name}
            data-testid="menu-group"
          >
            <div class="ghead mono" class:stale={set.stale} aria-hidden="true">
              {set.name}{#if set.stale}<span class="tag">(edited)</span>{/if}
            </div>
            {#each set.actions as action (action.name)}{@render item(action)}{/each}
          </div>
        {/if}
      {/each}
    </div>
  {/if}
{/if}

<style>
  /* The button, the list and its items are drawn by the sheet of the controls (release 0.4.1,
     step 2; open decision #425): a toolbar button (the three dots a sign alone), a menu, and
     its items. What is here places them. */
  .more {
    font-size: calc(15px * var(--ui-scale, 1));
  }
  .list {
    display: flex;
    flex-direction: column;
    min-width: 180px;
    overflow-y: auto;
    padding: 4px;
    position: fixed;
    width: max-content;
    max-width: 220px;
    z-index: 30;
  }
  .list.wide {
    max-width: 360px;
  }
  /* A long name goes on to a second row inside the list's width, as it did. */
  .list button {
    flex: none;
    padding-block: 5px;
    white-space: normal;
  }
  /* The heading of a group of items: a script and the time of its run. */
  .ghead {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 6px 12px 2px;
  }
  .ghead.stale {
    background: repeating-linear-gradient(
      135deg,
      transparent 0 6px,
      color-mix(in srgb, var(--warning) 14%, transparent) 6px 8px
    );
  }
  /* Plain words after the name, in brackets (release 0.4.1, step 4: no tag). */
  .ghead .tag {
    color: var(--warning);
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-weight: 400;
    margin-left: 6px;
  }
  /* The item the keys are at. */
  .list button:focus {
    background: var(--hover);
  }
  /* The keys of an item, at its end: drawn from the item's own note of them, so that the
     item's words are its name alone. */
  .list button[data-keys] {
    align-items: baseline;
    display: flex;
    gap: 18px;
    justify-content: space-between;
  }
  .list button[data-keys]::after {
    color: var(--ink-3);
    content: attr(data-keys);
    font-size: calc(12.5px * var(--ui-scale, 1));
    white-space: nowrap;
  }
</style>
