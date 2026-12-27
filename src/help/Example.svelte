<script lang="ts">
  // One example of a help page (release 0.3, step 9; open decision #211, item 11), as release
  // 0.4.1 has it (step 10; open decision #392): its statements, as the page prints them, in
  // the editor's colours, not edited in place and selectable as any text is; then what the
  // page's data says the engine printed (release 0.5, step 11; the plan's question 4), a
  // code of a warning or an error opening its page, and each plot, drawn by the reader's
  // engine as the page opens. There is no button: the
  // four of 0.3 (**Run**, **Reset**, **Copy to script**, **Try in the console**) are gone.
  // The line under the statements is the app's words (`.own`); every other word is the
  // engine's.
  import Code from "../editor/Code.svelte";
  import { statesOf } from "../editor/zeff";
  import { GROUNDS, groundOf, imageOf } from "../plots/figures";
  import { theme } from "../theme/theme.svelte";
  import { linesOf, saidOf, statusOf } from "./examples";
  import { pieces } from "./read";
  import type { Item, PageRuns } from "./runs.svelte";

  let {
    item,
    page,
    oncode,
  }: {
    item: Item;
    page: PageRuns;
    /** Open the page of a code. */
    oncode: (code: string) => void;
  } = $props();

  /** What the print opens a statement typed with. */
  const PROMPT = "> ";
  /** The break between two lines, kept as the print has it. */
  const BREAK = "\n";
  /** What stands under an example that is an illustration, which is not run. */
  const ILLUSTRATION = "the page's illustration, not run";

  const typed = $derived(item.held.own.split("\n"));
  /** What each line's reader starts from: a causal graph's block opened on a line above. */
  const states = $derived(statesOf(typed));
  const said = $derived(statusOf(item.held, page.seconds));
  // An illustration is not run, and says so.
  const status = $derived(
    said === "" && page.illustrated && item.held.phase === "kept" ? ILLUSTRATION : said,
  );
</script>

<div
  class="example"
  role="group"
  aria-label="Example"
  data-testid="example"
  data-phase={item.held.phase}
>
  {#if item.example.caption !== null}
    <!-- What the example shows, in the page's words. -->
    <p class="lead" data-testid="example-caption">
      {#each pieces(item.example.caption) as piece, at (at)}{#if piece.kind === "text"}{piece.text}{:else}<code
            class="mono">{piece.text}</code
          >{/if}{/each}
    </p>
  {/if}
  {#if item.runnable}
    <!-- The statements in the editor's colours: text to read, to select and to copy. The sign
         that opens each line is the print's, and is not selected with them. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <pre
      class="mono code"
      role="group"
      aria-label="The statements of the example"
      tabindex="0"
      data-testid="example-code">{#each typed as line, at (at)}{#if at > 0}{BREAK}{/if}<span
          class="prompt"
          aria-hidden="true">{PROMPT}</span
        ><Code text={line} state={states[at]} inline />{/each}</pre>
    {#if status !== ""}
      <!-- Not the app's one status line, which says how the reader's own run stands. -->
      <p class="status own" role="note" aria-live="polite" data-testid="example-status">
        {status}
      </p>
    {/if}
  {/if}
  {#each item.held.parts as part, place (place)}
    {#if part.kind === "text"}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <pre
        class="mono out"
        role="group"
        aria-label="What the example printed"
        tabindex="0"
        data-testid="example-output">{#each part.lines as line, at (at)}{#if at > 0}{BREAK}{/if}{#each saidOf(line) as piece, index (index)}{#if piece.kind === "code"}<button
                class="mono coded"
                data-kind="link"
                title="Open the page of {piece.code}"
                onclick={() => oncode(piece.code)}>{piece.code}</button
              >{:else}{piece.text}{/if}{/each}{/each}</pre>
    {:else}
      {@const drawn = item.figures[place]}
      {#if drawn !== undefined && drawn.svg !== null}
        {@const svg = theme.name === "dark" ? (drawn.dark ?? drawn.svg) : drawn.svg}
        <div
          class="frame"
          data-testid="example-figure"
          style:background={groundOf(svg) ?? GROUNDS.light}
        >
          <img
            src={imageOf(svg)}
            alt="The plot the example drew"
            width={drawn.width}
            height={drawn.height}
            data-size="{drawn.width}x{drawn.height}"
          />
        </div>
      {:else if drawn !== undefined}
        <p class="problem own" role="alert">{drawn.problem}</p>
      {/if}
    {/if}
  {/each}
  {#if !item.runnable && item.held.parts.length === 0 && item.example.caption === null}
    <pre class="mono out">{linesOf(item.held.own).join(BREAK)}</pre>
  {/if}
</div>

<style>
  .example {
    background: var(--soft);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    font-size: calc(var(--code-size, 14px) - 1px);
    line-height: 1.55;
    margin: 0 0 0.7em;
    min-width: 0;
    padding: 12px 14px;
  }
  pre {
    font-size: inherit;
    line-height: inherit;
    margin: 0;
    white-space: pre;
  }
  /* What the example shows: prose, never under the app's smallest type at a small code size. */
  .lead {
    color: var(--ink-2);
    font-size: max(12.5px, 1em);
    margin: 0 0 6px;
  }
  /* The statements: selectable text, wider than the example where a line is long. */
  .code {
    overflow-x: auto;
    user-select: text;
  }
  .prompt {
    color: var(--ink-3);
    user-select: none;
  }
  /* The line under the statements: how the example's run stands, in the app's words. */
  .status {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.4;
    margin: 6px 0 2px;
  }
  .out {
    color: var(--ink-2);
    margin-top: 6px;
    overflow-x: auto;
  }
  .frame {
    /* The ground is the figure's own, set on the element: white for a theme of print. */
    background: #ffffff;
    border: 1px solid var(--line);
    border-radius: var(--corner);
    margin-top: 8px;
    max-width: 100%;
    overflow: hidden;
    width: fit-content;
  }
  img {
    display: block;
    height: auto;
    max-width: 100%;
  }
  .problem {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 6px 0 0;
  }
</style>
