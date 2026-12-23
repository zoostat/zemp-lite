<script lang="ts" module>
  import type { Snippet } from "svelte";

  /**
   * A pane of a place: the word of its link, what the link says on resting over it, whether it
   * is open, and what it holds. A pane the place draws inside its own middle (the notes beside
   * the code) holds nothing here, and has its link alone.
   */
  export interface Pane {
    key: string;
    label: string;
    title: string;
    open: boolean;
    set: (open: boolean) => void;
    content: Snippet | null;
    /**
     * Whether the pane's link stands in the bar: `false` where its button is switched off in
     * Settings → Bars (release 0.4.1, step 15; open decision #403, point 9). The pane itself
     * is drawn as before, and opens and closes from ⌘K and by its own ×.
     */
    link?: boolean;
  }
</script>

<script lang="ts">
  // The frame every place stands on from Zemp Lite 0.2.1 (open decision #203; the Zemp
  // Specification, section 5): a bar under the top bar with one link for each pane, above
  // that pane, which opens and closes it; the left pane, the place itself in the middle, and
  // the right pane. A pane also closes by its own ×, and the edge between a pane and the
  // middle is dragged, or moved with the arrow keys, within limits. Which panes are open is
  // the place's own and is kept with the project; the two widths are the same in every place.
  import Splitter from "./Splitter.svelte";
  import { LEFT_WIDTH, RIGHT_WIDTH } from "./views";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    name,
    left = [],
    right = [],
    bar = null,
    end = null,
    together = false,
    bare = false,
    children,
  }: {
    workspace: Workspace;
    /** The place's name, as the top bar has it. */
    name: string;
    left?: Pane[];
    right?: Pane[];
    /** What the bar holds between the links of the left panes and those of the right. */
    bar?: Snippet | null;
    /**
     * What stands at the row's very end, after the links of the right panes and a thin rule
     * (release 0.3.2, step 8; open decision #263): in Paper, the code's size and **Run**.
     */
    end?: Snippet | null;
    /**
     * Whether the links of the right panes stand with those of the left, at the row's start
     * (release 0.3.1, step 6: Script's **Project**, **Outline** and **Notes**; open decision
     * #245), and not at its end.
     */
    together?: boolean;
    /**
     * Whether the place has no row of its own (release 0.4.1, step 14; open decision #403,
     * point 5): Paper, whose controls stand in the bar over its source and the bar over its
     * page, so that two rows stand above a paper's text and not three. The links of its panes
     * are then the place's own to draw.
     */
    bare?: boolean;
    children: Snippet;
  } = $props();

  let body = $state<HTMLElement | null>(null);
  const drawn = (panes: Pane[]) => panes.filter((pane) => pane.open && pane.content !== null);
  const atLeft = $derived(drawn(left));
  const atRight = $derived(drawn(right));
  const linked = (panes: Pane[]) => panes.filter((pane) => pane.link !== false);
  const leftLinks = $derived(linked(left));
  const rightLinks = $derived(linked(right));
</script>

{#snippet link(pane: Pane, side: "left" | "right")}
  <button
    class="link {side}"
    data-kind="view"
    aria-pressed={pane.open}
    title={pane.title}
    onclick={() => pane.set(!pane.open)}
  >
    {pane.label}
  </button>
{/snippet}

{#snippet block(pane: Pane)}
  <section class="block" aria-label={pane.label} data-pane={pane.key}>
    <header>
      <h2>{pane.label}</h2>
      <button
        class="close"
        data-kind="tool"
        data-sign
        aria-label="Close {pane.label}"
        title="Close"
        onclick={() => pane.set(false)}>×</button
      >
    </header>
    {@render pane.content?.()}
  </section>
{/snippet}

<div class="frame" data-place={name} class:bare>
  {#if !bare}
    <div class="bar" role="toolbar" aria-label="{name}: its panes and its controls">
      {#each leftLinks as pane (pane.key)}
        {@render link(pane, "left")}
      {/each}
      {#if together}
        {#each rightLinks as pane (pane.key)}
          {@render link(pane, "right")}
        {/each}
      {/if}
      {#if leftLinks.length + rightLinks.length > 0 && bar !== null}
        <span class="rule" aria-hidden="true"></span>
      {/if}
      <div class="between">{@render bar?.()}</div>
      {#if !together}
        {#each rightLinks as pane (pane.key)}
          {@render link(pane, "right")}
        {/each}
      {/if}
      {#if end !== null}
        <span class="rule" aria-hidden="true"></span>
        <div class="end">{@render end()}</div>
      {/if}
    </div>
  {/if}
  <div class="columns" bind:this={body}>
    {#if atLeft.length > 0}
      <aside
        class="side"
        style:width="{workspace.views.left.width}px"
        aria-label="{name}: the left pane"
      >
        {#each atLeft as pane (pane.key)}
          {@render block(pane)}
        {/each}
      </aside>
      <Splitter
        orientation="vertical"
        label="The width of the left pane"
        value={workspace.views.left.width}
        least={LEFT_WIDTH.least}
        most={LEFT_WIDTH.most}
        ondrag={(x) => workspace.setLeftWidth(x - (body?.getBoundingClientRect().left ?? 0))}
        onstep={(direction) => workspace.setLeftWidth(workspace.views.left.width + direction * 16)}
      />
    {/if}
    <div class="middle">{@render children()}</div>
    {#if atRight.length > 0}
      <Splitter
        orientation="vertical"
        label="The width of the right pane"
        value={workspace.views.right.width}
        least={RIGHT_WIDTH.least}
        most={RIGHT_WIDTH.most}
        ondrag={(x) => workspace.setRightWidth((body?.getBoundingClientRect().right ?? 0) - x)}
        onstep={(direction) =>
          workspace.setRightWidth(workspace.views.right.width - direction * 16)}
      />
      <aside
        class="side right"
        style:width="{workspace.views.right.width}px"
        aria-label="{name}: the right pane"
      >
        {#each atRight as pane (pane.key)}
          {@render block(pane)}
        {/each}
      </aside>
    {/if}
  </div>
</div>

<style>
  .frame {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* The row of a place (open decision #245): 36 pixels, its panes' words first. */
  .bar {
    align-items: center;
    background: var(--window);
    border-bottom: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    flex: none;
    /* The place's colour, as a line along the top of its row (#425, point 5). */
    box-shadow: inset 0 2px 0 var(--pc);
    gap: 2px;
    min-height: 36px;
    padding: 0 8px;
  }
  /* A place with no row of its own: its colour is the line along the top of what it shows. */
  .bare .columns {
    border-top: 2px solid var(--pc);
  }
  .between {
    align-items: center;
    display: flex;
    flex: 1;
    gap: 12px;
    min-width: 0;
    padding: 0 2px;
  }
  .rule {
    background: var(--line);
    flex: none;
    height: 20px;
    margin: 0 6px;
    width: 1px;
  }
  .end {
    align-items: center;
    display: flex;
    flex: none;
    gap: 6px;
  }
  .columns {
    background: var(--window);
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .middle {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .side {
    background: var(--softer);
    border-right: 1px solid var(--line-strong);
    box-sizing: border-box;
    display: flex;
    flex: none;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
  }
  .side.right {
    border-left: 1px solid var(--line-strong);
    border-right: 0;
  }
  .block + .block {
    border-top: 1px solid var(--line-strong);
  }
  .block header {
    align-items: center;
    display: flex;
    justify-content: space-between;
    padding: 10px 10px 4px 14px;
  }
  /* A pane's word and its cross are drawn by the sheet of the controls (`controls.css`): a
     view, the open pane's word in ink with the place's line under it, and a toolbar sign. */
  .close {
    font-size: calc(16px * var(--ui-scale, 1));
  }
  .block h2 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
</style>
