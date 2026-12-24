<script lang="ts">
  // Help and Settings with no project open (release 0.4.1, step 20b; open decision #433, as
  // amended, point 3). Until now both were places inside a project, so an address of Help
  // opened the Scratch project to show its page. Here they stand in a window of their own:
  // the top bar without a project, a side menu of Help, Settings and All projects, the place,
  // and a foot that says no project is open.
  //
  // The two places are the ones a project shows, unchanged: they read the state of a window
  // (`workspace-state.svelte.ts`), which is given a project that holds nothing and lives in
  // memory only. Nothing is made in the browser's storage, nothing is listed among the
  // reader's projects, and nothing is noted of it. The engine is started, since the pages of
  // Help are the engine's and their examples run in it. The engine gives a function's page
  // only once a project is opened in it (a project's own functions have pages too), so the
  // empty project is opened there, as any project is, by the language worker.
  import { untrack } from "svelte";
  import type { Engine } from "../engine/engine";
  import { after, before, called, here, HOME } from "../help/history";
  import { MemoryFolder } from "../project/folder";
  import type { Keeping } from "../project/keeping";
  import { Project, type Projects } from "../project/projects";
  import { switchTheme, theme } from "../theme/theme.svelte";
  import { addressOfApart, type Apart } from "./apart";
  import type { Command } from "./commands";
  import { drawnStatus } from "./foot";
  import HelpPlace from "./HelpPlace.svelte";
  import NetworkNote from "./NetworkNote.svelte";
  import { offline } from "./offline.svelte";
  import Palette from "./Palette.svelte";
  import { paneCommand } from "./panes";
  import SettingsPlace from "./SettingsPlace.svelte";
  import { settingRows } from "./setting-rows";
  import SideMenu from "./SideMenu.svelte";
  import { keyOf, placeOfKey } from "./sidemenu";
  import TopBar from "./TopBar.svelte";
  import { SETTINGS } from "./views";
  import { Workspace } from "./workspace-state.svelte";

  let {
    at,
    engine,
    language,
    projects,
    lasting,
    keeping,
    onclose,
  }: {
    /** The place the address names: Help at a page, or Settings. */
    at: Apart;
    engine: Engine;
    /** The worker that reads the pages of Help, as in a project. */
    language: Engine;
    /** The projects of this browser, and whether it keeps them, for Settings' This browser. */
    projects: Projects;
    lasting: boolean;
    keeping: Keeping;
    /** Back to the projects of this browser. */
    onclose: () => void;
  } = $props();

  const mac = /Mac|iPhone|iPad/.test(navigator.platform);

  // The window's state, on a project of no files that is in memory alone. It has no Paper
  // module, which nothing here uses, and keeps no note in the browser.
  // svelte-ignore state_referenced_locally
  const workspace = new Workspace(
    new Project(
      { folder: "", name: "No project", opened: null, exported: null, made: null },
      new MemoryFolder(),
    ),
    engine,
    language,
  );
  $effect(() => {
    workspace.keeping = keeping;
  });

  /** Show the place an address names. */
  function show(place: Apart): void {
    if (place.place === "settings") {
      workspace.openSettings();
      return;
    }
    // The page goes into Help's history before the place is shown, so that Help does not
    // first open on Home and leave a step back to it.
    void workspace.showHelpStop(place.stop);
    workspace.openHelp();
  }

  /** The address of the place on the screen. */
  const address = $derived(
    addressOfApart(
      workspace.views.active === SETTINGS
        ? { place: "settings" }
        : { place: "help", stop: here(workspace.helpHistory) ?? HOME },
    ),
  );

  // The place the address names is shown at once, and again whenever an address is given
  // that names another place than the one on the screen.
  // svelte-ignore state_referenced_locally
  show(at);
  $effect(() => {
    const asked = at;
    if (addressOfApart(asked) !== untrack(() => address)) show(asked);
  });

  // And the address follows the place shown, without a step of the browser's history, so
  // that a reload comes back to the page that was on the screen and Back leaves for the
  // screen the reader came from. An address that named no page there is becomes Home's.
  $effect(() => {
    if (window.location.hash !== address) window.history.replaceState(null, "", address);
  });

  let palette = $state(false);
  const helpEarlier = $derived(before(workspace.helpHistory));
  const helpLater = $derived(after(workspace.helpHistory));

  /** A new project is named on the projects screen. */
  const toNew = () => (window.location.hash = "#/new");
  const toExamples = () => (window.location.hash = "#/examples");

  // The commands of ⌘K with no project open: the two places, what Help does, each setting by
  // its name, and the ways to a project.
  const commands = $derived<Command[]>([
    paneCommand(workspace, "help", "topics"),
    {
      name: "Place: Help",
      hint: `functions, messages, Zemp Lite · ${keyOf("help", mac)}`,
      run: () => workspace.openHelp(),
    },
    {
      name: "Help: home",
      hint: "where Help starts: Zeff, Zemp Lite and the topics",
      run: () => void workspace.showHelpHome(),
    },
    {
      name: "Help: search",
      hint: "the cursor in the search field of Help · / in Help",
      run: () => workspace.searchHelp(),
    },
    ...(helpEarlier === null
      ? []
      : [
          {
            name: "Help: back",
            hint: `to ${called(helpEarlier, workspace.helpIndex)} · ⌘[ in Help`,
            run: () => {
              workspace.openHelp();
              void workspace.helpBack();
            },
          },
        ]),
    ...(helpLater === null
      ? []
      : [
          {
            name: "Help: forward",
            hint: `to ${called(helpLater, workspace.helpIndex)} · ⌘] in Help`,
            run: () => {
              workspace.openHelp();
              void workspace.helpForward();
            },
          },
        ]),
    {
      name: theme.name === "dark" ? "Theme: light" : "Theme: dark",
      hint: `now ${theme.name}`,
      run: switchTheme,
    },
    { name: "Settings", hint: mac ? "⌘," : "Ctrl ,", run: () => workspace.openSettings() },
    ...settingRows(mac).map(([row, name, group]) => ({
      name: `Settings: ${name}`,
      hint: group,
      run: () => workspace.openSettings(row),
    })),
    {
      name: "Keyboard shortcuts",
      hint: "every key, in Help",
      run: () => void workspace.showHelpStop({ kind: "using", page: "keyboard-shortcuts" }),
    },
    { name: "New project", run: toNew },
    { name: "Example projects", hint: "complete studies, each downloaded", run: toExamples },
    { name: "Projects: back to the projects of this browser", run: onclose },
  ]);

  function keys(event: KeyboardEvent): void {
    const command = event.metaKey || event.ctrlKey;
    if (command && event.key.toLowerCase() === "k") {
      event.preventDefault();
      palette = !palette;
    } else if (placeOfKey(event) === "help") {
      // Help keeps its key. The keys of a project's places do nothing here, and are left to
      // the browser.
      event.preventDefault();
      palette = false;
      workspace.openHelp();
    } else if (command && event.key === "," && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      palette = false;
      workspace.openSettings();
    }
  }
</script>

<svelte:window onkeydown={keys} />

<TopBar
  {workspace}
  {onclose}
  onpalette={() => (palette = true)}
  onexport={() => {}}
  onrename={null}
  onreport={() => {}}
  onnew={() => {}}
  onadd={() => {}}
  ondeed={() => {}}
  none={{ onnew: toNew, onexamples: toExamples }}
/>

<div class="work">
  <SideMenu {workspace} {onclose} none />
  <div class="held">
    {#if workspace.views.active === SETTINGS}
      <SettingsPlace {workspace} {projects} {lasting} {keeping} none />
    {:else}
      <HelpPlace {workspace} />
    {/if}
  </div>
</div>

<footer class="bottom" data-testid="no-project-foot">
  <span class="part">No project open</span>
  <!-- What the engine last said, where the bar does not say it already. -->
  <span class="part space"
    ><span class="status" class:unsaid={!drawnStatus(workspace.status)} role="status"
      >{workspace.status}</span
    ></span
  >
  {#if !offline.network || offline.newer}
    <span class="part net"><NetworkNote /></span>
  {/if}
  <a class="part counted" data-kind="link" href="/counted.html">What is counted</a>
  <span class="part engine"
    ><span>Zeff {workspace.engineVersion ?? "…"}</span><span class="where"
      >&#32;· in this browser</span
    ></span
  >
</footer>
{#if palette}
  <Palette {commands} onclose={() => (palette = false)} />
{/if}

<style>
  .work {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .held {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* The foot, as a project's: one bar of parts, each set off by a hairline. */
  .bottom {
    align-items: stretch;
    background: var(--softer);
    border-top: 1px solid var(--line);
    box-sizing: border-box;
    color: var(--ink-3);
    display: flex;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    height: 26px;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }
  .part {
    align-items: center;
    border-left: 1px solid var(--line);
    box-sizing: border-box;
    display: inline-flex;
    flex: none;
    padding: 0 12px;
  }
  .part:first-child {
    border-left: 0;
  }
  .space {
    flex: 1 1 0;
    justify-content: flex-end;
    min-width: 0;
  }
  .status {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status.unsaid {
    clip-path: inset(50%);
    height: 1px;
    position: absolute;
    width: 1px;
  }
  .engine {
    color: var(--ink-2);
    padding-right: 10px;
  }
  .where {
    white-space: pre;
  }
  @media (pointer: coarse) {
    .bottom {
      height: 38px;
    }
  }
</style>
