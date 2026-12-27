<script lang="ts">
  // The preview at the right of what a search of Help found (release 0.5, step 14; open
  // decision #387, point 2): the match chosen, in short (`preview.ts`). It is text to read
  // and holds no control: Return, or a press on the match, opens the page. Where the name
  // typed is several functions (#215) and none is chosen, it sets them side by side.
  import Code from "../editor/Code.svelte";
  import { statesOf } from "../editor/zeff";
  import Named from "../theme/Named.svelte";
  import { FOUND_WORDS, type Preview, type severalTyped } from "./preview";
  import { pieces } from "./read";

  let {
    shown,
    several,
  }: {
    shown: Preview | null;
    several: ReturnType<typeof severalTyped>;
  } = $props();

  /** The break between two lines, kept as the code has it. */
  const BREAK = "\n";
  const states = $derived(statesOf(shown?.example ?? []));
</script>

{#snippet prose(text: string)}
  {#each pieces(text) as piece, at (at)}{#if piece.kind === "text"}<Named
        text={piece.text}
      />{:else}<code class="mono">{piece.text}</code>{/if}{/each}
{/snippet}

<div
  class="preview"
  role="group"
  aria-label={FOUND_WORDS.preview}
  data-testid="found-preview"
  data-shows={several !== null ? "several" : "one"}
>
  {#if several !== null}
    <h4 class="mono">{several.name}</h4>
    {#each several.forms as form (form.of)}
      <h5>{form.of}</h5>
      <p class="does">{@render prose(form.does)}</p>
      <pre class="mono block"><Code text={form.usage} inline /></pre>
    {/each}
  {:else if shown !== null}
    <h4>
      <span class:mono={shown.mono} data-testid="preview-name"><Named text={shown.name} /></span
      >{#if shown.of !== null}<span class="of">{` ${shown.of}`}</span>{/if}
    </h4>
    <p class="what" data-testid="preview-what">{@render prose(shown.what)}</p>
    <p class="does" data-testid="preview-does">{@render prose(shown.does)}</p>
    {#if shown.usage !== null}
      <pre class="mono block" data-testid="preview-usage"><Code text={shown.usage} inline /></pre>
    {/if}
    {#each shown.parts as part (part.heading)}
      <h5>{part.heading}</h5>
      <p>{@render prose(part.text)}</p>
    {/each}
    {#if shown.names.length > 0}
      <p class="mono names" data-testid="preview-names">{shown.names.join(", ")}</p>
    {/if}
    {#if shown.example !== null}
      <h5>{FOUND_WORDS.example}</h5>
      <pre
        class="mono block"
        data-testid="preview-example">{#each shown.example as line, at (at)}{#if at > 0}{BREAK}{/if}<Code
            text={line}
            state={states[at]}
            inline
          />{/each}</pre>
    {:else if shown.short}
      <p class="what">{FOUND_WORDS.short}</p>
    {/if}
  {/if}
</div>

<style>
  .preview {
    box-sizing: border-box;
    color: var(--ink);
    flex: 1;
    font-size: calc(13.5px * var(--ui-scale, 1));
    line-height: 1.5;
    min-width: 0;
    overflow: auto;
    overflow-wrap: anywhere;
    padding: 14px 20px 18px;
  }
  h4 {
    font-size: calc(18px * var(--ui-scale, 1));
    font-weight: 700;
    line-height: 1.3;
    margin: 0;
  }
  .of {
    color: var(--ink-2);
    font-size: calc(14px * var(--ui-scale, 1));
    font-weight: 500;
  }
  h5 {
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 14px 0 4px;
  }
  p {
    margin: 0 0 6px;
  }
  .what {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 2px 0 8px;
  }
  .does {
    color: var(--ink-2);
  }
  code {
    font-size: 0.95em;
  }
  .what code {
    font-size: 1em;
  }
  .names {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-top: 10px;
  }
  /* A block of code breaks its long lines: nothing in the preview scrolls sideways. */
  .block {
    background: var(--softer);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.55;
    margin: 8px 0 0;
    padding: 8px 10px;
    white-space: pre-wrap;
  }
</style>
