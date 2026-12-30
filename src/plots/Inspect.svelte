<script lang="ts">
  // The layer over a figure that answers the pointer (open decision #350, points 2 and 6;
  // release 0.5, step 15). The figure under it is the engine's own drawing; this layer reads
  // the engine's scene of the same plot and the frame of its layout, finds the mark under
  // the pointer, and says what it shows on a card beside it: a point is ringed, with guides
  // to both axes and its values marked on them; a bar, a bin, a box and a tile are outlined;
  // where lines are drawn, a guide stands at the place under the pointer with every line's
  // value there. A click on a point opens its row in Data.
  //
  // From the keyboard: the figure takes the focus, the arrow keys move from mark to mark,
  // Enter opens a point's row, and Escape goes back to the whole figure.
  //
  // Every figure on a card is the scene's own (`cards.ts`). Nothing here changes the script
  // or the figure: what is under the pointer is view state, gone when the pointer leaves.
  import { untrack } from "svelte";
  import type { Workspace } from "../app/workspace-state.svelte";
  import {
    atLines,
    hotOf,
    standOf,
    stepFrom,
    under,
    type AtLines,
    type Card,
    type Hot,
  } from "./cards";
  import type { PlotStatement } from "./figures";
  import type { Frame } from "./scene";

  let {
    workspace,
    plot,
    frame,
    width,
    height,
    dark,
  }: {
    workspace: Workspace;
    plot: PlotStatement;
    /** The frame of the figure's layout, in points. */
    frame: Frame;
    /** The size of the figure on the screen, in pixels. */
    width: number;
    height: number;
    /** Whether the figure stands on a dark ground. */
    dark: boolean;
  } = $props();

  /** Pixels to a point: a figure is laid out in points of 1/72 inch and shown at 96 to the inch. */
  const PX = 96 / 72;

  // The scene is asked for when the reader first comes to the figure, by pointer or by key.
  let come = $state(false);
  // (Asked again for each new figure: a new run lets the scenes of the one before go.)
  let key = $state<string | null>(null);
  $effect(() => {
    void frame;
    if (come) key = untrack(() => workspace.wantScene(plot.script, plot.line));
  });
  const of = $derived(key === null ? null : (workspace.scenes[key] ?? null));
  const scene = $derived(of?.scene ?? null);
  const hots = $derived(scene === null ? [] : hotOf(scene, frame, of?.jitter ?? null));

  let layer = $state<HTMLElement | null>(null);
  /** The mark shown: under the pointer, or reached by the keys. */
  let hot = $state<Hot | null>(null);
  let lines = $state<AtLines | null>(null);
  /** Whether the mark shown was reached by the keys, and so stays when the pointer goes. */
  let keyed = $state(false);
  /** What the last click or Enter could not do, in words. */
  let said = $state("");

  // A new figure, or a new scene: what was shown is of the one before.
  $effect(() => {
    void [frame, scene];
    hot = null;
    lines = null;
  });

  function point(event: PointerEvent): void {
    come = true;
    if (layer === null || scene === null) return;
    const box = layer.getBoundingClientRect();
    const left = (event.clientX - box.left) / PX;
    const top = (event.clientY - box.top) / PX;
    said = "";
    keyed = false;
    hot = under(hots, left, top);
    lines = hot === null ? atLines(scene, frame, left, top) : null;
  }

  function leave(): void {
    // The mark the keys reached stays while the figure has the focus.
    if (keyed && layer !== null && layer.ownerDocument.activeElement === layer) return;
    hot = null;
    lines = null;
  }

  function open(of: Hot | null): void {
    if (of?.row == null) return;
    if (!workspace.openRow(plot.script, of.row.frame, of.row.row)) {
      said = `The run left no frame called ${of.row.frame} to open.`;
    }
  }

  function press(event: KeyboardEvent): void {
    come = true;
    if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown"
    ) {
      const next = stepFrom(hots, hot, event.key);
      if (next !== null) {
        hot = next;
        lines = null;
        keyed = true;
        said = "";
      }
      // The keys are the figure's while it has the focus: the page does not scroll under them.
      event.preventDefault();
    } else if (event.key === "Enter" && hot !== null) {
      open(hot);
      event.preventDefault();
    } else if (event.key === "Escape" && (hot !== null || lines !== null)) {
      hot = null;
      lines = null;
      said = "";
      event.preventDefault();
      event.stopPropagation();
    }
  }

  const card = $derived<Card | null>(hot?.card ?? lines?.card ?? null);
  /** Where the card is shown from, in pixels: the mark's middle, or the guide of the lines. */
  const anchor = $derived.by(() => {
    if (hot !== null) {
      const reach = hot.radius ?? Math.min((hot.box?.width ?? 0) / 2, 60);
      return { left: hot.at.left * PX, top: hot.at.top * PX, reach: reach * PX };
    }
    if (lines !== null) {
      const top = lines.dots.length > 0 ? Math.min(...lines.dots.map((dot) => dot.top)) : 0;
      return { left: lines.left * PX, top: top * PX, reach: 6 };
    }
    return null;
  });
  // The card stands at the mark's right, or at its left where the right has no room, and is
  // kept inside the figure.
  let cardWidth = $state(0);
  let cardHeight = $state(0);
  const placed = $derived.by(() => {
    if (anchor === null) return null;
    const gap = anchor.reach + 10;
    const right = anchor.left + gap + cardWidth <= width - 4;
    const left = right ? anchor.left + gap : Math.max(4, anchor.left - gap - cardWidth);
    const top = Math.min(
      Math.max(4, anchor.top - cardHeight / 2),
      Math.max(4, height - cardHeight - 4),
    );
    return { left, top };
  });
  const stand = $derived(hot === null ? undefined : standOf(frame, hot.panel));
  const lineStand = $derived(lines === null ? undefined : standOf(frame, lines.panel));
</script>

<!-- The figure is a place of its own for the keys, as a drawing that answers them is. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class="inspect"
  class:dark
  class:opens={hot?.row != null}
  bind:this={layer}
  role="application"
  tabindex="0"
  aria-label="Plot: {plot.title}. The arrow keys move from mark to mark, Enter opens a point's row in Data, Escape goes back to the whole figure."
  data-testid="inspect"
  data-marks={scene === null ? "" : hots.length}
  onpointermove={point}
  onpointerdown={point}
  onpointerleave={leave}
  onfocus={() => (come = true)}
  onblur={leave}
  onclick={() => open(hot)}
  onkeydown={press}
>
  <svg {width} {height} viewBox="0 0 {width / PX} {height / PX}" aria-hidden="true">
    {#if hot !== null}
      {#if hot.radius !== undefined}
        {#if hot.along !== undefined && stand !== undefined}
          <line
            class="guide"
            x1={stand.left}
            y1={hot.at.top}
            x2={hot.at.left - hot.radius}
            y2={hot.at.top}
          />
          <line
            class="guide"
            x1={hot.at.left}
            y1={hot.at.top + hot.radius}
            x2={hot.at.left}
            y2={stand.top + stand.height}
          />
        {/if}
        <circle
          class="ring"
          cx={hot.at.left}
          cy={hot.at.top}
          r={hot.radius}
          data-testid="inspect-ring"
        />
      {:else if hot.box !== undefined}
        <rect
          class="ring"
          x={hot.box.left}
          y={hot.box.top}
          width={hot.box.width}
          height={hot.box.height}
          data-testid="inspect-ring"
        />
      {/if}
    {:else if lines !== null && lineStand !== undefined}
      <line
        class="guide"
        x1={lines.left}
        y1={lineStand.top}
        x2={lines.left}
        y2={lineStand.top + lineStand.height}
        data-testid="inspect-guide"
      />
      {#each lines.dots as dot, at (at)}
        <circle class="dot" cx={dot.left} cy={dot.top} r="3" />
      {/each}
    {/if}
  </svg>
  {#if hot?.along !== undefined && stand !== undefined}
    <!-- The point's values, marked on the two axes. -->
    <span
      class="mark across"
      style:left="{hot.at.left * PX}px"
      style:top="{(stand.top + stand.height) * PX}px"
      data-testid="inspect-across">{hot.along.across}</span
    >
    <span
      class="mark up"
      style:left="{stand.left * PX}px"
      style:top="{hot.at.top * PX}px"
      data-testid="inspect-up">{hot.along.up}</span
    >
  {/if}
  {#if card !== null && placed !== null}
    <div
      class="card"
      style:left="{placed.left}px"
      style:top="{placed.top}px"
      bind:clientWidth={cardWidth}
      bind:clientHeight={cardHeight}
      data-testid="inspect-card"
    >
      <p class="title">{card.title}</p>
      <dl>
        {#each card.rows as [name, value] (name)}
          <div>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        {/each}
      </dl>
      {#if said !== ""}
        <p class="hint">{said}</p>
      {:else if card.hint !== ""}
        <p class="hint">{card.hint}</p>
      {/if}
    </div>
  {/if}
  <!-- What the keys reached, said to a reader who does not see the card. -->
  <p class="spoken" role="status" data-testid="inspect-said">
    {#if card !== null}{card.title}. {card.rows
        .map(([name, value]) => `${name} ${value}`)
        .join(". ")}{said === "" ? "" : `. ${said}`}{/if}
  </p>
</div>

<style>
  .inspect {
    --ring: #0c0d11;
    --card: #ffffff;
    --card-line: #c9ced8;
    --card-ink: #0c0d11;
    --card-quiet: #3d4250;
    cursor: crosshair;
    inset: 0;
    outline: none;
    position: absolute;
  }
  .inspect.dark {
    --ring: #f1f2f5;
    --card: #1d2027;
    --card-line: #474d5c;
    --card-ink: #f1f2f5;
    --card-quiet: #c3c8d2;
  }
  .inspect.opens {
    cursor: pointer;
  }
  .inspect:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  svg {
    display: block;
    inset: 0;
    pointer-events: none;
    position: absolute;
  }
  .ring {
    fill: none;
    stroke: var(--ring);
    stroke-width: 1.2;
  }
  .guide {
    stroke: var(--ring);
    stroke-dasharray: 3 3;
    stroke-opacity: 0.55;
    stroke-width: 0.75;
  }
  .dot {
    fill: var(--card);
    stroke: var(--ring);
    stroke-width: 1.2;
  }
  .mark {
    background: var(--ring);
    border-radius: 3px;
    color: var(--card);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    line-height: 1.3;
    padding: 0 5px;
    pointer-events: none;
    position: absolute;
    white-space: nowrap;
  }
  .mark.across {
    transform: translate(-50%, 2px);
  }
  /* Inside the panel's left edge: the room at the axis is too narrow for a whole figure. */
  .mark.up {
    transform: translate(2px, -50%);
  }
  .card {
    background: var(--card);
    border: 1px solid var(--card-line);
    border-radius: 8px;
    box-shadow: 0 6px 22px rgba(15, 20, 35, 0.18);
    color: var(--card-ink);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    max-width: 380px;
    min-width: 140px;
    padding: 7px 10px;
    pointer-events: none;
    position: absolute;
    width: max-content;
    z-index: 2;
  }
  .title {
    font-weight: 700;
    margin: 0 0 3px;
  }
  dl {
    margin: 0;
  }
  dl div {
    display: flex;
    gap: 14px;
    justify-content: space-between;
  }
  dt {
    color: var(--card-quiet);
    white-space: nowrap;
  }
  dd {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    margin: 0;
    text-align: right;
    white-space: nowrap;
  }
  .hint {
    color: var(--card-quiet);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 4px 0 0;
  }
  .spoken {
    clip-path: inset(50%);
    height: 1px;
    margin: 0;
    overflow: hidden;
    position: absolute;
    white-space: nowrap;
    width: 1px;
  }
</style>
