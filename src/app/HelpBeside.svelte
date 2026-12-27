<script lang="ts">
  // The column of Help beside the script (release 0.5, step 13; open decision #387, point 3;
  // after the chosen drawing, `help-place-chosen.html`). F1 in the script opens and closes it,
  // and so does **Help** in Script's row. It follows the cursor (`help/beside.ts`): an error
  // or a warning on the cursor's line first, with what the engine said of the line, the
  // meaning of its code and its fix; otherwise the function the cursor is on, or the one
  // whose call it is in, with its usage, its one line, its options, those the reader's call
  // sets marked "yours" with what the call gives them, and its first example; and where the
  // cursor is on nothing it has a word for, what it showed last. **Open the page** opens the
  // whole page in the Help place, as ⇧F1 does, with the way back to the line.
  //
  // Where the engine gives one sure replacement for an error (open decision #377, the fix
  // link), **Change to …** writes it into the line, and ⌘Z takes it back; where it gives
  // none, the fix stands in the engine's words. Every other word is the engine's page's.
  import Code from "../editor/Code.svelte";
  import { FIX_WORDS, type Fix } from "../editor/errors";
  import { statesOf } from "../editor/zeff";
  import { BESIDE_WORDS, callWords, saidOf, type Beside } from "../help/beside";
  import { pieces } from "../help/read";
  import { isMac } from "./mac";

  let {
    shown,
    width,
    onpage,
    onclose,
    onfix,
  }: {
    /** What the column shows; `null` where the cursor has been on nothing it has a word for. */
    shown: Beside | null;
    /** The width it is drawn at, in pixels. */
    width: number;
    /** **Open the page**: the whole page of what is shown, in the Help place. */
    onpage: (shown: Beside) => void;
    onclose: () => void;
    /** **Change to …**: write the replacement into the script. Whether it was written. */
    onfix: (fix: Fix) => boolean;
  } = $props();

  /** The break between two lines, kept as the code has it. */
  const BREAK = "\n";
  /** What a page opens a statement typed with. */
  const PROMPT = "> ";

  const mac = isMac();
  /** What the head names: a function, a word, or a message's code. */
  const named = $derived(
    shown === null
      ? null
      : shown.kind === "message"
        ? (shown.error.code ?? shown.error.kind)
        : shown.name,
  );
  /** Whether what is shown has a page to open: a message with no code has none. */
  const paged = $derived(shown !== null && (shown.kind !== "message" || shown.error.code !== null));
  const example = $derived(shown?.kind === "function" ? shown.example : null);
  const exampleStates = $derived(example === null ? [] : statesOf(example.code));

  /** F1 with the cursor in the column closes it, and ⇧F1 opens the page, as in the script. */
  function keys(event: KeyboardEvent): void {
    if (event.key !== "F1" || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (!event.shiftKey) onclose();
    else if (shown !== null && paged) onpage(shown);
  }
</script>

{#snippet prose(text: string)}
  {#each pieces(text) as piece, at (at)}{#if piece.kind === "text"}{piece.text}{:else}<code
        class="mono">{piece.text}</code
      >{/if}{/each}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<aside
  class="beside"
  style:width="{width}px"
  aria-label={BESIDE_WORDS.label}
  data-testid="help-beside"
  data-shows={shown?.kind ?? "nothing"}
  onkeydown={keys}
>
  <header>
    <h2>
      {BESIDE_WORDS.head}{#if shown !== null}:
        <span data-testid="beside-name"
          >{#if shown.kind === "word"}{@render prose(shown.name)}{:else}<code class="mono"
              >{named}</code
            >{/if}</span
        >{/if}
    </h2>
    {#if shown !== null && paged}
      <button
        class="open"
        data-kind="link"
        title={BESIDE_WORDS.pageTitle}
        onclick={() => onpage(shown)}>{BESIDE_WORDS.page}</button
      >
    {/if}
    <button
      class="close"
      data-kind="tool"
      data-sign
      aria-label={BESIDE_WORDS.close}
      title={BESIDE_WORDS.closeTitle}
      onclick={onclose}>×</button
    >
  </header>
  <!-- What is shown is said to a screen reader as it changes, without taking the cursor. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="body" tabindex="0" role="region" aria-label="What Help says" aria-live="polite">
    {#if shown === null}
      <p class="none" data-testid="beside-none">{BESIDE_WORDS.none}</p>
    {:else if shown.kind === "message"}
      {@const error = shown.error}
      <h3 class="mono">{error.code ?? error.kind}</h3>
      {#if shown.page !== null}
        <p class="does" data-testid="beside-does">{@render prose(shown.page.title)}</p>
      {/if}
      <h4>On line {shown.from.line}</h4>
      <pre class="mono block said" data-testid="beside-said"><span class="prompt">{PROMPT}</span
        ><Code text={shown.code} inline />{BREAK}<span class="printed {error.kind}"
          >{saidOf(error).join(BREAK)}</span
        ></pre>
      {#if error.fix !== undefined}
        {@const fix = error.fix}
        <p class="fix">
          <button data-kind="form" data-testid="beside-fix" onclick={() => onfix(fix)}
            >{FIX_WORDS} <code class="mono">{fix.replacement}</code></button
          >
          <span class="note">{BESIDE_WORDS.writes(fix.line, mac)}</span>
        </p>
      {/if}
      {#if shown.page !== null}
        <h4>{BESIDE_WORDS.meaning}</h4>
        <p data-testid="beside-meaning">{@render prose(shown.page.meaning)}</p>
        <h4>{BESIDE_WORDS.fix}</h4>
        <p data-testid="beside-fix-words">{@render prose(shown.page.fix)}</p>
      {/if}
    {:else if shown.kind === "word"}
      <h3>{@render prose(shown.name)}</h3>
      <p class="does" data-testid="beside-does">{@render prose(shown.does)}</p>
    {:else}
      <h3 class="mono">{shown.name}</h3>
      <p class="does" data-testid="beside-does">{@render prose(shown.does)}</p>
      <pre class="mono block usage" data-testid="beside-usage"><Code
          text={shown.usage}
          inline
        /></pre>
      {#if shown.marked.length > 0}
        <h4>{shown.call === null ? BESIDE_WORDS.options : BESIDE_WORDS.call}</h4>
        {#if shown.call !== null}
          {@const words = callWords(shown.call)}
          <p class="note" data-testid="beside-call">
            {#if words.on === null}
              {words.before} {words.after}
            {:else}
              {words.before} <code class="mono">{words.on}</code>. {words.after}
            {/if}
          </p>
        {/if}
        <dl class="options" data-testid="beside-options">
          {#each shown.marked as one (one.name)}
            <div class="option" class:set={one.yours !== null} data-option={one.name}>
              <dt>
                <code class="mono name">{one.name}</code>
                {#if one.type !== ""}<code class="mono type">{one.type}</code>{/if}
                {#if one.standing !== null}
                  <span class="standing"
                    >{BESIDE_WORDS.standing} <code class="mono">{one.standing}</code></span
                  >
                {/if}
                {#if one.yours !== null}
                  <span class="yours" data-testid="beside-yours"
                    >{BESIDE_WORDS.yours}: <code class="mono">{one.yours}</code></span
                  >
                {/if}
              </dt>
              <dd>{@render prose(one.text)}</dd>
            </div>
          {/each}
        </dl>
      {/if}
      {#if example !== null}
        <h4>{BESIDE_WORDS.example}</h4>
        {#if example.caption !== null}
          <p class="note">{@render prose(example.caption)}</p>
        {/if}
        <pre
          class="mono block example"
          data-testid="beside-example">{#each example.code as line, at (at)}{#if at > 0}{BREAK}{/if}<span
              class="prompt">{PROMPT}</span
            ><Code
              text={line}
              state={exampleStates[at]}
              inline
            />{/each}{#if example.output.length > 0}{BREAK}<span class="printed"
              >{example.output.join(BREAK)}</span
            >{/if}</pre>
      {/if}
    {/if}
  </div>
</aside>

<style>
  /* The column: a head of one row, and under it what is shown, which scrolls by itself. */
  .beside {
    background: var(--window);
    border-left: 1px solid var(--line-strong);
    box-sizing: border-box;
    display: flex;
    flex: none;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  header {
    align-items: center;
    border-bottom: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    flex: none;
    gap: 8px;
    min-height: 34px;
    padding: 0 8px 0 14px;
  }
  h2 {
    color: var(--ink-2);
    flex: 1;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 code {
    color: var(--ink);
  }
  .open {
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .close {
    flex: none;
    font-size: calc(16px * var(--ui-scale, 1));
  }
  .body {
    color: var(--ink);
    flex: 1;
    font-size: calc(14px * var(--ui-scale, 1));
    line-height: 1.5;
    min-height: 0;
    overflow: auto;
    padding: 14px 18px 30px;
  }
  .body:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .none {
    color: var(--ink-2);
    margin: 4px 0 0;
  }
  h3 {
    font-size: calc(20px * var(--ui-scale, 1));
    font-weight: 700;
    line-height: 1.25;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .does {
    color: var(--ink-2);
    font-size: calc(16px * var(--ui-scale, 1));
    margin: 4px 0 10px;
  }
  h4 {
    font-size: calc(14px * var(--ui-scale, 1));
    font-weight: 700;
    margin: 18px 0 6px;
  }
  p {
    margin: 0 0 6px;
  }
  .note {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
  }
  code {
    font-size: 0.92em;
  }
  /* A block of code: the usage, the reader's line with what was said of it, an example. Long
     lines wrap, since the column is narrow and nothing in it scrolls sideways. */
  .block {
    background: var(--softer);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.55;
    margin: 0 0 6px;
    overflow-wrap: anywhere;
    padding: 8px 10px;
    white-space: pre-wrap;
  }
  .prompt {
    color: var(--ink-3);
    user-select: none;
  }
  .printed {
    color: var(--ink-2);
  }
  .printed.error {
    color: var(--error);
  }
  .printed.warning {
    color: var(--warning);
  }
  .fix {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    margin: 8px 0 4px;
  }
  .options {
    border-top: 1px solid var(--line);
    margin: 8px 0 0;
  }
  .option {
    border-bottom: 1px solid var(--line);
    padding: 9px 0;
  }
  dt {
    align-items: baseline;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  .name {
    font-weight: 600;
  }
  .type {
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
  .standing {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .standing code {
    color: var(--ink);
  }
  /* What the reader's own call gives an option: the one mark of the column, in the accent. */
  .yours {
    color: var(--accent);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .yours code {
    color: inherit;
  }
  dd {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 2px 0 0;
  }
</style>
