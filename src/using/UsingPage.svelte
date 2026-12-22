<script lang="ts">
  import type { Snippet } from "svelte";
  // A page of Using Zemp Lite, set in the type of the engine's pages (release 0.2.3, step 8a;
  // open decision #211, item 9): the title; what the page is for, in one line; headings;
  // paragraphs and lists, with a control named as the screen names it, a key as a key, code
  // as code, links to another of these pages or to a page of the engine's, and a picture of
  // the screen made from the running app (`pictures.ts`). The words are Zemp's, read from the
  // page's own file (`read.ts`).
  import type { Stop } from "../help/history";
  import Named from "../theme/Named.svelte";
  import { PICTURE, pictureOf } from "./pictures";
  import type { Piece, UsingDoc } from "./read";

  let {
    doc,
    under,
    onopen,
  }: {
    doc: UsingDoc;
    /** What stands under the page's title: the list of its sections, in a narrow window. */
    under?: Snippet;
    /** Open the page a link goes to. */
    onopen: (to: Stop) => void;
  } = $props();
</script>

{#snippet line(pieces: Piece[])}
  {#each pieces as piece, at (at)}{#if piece.kind === "text"}<Named
        text={piece.text}
      />{:else if piece.kind === "control"}<b class="control"><Named text={piece.text} /></b
      >{:else if piece.kind === "code"}<code class="mono">{piece.text}</code
      >{:else if piece.kind === "key"}<kbd>{piece.text}</kbd>{:else}<button
        class="link"
        class:mono={piece.to.kind !== "using"}
        data-kind="link"
        title="Open the page of {piece.text}"
        onclick={() => onopen(piece.to)}><Named text={piece.text} /></button
      >{/if}{/each}
{/snippet}

<article class="formatted" data-testid="help-page">
  <header>
    <h3><Named text={doc.title} /></h3>
    <p class="does"><Named text={doc.line} /></p>
  </header>
  {@render under?.()}
  {#each doc.blocks as block, at (at)}
    {#if block.kind === "heading"}
      <h4 data-line={block.line}><Named text={block.text} /></h4>
    {:else if block.kind === "paragraph"}
      <p>{@render line(block.pieces)}</p>
    {:else if block.kind === "list"}
      <svelte:element this={block.ordered ? "ol" : "ul"}>
        {#each block.items as item, row (row)}
          <li>{@render line(item)}</li>
        {/each}
      </svelte:element>
    {:else}
      <!-- A picture of the screen, fetched when the page is shown; its words are for a reader
           who cannot see it. The place is kept for it, so the page does not jump when it comes. -->
      {@const src = pictureOf(block.name)}
      {#if src !== null}
        <img
          {src}
          alt={block.words}
          width={PICTURE.width}
          height={PICTURE.height}
          loading="lazy"
          decoding="async"
        />
      {/if}
    {/if}
  {/each}
</article>

<style>
  .formatted {
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) + 1px);
    line-height: 1.65;
    max-width: 760px;
  }
  header {
    border-bottom: 1px solid var(--line-strong);
    margin-bottom: 14px;
    padding-bottom: 12px;
  }
  h3 {
    font-size: calc(var(--code-size, 14px) + 13px);
    font-weight: 600;
    line-height: 1.2;
    margin: 0;
  }
  .does {
    color: var(--ink-2);
    font-size: 1.12em;
    margin: 6px 0 0;
  }
  h4 {
    font-size: 1.05em;
    font-weight: 700;
    letter-spacing: 0.1px;
    margin: 22px 0 8px;
  }
  p {
    margin: 0 0 0.7em;
  }
  :global(article.formatted) :is(ol, ul) {
    margin: 0 0 0.7em;
    padding-left: 1.4em;
  }
  li {
    margin: 0.25em 0;
  }
  .control {
    font-weight: 700;
  }
  /* A picture of the screen: as wide as the page allows, never wider than it was taken. */
  img {
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-sizing: border-box;
    display: block;
    height: auto;
    margin: 14px 0 16px;
    max-width: 100%;
  }
  code {
    background: var(--soft);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    font-size: max(12.5px, 0.86em);
    padding: 0 4px;
  }
  kbd {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-bottom-width: 2px;
    border-radius: var(--corner);
    font: inherit;
    font-size: max(12.5px, 0.86em);
    padding: 0 5px;
    white-space: nowrap;
  }
  /* A link to another page is drawn by the sheet of the controls (release 0.4.1, step 2; open
     decision #425): cobalt words, underlined under the pointer; a name of code in the code's
     face, at the size code has in a line of prose. */
  .link.mono {
    font-size: max(12.5px, 0.86em);
  }
</style>
