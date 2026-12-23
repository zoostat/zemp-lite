<script lang="ts">
  // The equation's bar (release 0.4.1, step 16b; open decision #437, point 2 of the revamp): a
  // row of its own under Paper's bar while the cursor is in an equation, gone when the cursor
  // leaves it. From the left: the word Equation, with its number where Typst gives it one; a
  // field that finds a piece by name; seven structures drawn as Typst sets them; **Matrix ▾**,
  // cases, and lines lined up at the equals sign; **Symbols**, which opens the palette under
  // the text; **Numbered**, on when the equation has a label; and **Typst and LaTeX**.
  //
  // Pointing at a button names it, with its group, the Typst it writes and its LaTeX. A piece
  // on lines of its own (a matrix, cases, lined-up lines) and the number are tried on the
  // page while they are pointed at, as a choice of Insert is (step 16a).
  import MathPicture from "./MathPicture.svelte";
  import MatrixMenu from "./MatrixMenu.svelte";
  import { found } from "../paper/math/find";
  import {
    ON_BAR,
    onOneLine,
    pictureOf,
    pieceNamed,
    saidOf,
    type Notation,
    type Wrote,
  } from "../paper/math/pieces";

  let {
    number,
    label,
    unable,
    symbols,
    said,
    onwrite,
    ontry,
    onuntry,
    onsymbols,
    onnumbered,
    ontrynumbered,
    onlatex,
    onback,
  }: {
    /** The number Typst gives the equation; `null` where it gives none. */
    number: number | null;
    /** The equation's label: with one, it is numbered to be referred to. */
    label: string | null;
    /** Why the equation cannot be numbered; `null` where it can be, or is. */
    unable: string | null;
    /** Whether the palette of symbols is open. */
    symbols: boolean;
    /** What the bar says of what was last done here: quiet words on a line of their own. */
    said: string;
    /** A piece is chosen: it is written where the cursor is. */
    onwrite: (one: Wrote) => void;
    /** A piece is pointed at: the pages are drawn as they would be with it written. */
    ontry: (one: Wrote) => void;
    /** None is pointed at any more; `left`, where the pointer has left what was tried. */
    onuntry: (left: boolean) => void;
    onsymbols: () => void;
    /** **Numbered** is pressed: the equation is given its label, or the label is taken away. */
    onnumbered: () => void;
    /** **Numbered** is pointed at: the pages are drawn as they would be. */
    ontrynumbered: () => void;
    onlatex: () => void;
    /** The find field is left by Escape: the cursor is in the text again. */
    onback: () => void;
  } = $props();

  const cases = pieceNamed("Structures", "Cases");
  const lines = pieceNamed("Structures", "Lines lined up at =");

  // The find field: what is typed finds pieces by meaning, by Typst's word or, after a
  // backslash, by LaTeX's (`find.ts`). ↑ and ↓ choose, Return writes the one chosen.
  const MOST = 8;
  let typed = $state("");
  let marked = $state(0);
  let finding = $state(false);
  let field = $state<HTMLInputElement | null>(null);
  let place = $state({ left: 0, top: 0 });
  const listed = $derived(found(typed, MOST));
  const asked = $derived(typed.trim() !== "" && typed.trim() !== "\\");

  function locate(): void {
    if (field === null) return;
    const box = field.getBoundingClientRect();
    place = {
      left: Math.max(8, Math.min(box.left, window.innerWidth - 588)),
      top: box.bottom + 4,
    };
  }

  function pick(one: Notation | undefined): void {
    if (one === undefined) return;
    typed = "";
    onwrite(one);
  }

  function keys(event: KeyboardEvent): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const step = event.key === "ArrowDown" ? 1 : -1;
      marked = listed.length === 0 ? 0 : (marked + step + listed.length) % listed.length;
    } else if (event.key === "Enter") pick(listed[marked]);
    else if (event.key === "Escape") {
      typed = "";
      onback();
    } else return;
    event.preventDefault();
  }
</script>

<svelte:window onresize={locate} />

<div
  class="bar"
  role="toolbar"
  aria-label="Equation: its notation and its number"
  data-testid="equation-bar"
>
  <span class="name" data-testid="equation-name"
    >Equation{number === null ? "" : ` (${number})`}</span
  >
  <input
    class="find"
    data-kind="field"
    bind:this={field}
    bind:value={typed}
    oninput={() => {
      marked = 0;
      locate();
    }}
    onfocus={() => {
      finding = true;
      locate();
    }}
    onblur={() => (finding = false)}
    onkeydown={keys}
    placeholder="Find: mean, \frac"
    title="Find a piece by its meaning, by Typst's word or, after a backslash, by LaTeX's"
    role="combobox"
    aria-label="Find a sign or a structure by name"
    aria-expanded={finding && asked}
    aria-controls="equation-found"
    aria-activedescendant={finding && asked && listed.length > 0
      ? `equation-found-${marked}`
      : undefined}
    autocomplete="off"
    spellcheck="false"
  />
  <span class="divider" aria-hidden="true"></span>
  {#each ON_BAR as one (one.name)}
    {@const shown = pictureOf(one)}
    <button
      class="piece"
      data-kind="tool"
      data-sign
      aria-label={one.name}
      title={saidOf(one)}
      onclick={() => onwrite(one)}
      ><MathPicture apart={shown.apart} text={shown.text} high={18} /></button
    >
  {/each}
  <MatrixMenu {onwrite} {ontry} {onuntry} />
  {#each [cases, lines] as one (one.name)}
    {@const shown = pictureOf(one)}
    <button
      class="piece"
      data-kind="tool"
      data-sign
      aria-label={one.name}
      title={saidOf(one)}
      onpointerenter={() => ontry(one)}
      onpointerleave={() => onuntry(true)}
      onclick={() => onwrite(one)}
      ><MathPicture apart={shown.apart} text={shown.text} high={21} /></button
    >
  {/each}
  <!-- What is switched on and off, and the page of Typst and LaTeX at the right: on a line of
       their own where the pane is too narrow for one row. -->
  <span class="rest">
    <button
      data-kind="view"
      aria-pressed={symbols}
      title={symbols ? "Close the symbols under the text" : "Open the symbols under the text"}
      onclick={onsymbols}>Symbols</button
    >
    <button
      data-kind="view"
      aria-pressed={label !== null}
      disabled={unable !== null}
      title={unable ??
        (label === null
          ? number === null
            ? "Number this equation, and give it a label to refer to it by"
            : "Give this equation a label to refer to it by. Typst numbers it already"
          : `Numbered, and referred to as @${label}. Press to take its label away`)}
      onpointerenter={() => {
        if (unable === null && label === null) ontrynumbered();
      }}
      onpointerleave={() => onuntry(true)}
      onclick={onnumbered}>Numbered</button
    >
    <span class="gap"></span>
    <button
      data-kind="tool"
      title="The words of an equation in Typst, beside those of LaTeX"
      onclick={onlatex}>Typst and LaTeX</button
    >
  </span>
  {#if said !== ""}
    <p class="said" role="note" aria-live="polite" data-testid="equation-said">{said}</p>
  {/if}
</div>
{#if finding && asked}
  <!-- The keyboard chooses from the field; the list answers the pointer, and a press on it
       leaves the cursor in the field. -->
  <ul
    class="found"
    data-menu
    data-testid="equation-found"
    id="equation-found"
    role="listbox"
    aria-label="The notation found"
    style:left="{place.left}px"
    style:top="{place.top}px"
    onmousedown={(event) => event.preventDefault()}
  >
    {#each listed as one, index (`${one.group} ${one.name}`)}
      {@const shown = pictureOf(one)}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <li
        id="equation-found-{index}"
        role="option"
        data-kind="item"
        aria-selected={index === marked}
        onclick={() => pick(one)}
        onpointermove={() => (marked = index)}
      >
        <span class="set"
          ><MathPicture apart={shown.apart} text={shown.text} high={21} wide={60} /></span
        >
        <span class="what">{one.name}</span>
        <code class="writes">{onOneLine(one.writes)}</code>
        <code class="latex">{one.latex}</code>
      </li>
    {:else}
      <li class="none">Nothing goes by that name.</li>
    {/each}
  </ul>
{/if}

<style>
  /* A row as Paper's bar is one, which goes on to a second line where the pane is narrow.
     Its controls are drawn by the sheet of the controls (open decision #425): what is here
     places them. */
  .bar {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 4px 2px;
    padding: 4px 8px 3px 10px;
  }
  .name {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    margin-right: 6px;
    white-space: nowrap;
  }
  /* The field takes what room its row has left, up to a width a name is typed in. */
  .find {
    flex: 1 1 120px;
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
    max-width: 236px;
    min-width: 120px;
  }
  .divider {
    align-self: stretch;
    background: var(--line);
    flex: none;
    margin: 4px 4px;
    width: 1px;
  }
  .rest {
    align-items: center;
    display: flex;
    flex: 1;
    gap: 2px;
    padding-left: 9px;
  }
  .gap {
    flex: 1;
  }
  /* A structure as Typst sets it: as wide as its picture, in the colour of words. (The sheet
     draws a button that is a sign alone square: these are wider signs.) */
  .bar .piece {
    color: var(--ink);
    min-width: 30px;
    padding: 0 5px;
    width: auto;
  }
  .said {
    color: var(--ink-2);
    flex-basis: 100%;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0;
    padding: 0 0 2px;
  }
  /* The pieces found, under the field: each as Typst sets it, its name, its Typst, its LaTeX. */
  .found {
    box-sizing: border-box;
    list-style: none;
    margin: 0;
    max-width: calc(100vw - 16px);
    padding: 3px;
    position: fixed;
    width: 580px;
    z-index: 40;
  }
  .found li {
    cursor: pointer;
    display: grid;
    gap: 10px;
    grid-template-columns: 64px minmax(0, 168px) minmax(0, 140px) minmax(0, 1fr);
  }
  .found .set {
    align-items: center;
    display: flex;
    justify-content: center;
  }
  .found .what,
  .found code {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* What is to be typed is shown key by key: the face joins no two signs into one. */
  .found code {
    color: var(--ink-2);
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-ligatures: none;
  }
  .found .latex {
    color: var(--ink-3);
  }
  .found li[aria-selected="true"] .latex {
    color: var(--ink-2);
  }
  .found .none {
    color: var(--ink-3);
    cursor: default;
    display: block;
    font-size: calc(13px * var(--ui-scale, 1));
    padding: 6px 10px;
  }
</style>
