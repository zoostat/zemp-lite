<script lang="ts">
  // A causal graph that answers the pointer and the keys (open decisions #350, point 8, and
  // #193; release 0.5, step 17): a layer over the engine's figure. A variable under the
  // pointer gives its part in the graph and what it causes and is caused by, and an arrow
  // the paths from the exposure to the outcome that run along it, all from the engine's
  // scene. A variable is dragged to a new place, as view state: the engine lays the kept
  // plot out again with the places of the view, and the script does not change.
  //
  // Where the variables and the arrows stand is the engine's own drawing, read by the worker
  // (`worker/src/graph.rs`): this layer draws nothing of the graph, only what marks the one
  // the reader is on, and where a dragged variable will come to rest.
  import { untrack } from "svelte";
  import type { Workspace } from "../app/workspace-state.svelte";
  import type { PlotStatement } from "./figures";
  import {
    HALF,
    arrowCard,
    movedBy,
    placesOf,
    restedBy,
    samePlaces,
    spoken,
    variableCard,
    type Places,
    type Stand,
  } from "./graph";
  import { isMoved, viewText, whole, type PlotView } from "./view";

  let {
    workspace,
    plot,
    stand,
    width,
    height,
    dark,
    view,
    stale,
    names = $bindable(null),
  }: {
    workspace: Workspace;
    plot: PlotStatement;
    /** Where the diagram of the figure stands on its page. */
    stand: Stand;
    /** The size of the figure on the screen, in pixels. */
    width: number;
    height: number;
    /** Whether the figure stands on a dark ground. */
    dark: boolean;
    /** How the reader looks at the plot: the places of the variables, where one was moved. */
    view: PlotView;
    /** Whether the figure under the layer waits for the one the view asks for. */
    stale: boolean;
    /** The names of the variables, in the order of the graph, once the scene has come. */
    names?: string[] | null;
  } = $props();

  /** Pixels to a point: a figure is laid out in points of 1/72 inch and shown at 96 to the inch. */
  const PX = 96 / 72;

  // The scene is asked for when the reader first comes to the figure, by pointer or by key,
  // and at once for a graph already moved: the line under it writes its variables by name.
  let come = $state(untrack(() => isMoved(view)));
  let key = $state<string | null>(null);
  $effect(() => {
    void stand;
    if (come) key = untrack(() => workspace.wantScene(plot.script, plot.line));
  });
  const graph = $derived(key === null ? null : (workspace.scenes[key]?.scene?.graph ?? null));
  $effect(() => {
    names = graph === null ? null : graph.nodes.map((node) => node.id);
  });

  let layer = $state<HTMLElement | null>(null);
  /** The variable or the arrow shown: under the pointer, or reached by the keys. */
  type Hot = { kind: "node" | "edge"; at: number };
  let hot = $state<Hot | null>(null);
  /** Whether it was reached by the keys, and so stays when the pointer goes. */
  let keyed = $state(false);
  /** What the last drag or key could not do, in words, and of which variable. */
  let said = $state<{ text: string; node: number } | null>(null);
  // What the pointer is on, which is not always what is shown: the keys reach a variable
  // the pointer is not on. Not known after a drag, until the pointer next moves.
  let over: Hot | null | undefined = undefined;
  const same = (a: Hot | null, b: Hot | null) => a?.kind === b?.kind && a?.at === b?.at;

  // A new figure: what the pointer was on is of the one before. What the keys reached stays,
  // since the variables keep their order: a variable moved by the keys is still the one shown.
  $effect(() => {
    void stand;
    untrack(() => {
      if (!keyed) hot = null;
    });
  });

  /** The places the figure shows: the view's, where a variable was moved, or the layout's. */
  const places = $derived(view.at ?? placesOf(stand));
  // The places the script gives its variables, where it places them itself, as the figure of
  // the plain view said them: a variable moved back onto them is moved no longer.
  let scripted = $state.raw<Places | null>(null);
  $effect(() => {
    if (view.at === undefined && !stale) scripted = stand.placed ? placesOf(stand) : null;
  });

  /** The variable or the arrow an event is on. */
  function on(event: Event): Hot | null {
    const part =
      event.target instanceof Element ? event.target.closest("[data-node], [data-edge]") : null;
    if (part === null) return null;
    const node = part.getAttribute("data-node");
    return node !== null
      ? { kind: "node", at: Number(node) }
      : { kind: "edge", at: Number(part.getAttribute("data-edge")) };
  }

  /** A drag of a variable: where it began, and how far the pointer has gone. */
  let drag = $state<{
    node: number;
    x: number;
    y: number;
    right: number;
    down: number;
    moved: boolean;
    free: boolean;
  } | null>(null);

  const TAKEN = "Another variable stands there. Each has a place of its own.";

  /** Move a variable by steps of the grid, where its new place is free. */
  function move(node: number, across: number, down: number, free: boolean): void {
    const next = movedBy(places, node, across, down, free);
    if (next === null) {
      said = { text: TAKEN, node };
      return;
    }
    said = null;
    if (samePlaces(next, places)) return;
    const back = scripted !== null && samePlaces(next, scripted);
    workspace.setPlotView(plot, back ? whole(view) : { ...view, at: next });
  }

  function point(event: PointerEvent): void {
    come = true;
    if (drag !== null) {
      const right = event.clientX - drag.x;
      const down = event.clientY - drag.y;
      const moved = drag.moved || Math.hypot(right, down) > 3;
      drag = { ...drag, right, down, moved, free: event.altKey };
      if (moved) hot = null;
      return;
    }
    if (stale) return;
    // The pointer changes what is shown when it comes onto a variable or an arrow, or goes
    // off one: a hand that only trembles changes nothing.
    const now = on(event);
    const first = over === undefined;
    if (over !== undefined && same(now, over)) return;
    over = now;
    // The words of a drop that was not taken stay until the pointer comes onto something else.
    if (first && said !== null) return;
    // Off every variable and arrow: what the keys reached stays.
    if (now === null && keyed) return;
    hot = now;
    keyed = false;
    said = null;
  }

  function down(event: PointerEvent): void {
    if (event.button !== 0 || stale) return;
    const now = on(event);
    if (now?.kind !== "node") return;
    drag = {
      node: now.at,
      x: event.clientX,
      y: event.clientY,
      right: 0,
      down: 0,
      moved: false,
      free: event.altKey,
    };
    layer?.setPointerCapture(event.pointerId);
  }

  function up(event: PointerEvent): void {
    const done = drag;
    drag = null;
    if (done === null || !done.moved) return;
    over = undefined;
    keyed = false;
    move(done.node, done.right / PX / stand.step[0], done.down / PX / stand.step[1], event.altKey);
  }

  function leave(): void {
    if (drag !== null) return;
    over = null;
    if (keyed) return;
    hot = null;
    said = null;
  }

  /** A double-click puts the variables back where the script has them. */
  function back(): void {
    if (isMoved(view)) workspace.setPlotView(plot, whole(view));
  }

  const WAYS: Record<string, [number, number]> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  };

  function press(event: KeyboardEvent): void {
    come = true;
    const count = stand.nodes.length + stand.edges.length;
    if (count === 0) return;
    const reach = (to: number) => {
      const at = ((to % count) + count) % count;
      hot =
        at < stand.nodes.length
          ? { kind: "node", at }
          : { kind: "edge", at: at - stand.nodes.length };
      keyed = true;
      said = null;
    };
    const index = hot === null ? null : hot.kind === "node" ? hot.at : stand.nodes.length + hot.at;
    const way = WAYS[event.key];
    if (way !== undefined) {
      event.preventDefault();
      if (event.shiftKey) {
        // Shift with an arrow key moves the variable shown half a step. A key pressed while
        // the figure of the last move is on its way is not lost: the places are the view's.
        if (hot?.kind === "node" && (!stale || view.at !== undefined)) {
          keyed = true;
          move(hot.at, way[0] * HALF, way[1] * HALF, false);
        }
        return;
      }
      const by = way[0] + way[1];
      reach(index === null ? (by > 0 ? 0 : count - 1) : index + by);
    } else if (event.key === "Home") {
      event.preventDefault();
      reach(0);
    } else if (event.key === "End") {
      event.preventDefault();
      reach(count - 1);
    } else if (event.key === "Escape") {
      if (hot !== null || said !== null) {
        hot = null;
        keyed = false;
        said = null;
      } else {
        back();
      }
    }
  }

  const card = $derived(
    graph === null || hot === null
      ? null
      : hot.kind === "node"
        ? variableCard(graph, hot.at)
        : arrowCard(graph, hot.at),
  );

  /** Where a dragged variable will come to rest, in points: on the half step, or freely. */
  const ghost = $derived.by(() => {
    if (drag === null || !drag.moved) return null;
    const box = stand.nodes[drag.node];
    const from = places[drag.node];
    if (box === undefined || from === undefined) return null;
    const across = restedBy(from[0], drag.right / PX / stand.step[0], drag.free) - from[0];
    const down = restedBy(from[1], drag.down / PX / stand.step[1], drag.free) - from[1];
    return {
      left: box.left + across * stand.step[0],
      top: box.top + down * stand.step[1],
      width: box.width,
      height: box.height,
    };
  });

  /** The middle of a variable's outline, in points. */
  const middle = (node: number) => {
    const box = stand.nodes[node];
    return box === undefined
      ? null
      : { left: box.left + box.width / 2, top: box.top + box.height / 2, box };
  };

  // The card stands beside what it speaks of: at a variable's side, and for an arrow beside
  // the middle of the way between its two variables.
  let cardWidth = $state(0);
  let cardHeight = $state(0);
  const anchor = $derived.by(() => {
    const of = hot ?? (said === null ? null : ({ kind: "node", at: said.node } as Hot));
    if (of === null) return null;
    if (of.kind === "node") {
      const at = middle(of.at);
      return at === null
        ? null
        : { left: at.left * PX, top: at.top * PX, reach: (at.box.width / 2) * PX };
    }
    const edge = graph?.edges[of.at];
    const from = edge === undefined ? null : middle(edge.from.node);
    const to = edge === undefined ? null : middle(edge.to.node);
    if (from === null || to === null) return null;
    return {
      left: ((from.left + to.left) / 2) * PX,
      top: ((from.top + to.top) / 2) * PX,
      reach: 6,
    };
  });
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

  const round = (node: number) => graph?.nodes[node]?.shape === "ellipse";
</script>

<!-- The figure is a place of its own for the keys, as a drawing that answers them is. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class="graph"
  class:dark
  class:dragging={drag?.moved === true}
  bind:this={layer}
  role="application"
  tabindex="0"
  aria-label="Causal graph: {plot.title}. The arrow keys move from variable to variable and on to the arrows, Shift with an arrow key moves a variable half a step, Escape puts the variables back where the script has them."
  data-testid="graph"
  data-ready={graph !== null}
  data-view={viewText(view)}
  data-stale={stale}
  data-moved={isMoved(view)}
  data-places={JSON.stringify(places)}
  onpointermove={point}
  onpointerdown={down}
  onpointerup={up}
  onpointercancel={() => {
    drag = null;
    over = undefined;
  }}
  onpointerleave={leave}
  onfocus={() => (come = true)}
  onblur={leave}
  ondblclick={back}
  onkeydown={press}
>
  <svg viewBox="0 0 {width / PX} {height / PX}" {width} {height} aria-hidden="true">
    <!-- Each arrow and each variable, unseen: what the pointer finds. The arrows lie under
         the variables, as the engine draws them. -->
    {#each stand.edges as line, at (at)}
      <path class="edge" d={line} data-edge={at} />
    {/each}
    {#each stand.nodes as box, at (at)}
      <rect
        class="node"
        x={box.left}
        y={box.top}
        width={box.width}
        height={box.height}
        data-node={at}
      />
    {/each}
    {#if hot?.kind === "edge"}
      <path class="lit" d={stand.edges[hot.at]} />
    {:else if hot?.kind === "node"}
      {@const box = stand.nodes[hot.at]}
      {#if box !== undefined}
        {#if round(hot.at)}
          <ellipse
            class="ring"
            cx={box.left + box.width / 2}
            cy={box.top + box.height / 2}
            rx={box.width / 2 + 2.5}
            ry={box.height / 2 + 2.5}
          />
        {:else}
          <rect
            class="ring"
            x={box.left - 2.5}
            y={box.top - 2.5}
            width={box.width + 5}
            height={box.height + 5}
            rx="4"
          />
        {/if}
      {/if}
    {/if}
    {#if ghost !== null}
      <rect
        class="ghost"
        x={ghost.left}
        y={ghost.top}
        width={ghost.width}
        height={ghost.height}
        rx="3"
        data-testid="graph-ghost"
      />
    {/if}
  </svg>
  {#if placed !== null && (card !== null || said !== null)}
    <div
      class="card"
      style:left="{placed.left}px"
      style:top="{placed.top}px"
      bind:clientWidth={cardWidth}
      bind:clientHeight={cardHeight}
      data-testid="graph-card"
    >
      {#if card !== null}
        <p class="title">{card.title}</p>
        {#if card.rows.length > 0}
          <dl>
            {#each card.rows as row (row.name)}
              <div>
                <dt>{row.name}</dt>
                <dd>{row.value}</dd>
              </div>
            {/each}
          </dl>
        {/if}
        {#each card.paths as path (path.text)}
          <p class="path">{path.text}</p>
          <p class="hint state">{path.state}</p>
        {/each}
        {#if said !== null}
          <p class="hint">{said.text}</p>
        {:else if card.note !== ""}
          <p class="hint">{card.note}</p>
        {/if}
        {#if hot?.kind === "node" && said === null}
          <p class="hint">Drag it to move it.</p>
        {/if}
      {:else if said !== null}
        <p class="hint alone">{said.text}</p>
      {/if}
    </div>
  {/if}
  <!-- What the keys reached, or what a move could not do, said to a reader who does not see it. -->
  <p class="spoken" aria-live="polite" aria-atomic="true" data-testid="graph-said">
    {#if said !== null}{said.text}{:else if card !== null}{spoken(card)}{/if}
  </p>
</div>

<style>
  .graph {
    --ring: #0c0d11;
    --card: #ffffff;
    --card-line: #c9ced8;
    --card-ink: #0c0d11;
    --card-quiet: #3d4250;
    inset: 0;
    outline: none;
    position: absolute;
    /* A drag and a double-click are the figure's: they select nothing of the page. */
    -webkit-user-select: none;
    user-select: none;
  }
  .graph.dark {
    --ring: #f1f2f5;
    --card: #1d2027;
    --card-line: #474d5c;
    --card-ink: #f1f2f5;
    --card-quiet: #c3c8d2;
  }
  .graph.dragging {
    cursor: grabbing;
  }
  .graph:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  svg {
    display: block;
    left: 0;
    position: absolute;
    top: 0;
  }
  /* Unseen, and wide enough to find: an arrow is a hair's breadth on the page. */
  .edge {
    fill: none;
    pointer-events: stroke;
    stroke: transparent;
    stroke-width: 9;
  }
  .node {
    cursor: grab;
    fill: transparent;
    pointer-events: all;
  }
  .graph.dragging .node {
    cursor: grabbing;
  }
  .lit {
    fill: none;
    pointer-events: none;
    stroke: var(--ring);
    stroke-linecap: round;
    stroke-opacity: 0.22;
    stroke-width: 5;
  }
  .ring {
    fill: none;
    pointer-events: none;
    stroke: var(--ring);
    stroke-width: 1.2;
  }
  .ghost {
    fill: var(--ring);
    fill-opacity: 0.08;
    pointer-events: none;
    stroke: var(--ring);
    stroke-dasharray: 3 2;
    stroke-width: 0.75;
  }
  .card {
    background: var(--card);
    border: 1px solid var(--card-line);
    border-radius: 8px;
    box-shadow: 0 6px 22px rgba(15, 20, 35, 0.18);
    color: var(--card-ink);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    max-width: 340px;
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
    font-weight: 600;
    margin: 0;
    text-align: right;
  }
  .path {
    font-weight: 600;
    margin: 2px 0 0;
  }
  .hint {
    color: var(--card-quiet);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 4px 0 0;
  }
  .hint.state,
  .hint.alone {
    margin-top: 0;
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
