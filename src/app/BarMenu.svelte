<script lang="ts" module>
  /** One of the two ends of a row of steps: its sign, its name for a screen reader, what it does. */
  export interface Step {
    sign: string;
    label: string;
    run: () => void;
    /** Why it cannot be pressed now, said as its title; `null` where it can. */
    unable: string | null;
  }

  /** A line of a bar's menu. */
  export type Entry =
    | { kind: "head"; name: string }
    | { kind: "rule" }
    | {
        kind: "item";
        name: string;
        /** Quiet words at its end: a file's name, a key. */
        hint?: string;
        title?: string;
        run: () => void;
        /** Why it cannot be chosen now, said as its title; `null` or left out where it can. */
        unable?: string | null;
      }
    | {
        kind: "check";
        name: string;
        /** Whether it is ticked. */
        on: boolean;
        /** One of several of which one is ticked (the file shown), not a switch of its own. */
        one?: boolean;
        hint?: string;
        title?: string;
        run: () => void;
        unable?: string | null;
        /** A name for the tests to find it by, and a fact for them to read. */
        testid?: string;
        fact?: string;
      }
    | { kind: "steps"; name: string; value: string; less: Step; more: Step };
</script>

<script lang="ts">
  // A menu of a bar (release 0.4.1, step 14; open decision #403, point 5): **Paper ▾** and
  // **View ▾** over a paper's source. Its lines are things done at once, things ticked when
  // on, and a row of steps (the text's size, made smaller and larger without the menu
  // closing), under quiet headings and between rules. The arrow keys move through it, Home
  // and End go to its ends, Escape closes it, and the focus goes back to the button once a
  // line is chosen or the menu closed. After the pattern of **Insert ▾** (`InsertMenu.svelte`).
  import { tick } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  let {
    label,
    entries,
    ...rest
  }: {
    /** The button's word, before its ▾; the menu's name. */
    label: string;
    entries: Entry[];
  } & HTMLButtonAttributes = $props();

  let open = $state(false);
  let button = $state<HTMLButtonElement | null>(null);
  let list = $state<HTMLElement | null>(null);
  let place = $state({ left: 0, top: 0 });

  const lines = () => [...(list?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];

  function show(): void {
    if (button === null) return;
    const at = button.getBoundingClientRect();
    place = { left: Math.max(8, Math.min(at.left, window.innerWidth - 300)), top: at.bottom + 4 };
    open = true;
    void tick().then(() => {
      // Where the menu would go past the window's foot it opens over its button (the console's,
      // which stands low in the window).
      const height = list?.offsetHeight ?? 0;
      if (at.bottom + 4 + height > window.innerHeight - 8) {
        place = { ...place, top: Math.max(8, at.top - 4 - height) };
      }
      lines()[0]?.focus();
    });
  }

  function close(back = true): void {
    if (!open) return;
    open = false;
    if (back) button?.focus();
  }

  function choose(run: () => void, unable: string | null | undefined): void {
    if ((unable ?? null) !== null) return;
    close();
    run();
  }

  function keys(event: KeyboardEvent): void {
    const all = lines();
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
</script>

<svelte:window
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (open && !list?.contains(target) && !button?.contains(target)) close(false);
  }}
  onresize={() => close(false)}
/>

<button
  {...rest}
  class="menu"
  data-kind="tool"
  bind:this={button}
  aria-haspopup="menu"
  aria-expanded={open}
  onclick={(event) => {
    event.stopPropagation();
    if (open) close();
    else show();
  }}>{label} ▾</button
>
{#if open}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div
    class="list"
    data-menu
    role="menu"
    aria-label={label}
    bind:this={list}
    style:left="{place.left}px"
    style:top="{place.top}px"
    onkeydown={keys}
  >
    {#each entries as entry, index (index)}
      {#if entry.kind === "head"}
        <div class="head" role="presentation">{entry.name}</div>
      {:else if entry.kind === "rule"}
        <div class="rule" role="separator"></div>
      {:else if entry.kind === "steps"}
        <!-- A row that stays: each press of an end is a step, and the menu is not closed. -->
        <div class="steps" role="group" aria-label={entry.name}>
          <span class="tick" aria-hidden="true"></span>
          <span class="name">{entry.name}</span>
          {#each [entry.less, entry.more] as step, end (step.label)}
            {#if end === 1}<span class="value" aria-live="polite">{entry.value}</span>{/if}
            <button
              class="step"
              data-kind="item"
              role="menuitem"
              tabindex="-1"
              aria-label={step.label}
              aria-disabled={step.unable !== null}
              title={step.unable ?? step.label}
              onclick={() => {
                if (step.unable === null) step.run();
              }}>{step.sign}</button
            >
          {/each}
        </div>
      {:else}
        {@const unable = entry.unable ?? null}
        <button
          data-kind="item"
          role={entry.kind === "item"
            ? "menuitem"
            : entry.one === true
              ? "menuitemradio"
              : "menuitemcheckbox"}
          tabindex="-1"
          aria-checked={entry.kind === "check" ? entry.on : undefined}
          aria-disabled={unable !== null}
          title={unable ?? entry.title}
          data-testid={entry.kind === "check" ? entry.testid : undefined}
          data-fact={entry.kind === "check" ? entry.fact : undefined}
          onclick={() => choose(entry.run, unable)}
          ><span class="tick" aria-hidden="true"
            >{entry.kind === "check" && entry.on ? "✓" : ""}</span
          ><span class="name">{entry.name}</span>{#if entry.hint !== undefined}<span class="hint"
              >{entry.hint}</span
            >{/if}</button
        >
      {/if}
    {/each}
  </div>
{/if}

<style>
  /* The button, the menu and its lines are drawn by the sheet of the controls (open decision
     #425): a toolbar button, a menu, and its items. What is here places them, and lays a line
     out as its tick, its name and its hint. */
  .list {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    min-width: 248px;
    padding: 5px;
    position: fixed;
    z-index: 40;
  }
  .list button:not(.step) {
    align-items: baseline;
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
  /* The tick of a line that is on: a column of its own, so that the names stand in one line. */
  .tick {
    flex: none;
    width: 18px;
  }
  .name {
    flex: 1;
    text-align: left;
    white-space: nowrap;
  }
  .hint {
    color: var(--ink-3);
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: 18px;
    white-space: nowrap;
  }
  .head {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 4px 10px 2px;
  }
  .rule {
    background: var(--line);
    flex: none;
    height: 1px;
    margin: 5px 0;
  }
  .steps {
    align-items: center;
    display: flex;
    padding: 0 4px 0 10px;
  }
  .steps .name {
    font-size: calc(13px * var(--ui-scale, 1));
  }
  .step {
    flex: none;
    justify-content: center;
    min-width: 34px;
    padding-inline: 6px;
    width: auto;
  }
  .value {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    min-width: 22px;
    text-align: center;
  }
</style>
