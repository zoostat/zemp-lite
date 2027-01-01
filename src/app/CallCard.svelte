<script lang="ts">
  // The call's card (release 0.5, step 39; open decision #404, point 4): while the cursor is
  // inside a call, every argument of the call's usage in its order, in the notes' column from
  // the line the call begins on. Each is marked as written, not written, needed, being
  // written or wrong; a wrong one says what the engine says of it, and the word the engine
  // says was meant is written in its place by a press. What the rows are is read in
  // `card.ts`; where the card stands is the editor's to say (`signature.ts`).
  //
  // It lies over the notes of the statements under it, which are there again when it goes,
  // and is kept inside what is in view of the script.
  //
  // The call is written from it too (step 40; the decision's point 5). A press on a row
  // writes the argument's name at the cursor, or chooses what is written for it; the row
  // being written shows the values of a fixed list, each written by a press; and a long
  // card shows seven rows until the rest is asked for. What a press writes is worked out in
  // `card-write.ts`. ⌃⇧Space moves the keyboard into the card (`enter`): the arrows go from
  // one thing that is pressed to the next, ↵ presses it, and Escape goes back to the code.
  import { tick } from "svelte";
  import { CARD_WORDS, firstRows, MARKS, type Card, type Row } from "../editor/card";
  import { aboutValue, valuesOf } from "../editor/card-write";
  import { FIX_WORDS, pieces, type Fix } from "../editor/errors";

  let {
    card,
    call,
    top,
    onfix,
    onrow,
    onvalue,
    onleave,
  }: {
    card: Card;
    /** Which call it is of, by where its bracket stands: a long card opened stays open for it. */
    call: number;
    /** Where it begins, in pixels from the editor's top. */
    top: number;
    /** Write the word the engine says was meant in the place of a wrong one. */
    onfix: (fix: Fix) => void;
    /** A row was pressed, or one of its values. */
    onrow: (row: Row) => void;
    onvalue: (row: Row, value: string) => void;
    /** Escape in the card: the keyboard goes back to the code. */
    onleave: () => void;
  } = $props();

  const of = $derived(card.rows.filter((row) => row.part !== null).length);

  /** The call whose card was opened to all its rows. */
  let opened = $state<number | null>(null);
  const rows = $derived(opened === call ? card.rows : firstRows(card.rows));
  const more = $derived(card.rows.length - rows.length);

  let aside = $state<HTMLElement | null>(null);
  /** Whether the keyboard is in the card. */
  let inside = $state(false);
  /** It has just left it for nowhere: so it does as what has it is taken from the page. */
  let dropped = false;
  // The card goes with the keyboard in it (a run was begun from there): back to the code.
  $effect(() => () => {
    if (inside || dropped) onleave();
  });
  /** The value the pointer or the keyboard is on, of the row being written. */
  let on = $state<string | null>(null);

  /** Whether a press on the row writes or chooses anything. */
  const presses = (row: Row): boolean =>
    row.arg !== null ||
    (row.param !== null && row.param.kind !== "rest" && row.param.kind !== "defines");

  /** The values a row shows: those of the argument being written, where it has a fixed list. */
  const values = (row: Row): string[] =>
    row.state === "now" && row.param !== null ? valuesOf(row.param) : [];
  const written = (row: Row): string =>
    row.arg === null ? "" : row.arg.name === null ? row.arg.written : row.arg.value;
  /** The value spoken of: the one pointed at, or else the one written, or else the default. */
  const marked = (row: Row): string | null =>
    [on, written(row), row.param?.standing ?? null].find(
      (one) => one !== null && values(row).includes(one),
    ) ?? null;
  /** What stands under a row: of the one being written, the sentence that names its value. */
  const says = (row: Row): string[] => {
    if (values(row).length === 0) return row.says;
    const line = aboutValue(row.param?.says ?? "", marked(row));
    return line === "" ? [] : [line];
  };

  const stops = (): HTMLElement[] => [...(aside?.querySelectorAll("button") ?? [])];

  /**
   * The keyboard into the card: on the value marked of the row being written, or on that row;
   * where none is being written, on the first the call needs, or the first not written.
   */
  export function enter(): boolean {
    if (aside === null) return false;
    const first = ['[data-state="now"] [data-marked]', '[data-state="now"] .value']
      .concat(["now", "needed", "left"].map((state) => `[data-state="${state}"] .press`))
      .map((which) => aside?.querySelector<HTMLElement>(which) ?? null)
      .find((one) => one !== null);
    const to = first ?? stops()[0];
    to?.focus();
    return to !== undefined;
  }

  /** Where the card begins, from the window's left: what opens in the code keeps clear of it. */
  export function left(): number | null {
    return aside?.getBoundingClientRect().left ?? null;
  }

  function keys(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      // The card stays: only a second Escape, in the code, hides it.
      event.stopPropagation();
      onleave();
      return;
    }
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    const all = stops();
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (at < 0 || event.metaKey || event.ctrlKey || event.altKey) return;
    const to =
      step !== undefined
        ? at + step
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? all.length - 1
            : null;
    if (to === null) return;
    event.preventDefault();
    all[Math.max(0, Math.min(to, all.length - 1))]?.focus();
  }

  /** The rest of a long card; the keyboard, where it was on the row pressed, goes to the next. */
  async function open(): Promise<void> {
    const shown = new Set(rows);
    const next = card.rows.findIndex((row) => !shown.has(row));
    const kept = inside;
    opened = call;
    await tick();
    if (!kept) return;
    const all = aside?.querySelectorAll<HTMLElement>('[data-testid="card-row"]');
    all?.item(next).querySelector("button")?.focus();
  }
</script>

{#snippet line(row: Row)}
  <span class="mark" role="img" aria-label={CARD_WORDS.states[row.state]}>{MARKS[row.state]}</span>
  <span class="arg mono">{row.name}</span>
  <span class="beside"
    >{#each row.beside as piece, part (part)}{#if piece.code}<code class="mono">{piece.text}</code
        >{:else}{piece.text}{/if}{/each}</span
  >
{/snippet}

<div class="room">
  <!-- The way down to the call's line is a box of its own: a margin of the card would be kept
       inside the column with it, and the card could not then be moved up into view. -->
  <div style:height="{top}px"></div>
  <!-- A press with the pointer leaves the keyboard where it is, in the code. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div
    class="card"
    role="group"
    aria-label={CARD_WORDS.label}
    data-testid="call-card"
    bind:this={aside}
    onkeydown={keys}
    onmousedown={(event) => {
      if ((event.target as Element).closest("button") !== null) event.preventDefault();
    }}
    onfocusin={() => (inside = true)}
    onfocusout={(event) => {
      const to = event.relatedTarget;
      inside = to instanceof Node && aside?.contains(to) === true;
      dropped = to === null;
      if (dropped) setTimeout(() => (dropped = false));
    }}
  >
    <header class="head">
      <span class="name mono" data-testid="card-name">{card.name}</span>
      {#if card.does !== ""}<span class="does">{card.does}</span>{/if}
    </header>
    <ul class="rows">
      {#each rows as row (row.part ?? `${row.name} ${row.arg?.from ?? ""}`)}
        {@const list = values(row)}
        {@const now = marked(row)}
        {@const said = says(row)}
        <li class="row" data-state={row.state} data-testid="card-row">
          {#if presses(row)}
            <button class="press" data-kind="row" onclick={() => onrow(row)}
              >{@render line(row)}</button
            >
          {:else}
            <span class="press">{@render line(row)}</span>
          {/if}
          {#if list.length > 0}
            <span class="values" role="group" aria-label="The values of {row.name}">
              {#each list as value (value)}
                {@const usual = value === row.param?.standing}
                <button
                  class="value"
                  class:usual
                  data-kind="view"
                  data-testid="card-value"
                  data-marked={value === now ? "" : undefined}
                  aria-pressed={value === written(row)}
                  aria-label={usual ? `${value}${CARD_WORDS.standing}` : undefined}
                  onclick={() => onvalue(row, value)}
                  onpointerenter={() => (on = value)}
                  onpointerleave={() => (on = null)}
                  onfocus={() => (on = value)}
                  onblur={() => (on = null)}>{value}</button
                >
              {/each}
            </span>
          {/if}
          {#if said.length > 0 || row.fix !== null}
            <span class="says">
              {#each said as sentence, which (which)}
                <span class="line"
                  >{#each pieces(sentence) as piece, part (part)}{#if piece.code}<code
                        class="mono"
                        class:marked={piece.text === now}>{piece.text}</code
                      >{:else}{piece.text}{/if}{/each}</span
                >
              {/each}
              {#if row.fix !== null}
                {@const fix = row.fix}
                <button data-kind="link" data-testid="card-fix" onclick={() => onfix(fix)}
                  >{FIX_WORDS} <code class="mono">{fix.replacement}</code></button
                >
              {/if}
            </span>
          {/if}
        </li>
      {/each}
      {#if more > 0}
        <li class="row">
          <button
            class="press rest"
            data-kind="row"
            data-testid="card-more"
            onclick={() => void open()}>{CARD_WORDS.more(more)}</button
          >
        </li>
      {/if}
    </ul>
    <footer class="foot">
      <span data-testid="card-count">{CARD_WORDS.count(card.written, of, card.wrong)}</span>
      <span class="key">{inside ? CARD_WORDS.back : CARD_WORDS.hides}</span>
    </footer>
  </div>
</div>

<style>
  /* The notes' column, as high as the script: the card moves in it with the script, and is
     held inside what is in view. */
  .room {
    bottom: 0;
    pointer-events: none;
    position: absolute;
    right: 0;
    top: 0;
    width: var(--zemp-margin, 0px);
    /* Over the notes and the results under the code, and under the list of names. */
    z-index: 3;
  }
  .card {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    bottom: 8px;
    box-shadow: var(--menu-shadow);
    box-sizing: border-box;
    color: var(--ink);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0 8px;
    max-height: min(70vh, 560px);
    overflow: auto;
    pointer-events: auto;
    position: sticky;
    top: 8px;
  }
  .head {
    border-bottom: 1px solid var(--line);
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
    padding: 6px 10px 5px;
  }
  .name {
    color: var(--code-function);
    font-weight: 600;
  }
  .does {
    color: var(--ink-2);
  }
  /* One set of columns for every row: the mark, the name, what is beside it. A row's own
     padding at the sides is taken from the first and the last column, so the first is the
     mark's 14px and the padding. */
  .rows {
    column-gap: 7px;
    display: grid;
    grid-template-columns: 24px fit-content(45%) minmax(0, 1fr);
    list-style: none;
    margin: 0;
    padding: 3px 0;
  }
  .row,
  .press {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
  }
  .press {
    align-items: baseline;
    font: inherit;
    /* (Lower than the row of a list by itself, since the card lies over the notes.) */
    min-height: 0;
    padding: 2px 10px;
  }
  .rest {
    color: var(--ink-2);
    display: block;
    padding-left: 31px;
  }
  /* The values of the argument being written: the default in a hairline box, the one written
     with the line every chosen thing of the app has under it. */
  .values {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    grid-column: 2 / -1;
    padding: 1px 10px 3px 0;
  }
  .value {
    border: 1px solid transparent;
    color: var(--ink);
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    padding: 0 6px;
  }
  .value.usual {
    border-color: var(--line-strong);
  }
  .mark {
    color: var(--ink-3);
    text-align: center;
  }
  .arg {
    overflow-wrap: anywhere;
  }
  .beside {
    color: var(--ink-2);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .beside code {
    color: var(--ink);
  }
  .row[data-state="written"] .mark {
    color: var(--ok);
  }
  .row[data-state="left"] .arg {
    color: var(--ink-2);
  }
  .row[data-state="left"] .beside code {
    color: var(--ink-2);
  }
  .row[data-state="needed"] .mark,
  .row[data-state="needed"] .beside {
    color: var(--accent);
  }
  .row[data-state="now"] {
    background: var(--accent-soft);
  }
  .row[data-state="now"] .mark,
  .row[data-state="now"] .beside {
    color: var(--accent);
  }
  .row[data-state="now"] .arg {
    font-weight: 600;
  }
  .row[data-state="wrong"] {
    background: var(--error-soft);
  }
  .row[data-state="wrong"] .mark,
  .row[data-state="wrong"] .arg {
    color: var(--error);
  }
  .says {
    color: var(--ink);
    display: block;
    grid-column: 2 / -1;
    padding: 0 10px 4px 0;
  }
  .line .marked {
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .line {
    display: block;
  }
  .foot {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    flex-wrap: wrap;
    gap: 0 12px;
    justify-content: space-between;
    padding: 4px 10px 5px;
  }
  .key {
    color: var(--ink-3);
  }
</style>
