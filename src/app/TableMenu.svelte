<script lang="ts" module>
  import type { Look } from "../paper/tables/changes";

  /** A line of one of the table's menus. */
  export type Line =
    | { kind: "rule" }
    | {
        kind: "item";
        name: string;
        /** Makes the change. */
        run: () => void;
        /** Draws the pages as they would be with the change made. */
        tryIt: () => void;
        /** Why it cannot be chosen now, said as its title; `null` where it can. */
        unable: string | null;
        /** A look of the table's lines, shown by its picture: one of several of which one is ticked. */
        look?: Look;
        /** Whether it is the look the table has. */
        on?: boolean;
      };
</script>

<script lang="ts">
  // A menu of the table's bar (release 0.4.1, step 17b; open decision #437, revamped, point
  // 7): **Merge ▾**, **Row ▾**, **Column ▾** and **Lines ▾**. Each line is a change of the
  // table, tried on the page while the pointer or the keys are at it, as a choice of Insert
  // is (step 16a), and made by the click. A change that cannot be made where the cursor is
  // stays in its place, greyed, and says why. The arrow keys move through the menu, Home and
  // End go to its ends, Escape closes it and gives the button the focus. After the pattern of
  // a bar's menu (`BarMenu.svelte`).
  import { tick } from "svelte";
  import { pointing } from "../help/pointer";
  import LookPicture from "./LookPicture.svelte";

  let {
    label,
    title,
    lines,
    onuntry,
  }: {
    /** The button's word, before its ▾; the menu's name. */
    label: string;
    /** What the button says of itself when pointed at. */
    title: string;
    lines: Line[];
    /**
     * No change that is tried is pointed at any more; `left`, where the pointer has left the
     * menu or the menu is closed, and not where it is at another of the menu's lines.
     */
    onuntry: (left: boolean) => void;
  } = $props();

  let open = $state(false);
  let button = $state<HTMLButtonElement | null>(null);
  let list = $state<HTMLElement | null>(null);
  let place = $state({ left: 0, top: 0 });

  const items = () => [...(list?.querySelectorAll<HTMLElement>("[role^='menuitem']") ?? [])];
  const offered = $derived(lines.filter((line) => line.kind === "item"));

  /** The line the pointer or the keys are at is tried on the page; at one that cannot be made, the pages go back. */
  function point(index: number): void {
    const line = offered[index];
    if (line !== undefined && line.unable === null) line.tryIt();
    else onuntry(false);
  }

  /** What is pointed at is answered, and not what opened under a pointer at rest. */
  const pointed = pointing();
  /** The line pointed at is the one the keys go on from: one line is marked, not two. */
  function linePointed(index: number): void {
    items()[index]?.focus();
    point(index);
  }

  /** `byKeys`, where the menu is opened from the keyboard: the keys are then at its first line. */
  function show(byKeys = false): void {
    if (button === null) return;
    const at = button.getBoundingClientRect();
    place = { left: Math.max(8, Math.min(at.left, window.innerWidth - 300)), top: at.bottom + 4 };
    open = true;
    void tick().then(() => {
      items()[0]?.focus();
      if (byKeys && open) point(0);
    });
  }

  /** `chosen`, where the menu closes because a change was chosen: what was tried is then made. */
  function close(back = true, chosen = false): void {
    if (!open) return;
    open = false;
    if (!chosen) onuntry(true);
    if (back) button?.focus();
  }

  function choose(index: number): void {
    const line = offered[index];
    if (line === undefined || line.unable !== null) return;
    // The editor takes the focus once it has written.
    close(false, true);
    line.run();
  }

  function keys(event: KeyboardEvent): void {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = (index: number) => {
      const next = (index + all.length) % all.length;
      all[next]?.focus();
      point(next);
    };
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
</script>

<svelte:window
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (open && !list?.contains(target) && !button?.contains(target)) close(false);
  }}
  onresize={() => close(false)}
/>

<button
  class="menu"
  data-kind="tool"
  bind:this={button}
  aria-haspopup="menu"
  aria-expanded={open}
  {title}
  onclick={(event) => {
    event.stopPropagation();
    if (open) close();
    // A click made from the keyboard has no count of presses.
    else show(event.detail === 0);
  }}>{label} ▾</button
>
{#if open}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    class="list"
    data-menu
    data-testid="table-menu"
    role="menu"
    aria-label={label}
    bind:this={list}
    style:left="{place.left}px"
    style:top="{place.top}px"
    onkeydown={keys}
    onpointerleave={() => onuntry(true)}
  >
    {#each lines as line, index (index)}
      {#if line.kind === "rule"}
        <div class="rule" role="separator"></div>
      {:else}
        {@const at = offered.indexOf(line)}
        <button
          class:pictured={line.look !== undefined}
          data-kind="item"
          role={line.look === undefined ? "menuitem" : "menuitemradio"}
          tabindex="-1"
          aria-checked={line.look === undefined ? undefined : line.on === true}
          aria-disabled={line.unable !== null}
          title={line.unable ?? undefined}
          onpointerenter={(event) => pointed(event, () => linePointed(at))}
          onpointermove={(event) => pointed(event, () => linePointed(at))}
          onclick={() => choose(at)}
          >{#if line.look !== undefined}<span class="tick" aria-hidden="true"
              >{line.on === true ? "✓" : ""}</span
            ><LookPicture look={line.look} />{/if}<span class="name">{line.name}</span></button
        >
      {/if}
    {/each}
  </div>
{/if}

<style>
  /* The button, the menu and its lines are drawn by the sheet of the controls (open decision
     #425): a toolbar button, a menu, and its items. What is here places them. */
  .list {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    min-width: 248px;
    padding: 5px;
    position: fixed;
    z-index: 40;
  }
  .list button {
    align-items: center;
    flex: none;
    gap: 0;
    justify-content: flex-start;
    padding-block: 5px;
  }
  .list button:focus {
    background: var(--hover);
  }
  .list button[aria-disabled="true"] {
    color: var(--ink-3);
    cursor: default;
  }
  /* A look of the lines: its tick, its picture as Typst sets it, its name. */
  .list button.pictured {
    gap: 8px;
    padding-block: 3px;
  }
  .tick {
    flex: none;
    width: 14px;
  }
  .name {
    flex: 1;
    text-align: left;
    white-space: nowrap;
  }
  .rule {
    background: var(--line);
    flex: none;
    height: 1px;
    margin: 5px 0;
  }
</style>
