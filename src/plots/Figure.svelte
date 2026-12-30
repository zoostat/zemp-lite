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
  import type { Workspace } from "../app/workspace-state.svelte";
  import { theme } from "../theme/theme.svelte";
  import Inspect from "./Inspect.svelte";
  import type { Frame } from "./scene";
  import {
    GROUNDS,
    PAGES,
    groundOf,
    imageOf,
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
     * under the pointer, and a point's row opened in Data. The viewer's figures do.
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
  const tall = $derived(paged?.height ?? Math.round(height ?? width * ratio));
  // What is asked of the engine, kept under a name; a place of no size asks for nothing.
  let key = $state<string | null>(null);
  // The form of `screen` the app is in: a window popped out follows this window's switch.
  const form = $derived<Form>(theme.name === "dark" ? "dark" : "light");
  $effect(() => {
    if (page === null && (width < 120 || tall < 80)) {
      key = null;
      return;
    }
    const mine = workspace.want(
      plot.script,
      page === null
        ? live
          ? { line: plot.line, width, height: tall, form, view: "{}" }
          : { line: plot.line, width, height: tall, form }
        : { line: plot.line, page, form },
    );
    key = mine;
    return () => workspace.unwant(mine);
  });

  const figure = $derived(key === null ? undefined : workspace.figures[key]);
  // The last figure drawn stays while the next is on its way.
  let shown = $state<{
    svg: string;
    width: number;
    height: number;
    frame: Frame | null;
  } | null>(null);
  $effect(() => {
    const svg = figure?.svg;
    if (typeof svg === "string") {
      shown = { svg, width: wide, height: tall, frame: figure?.frame ?? null };
    }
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
        src={imageOf(shown.svg)}
        alt="Plot: {plot.title}"
        width={shown.width}
        height={shown.height}
        data-size="{shown.width}x{shown.height}"
      />
    {/if}
    {#if live && shown !== null && shown.frame !== null && figure?.svg === shown.svg}
      <Inspect
        {workspace}
        {plot}
        frame={shown.frame}
        width={shown.width}
        height={shown.height}
        dark={ground !== GROUNDS.light}
      />
    {/if}
    {#if figure?.problem}
      <p class="problem" role="alert">{figure.problem}</p>
    {:else if figure === undefined || figure.svg === null}
      <p class="drawing" data-testid="drawing">drawing…</p>
    {/if}
  </div>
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
  img {
    display: block;
    /* Shown at its own size: a figure is never stretched to a place it was not drawn for. */
    max-width: none;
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
