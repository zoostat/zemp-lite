<script lang="ts">
  // The plot viewer (Zemp Specification, section 7), with what the released engine allows:
  // the plot shown redrawn to fit, or at a page of a journal or a slide; in its row the strip,
  // every plot kept as a thumbnail, clicked to show and dragged to reorder; at its right the
  // pane **The plot**, with the plot's statement, its script and line, the run that drew it,
  // its kind and the size it is saved at; two to four plots pinned side by side; a plot
  // popped out into a window of its own; and a figure saved as SVG, PDF or PNG, written by
  // the engine's `export`, with the Zeff statement that does the same offered beside it.
  //
  // From release 0.4 (step 6; open decision #298, points 1 to 5) the strip holds the plots of
  // every script's latest run in the window, grouped by script in the order of the Project
  // pane, each group headed by its script and the time of its run, the head held at the
  // strip's left edge while its group scrolls past. **‹** and **›** stand at the strip's
  // ends and move it by its width less one picture, each fading where nothing lies further.
  // **Every script ▾**, at the strip's left, shows every script's plots or one script's
  // alone. A script edited since its run has its group hatched and marked *edited*, and its
  // plot, when shown, faded under a line that says so with a button that runs the script; the
  // plot is never taken away.
  //
  // A plot whose script names no theme is shown in the theme `screen`, light or dark as the
  // app is (open decision #349, points 4 and 5; release 0.4, step 5). Save offers that look
  // first, `screen` in its light form, with `journal` beside it, and the statement it shows
  // names the theme; a plot whose script names a theme is shown and saved in that theme.
  import { tick } from "svelte";
  import type { Workspace } from "../app/workspace-state.svelte";
  import { took } from "../output/run";
  import Figure from "./Figure.svelte";
  import {
    PAGES,
    SAVED_IN,
    exportStatement,
    millimetres,
    nameOf,
    themeSaved,
    type Format,
    type Page,
    type PlotStatement,
    type SavedIn,
  } from "./figures";
  import Code from "../editor/Code.svelte";
  import { paneOf } from "../app/panes";
  import Place from "../app/Place.svelte";
  import { drawersLine } from "./drawers";
  import { popOut } from "./popout";
  import { AS_MADE, type Saving } from "./saving";
  import { isMoved, isPlain, isZoomed, viewText, whole } from "./view";
  import { ASKED, ASKED_WORDS, MOST_PINNED, countOf, isAsked, lineOf } from "./viewer";
  import { theme } from "../theme/theme.svelte";
  import RowMenu, { type RowAction } from "../app/RowMenu.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  let stage = $state<HTMLElement | null>(null);
  let room = $state({ width: 0, height: 0 });
  $effect(() => {
    if (stage === null) return;
    const watch = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box !== undefined)
        room = { width: Math.floor(box.width), height: Math.floor(box.height) };
    });
    watch.observe(stage);
    return () => watch.disconnect();
  });

  // The strip: the groups it shows, every script's or one script's alone, and their plots.
  const groups = $derived(workspace.stripGroups);
  const strip = $derived(groups.flatMap((group) => group.plots));
  /** How many plots are kept, of every script, whatever the menu holds. */
  const kept = $derived(workspace.everyPlot.length);
  /** The script the menu holds alone, or `null` for every script. */
  const alone = $derived(workspace.plotsScript);
  const scriptsMenu = $derived<RowAction[]>([
    { name: `Every script, ${countOf(kept)}`, run: () => workspace.choosePlotsScript(null) },
    ...workspace.plotsMenu.map((one) => ({
      name: lineOf(one),
      run: () => workspace.choosePlotsScript(one.script),
    })),
  ]);
  /** The script held alone as the menu lists it, where it has no plot to show. */
  const aloneListed = $derived(
    alone === null ? null : (workspace.plotsMenu.find((one) => one.script === alone) ?? null),
  );
  // With no plot to show: the scripts of the project that draw one, other than the script
  // whose run drew none, looked for once the place is shown empty (open decision #232, P6).
  const ranScript = $derived(workspace.lastRun?.script ?? null);
  const elsewhere = $derived((workspace.plotScripts ?? []).filter((path) => path !== ranScript));
  $effect(() => {
    if (kept > 0) return;
    void workspace.lastRun?.startedAt;
    void workspace.findPlotScripts();
  });
  const shown = $derived(workspace.shownPlot);
  /** The group of the plot shown: its script's name, and the run that drew it. */
  const shownGroup = $derived(shown === null ? null : groupOf(shown));
  /** The group a plot stands in: its script's, or that of the plots asked in the console. */
  function groupOf(plot: PlotStatement) {
    const of = isAsked(plot) ? ASKED : plot.script;
    return groups.find((group) => group.script === of) ?? null;
  }
  /** Where a plot is of, as its head says it: its script and line, or the console. */
  function placeOf(plot: PlotStatement): string {
    return isAsked(plot) ? ASKED_WORDS : `${groupOf(plot)?.name ?? plot.script}, line ${plot.line}`;
  }
  /** Whether the script of the plot shown has been edited since the run that drew it. */
  const shownEdited = $derived(shown !== null && workspace.editedSince(shown.script));
  const pinned = $derived(workspace.comparedPlots);
  const page = $derived(workspace.views.plots.page);
  const paged = $derived<Page | null>(page === "fit" ? null : page);
  // Two plots stand side by side; three or four in two rows of two.
  const rows = $derived(pinned.length > 2 ? 2 : 1);
  // How the figures last drawn were made, and how long it took.
  const drawnIn = $derived(
    workspace.drawMs === null
      ? ""
      : `${
          workspace.drawnBy === "engine"
            ? "laid out by the engine in"
            : "drawn by a run of the script in"
        } ${took(workspace.drawMs)}`,
  );

  // Saving a figure.
  let format = $state<Format>("svg");
  let problem = $state("");
  let writing = $state(false);
  let copied = $state(false);
  /** The height of the figure shown to fit: what its line, and the line of an edit, leave it. */
  const tall = $derived(Math.max(room.height - (shownEdited ? 92 : 40), 160));
  /** The size it is shown at to fit, in millimetres, so that its file is the figure shown. */
  const fitted = $derived({
    width: millimetres(Math.min(room.width, 1100)),
    height: millimetres(tall),
  });
  /** The size a saved figure has: the page chosen, or the size the plot is shown at. */
  const size = $derived(paged ?? `[${fitted.width}, ${fitted.height}]`);
  /** What the engine said of the plot shown: its theme, and whether its script names one. */
  const themeShown = $derived(shown === null ? undefined : workspace.themeOf(shown));
  /** The theme chosen for a saved figure of a plot whose script names none: the screen's first. */
  let savedIn = $state<SavedIn>("screen");
  const saveTheme = $derived(themeSaved(themeShown, savedIn));
  // The figure is saved as the reader looks at it (open decision #350, point 5): a zoom as the
  // limits of the axes, and a hidden group as rows left out. The engine says how, with
  // nothing run, a moment after the view has come to rest.
  const viewShown = $derived(shown === null ? null : workspace.plotView(shown));
  let saving = $state.raw<Saving>(AS_MADE);
  let asking = $state(false);
  $effect(() => {
    const plot = shown;
    const view = viewShown;
    // A new run draws the plot anew, and its view is gone with the old one.
    void (plot === null ? null : workspace.runDrawn(plot.script));
    if (plot === null || view === null || isPlain(view)) {
      saving = AS_MADE;
      asking = false;
      return;
    }
    void viewText(view);
    asking = true;
    let gone = false;
    const soon = setTimeout(() => {
      void workspace.savingOf(plot).then((found) => {
        if (gone) return;
        saving = found;
        asking = false;
      });
    }, 150);
    return () => {
      gone = true;
      clearTimeout(soon);
    };
  });
  const statement = $derived(
    shown === null ? "" : exportStatement(shown, format, size, saveTheme, saving.seen),
  );
  /**
   * The plot's statement as the script that ran has it, over the lines it is written on.
   * Where the statement is a name alone, which prints a plot bound before it, the statement
   * that bound the name stands over it: that is where the plot is written.
   */
  const written = $derived.by(() => {
    const run = shown === null ? undefined : workspace.runDrawn(shown.script);
    if (shown === null || run === undefined) return "";
    const lines = run.text.split("\n");
    const own = lines.slice(shown.line - 1, shown.last).join("\n");
    const name = /^[A-Za-z_][A-Za-z0-9_]*$/.test(own.trim()) ? own.trim() : null;
    const bound = run.info.filter((one) => one.name === name && one.line < shown.line).at(-1);
    return name === null || bound === undefined
      ? own
      : `${lines.slice(bound.line - 1, bound.end).join("\n")}\n${own}`;
  });
  /** The size the figure is saved at, in words: a page's, or the size it is shown at. */
  const sized = $derived(
    paged === null
      ? `${fitted.width} × ${fitted.height} mm, to fit`
      : `${PAGES[paged].width} × ${PAGES[paged].height} mm, ${PAGES[paged].name.toLowerCase()}`,
  );

  const kinds: Record<Format, string> = {
    svg: "image/svg+xml",
    pdf: "application/pdf",
    png: "image/png",
  };

  async function save(plot: PlotStatement): Promise<void> {
    writing = true;
    problem = "";
    const written = await workspace.exported(plot, format, size, saveTheme, saving.seen);
    writing = false;
    if (typeof written === "string") {
      problem = written;
      return;
    }
    // The browser saves the file the engine wrote, under the plot's name.
    const address = URL.createObjectURL(
      new Blob([written as Uint8Array<ArrayBuffer>], { type: kinds[format] }),
    );
    const link = document.createElement("a");
    link.href = address;
    link.download = `${nameOf(plot)}.${format}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(address), 10_000);
  }

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(statement);
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch {
      problem = "The browser did not let the statement be copied. Select it and copy it by hand.";
    }
  }

  // Dragging a thumbnail to another's place, within its own script's group.
  let dragged = $state<number | null>(null);

  let list = $state<HTMLElement | null>(null);

  // The arrows at the strip's ends (open decision #298, point 2): each fades where nothing
  // lies further its way.
  let ends = $state({ start: true, end: true });
  function measure(): void {
    if (list === null) return;
    ends = {
      start: list.scrollLeft <= 1,
      end: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
    };
  }
  $effect(() => {
    if (list === null) return;
    // Measured again when the strip's plots change, and when the row gives it another width.
    void groups;
    const watch = new ResizeObserver(measure);
    watch.observe(list);
    measure();
    return () => watch.disconnect();
  });
  /** Move the strip by its width less one picture, towards its start (-1) or its end (1). */
  function step(towards: -1 | 1): void {
    if (list === null) return;
    const picture = list.querySelector<HTMLElement>(".one")?.offsetWidth ?? 120;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.scrollBy({
      left: towards * Math.max(list.clientWidth - picture, picture),
      behavior: calm ? "auto" : "smooth",
    });
  }
  // The picture of the plot shown is brought into view, clear of its group's head, which is
  // held at the strip's left edge: when another plot is shown, and when the strip changes.
  $effect(() => {
    void shown?.id;
    void groups;
    if (list === null) return;
    const item = list
      .querySelector<HTMLElement>('button.thumb[aria-current="true"]')
      ?.closest<HTMLElement>(".one");
    if (item === null || item === undefined) return;
    const room = list.getBoundingClientRect();
    const at = item.getBoundingClientRect();
    const head =
      item.closest("li.grp")?.querySelector(".gname")?.getBoundingClientRect().width ?? 0;
    // Where the strip is too narrow to show a picture whole beside the head, the picture's
    // start is what is shown: the first picture of the first group then leaves the strip at
    // its start, where a reader expects it.
    const clear = room.left + head + 6;
    if (at.left < clear || at.width > room.right - 6 - clear) list.scrollLeft -= clear - at.left;
    else if (at.right > room.right - 6) list.scrollLeft += at.right - (room.right - 6);
    measure();
  });

  async function key(event: KeyboardEvent, at: number): Promise<void> {
    // Alt and an arrow moves a thumbnail along its group, for those who use the keyboard alone.
    if (event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      const to = at + (event.key === "ArrowLeft" ? -1 : 1);
      if (to < 0 || to >= strip.length || strip[to]?.script !== strip[at]?.script) return;
      workspace.movePlot(at, to);
      // The thumbnail keeps the keyboard where it now stands, so that it can be moved on.
      await tick();
      list?.querySelectorAll<HTMLButtonElement>("button.thumb")[to]?.focus();
    }
  }
</script>

{#snippet row()}
  <!-- The row of Plots (release 0.3.1, step 9; open decision #245): the plots as a strip of
       thumbnails, each with its Compare, and at the strip's end the sizes a plot is drawn at
       and Pop out. From release 0.4 (open decision #298) the strip holds the plots of every
       script's latest run, group by group; the menu at its left shows every script's or one
       script's alone; and the arrows at its ends move it. -->
  <RowMenu
    label="The scripts whose plots are shown"
    words="{aloneListed?.name ?? 'Every script'} ▾"
    actions={scriptsMenu}
    outlined
    wide
  />
  <button
    class="arr"
    data-kind="tool"
    data-sign
    aria-label="Earlier plots"
    title={ends.start ? "No plot lies further this way" : "Earlier plots"}
    disabled={ends.start}
    onclick={() => step(-1)}>‹</button
  >
  <ul
    class="strip"
    aria-label="Plots of each script's latest run"
    bind:this={list}
    onscroll={measure}
  >
    {#each groups as group (group.script)}
      {@const edited = workspace.editedSince(group.script)}
      <!-- A group is no item of the list: its plots are, and its head is words among them. -->
      <li
        class="grp"
        class:stale={edited}
        role="none"
        data-testid="plots-group"
        data-script={group.script}
      >
        {#if group.script === ASKED}
          <!-- The plots asked in the console, apart from every script's (open decision #435,
               point 11). -->
          <span class="gname mono" title="The plots asked in the console, which are in no script"
            ><b>{group.name}</b></span
          >
        {:else}
          <span class="gname mono" title="{group.script}, run {group.number} at {group.clock}"
            ><b>{group.name}</b> run at {group.clock}{#if edited}<span class="tag">(edited)</span
              >{/if}</span
          >
        {/if}
        <!-- Each plot is an item of the strip's list, whatever group it stands in. -->
        <div class="of">
          {#each group.plots as plot (plot.id)}
            {@const at = strip.findIndex((one) => one.id === plot.id)}
            <div
              class="one"
              role="listitem"
              class:on={pinned.length === 0 && shown?.id === plot.id}
              class:over={dragged !== null &&
                dragged !== at &&
                strip[dragged]?.script === plot.script}
              title={placeOf(plot)}
              draggable={!isAsked(plot)}
              ondragstart={(event) => {
                dragged = at;
                event.dataTransfer?.setData("text/plain", String(at));
              }}
              ondragover={(event) => event.preventDefault()}
              ondrop={(event) => {
                event.preventDefault();
                if (dragged !== null) workspace.movePlot(dragged, at);
                dragged = null;
              }}
              ondragend={() => (dragged = null)}
            >
              <button
                class="thumb"
                data-kind="row"
                onclick={() => workspace.showPlot(plot)}
                onkeydown={(event) => void key(event, at)}
                aria-label="Show the plot {plot.title}"
                aria-current={shown?.id === plot.id}
              >
                <span class="small"><Figure {workspace} {plot} most={440} /></span>
                <span class="name">{plot.title}</span>
                <span class="about-plot"
                  >{#if isAsked(plot)}{plot.kind}{:else}<span class="mono">line {plot.line}</span
                    >{plot.kind === "" ? "" : `, ${plot.kind}`}{/if}</span
                >
              </button>
              <label class="pin">
                <input
                  type="checkbox"
                  checked={workspace.pinnedPlot(plot)}
                  disabled={!workspace.pinnedPlot(plot) &&
                    workspace.views.plots.pinned.length >= MOST_PINNED}
                  title={!workspace.pinnedPlot(plot) &&
                  workspace.views.plots.pinned.length >= MOST_PINNED
                    ? `${MOST_PINNED} plots are compared at most. Untick one first`
                    : undefined}
                  onchange={() => workspace.pinPlot(plot)}
                />
                Compare
              </label>
            </div>
          {/each}
        </div>
      </li>
    {/each}
  </ul>
  <button
    class="arr"
    data-kind="tool"
    data-sign
    aria-label="Later plots"
    title={ends.end ? "No plot lies further this way" : "Later plots"}
    disabled={ends.end}
    onclick={() => step(1)}>›</button
  >
  <span class="gap"></span>
  <span class="group" role="group" aria-label="Size">
    {#each ["fit", "one_column", "two_column", "slide"] as const as one (one)}
      <button data-kind="view" aria-pressed={page === one} onclick={() => workspace.setPage(one)}
        >{one === "fit" ? "Fit" : PAGES[one].name}</button
      >
    {/each}
  </span>
  {#if paged !== null}
    <span class="about">{PAGES[paged].width} × {PAGES[paged].height} mm</span>
  {/if}
  {#if pinned.length > 0}
    <span class="about" data-testid="comparing">comparing {pinned.length}</span>
    <button data-kind="tool" onclick={() => workspace.unpinAll()}>Unpin all</button>
  {/if}
  {#if shown !== null && pinned.length === 0}
    <button data-kind="tool" onclick={() => popOut(workspace, shown)}>Pop out</button>
  {/if}
{/snippet}

<!-- The view of a figure, at the top right of it (open decision #350, points 3 and 6): a drag
     over the figure sets the limits of its axes, or moves them with Pan on, and Reset goes
     back to the whole figure. -->
{#snippet tools(plot: PlotStatement)}
  {@const zoomed = isZoomed(workspace.plotView(plot))}
  {@const moved = isMoved(workspace.plotView(plot))}
  {@const diagram = workspace.themeOf(plot)?.diagram === true}
  <span class="tools">
    <button
      data-kind="tool"
      aria-pressed={workspace.panning}
      disabled={paged !== null || diagram}
      title={paged !== null
        ? "A figure at the size of a page is drawn as export writes it. Choose Fit to move its view"
        : diagram
          ? "A graph has no axes to move along. Drag a variable to move it"
          : workspace.panning
            ? "A drag moves the view. Press again for a drag to zoom"
            : "Have a drag move the view, and not zoom"}
      onclick={() => (workspace.panning = !workspace.panning)}>Pan</button
    >
    <button
      data-kind="tool"
      disabled={!(zoomed || (moved && paged === null))}
      title={moved && paged !== null
        ? "At the size of a page the variables stand where the script has them, as in a saved file"
        : moved
          ? "Put the variables back where the script has them. A double-click on the graph does the same"
          : zoomed
            ? "Go back to the whole figure. A double-click on the figure does the same"
            : diagram
              ? "The variables stand where the script has them. Drag one to move it"
              : "The whole figure is shown. Drag over it to zoom"}
      onclick={() => workspace.setPlotView(plot, whole(workspace.plotView(plot)))}>Reset</button
    >
  </span>
{/snippet}

{#snippet thePlot()}
  {#if shown === null}
    <p class="none">No plot is shown.</p>
  {:else if pinned.length > 0}
    <p class="none">{pinned.length} plots are compared. Unpin them to read of one.</p>
  {:else}
    <div class="written"><Code text={written} /></div>
    <dl class="facts" data-testid="plot-facts">
      <!-- The script and the line, a link to it, and the run that drew the plot (open
           decision #298, point 5). -->
      {#if isAsked(shown)}
        <dt>Asked</dt>
        <dd>in the console, after {workspace.runDrawn(shown.script)?.script}</dd>
      {:else}
        <dt>Script</dt>
        <dd>
          <button
            class="place"
            data-kind="link"
            title="Go to the statement in the script"
            onclick={() => void workspace.goTo(shown.script, shown.line)}
            >{shown.script}, {shown.last > shown.line
              ? `lines ${shown.line} to ${shown.last}`
              : `line ${shown.line}`}</button
          >
        </dd>
      {/if}
      {#if shownGroup !== null && !isAsked(shown)}
        <dt>Drawn</dt>
        <dd data-testid="plot-run">
          {`run ${shownGroup.number} at ${shownGroup.clock}${shownEdited ? ", " : ""}`}{#if shownEdited}<span
              class="since">script edited since</span
            >{/if}
        </dd>
      {/if}
      {#if shown.kind !== ""}
        <dt>Kind</dt>
        <dd>{shown.kind}</dd>
      {/if}
      {#if themeShown !== undefined}
        <dt>Theme</dt>
        <dd data-testid="plot-theme">
          <span class="mono">{themeShown.theme}</span>{themeShown.themed
            ? ", named in the script"
            : ", the viewer's: the script names none"}
        </dd>
      {/if}
      <dt>Export size</dt>
      <dd>{sized}</dd>
    </dl>
  {/if}
{/snippet}

<div class="viewer" data-testid="plots">
  <Place
    {workspace}
    name="Plots"
    right={strip.length === 0 ? [] : [paneOf(workspace, "plots", "about", null)]}
    bar={kept === 0 ? null : row}
  >
    {#if kept > 0 && strip.length === 0}
      <!-- The menu holds one script alone, and that script has no plot to show. -->
      <div class="empty" data-testid="plots-none-of-script">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20h16M7 16.5v-5M11.5 16.5V7M16 16.5v-8" />
        </svg>
        {#if aloneListed === null || aloneListed.plots === null}
          <p class="said">{aloneListed?.name ?? "This script"} has not run in this window.</p>
          <p>Run it to see its plots here.</p>
        {:else}
          <p class="said">{aloneListed.name} drew no plot.</p>
          <p>Its latest run, at {aloneListed.clock}, ended in none.</p>
        {/if}
        <p class="open">
          <button data-kind="form" onclick={() => workspace.choosePlotsScript(null)}
            >Show every script</button
          >
        </p>
      </div>
    {:else if strip.length === 0}
      <!-- One empty state in the middle of the place (open decision #232, P6): the plot's
           picture, that the run drew no plot, and which scripts of the project draw one. -->
      <div class="empty" data-testid="plots-empty">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20h16M7 16.5v-5M11.5 16.5V7M16 16.5v-8" />
        </svg>
        {#if workspace.lastRun === null}
          <p class="said">No run yet.</p>
          <p>Run the script to see its plots here.</p>
        {:else}
          <p class="said">The last run drew no plot.</p>
          <p>A plot is drawn when a statement ends in one.</p>
        {/if}
        {#if elsewhere.length > 0}
          <p data-testid="plots-drawers">{drawersLine(elsewhere, ranScript)}</p>
          <p class="open">
            {#each elsewhere as path (path)}
              <button data-kind="form" onclick={() => void workspace.open(path)}
                >Open {path.split("/").pop()}</button
              >
            {/each}
          </p>
        {/if}
      </div>
    {:else}
      <div class="main">
        <div class="middle">
          <div class="stage" class:paged={paged !== null} bind:this={stage}>
            {#if pinned.length > 0}
              <div
                class="compare"
                style:grid-template-columns="repeat({pinned.length > 2 ? 2 : pinned.length},
                minmax(0, 1fr))"
              >
                {#each pinned as plot (plot.id)}
                  <div class="cell" class:faded={workspace.editedSince(plot.script)}>
                    <div class="over">
                      <h2>
                        <span class="mono">{placeOf(plot)}</span>
                        {plot.title}{#if workspace.editedSince(plot.script)}<span class="tag"
                            >(edited)</span
                          >{/if}
                      </h2>
                      {@render tools(plot)}
                    </div>
                    <Figure
                      {workspace}
                      {plot}
                      live
                      page={paged}
                      most={1100}
                      height={paged === null
                        ? Math.max(Math.floor(room.height / rows) - 40, 120)
                        : null}
                    />
                  </div>
                {/each}
              </div>
            {:else if shown !== null}
              <div class="over">
                <h2>
                  <span class="mono">{placeOf(shown)}</span>
                  {shown.title}
                </h2>
                {@render tools(shown)}
              </div>
              {#if shownEdited}
                <!-- The script has been edited since its run (open decision #298, point 4):
                     the plot stays, faded, under a line that says so and runs the script. -->
                <div class="banner" role="note" data-testid="plot-edited">
                  <span
                    ><b class="mono">{shown.script}</b> has changed since this plot was drawn at
                    {shownGroup?.clock ?? "its run"}.</span
                  >
                  <button
                    class="again"
                    data-kind="form"
                    disabled={workspace.running}
                    title={workspace.running ? "A run is under way" : undefined}
                    onclick={() => void workspace.run(shown.script)}
                    >Run {shownGroup?.name ?? shown.script}</button
                  >
                </div>
              {/if}
              <div class:faded={shownEdited}>
                {#key shown.id}
                  <Figure
                    {workspace}
                    plot={shown}
                    live
                    page={paged}
                    most={1100}
                    height={paged === null ? tall : null}
                  />
                {/key}
              </div>
            {/if}
          </div>

          {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
        </div>
        <!-- The plot's panel, at the right: its statement, its line and its size; the format
             and Save; and the statement that saves it. -->
        {#if workspace.views.panes.plots.about}
          <aside class="side" aria-label="The plot">
            <h3>The plot</h3>
            {@render thePlot()}
            {#if shown !== null && pinned.length === 0}
              <h3>Save it</h3>
              <div class="saving">
                <label class="about" for="plot-format">Save as</label>
                <select id="plot-format" data-kind="field" bind:value={format}>
                  <option value="svg">SVG</option>
                  <option value="pdf">PDF</option>
                  <option value="png">PNG</option>
                </select>
                <button
                  data-kind="filled"
                  onclick={() => void save(shown)}
                  disabled={writing || asking || saving.none}
                  title={writing
                    ? "The file is being written"
                    : asking
                      ? "The statement of the figure shown is being written"
                      : saving.none
                        ? "Every group is hidden. Show one to save the figure"
                        : undefined}>Save</button
                >
              </div>
              {#if themeShown?.themed === false}
                <!-- The look of the file (open decision #349, point 5): the screen's first. -->
                <div class="saving look">
                  <label class="about" for="plot-theme">In the theme</label>
                  <select id="plot-theme" data-kind="field" bind:value={savedIn}>
                    {#each SAVED_IN as one (one)}
                      <option value={one}
                        >{one === "screen" ? "screen, as shown" : "journal, for print"}</option
                      >
                    {/each}
                  </select>
                </div>
                {#if savedIn === "screen" && theme.name === "dark"}
                  <p class="about saves" data-testid="save-form">
                    A file is written in the light form of <span class="mono">screen</span>.
                  </p>
                {/if}
              {/if}
              {#if viewShown !== null && isMoved(viewShown)}
                <!-- A graph moved by hand (#121): the file has the places of the script. -->
                <p class="about saves" role="note" data-testid="save-moved">
                  The file has the variables where the script has them.{#if paged === null}
                    <b>Copy as Zeff</b> under the graph gives the statement with the places shown.{/if}
                </p>
              {/if}
              {#if saving.none}
                <p class="about saves" role="note" data-testid="save-groups">
                  Every group is hidden. Show one to save the figure.
                </p>
              {:else}
                {#if saving.left}
                  <p class="about saves" role="note" data-testid="save-groups">
                    The rows of a hidden group are left out of the file. A line or a bin drawn from
                    all the rows is worked out again from those that stay.{saving.lines
                      ? " The lines that stay take the first types of line."
                      : ""}
                  </p>
                {:else if saving.kept}
                  <p class="about saves" role="note" data-testid="save-groups">
                    The file has the hidden groups too: this plot has no rows of a frame that the
                    statement could leave out.
                  </p>
                {/if}
                <p class="about saves">
                  {saving.seen === null
                    ? "The statement that saves this figure:"
                    : "The statement that saves the figure as shown:"}
                </p>
                <code
                  class="mono"
                  data-testid="export-statement"
                  data-ready={asking ? undefined : ""}>{statement}</code
                >
                <p class="copying">
                  <button
                    data-kind="form"
                    disabled={asking}
                    title={asking
                      ? "The statement of the figure shown is being written"
                      : undefined}
                    onclick={() => void copy()}>{copied ? "Copied" : "Copy as Zeff"}</button
                  >
                </p>
              {/if}
              {#if workspace.drawMs !== null}
                <p class="about time" data-testid="draw-time">{drawnIn}</p>
              {/if}
            {/if}
          </aside>
        {/if}
      </div>
    {/if}
  </Place>
</div>

<style>
  .viewer {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* The plot in the middle, and its panel at the right (open decision #245). */
  .main {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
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
    border-left: 1px solid var(--line);
    box-sizing: border-box;
    flex: none;
    overflow: auto;
    padding: 6px 0 14px;
    width: 300px;
  }
  /* A part of the side: a plain heading, not small capitals (#386, point 2). */
  .side h3 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 10px 14px 6px;
  }
  .saving {
    align-items: center;
    display: flex;
    gap: 8px;
    padding: 0 14px;
  }
  .saving.look {
    margin-top: 8px;
  }
  .about.saves {
    line-height: 1.45;
    margin: 12px 14px 4px;
    white-space: normal;
  }
  .copying {
    margin: 6px 14px 0;
  }
  .side .time {
    margin: 12px 14px 0;
  }
  .written {
    background: var(--window);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    margin: 2px 12px 8px;
    padding: 8px 10px;
  }
  .facts {
    display: grid;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 4px 14px;
    grid-template-columns: auto 1fr;
    margin: 0;
    padding: 0 14px 14px;
  }
  .facts dt {
    color: var(--ink-3);
  }
  .facts dd {
    color: var(--ink);
    margin: 0;
  }
  .about-plot {
    color: var(--ink-3);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .none {
    color: var(--ink-3);
    padding: 12px 18px;
  }
  /* The empty state: one block in the middle of the place. */
  .empty {
    align-items: center;
    color: var(--ink-2);
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    justify-content: center;
    padding: 24px;
    text-align: center;
  }
  .empty svg {
    fill: none;
    height: 44px;
    margin-bottom: 8px;
    stroke: var(--ink-3);
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.4;
    width: 44px;
  }
  .empty p {
    margin: 0;
    max-width: 44ch;
    text-wrap: balance;
  }
  .empty .said {
    color: var(--ink);
    font-size: calc(16px * var(--ui-scale, 1));
    font-weight: 600;
  }
  .empty .open {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: center;
    margin-top: 8px;
  }
  .gap {
    flex: 1;
  }
  .about {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    white-space: nowrap;
  }
  /* The sizes, and the words after them, keep their room in the row: the strip gives way to
     them, and scrolls. The sizes are views, with no frame round them (release 0.4.1, step 2;
     open decision #425, point 3); the sheet of the controls draws them and every button here. */
  .group {
    display: inline-flex;
    flex: none;
    gap: 2px;
  }
  /* The plot stands on its own ground: `screen`'s, light or dark as the app is, or white. */
  .stage {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 0 18px 10px;
  }
  /* A page of a journal lies on a soft ground, as paper on a desk. */
  .stage.paged {
    background: var(--soft);
  }
  .compare {
    display: grid;
    gap: 0 16px;
  }
  .cell {
    min-width: 0;
  }
  /* Over a figure: what it is, and at the right its view's two buttons. */
  .over {
    align-items: center;
    display: flex;
    gap: 12px;
    margin-top: 6px;
    min-height: 26px;
  }
  .tools {
    display: flex;
    flex: none;
    gap: 2px;
  }
  h2 {
    color: var(--ink);
    flex: 1;
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 span {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    margin-right: 8px;
  }
  /* The statement that saves the figure: whole, on as many lines as it needs. */
  code {
    background: var(--window);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    color: var(--ink);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 12px;
    overflow-wrap: anywhere;
    padding: 8px 10px;
    white-space: pre-wrap;
  }
  .problem {
    color: var(--error);
    margin: 0;
    padding: 0 18px 8px;
  }
  /* The strip: the plots kept side by side, each a small picture with its name and its line,
     and its Compare, group by group, a script's plots after its name. It moves sideways where
     there are more than the row holds: by the arrows at its ends, by the wheel, and to the
     picture of the plot shown. It draws no bar of its own to move by. */
  .strip {
    display: flex;
    flex: 0 1000 auto;
    gap: 10px;
    list-style: none;
    margin: 0;
    min-width: 0;
    overflow-x: auto;
    padding: 5px 0;
    scrollbar-width: none;
  }
  .strip::-webkit-scrollbar {
    display: none;
  }
  /* A script's group: its head, held at the strip's left edge while its plots go past. */
  .grp {
    align-items: center;
    border-radius: var(--corner);
    display: flex;
    flex: none;
    gap: 6px;
    padding: 0 4px 0 0;
  }
  /* Edited since its run: hatched, as a result that is no longer the script's is marked. */
  .grp.stale {
    background: repeating-linear-gradient(
      135deg,
      transparent 0 6px,
      color-mix(in srgb, var(--warning) 14%, transparent) 6px 8px
    );
  }
  .gname {
    align-self: stretch;
    align-items: center;
    background: var(--window);
    color: var(--ink-3);
    display: flex;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 0.5ch;
    left: 0;
    padding: 0 8px 0 4px;
    position: sticky;
    white-space: nowrap;
    z-index: 1;
  }
  .gname b {
    color: var(--ink);
    font-weight: 500;
  }
  .grp.stale .gname {
    background: var(--warning-soft);
    border-radius: var(--corner) 0 0 var(--corner);
  }
  /* "(edited)" after a name: plain words in the state's colour, not a tag (#386, point 2). */
  .tag {
    color: var(--warning);
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    margin-left: 6px;
  }
  .of {
    display: flex;
    gap: 6px;
  }
  /* A plot of the strip has one edge, its picture's frame: the plot shown has that frame in
     the place's colour, and a plot dragged over has it dashed. */
  .strip .one {
    align-items: center;
    display: flex;
    flex: none;
    gap: 8px;
    padding: 0 8px 0 0;
  }
  .strip .one.on .small {
    border-color: var(--pc);
  }
  .strip .one.over .small {
    border-style: dashed;
  }
  /* The arrows at the strip's ends: each greys where nothing lies further its way. */
  .arr {
    font-size: calc(16px * var(--ui-scale, 1));
    font-weight: 600;
  }
  /* A plot whose script has been edited since its run: faded, under a line that says so. */
  .faded :global(.figure img) {
    opacity: 0.55;
  }
  .banner {
    align-items: center;
    background: var(--warning-soft);
    border: 1px solid color-mix(in srgb, var(--warning) 45%, transparent);
    border-radius: var(--corner);
    color: var(--ink);
    display: flex;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 12px;
    margin: 8px 0 0;
    max-width: 760px;
    padding: 7px 12px;
  }
  .banner .again {
    margin-left: auto;
  }
  .since {
    color: var(--warning);
  }
  /* The script and the line, a link: on as many lines as the pane's width asks. */
  .facts .place {
    overflow-wrap: anywhere;
    text-align: left;
    white-space: normal;
  }
  /* A plot of the strip is a cell of a list: the sheet gives it the ground under the pointer,
     and the frame of its picture marks the one shown, so it takes no line at its left. */
  .strip .thumb {
    align-items: center;
    box-shadow: none;
    column-gap: 8px;
    display: grid;
    font-weight: 400;
    grid-template-columns: 72px auto;
    min-height: 0;
    padding: 4px;
  }
  /* A thumbnail is a small picture of the figure the engine drew at a readable size. */
  .small {
    background: #ffffff;
    border: 1px solid var(--line);
    border-radius: var(--corner);
    display: block;
    grid-row: 1 / span 2;
    height: 46px;
    overflow: hidden;
    pointer-events: none;
    width: 72px;
  }
  .small :global(.figure) {
    margin: 0;
    transform: scale(0.1636);
    transform-origin: top left;
    width: 440px;
  }
  .name {
    align-self: end;
    color: var(--ink);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    max-width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .about-plot {
    align-self: start;
    max-width: 170px;
  }
  .pin {
    align-items: center;
    color: var(--ink-3);
    display: flex;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 5px;
  }
</style>
