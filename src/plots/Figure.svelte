<script lang="ts">
  // One plot of its script's latest run, drawn by the engine at the size of the place it is
  // shown in.
  // When the place is resized the plot is drawn afresh at the new size, once the resizing
  // has stopped: it is laid out again, never stretched. Until the new figure arrives the one
  // before it stays, at its own size.
  //
  // A plot whose script names no theme is drawn in the engine's theme `screen`, light or dark
  // as the app is, and laid out again, with nothing run, when the app's switch turns; a plot
  // whose script names a theme is drawn in that theme, on its own ground, white for a theme
  // of print (open decision #349, point 4; release 0.4, step 5).
  import { untrack } from "svelte";
  import type { Workspace } from "../app/workspace-state.svelte";
  import { theme } from "../theme/theme.svelte";
  import Graph from "./Graph.svelte";
  import { placing, statementWith, type Stand } from "./graph";
  import Inspect from "./Inspect.svelte";
  import { share, type Frame, type FrameKey } from "./scene";
  import { forward, isMoved, viewText } from "./view";
  import {
    GROUNDS,
    PAGES,
    faded,
    groundOf,
    imageOf,
    marksAlone,
    pixels,
    type Form,
    type Page,
    type PlotStatement,
  } from "./figures";

  let {
    workspace,
    plot,
    ratio = 0.62,
    height = null,
    most = 760,
    page = null,
    live = false,
  }: {
    workspace: Workspace;
    plot: PlotStatement;
    /** The figure's height as a share of its width, where no height is given. */
    ratio?: number;
    /** A height in pixels to fill, where the place has one of its own. */
    height?: number | null;
    /** The widest the figure is drawn, in pixels. */
    most?: number;
    /** A page of a journal or a slide to draw the figure at, in place of the size of its place. */
    page?: Page | null;
    /**
     * Whether the figure answers the pointer and the keys (open decision #350): the values
     * under the pointer, a point's row opened in Data, a zoom, a pan and the keys of the
     * legend. The viewer's figures do.
     */
    live?: boolean;
  } = $props();

  let place = $state<HTMLElement | null>(null);
  let width = $state(0);

  $effect(() => {
    if (place === null) return;
    // The watcher is the window's that the place is in: a plot popped out is in another.
    const Watcher = place.ownerDocument.defaultView?.ResizeObserver ?? ResizeObserver;
    const watch = new Watcher((entries) => {
      const box = entries[0]?.contentRect;
      if (box !== undefined) width = Math.floor(Math.min(box.width, most));
    });
    watch.observe(place);
    return () => watch.disconnect();
  });

  // A named page has its own size on the screen: its millimetres, at 96 pixels to the inch.
  const paged = $derived(
    page === null
      ? null
      : {
          width: Math.round(pixels(PAGES[page].width)),
          height: Math.round(pixels(PAGES[page].height)),
        },
  );
  const wide = $derived(paged?.width ?? width);
  // A graph whose variables the reader has moved says so in a line under it (open decision
  // #350, point 8). In a place with a height of its own the figure gives the line its room.
  // The line is 26 pixels high with 6 over it, and the statement, once copied, stands under
  // it on as many lines as it needs: the room is what the two measure.
  const NOTE = 36;
  let under = $state(0);
  const noted = $derived(live && page === null && isMoved(workspace.plotView(plot)));
  const room = $derived(noted && height !== null ? Math.max(NOTE, under + 10) : 0);
  const tall = $derived(paged?.height ?? Math.round(height ?? width * ratio) - room);
  // What is asked of the engine, kept under a name; a place of no size asks for nothing.
  let key = $state<string | null>(null);
  // The form of `screen` the app is in: a window popped out follows this window's switch.
  const form = $derived<Form>(theme.name === "dark" ? "dark" : "light");
  // How the reader looks at the plot: view state, the same wherever the plot is shown.
  const answers = $derived(live && page === null);
  const view = $derived(workspace.plotView(plot));
  const seenAs = $derived(viewText(view));
  // At the size of a page the figure is the one **Save** writes (open decision #350, point 5):
  // its limits and its hidden groups are the view's, and a graph's variables stand where the
  // script has them.
  const pageView = $derived(live ? viewText({ x: view.x, y: view.y, hidden: view.hidden }) : "{}");
  // The size the figure was last asked for at: a new view at that size is drawn at once,
  // and a new size a moment after the resizing has stopped.
  let sized = "";
  // The view the figure under `key` was asked for under: what it is drawn under when it comes.
  let keyView = "{}";
  // A pan under way over a figure of many marks (open decision #350, point 3). Such a figure
  // takes the engine and the page a moment to draw, and one drawn for every place the
  // pointer passes would hold the drag up: the figure shown moves with the pointer, and the
  // engine is asked once, when the button is let go.
  const MANY = 2_000_000;
  let held = $state(false);
  const waits = $derived(held && untrack(() => (shown?.svg.length ?? 0) >= MANY));
  $effect(() => {
    if (page === null && (width < 120 || tall < 80)) {
      key = null;
      return;
    }
    if (waits) return;
    // The size of the place: the room a line under the figure takes is no new size.
    const size = `${width}x${tall + room}`;
    const script = plot.script;
    const asked =
      page === null
        ? live
          ? { line: plot.line, width, height: tall, form, view: seenAs }
          : { line: plot.line, width, height: tall, form }
        : pageView === "{}"
          ? { line: plot.line, page, form }
          : { line: plot.line, page, form, view: pageView };
    const viewed = answers;
    // Asked for apart from what this follows: the figures the workspace keeps change as
    // they are drawn, and none of that asks again.
    const mine = untrack(() => {
      const atOnce = viewed && sized === size;
      sized = size;
      return workspace.want(script, asked, atOnce);
    });
    key = mine;
    keyView = asked.view ?? "{}";
    return () => workspace.unwant(mine);
  });

  const figure = $derived(key === null ? undefined : workspace.figures[key]);
  // The last figure drawn stays while the next is on its way.
  let shown = $state<{
    svg: string;
    width: number;
    height: number;
    frame: Frame | null;
    /** Of a diagram: where its nodes and its edges stand. */
    graph: Stand | null;
    /** The view it was drawn under. */
    view: string;
  } | null>(null);
  $effect(() => {
    const svg = figure?.svg;
    if (typeof svg === "string") {
      shown = {
        svg,
        width: wide,
        height: tall,
        frame: figure?.frame ?? null,
        graph: figure?.graph ?? null,
        view: keyView,
      };
    }
  });
  // The figure shown is of the view asked for, and not one that waits for the next.
  const current = $derived(
    shown !== null && figure?.svg === shown.svg && (!answers || shown.view === seenAs),
  );

  // The key of the legend the pointer is on (open decision #350, point 4): its group is
  // brought forward. The engine draws the group alone on the axes of the figure shown; its
  // marks are laid over the figure, whose own marks are faded.
  let fore = $state<FrameKey | null>(null);
  const foreView = $derived(
    fore !== null && current && shown?.frame != null ? forward(view, shown.frame, fore) : null,
  );
  let foreKey = $state<string | null>(null);
  $effect(() => {
    if (foreView === null || shown === null) {
      foreKey = null;
      return;
    }
    const script = plot.script;
    const asked = {
      line: plot.line,
      width: shown.width,
      height: shown.height,
      form,
      view: viewText(foreView),
    };
    const mine = untrack(() => workspace.want(script, asked, true));
    foreKey = mine;
    return () => workspace.unwant(mine);
  });
  const front = $derived(
    foreKey !== null && current ? (workspace.figures[foreKey]?.svg ?? null) : null,
  );

  // **Copy as Zeff** for a graph moved by hand (open decision #193): the statement that
  // draws it with its variables where they are shown, `layout:` where they stand on a grid
  // and `at:` where they do not. The script changes only when the reader pastes it.
  let names = $state<string[] | null>(null);
  const zeff = $derived.by(() => {
    if (view.at === undefined || names === null) return null;
    const option = placing(view.at, names);
    const source = workspace.plotSource(plot);
    const statement = source === null ? null : statementWith(source, option);
    return statement === null ? { text: option, whole: false } : { text: statement, whole: true };
  });
  let copied = $state<"" | "statement" | "option" | "refused">("");
  $effect(() => {
    void seenAs;
    copied = "";
  });
  async function copy(): Promise<void> {
    if (zeff === null) return;
    try {
      // The clipboard of the window the figure is in: a plot popped out is in another.
      const own = place?.ownerDocument.defaultView ?? window;
      await own.navigator.clipboard.writeText(zeff.text);
      copied = zeff.whole ? "statement" : "option";
    } catch {
      copied = "refused";
    }
  }

  /**
   * While a pan waits for the engine, the figure shown is moved to where the view asked for
   * puts it: a figure of many points takes the engine a moment, and the drag is answered at
   * once. Along each axis, the place the lower limit asked for has in the figure shown; no
   * move where the two views differ by more than a move (a zoom).
   */
  const drift = $derived.by(() => {
    if (shown === null || shown.frame === null || current || !answers) return null;
    const frame = shown.frame;
    const panel = frame.panels[0];
    if (panel === undefined) return null;
    const flipped = frame.coord === "flip";
    let left = 0;
    let top = 0;
    for (const axis of ["x", "y"] as const) {
      const asked = view[axis];
      const across = (axis === "x") !== flipped;
      const scale = across ? panel.across : panel.up;
      if (asked === null || scale === null || scale.kind === "category") continue;
      const from = share(scale, asked[0]);
      const to = share(scale, asked[1]);
      if (!Number.isFinite(from) || Math.abs(to - from - 1) > 0.02) return null;
      if (across) left = -from * panel.width;
      else top = from * panel.height;
    }
    const PX = 96 / 72;
    return left === 0 && top === 0 ? null : { left: left * PX, top: top * PX };
  });
  // The place has the ground of its figure; until the first comes, that of the app's form,
  // or white where the engine has said the plot has a theme of its script's.
  const ground = $derived(
    shown !== null
      ? (groundOf(shown.svg) ?? GROUNDS.light)
      : workspace.themeOf(plot)?.themed === true
        ? GROUNDS.light
        : GROUNDS[form],
  );
</script>

<div class="figure" bind:this={place} data-testid="figure" data-line={plot.line}>
  <div
    class="frame"
    class:page={page !== null}
    style:height="{tall}px"
    style:width="{wide}px"
    style:background={ground}
    data-ground={ground}
  >
    {#if shown !== null}
      <img
        src={imageOf(front === null ? shown.svg : faded(shown.svg))}
        alt="Plot: {plot.title}"
        width={shown.width}
        height={shown.height}
        data-size="{shown.width}x{shown.height}"
        data-view={shown.view}
        class:moving={held}
        style:transform={drift === null ? null : `translate(${drift.left}px, ${drift.top}px)`}
      />
      {#if front !== null}
        <img
          class="front"
          src={imageOf(marksAlone(front))}
          alt=""
          width={shown.width}
          height={shown.height}
          data-testid="figure-front"
        />
      {/if}
    {/if}
    {#if answers && shown !== null && shown.graph !== null}
      <!-- A diagram answers in its own way: its variables and its arrows, and a drag. -->
      <Graph
        {workspace}
        {plot}
        stand={shown.graph}
        width={shown.width}
        height={shown.height}
        dark={ground !== GROUNDS.light}
        {view}
        stale={!current}
        bind:names
      />
    {:else if answers && shown !== null && shown.frame !== null}
      <!-- The layer stays while the next figure is on its way: a drag goes on over it. -->
      <Inspect
        {workspace}
        {plot}
        frame={shown.frame}
        width={shown.width}
        height={shown.height}
        dark={ground !== GROUNDS.light}
        {view}
        stale={!current}
        bind:fore
        bind:held
      />
    {/if}
    {#if figure?.problem}
      <p class="problem" role="alert">{figure.problem}</p>
    {:else if (figure === undefined || figure.svg === null) && !waits}
      <p class="drawing" data-testid="drawing">drawing…</p>
    {/if}
  </div>
  {#if noted}
    <!-- The positions shown are the reader's and not the script's: said, with the statement
         that would make them the script's. -->
    <div class="under" bind:clientHeight={under} style:max-width="{wide}px">
      <p class="moved" data-testid="graph-moved">
        <span role="note">
          {#if copied === "statement"}
            Copied. Paste it over the plot's statement in the script.
          {:else if copied === "option"}
            Copied the option. Write it into the call of <span class="mono">plot</span> that draws the
            graph.
          {:else if copied === "refused"}
            The browser did not let the statement be copied. Select it and copy it by hand.
          {:else}
            Moved by hand. The script and a saved file keep the places the script gives.
          {/if}
        </span>
        <button
          data-kind="form"
          disabled={zeff === null}
          title={zeff === null ? "The graph is being read" : undefined}
          onclick={() => void copy()}>Copy as Zeff</button
        >
      </p>
      {#if copied !== "" && zeff !== null}
        <code class="mono statement" data-testid="graph-statement">{zeff.text}</code>
      {/if}
    </div>
  {/if}
</div>

<style>
  .figure {
    margin-top: 8px;
    min-width: 0;
  }
  .frame {
    /* The ground is the figure's own, set on the element: white for a theme of print. */
    background: #ffffff;
    border: 1px solid var(--line);
    border-radius: var(--corner);
    overflow: hidden;
    position: relative;
  }
  /* A page of a journal is shown as a sheet of paper. */
  .frame.page {
    border-radius: 0;
  }
  /* The marks of a group brought forward, over the figure. */
  img.front {
    left: 0;
    pointer-events: none;
    position: absolute;
    top: 0;
  }
  /* Moved by a pan as a picture already drawn, and not drawn again at every place. */
  img.moving {
    will-change: transform;
  }
  img {
    display: block;
    /* Shown at its own size: a figure is never stretched to a place it was not drawn for. */
    max-width: none;
  }
  /* Under a graph moved by hand: what that means, and the statement for it. */
  .moved {
    align-items: center;
    color: var(--ink-2);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 12px;
    justify-content: space-between;
    margin: 0;
    min-height: 26px;
  }
  .under {
    margin-top: 6px;
  }
  .moved button {
    flex: none;
  }
  .statement {
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-top: 4px;
    overflow-wrap: anywhere;
    user-select: all;
    white-space: pre-wrap;
  }
  .drawing,
  .problem {
    background: color-mix(in srgb, #ffffff 85%, transparent);
    border-radius: var(--corner);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 2px 8px;
    position: absolute;
    right: 8px;
    top: 8px;
  }
  .drawing {
    color: #55555c;
  }
  .problem {
    color: #b3261e;
    left: 8px;
  }
</style>
