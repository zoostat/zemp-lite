<script lang="ts">
  // The call's card (release 0.5, step 39; open decision #404, point 4): while the cursor is
  // inside a call, every argument of the call's usage in its order, in the notes' column from
  // the line the call begins on. Each is marked as written, not written, needed, being
  // written or wrong; a wrong one says what the engine says of it, and the word the engine
  // says was meant is written in its place by a press. What the rows are is read in
  // `card.ts`; where the card stands is the editor's to say (`signature.ts`).
  //
  // It lies over the notes of the statements under it, which are there again when it goes,
  // and is kept inside what is in view of the script, above the strip at the foot.
  import { CARD_WORDS, MARKS, type Card } from "../editor/card";
  import { FIX_WORDS, pieces, type Fix } from "../editor/errors";

  let {
    card,
    top,
    under = 0,
    onfix,
  }: {
    card: Card;
    /** Where it begins, in pixels from the editor's top. */
    top: number;
    /** How many pixels of the script's foot the strip lies over. */
    under?: number;
    /** Write the word the engine says was meant in the place of a wrong one. */
    onfix: (fix: Fix) => void;
  } = $props();

  const of = $derived(card.rows.filter((row) => row.part !== null).length);
</script>

<div class="room" style:--under="{under}px">
  <!-- The way down to the call's line is a box of its own: a margin of the card would be kept
       inside the column with it, and the card could not then be moved up into view. -->
  <div style:height="{top}px"></div>
  <aside class="card" role="note" aria-label={CARD_WORDS.label} data-testid="call-card">
    <header class="head">
      <span class="name mono" data-testid="card-name">{card.name}</span>
      {#if card.does !== ""}<span class="does">{card.does}</span>{/if}
    </header>
    <ul class="rows">
      {#each card.rows as row, at (at)}
        <li class="row" data-state={row.state} data-testid="card-row">
          <span class="mark" role="img" aria-label={CARD_WORDS.states[row.state]}
            >{MARKS[row.state]}</span
          >
          <span class="arg mono">{row.name}</span>
          <span class="beside"
            >{#each row.beside as piece, part (part)}{#if piece.code}<code class="mono"
                  >{piece.text}</code
                >{:else}{piece.text}{/if}{/each}</span
          >
          {#if row.says.length > 0 || row.fix !== null}
            <span class="says">
              {#each row.says as line, which (which)}
                <span class="line"
                  >{#each pieces(line) as piece, part (part)}{#if piece.code}<code class="mono"
                        >{piece.text}</code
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
    </ul>
    <footer class="foot">
      <span data-testid="card-count">{CARD_WORDS.count(card.written, of, card.wrong)}</span>
      <span class="key">{CARD_WORDS.hides}</span>
    </footer>
  </aside>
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
    bottom: calc(var(--under, 0px) + 8px);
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
  .row {
    align-items: baseline;
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    padding: 2px 10px;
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
    padding-bottom: 2px;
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
