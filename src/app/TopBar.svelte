<script lang="ts">
  // The top bar of a project (release 0.3.1, step 4; open decision #245): one bar of 38 pixels
  // with the mark, **Projects ▾** (all projects, export, rename, report a problem), the project
  // and its file with whether it is saved, the field of ⌘K, and the theme's sun-and-moon switch
  // (release 0.4, step 15; open decision #300, point 8, in place of the word Dark). The places are the side
  // menu (`SideMenu.svelte`). From release 0.3.2, step 8 (open decision #263) the size of code
  // text, Check and Run are no longer here: they stand in the rows of the places that edit
  // code, Script and Paper. Every control is a word but the theme's switch.
  import Logo from "../theme/Logo.svelte";
  import ThemeSwitch from "../theme/ThemeSwitch.svelte";
  import { exportKeys } from "./keys";
  import RowMenu, { type RowAction } from "./RowMenu.svelte";
  import { PAPER } from "./views";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    onclose,
    onpalette,
    onexport,
    onrename,
    onreport,
  }: {
    workspace: Workspace;
    onclose: () => void;
    onpalette: () => void;
    onexport: () => void;
    /** Rename the project, or `null` where it has no name of its own to change (Scratch). */
    onrename: (() => void) | null;
    onreport: () => void;
  } = $props();

  // The keys as this computer writes them.
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);

  // The file the place shows: a script's in Script, the open paper's in Paper.
  const path = $derived(
    workspace.views.active === PAPER
      ? workspace.paperShown.kind === "none"
        ? null
        : workspace.paperShown.path
      : workspace.activePath,
  );
  const buffer = $derived(path === null ? undefined : workspace.buffers[path]);
  const state = $derived(
    buffer?.readOnly ? "read only" : buffer === undefined || buffer.saved ? "saved" : "saving",
  );

  // The keys of Export project, where this browser leaves them to the app (#247, K4).
  const keys = exportKeys();

  /** What **Projects ▾** lists: the projects, and what is done with this one as a whole. */
  const projects = $derived<RowAction[]>([
    { name: "All projects", run: () => onclose() },
    { name: "Export project", run: () => onexport(), ...(keys === null ? {} : { keys }) },
    ...(onrename === null ? [] : [{ name: "Rename project", run: onrename }]),
    { name: "Report a problem", run: () => onreport() },
  ]);
</script>

<header class="top">
  <Logo size={20} />
  <RowMenu label="Projects" words="Projects ▾" actions={projects} />
  <span class="where">
    <h1>{workspace.project.info.name}</h1>
    {#if path !== null}
      <span class="file"
        >/ {path.split("/").at(-1)} ·
        <span class="state" class:saved={state === "saved"}>{state}</span></span
      >
    {/if}
  </span>
  <span class="gap"></span>
  <button
    class="search"
    onclick={onpalette}
    aria-label="Commands"
    title="Every command of the window"
    ><span>Search or run a command</span><kbd class="mono">{mac ? "⌘K" : "Ctrl K"}</kbd></button
  >
  <span class="switch"><ThemeSwitch /></span>
</header>

<style>
  .top {
    align-items: center;
    background: var(--window);
    border-bottom: 1px solid var(--line);
    box-sizing: border-box;
    color: var(--ink-2);
    display: flex;
    flex: none;
    gap: 2px;
    height: 38px;
    min-width: 0;
    padding: 0 8px;
    position: relative;
    white-space: nowrap;
    z-index: 9;
  }
  .top > :global(*) {
    flex: none;
  }
  .top > :global(svg) {
    margin: 0 4px 0 2px;
  }
  /* The project and its file give way first where the bar has no room: their end is cut. */
  .where {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    padding: 0 8px;
    text-overflow: ellipsis;
  }
  h1 {
    color: var(--ink);
    display: inline;
    font-size: inherit;
    font-weight: 700;
    margin: 0;
  }
  .file {
    color: var(--ink-3);
  }
  .state.saved {
    color: var(--ok);
  }
  .gap {
    flex: 1;
  }
  /* The field of ⌘K: an outlined field, the key at its end. */
  .search {
    align-items: center;
    background: transparent;
    border: 1px solid var(--line);
    border-radius: 7px;
    color: var(--ink-3);
    display: inline-flex;
    gap: 8px;
    height: 28px;
    margin-right: 4px;
    padding: 0 9px;
    width: 232px;
  }
  .search span {
    flex: 1;
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
  }
  .search kbd {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .search:hover,
  .search:focus-visible {
    border-color: var(--line-strong);
    color: var(--ink-2);
  }
  .switch {
    display: inline-flex;
    margin: 0 4px 0 8px;
  }
  /* Where the pointer is a finger the bar's controls are taller than the bar is drawn for. */
  @media (pointer: coarse) {
    .top {
      height: 44px;
    }
    .search {
      height: 32px;
    }
  }
</style>
