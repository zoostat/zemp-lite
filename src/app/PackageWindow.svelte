<script lang="ts">
  // The first page of a replication package (release 0.5, step 30; open decision #117; the
  // Zemp Specification, section 5). A package opened as a project shows the page its engine
  // wrote into it, `REPLICATION.md`: the engine it pins, how to run it, its scripts and data,
  // its external steps. The page is the package's own and is shown whole, as it is written;
  // the two lines above it are the interface's, and say what was done with the zip.
  import type { Inline } from "../project/first-page";
  import { FIRST_PAGE } from "../project/package";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  const shown = $derived(workspace.packagePage);
  let dialog = $state<HTMLElement | null>(null);

  $effect(() => {
    if (shown !== null) dialog?.focus();
  });

  function close(): void {
    workspace.packagePage = null;
  }
</script>

{#snippet line(pieces: Inline[])}
  {#each pieces as piece, at (at)}{#if piece.kind === "code"}<code class="mono">{piece.text}</code
      >{:else if piece.kind === "stressed"}<em>{piece.text}</em>{:else}{piece.text}{/if}{/each}
{/snippet}

{#if shown !== null}
  <div class="veil" role="presentation" onclick={close}></div>
  <div
    class="package"
    role="dialog"
    aria-modal="true"
    aria-label="Replication package"
    tabindex="-1"
    data-testid="package"
    bind:this={dialog}
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }}
  >
    <header>
      <h2>Replication package</h2>
      <button data-kind="tool" onclick={close}>Close</button>
    </header>
    <p class="about" data-testid="package-about">
      {#if shown.file !== ""}<span class="mono">{shown.file}</span> was unpacked into this project, in
        this browser.{:else}A replication package was unpacked into this project, in this browser.{/if}
      Nothing was run. Below is the first page of the package, as its author's Zeff wrote it.
    </p>
    {#if shown.page === null}
      <p class="about" data-testid="package-none">
        The project no longer has the file <span class="mono">{FIRST_PAGE}</span>, so there is no
        page to show.
      </p>
    {:else}
      <article class="page" data-testid="package-page">
        {#if shown.page.title.length > 0}<h3 class="title">
            {@render line(shown.page.title)}
          </h3>{/if}
        {#each shown.page.parts as part, at (at)}
          {#if part.kind === "heading"}
            <h4>{@render line(part.pieces)}</h4>
          {:else if part.kind === "paragraph"}
            <p>{@render line(part.pieces)}</p>
          {:else if part.kind === "code"}
            <pre class="mono">{part.lines.join("\n")}</pre>
          {:else if part.ordered}
            <ol>
              {#each part.items as item, n (n)}<li>{@render line(item)}</li>{/each}
            </ol>
          {:else}
            <ul>
              {#each part.items as item, n (n)}<li>{@render line(item)}</li>{/each}
            </ul>
          {/if}
        {/each}
        {#if shown.page.cut}
          <p class="about" data-testid="package-cut">
            The page is longer than is shown here. The whole of it is the file
            <span class="mono">{FIRST_PAGE}</span> of the project.
          </p>
        {/if}
      </article>
    {/if}
  </div>
{/if}

<style>
  .veil {
    background: rgb(0 0 0 / 0.25);
    inset: 0;
    position: fixed;
    z-index: 40;
  }
  .package {
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-shadow: var(--menu-shadow);
    display: flex;
    flex-direction: column;
    gap: 8px;
    left: 50%;
    max-height: 84vh;
    max-width: 92vw;
    outline: none;
    padding: 14px 18px 16px;
    position: fixed;
    top: 8vh;
    transform: translateX(-50%);
    width: 760px;
    z-index: 41;
  }
  header {
    align-items: center;
    display: flex;
    gap: 12px;
    justify-content: space-between;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  .about {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
  }
  .page {
    border-top: 1px solid var(--line);
    color: var(--ink);
    flex: 1;
    font-size: calc(13.5px * var(--ui-scale, 1));
    line-height: 1.5;
    min-height: 120px;
    overflow: auto;
    padding: 10px 2px 2px;
  }
  .title {
    font-size: calc(17px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 0 8px;
  }
  h4 {
    font-size: calc(14px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 16px 0 4px;
  }
  .page p,
  .page ol,
  .page ul {
    margin: 0 0 8px;
  }
  .page ol,
  .page ul {
    padding-left: 22px;
  }
  .page li {
    margin: 0 0 4px;
    overflow-wrap: anywhere;
  }
  pre {
    background: var(--soft);
    border-radius: var(--corner);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
    overflow-x: auto;
    padding: 8px 12px;
  }
  code {
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow-wrap: anywhere;
  }
</style>
