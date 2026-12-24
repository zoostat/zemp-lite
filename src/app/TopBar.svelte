<script lang="ts">
  // The top bar of a project (release 0.3.1, step 4; open decision #245): one bar of 38 pixels
  // with the mark, **Projects ▾**, the project and its file with whether it is saved, the field
  // of ⌘K, and the theme's word, Dark (release 0.4.1, step 4; open decision #425, point 4). The
  // field's key is in its tooltip. The places are the side menu (`SideMenu.svelte`). From
  // release 0.3.2, step 8 (open decision #263) the size of code text, Check and Run are no
  // longer here: they stand in the rows of the places that edit code, Script and Paper. Every
  // control is a word.
  //
  // From release 0.4.1, step 6 (open decision #403, points 1 to 3) the project's files are
  // reached from here, in every place. **Projects ▾** opens with **Files ▸**, whose list is
  // the tree of the project's files with **Find a file** at its head and **All files** at its
  // foot; then what is made and added (a script, a folder, files); then what is done with the
  // project as a whole. And the project's name is a button that opens the window of all its
  // files, as ⌘O does.
  //
  // With no project open (release 0.4.1, step 20b; open decision #433, as amended, point 3)
  // the bar has no project to name: **Projects ▾** lists a new project, the example projects
  // and all the projects, and the place shown, Help or Settings, is the heading a screen
  // reader finds.
  import type { TreeNode } from "../project/projects";
  import Logo from "../theme/Logo.svelte";
  import ThemeSwitch from "../theme/ThemeSwitch.svelte";
  import { deedOfKey, itemsOf, type Deed, type Row } from "./file-actions";
  import { exportKeys, openKeys } from "./keys";
  import RowMenu, { type RowAction } from "./RowMenu.svelte";
  import { PAPER, SETTINGS, fileTab } from "./views";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    onclose,
    onpalette,
    onexport,
    onrename,
    onreport,
    onnew,
    onadd,
    ondeed,
    none = null,
  }: {
    workspace: Workspace;
    onclose: () => void;
    onpalette: () => void;
    onexport: () => void;
    /** Rename the project, or `null` where it has no name of its own to change (Scratch). */
    onrename: (() => void) | null;
    onreport: () => void;
    /** Name a new script or folder, in its row of the window of all the files. */
    onnew: (kind: "script" | "folder") => void;
    /** Add files from the computer to the project's data. */
    onadd: () => void;
    /** Do to a file or a folder what an item of its menu, or its key, asks. */
    ondeed: (deed: Deed, row: Row) => void;
    /** With no project open: what **Projects ▾** then lists besides all the projects. */
    none?: { onnew: () => void; onexamples: () => void } | null;
  } = $props();

  // The keys as this computer writes them.
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);

  // The file the place shows: a script's in Script; in Paper the open paper's writing, or its
  // settings file while that is the source shown.
  const path = $derived(
    workspace.views.active === PAPER ? workspace.paperSource : workspace.activePath,
  );
  const buffer = $derived(path === null ? undefined : workspace.buffers[path]);
  const state = $derived(
    buffer?.readOnly ? "read only" : buffer === undefined || buffer.saved ? "saved" : "saving",
  );

  // The keys of Export project, where this browser leaves them to the app (#247, K4).
  const keys = exportKeys();

  /** The keys of the window of all the files, as this computer writes them. */
  const filesKeys = openKeys();

  /**
   * What a right-click on a file or a folder of **Files ▸** opens, and what its keys do
   * (release 0.4.1, step 7; open decision #394, points 1 and 5): the menu of its row in the
   * window of all the files, and F2, Delete, ⌘D, ⌘C and ⌘V.
   */
  function own(row: Row): Pick<RowAction, "context" | "pressed"> {
    const closed = row.kind === "file" ? workspace.closedWhy(row.path) : null;
    return {
      context: itemsOf(row, {
        opens: row.kind === "file" && closed === null,
        ...(closed === null ? {} : { closed }),
        copied: workspace.copiedFile,
      }).map((item) => ({
        id: `${item.deed}:${row.path}`,
        name: item.name,
        run: () => ondeed(item.deed, row),
        ...(item.keys === undefined ? {} : { keys: item.keys }),
        ...(item.why === undefined ? {} : { why: item.why }),
        ...(item.rule === true ? { rule: true } : {}),
      })),
      pressed: (event) => {
        const deed = deedOfKey(event);
        // ↵ presses the item itself, which opens a file and folds or unfolds a folder.
        if (deed === null || deed === "open") return null;
        ondeed(deed, row);
        // What is copied is pasted on another row of the list, which stays for it.
        return deed === "copy" ? "stay" : "close";
      },
    };
  }

  /** The files and folders of the project as the items of a tree, a folder's under it. */
  function tree(nodes: TreeNode[], depth: number): RowAction[] {
    return nodes.flatMap((node): RowAction[] => {
      if (node.kind === "folder") {
        const folded = workspace.views.folded.includes(node.path);
        return [
          {
            id: node.path,
            name: node.name,
            depth,
            unfolded: !folded,
            stays: true,
            run: () => workspace.toggleFolder(node.path),
            ...own({ path: node.path, kind: "folder" }),
          },
          ...(folded ? [] : tree(node.children, depth + 1)),
        ];
      }
      const closed = workspace.closedWhy(node.path);
      return [
        {
          id: node.path,
          name: node.name,
          // A file stands under its folder's name, past the folder's mark.
          depth: depth + 1,
          on:
            workspace.views.active === fileTab(node.path) ||
            (workspace.views.active === PAPER && workspace.views.paper.open === node.path),
          run: () => void workspace.open(node.path),
          ...(closed === null ? {} : { why: closed }),
          ...own({ path: node.path, kind: "file" }),
        },
      ];
    });
  }

  /** What **Files ▸** lists: a way to find a file, the tree, and the window of them all. */
  const files = $derived.by<RowAction[]>(() => {
    const listed = tree(workspace.tree, 0);
    const [first, ...rest] = listed;
    return [
      { id: "find:", name: "Find a file", run: () => workspace.openFiles() },
      ...(first === undefined ? [] : [{ ...first, rule: true }, ...rest]),
      {
        id: "all:",
        name: "All files",
        keys: filesKeys,
        rule: true,
        run: () => workspace.openFiles(),
      },
    ];
  });

  /**
   * What **Projects ▾** lists: the project's files; what is made in it and added to it; and
   * the projects, with what is done with this one as a whole.
   */
  const inProject = $derived<RowAction[]>([
    { name: "Files", sub: files, run: () => {} },
    { name: "New script", rule: true, run: () => onnew("script") },
    { name: "New folder", run: () => onnew("folder") },
    { name: "Add files", run: () => onadd() },
    { name: "All projects", rule: true, run: () => onclose() },
    { name: "Export project", run: () => onexport(), ...(keys === null ? {} : { keys }) },
    ...(onrename === null ? [] : [{ name: "Rename project", run: onrename }]),
    { name: "Report a problem", run: () => onreport() },
  ]);
  const projects = $derived<RowAction[]>(
    none !== null
      ? [
          { name: "New project", run: () => none.onnew() },
          { name: "Example projects", run: () => none.onexamples() },
          { name: "All projects", rule: true, run: () => onclose() },
        ]
      : inProject,
  );
</script>

<header class="top">
  <Logo size={20} />
  <RowMenu label="Projects" words="Projects ▾" actions={projects} />
  {#if none !== null}
    <h1 class="hid">{workspace.views.active === SETTINGS ? "Settings" : "Help"}</h1>
  {:else}
    <span class="where">
      <h1>
        <button
          class="name"
          data-kind="tool"
          title="All the files of {workspace.project.info.name} ({filesKeys})"
          aria-haspopup="dialog"
          aria-keyshortcuts="Meta+O Control+O"
          onclick={() => workspace.openFiles()}>{workspace.project.info.name}</button
        >
      </h1>
      {#if path !== null}
        <span class="file"
          >/ {path.split("/").at(-1)} ·
          <span class="state" class:saved={state === "saved"}>{state}</span></span
        >
      {/if}
    </span>
  {/if}
  <span class="gap"></span>
  <button
    class="search"
    data-kind="form"
    onclick={onpalette}
    aria-label="Commands"
    title="Every command of the window · {mac ? '⌘K' : 'Ctrl K'}"
    aria-keyshortcuts="Meta+K Control+K"><span>Search or run a command</span></button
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
  /* The place's name with no project open: for a screen reader, the bar showing none. */
  .hid {
    clip-path: inset(50%);
    height: 1px;
    overflow: hidden;
    position: absolute;
    white-space: nowrap;
    width: 1px;
  }
  h1 {
    display: inline;
    font-size: inherit;
    font-weight: inherit;
    margin: 0;
  }
  /* The project's name, a toolbar button of the sheet: heavier than the file after it. */
  .name {
    color: var(--ink);
    font-weight: 700;
    vertical-align: baseline;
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
  /* The field of ⌘K: a form button as wide as a field, its words grey until it is pressed and
     the key at its end. The sheet of the controls draws it. */
  .search {
    color: var(--ink-3);
    font-weight: 400;
    gap: 8px;
    margin-right: 4px;
    width: 232px;
  }
  .search span {
    flex: 1;
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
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
  }
</style>
