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
  //
  // The view (points 3, 4 and 6; step 16). A drag over a panel sets the limits of its axes of
  // numbers, or moves them where **Pan** is on; a double-click goes back to the whole figure.
  // A key of the legend, clicked, hides its group; double-clicked, or clicked with Shift, it
  // shows the group alone; under the pointer, it brings the group forward. The engine lays
  // the kept plot out again under the view (`view.ts`): this layer only says what is asked.
  // From the keyboard: + and - come nearer and go further, Shift with an arrow key moves the
  // view, and Escape, with no mark shown, goes back to the whole figure.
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
  import { onScale, type Frame, type FrameKey, type FramePanel } from "./scene";
  import {
    SHORTEST,
    alone,
    isZoomed,
    keyOf,
    nearer,
    panned,
    toggled,
    viewText,
    waysOf,
    whole,
    zoomed,
    type Place,
    type PlotView,
  } from "./view";

  let {
    workspace,
    plot,
    frame,
    width,
    height,
    dark,
    view,
    stale,
    fore = $bindable(null),
    held = $bindable(false),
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
    /** How the reader looks at the plot: the limits set and the keys switched off. */
    view: PlotView;
    /** Whether the figure under the layer waits for the one the view asks for. */
    stale: boolean;
    /** The key of the legend the pointer or the focus is on: its group is brought forward. */
    fore?: FrameKey | null;
    /** Whether a pan is under way: the view follows the pointer until the button is let go. */
    held?: boolean;
  } = $props();

  /** Pixels to a point: a figure is laid out in points of 1/72 inch and shown at 96 to the inch. */
  const PX = 96 / 72;

  // The scene is asked for when the reader first comes to the figure, by pointer or by key.
  let come = $state(false);
  // (Asked again for each new figure: a new run lets the scenes of the one before go.)
  let key = $state<string | null>(null);
  // The scene of a view within limits has the marks of the scene without them: it is asked
  // for again only when a group is hidden or shown.
  const seenAs = $derived(viewText({ x: null, y: null, hidden: view.hidden }));
  $effect(() => {
    void frame;
    const as = seenAs;
    if (come) key = untrack(() => workspace.wantScene(plot.script, plot.line, as));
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

  /** The ways a drag zooms this plot, once its scene has come. */
  const ways = $derived(scene === null ? { across: false, up: false } : waysOf(scene, frame));
  const zooms = $derived(ways.across || ways.up);

  /** Where the pointer is on the page of the figure, in points. */
  function at(event: MouseEvent): Place {
    const box = layer?.getBoundingClientRect() ?? { left: 0, top: 0 };
    return { left: (event.clientX - box.left) / PX, top: (event.clientY - box.top) / PX };
  }
  const onKey = (event: Event) =>
    event.target instanceof Element && event.target.closest("[data-key]") !== null;

  /**
   * A press over a panel that may become a drag: from where, on the frame and the view it
   * began on, and whether it has moved far enough to be one.
   */
  let drag = $state<{
    kind: "zoom" | "pan";
    panel: FramePanel;
    frame: Frame;
    view: PlotView;
    from: Place;
    to: Place;
    moved: boolean;
  } | null>(null);
  // The click that ends a drag opens no row.
  let dragged = false;

  function point(event: PointerEvent): void {
    come = true;
    if (drag !== null) {
      const to = at(event);
      const far =
        Math.abs(to.left - drag.from.left) >= SHORTEST ||
        Math.abs(to.top - drag.from.top) >= SHORTEST;
      drag = { ...drag, to, moved: drag.moved || far };
      if (!drag.moved) return;
      hot = null;
      lines = null;
      if (drag.kind === "pan") {
        held = true;
        const right = to.left - drag.from.left;
        const down = to.top - drag.from.top;
        workspace.setPlotView(plot, panned(drag.view, drag.frame, drag.panel, ways, right, down));
      }
      return;
    }
    if (layer === null || scene === null) return;
    said = "";
    keyed = false;
    // A figure that waits for the next is not the one the frame is of: it answers nothing.
    if (stale || onKey(event)) {
      hot = null;
      lines = null;
      return;
    }
    const { left, top } = at(event);
    hot = under(hots, left, top);
    lines = hot === null ? atLines(scene, frame, left, top) : null;
  }

  function down(event: PointerEvent): void {
    dragged = false;
    point(event);
    if (event.button !== 0 || !zooms || stale || onKey(event) || layer === null) return;
    const from = at(event);
    const panel = frame.panels.find(
      (one) =>
        from.left >= one.left &&
        from.left <= one.left + one.width &&
        from.top >= one.top &&
        from.top <= one.top + one.height,
    );
    if (panel === undefined) return;
    drag = {
      kind: workspace.panning ? "pan" : "zoom",
      panel,
      frame,
      view,
      from,
      to: from,
      moved: false,
    };
    layer.setPointerCapture(event.pointerId);
  }

  function up(event: PointerEvent): void {
    if (drag === null) return;
    const done = drag;
    drag = null;
    held = false;
    if (layer?.hasPointerCapture(event.pointerId)) layer.releasePointerCapture(event.pointerId);
    if (!done.moved) return;
    dragged = true;
    if (done.kind === "zoom") {
      const next = zoomed(done.view, done.frame, done.panel, ways, done.from, at(event));
      if (next !== null) workspace.setPlotView(plot, next);
    }
  }

  /** The rectangle a drag that zooms has drawn so far, across the whole panel along a way it does not zoom. */
  const band = $derived.by(() => {
    if (drag === null || drag.kind !== "zoom" || !drag.moved) return null;
    const { panel, from, to } = drag;
    const within = (value: number, low: number, size: number) =>
      Math.min(low + size, Math.max(low, value));
    const lefts = [from.left, to.left].map((one) => within(one, panel.left, panel.width));
    const tops = [from.top, to.top].map((one) => within(one, panel.top, panel.height));
    const left = ways.across ? Math.min(...lefts) : panel.left;
    const top = ways.up ? Math.min(...tops) : panel.top;
    return {
      left,
      top,
      width: ways.across ? Math.max(...lefts) - left : panel.width,
      height: ways.up ? Math.max(...tops) - top : panel.height,
    };
  });

  /** A double-click goes back to the whole figure. */
  function back(event: MouseEvent): void {
    if (onKey(event) || !isZoomed(view)) return;
    workspace.setPlotView(plot, whole(view));
  }

  // The keys of the legend that have groups to hide, each with the words of its group.
  const keys = $derived(
    frame.keys.flatMap((key) => {
      const named = keyOf(key);
      if (named === null) return [];
      const label =
        scene?.scales.find((scale) => scale.id === named.scale)?.labels[named.place - 1] ??
        `Group ${named.place}`;
      const off = view.hidden.some((one) => one.scale === named.scale && one.place === named.place);
      return [{ key, label, off, id: `${named.scale} ${named.place}` }];
    }),
  );

  function pressKey(event: KeyboardEvent, key: FrameKey): void {
    if (event.key !== "Enter" && event.key !== " ") return;
    // The key is a button: Enter and Space are its own, and no mark's.
    event.stopPropagation();
    if (event.shiftKey) {
      event.preventDefault();
      workspace.setPlotView(plot, alone(view, frame, key));
    }
  }

  /** What the view shows, in words, for a reader who does not see the figure. */
  const showing = $derived.by(() => {
    if (scene === null) return "";
    const parts: string[] = [];
    for (const axis of ["x", "y"] as const) {
      const limits = frame.limits[axis];
      const scale = scene.scales.find((one) => one.id === axis);
      if (limits === null || scale === undefined) continue;
      parts.push(
        `${scale.title || axis} from ${onScale(scale, limits[0])} to ${onScale(scale, limits[1])}`,
      );
    }
    const off = keys.filter((one) => one.off).map((one) => one.label);
    if (off.length > 0) parts.push(`hidden: ${off.join(", ")}`);
    return parts.join(". ");
  });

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
    const arrow =
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown";
    const panel = frame.panels[0];
    if (
      zooms &&
      panel !== undefined &&
      (event.key === "+" || event.key === "=" || event.key === "-")
    ) {
      // Nearer and further, about the middle of the panel.
      workspace.setPlotView(plot, nearer(view, frame, panel, ways, event.key === "-" ? 1.25 : 0.8));
      event.preventDefault();
      return;
    }
    if (zooms && panel !== undefined && arrow && event.shiftKey) {
      // The view goes the way of the arrow, a tenth of what is shown.
      const right =
        event.key === "ArrowRight"
          ? -panel.width / 10
          : event.key === "ArrowLeft"
            ? panel.width / 10
            : 0;
      const down =
        event.key === "ArrowUp"
          ? panel.height / 10
          : event.key === "ArrowDown"
            ? -panel.height / 10
            : 0;
      const one = {
        across: ways.across && right !== 0,
        up: ways.up && down !== 0,
      };
      if (one.across || one.up) {
        // Along the way of the arrow alone: the other axis stays as the view has it.
        const moved = panned(view, frame, panel, one, right, down);
        const flipped = frame.coord === "flip";
        const kept = one.across !== flipped ? { y: view.y } : { x: view.x };
        workspace.setPlotView(plot, { ...moved, ...kept });
      }
      event.preventDefault();
      return;
    }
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
    } else if (event.key === "Escape" && isZoomed(view)) {
      // With no mark shown, Escape goes back to the whole figure.
      workspace.setPlotView(plot, whole(view));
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
  class:pans={zooms && workspace.panning}
  class:panning={drag?.kind === "pan"}
  class:still={scene !== null && !zooms}
  bind:this={layer}
  role="application"
  tabindex="0"
  aria-label="Plot: {plot.title}. The arrow keys move from mark to mark, Enter opens a point's row in Data, plus and minus come nearer and go further, Shift with an arrow key moves the view, Escape goes back to the whole figure."
  data-testid="inspect"
  data-marks={scene === null ? "" : hots.length}
  data-view={viewText(view)}
  data-stale={stale}
  data-ways="{ways.across ? 'across' : ''}{ways.across && ways.up ? ' ' : ''}{ways.up ? 'up' : ''}"
  onpointermove={point}
  onpointerdown={down}
  onpointerup={up}
  onpointercancel={() => {
    drag = null;
    held = false;
  }}
  onpointerleave={leave}
  onfocus={() => (come = true)}
  onblur={leave}
  onclick={() => {
    if (!dragged) open(hot);
    dragged = false;
  }}
  ondblclick={back}
  onkeydown={press}
>
  <svg {width} {height} viewBox="0 0 {width / PX} {height / PX}" aria-hidden="true">
    {#if band !== null}
      <rect
        class="band"
        x={band.left}
        y={band.top}
        width={band.width}
        height={band.height}
        data-testid="inspect-band"
      />
    {/if}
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
  <!-- The keys of the legend, each a button over the key the figure draws. -->
  {#each keys as { key, label, off, id } (id)}
    <button
      class="key"
      data-kind="item"
      data-key
      data-testid="inspect-key"
      aria-pressed={!off}
      aria-label={label}
      title={off
        ? `Show ${label}`
        : `Hide ${label}. A double-click, or a click with Shift, shows it alone`}
      style:left="{key.left * PX}px"
      style:top="{key.top * PX}px"
      style:width="{key.width * PX}px"
      style:height="{key.height * PX}px"
      onclick={(event) => {
        event.stopPropagation();
        workspace.setPlotView(plot, event.shiftKey ? alone(view, frame, key) : toggled(view, key));
      }}
      ondblclick={(event) => {
        // The two clicks have hidden and shown it again: the view is as it was before them.
        event.stopPropagation();
        workspace.setPlotView(plot, alone(view, frame, key));
      }}
      onkeydown={(event) => pressKey(event, key)}
      onpointerenter={() => (fore = key)}
      onpointerleave={() => (fore = null)}
      onfocus={() => (fore = key)}
      onblur={() => (fore = null)}
    ></button>
  {/each}
  <!-- What the keys reached, or what the view shows, said to a reader who does not see it. -->
  <!-- Read out as a status is, without the role: the run's state is the page's one status. -->
  <p class="spoken" aria-live="polite" aria-atomic="true" data-testid="inspect-said">
    {#if card !== null}{card.title}. {card.rows
        .map(([name, value]) => `${name} ${value}`)
        .join(". ")}{said === "" ? "" : `. ${said}`}{:else if showing !== ""}Showing {showing}{/if}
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
    /* A drag and a double-click are the figure's: they select nothing of the page. */
    -webkit-user-select: none;
    user-select: none;
  }
  .inspect.dark {
    --ring: #f1f2f5;
    --card: #1d2027;
    --card-line: #474d5c;
    --card-ink: #f1f2f5;
    --card-quiet: #c3c8d2;
  }
  .inspect.still {
    cursor: default;
  }
  .inspect.pans {
    cursor: grab;
  }
  .inspect.panning {
    cursor: grabbing;
  }
  .inspect.opens {
    cursor: pointer;
  }
  /* The rectangle of a drag that zooms. */
  .band {
    fill: var(--ring);
    fill-opacity: 0.08;
    stroke: var(--ring);
    stroke-dasharray: 3 2;
    stroke-width: 0.75;
  }
  /* A key of the legend: the figure draws it, and the button over it takes the press. It has
     the size of the key and no words of its own, whatever a control of its kind has. */
  .inspect .key {
    background: none;
    border: 0;
    border-radius: 3px;
    cursor: pointer;
    min-height: 0;
    padding: 0;
    position: absolute;
  }
  .inspect .key:hover:not(:disabled),
  .inspect .key:focus {
    background: color-mix(in srgb, var(--ring) 8%, transparent);
  }
  .inspect .key:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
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
