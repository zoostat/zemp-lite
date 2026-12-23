<script lang="ts">
  // The window of all the project's files (release 0.4.1, step 6; open decision #403, points
  // 3 and 4). It opens by ⌘O, by a press on the project's name in the top bar, and from
  // **Files ▸** of **Projects ▾**. The files are listed as the tree of their folders or the
  // one changed last first, each with its size and when it changed. What is typed in the
  // field finds a file by a part of its name, in any folder, the part marked. ↑ and ↓ move
  // over the rows, ↵ opens the one they are on, and Esc closes the window. A script, a paper,
  // a text file and a folder are made at its foot, and files added from the computer.
  //
  // From step 7 (open decision #394, points 1 to 3, 5 and 9) a right-click on a row opens the
  // menu of its **⋯** where the pointer is, and one on the empty part of the list the menu
  // of what is made in the project; a file's menu begins with **Open**; and the row the
  // keyboard is on answers F2, Delete, ⌘D, ⌘C and ⌘V (`file-actions.ts`).
  //
  // Until 0.4.1 the files were the Project pane at the left of Script and of Paper (#203).
  // The rows, their menus (#208), and the way a file is named, renamed, moved and deleted in
  // its own row are the pane's, and nothing of how a file is kept is changed.
  import { onDestroy, onMount, tick } from "svelte";
  import type { TreeNode } from "../project/projects";
  import { inside, placeOf } from "../project/files";
  import { changedAt, filesOf, find, latestFirst, type Found } from "./all-files";
  import { deedOfKey, itemsOf, refusal, type Deed } from "./file-actions";
  import { size } from "./format";
  import RowMenu, { type RowAction } from "./RowMenu.svelte";
  import { PAPER, fileTab } from "./views";
  import type { Making, Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  /** A file or a folder as a row has it: enough to name it and to say what can be done with it. */
  interface Listed {
    path: string;
    name: string;
    kind: "file" | "folder";
  }

  const project = $derived(workspace.project.info.name);
  const view = $derived(workspace.views.files);

  /** What is typed in the field: a part of a file's name. */
  let typed = $state("");
  /** The moment the window opened: what "today" and "yesterday" are counted from. */
  const now = Date.now();
  // The files are read again as the window opens: a run may have written some since.
  onMount(() => void workspace.refresh());

  // What had the keyboard before the window opened has it again when the window closes, where
  // it is still there and nothing else has taken it.
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  onDestroy(() => {
    void tick().then(() => {
      if (before?.isConnected === true && document.activeElement === document.body) before.focus();
    });
  });

  let chooser = $state<HTMLInputElement | null>(null);
  /** The folder the files chosen next are added into. */
  let into = $state("data");
  let list = $state<HTMLElement | null>(null);
  let field = $state<HTMLInputElement | null>(null);

  /** A script, a paper, a text file or a folder being named, in a row where it will stand (`workspace.making`). */
  const naming = $derived(workspace.making);
  let named = $state("");
  /** Why what was typed cannot be the name, as a sentence. */
  let refused = $state("");

  /** How the files are listed now: a folder is named where it will stand, which the tree shows. */
  const listing = $derived(naming?.kind === "folder" ? "tree" : view);

  /**
   * The files in one list, where they are not shown as the tree: those found by what is
   * typed, or all of them, the one changed last first. `null` while the tree is shown.
   */
  const flat = $derived.by<Found[] | null>(() => {
    if (typed.trim() !== "") return find(latestFirst(filesOf(workspace.tree)), typed);
    if (listing === "tree") return null;
    return find(latestFirst(filesOf(workspace.tree)), "");
  });

  /** Whether a file is one the app opens: to be written, set as a paper, shown as a picture, or read. */
  const opens = (path: string): boolean => workspace.opens(path);

  /** The rows the arrow keys go over, in the order they are drawn: every file, and in the tree every folder. */
  const stops = $derived.by<Listed[]>(() => {
    if (flat !== null) {
      return flat.map((one) => ({ path: one.row.path, name: one.row.name, kind: "file" as const }));
    }
    const found: Listed[] = [];
    const walk = (nodes: TreeNode[]): void => {
      for (const node of nodes) {
        found.push({ path: node.path, name: node.name, kind: node.kind });
        if (node.kind === "folder" && !workspace.views.folded.includes(node.path)) {
          walk(node.children);
        }
      }
    };
    walk(workspace.tree);
    return found;
  });
  /** The row the arrow keys were last moved to. */
  let moved = $state<string | null>(null);
  /**
   * The row the keys are on: the one they were moved to, or, until they are moved, the first
   * file of the list that opens, which is the one ↵ in the field opens.
   */
  const at = $derived(
    moved !== null && stops.some((one) => one.path === moved)
      ? moved
      : (stops.find((one) => one.kind === "file" && opens(one.path))?.path ?? null),
  );

  function close(): void {
    workspace.closeFiles();
  }

  /** The naming ended, made or given up: the next begins with an empty field. */
  function endNaming(): void {
    workspace.making = null;
    named = "";
    refused = "";
  }

  function name(kind: Making, parent: string): void {
    endNaming();
    typed = "";
    workspace.make(kind, parent);
  }

  async function make(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (naming === null) return;
    const problem =
      naming.kind === "script"
        ? await workspace.newScript(named, naming.parent)
        : naming.kind === "paper"
          ? await workspace.newPaper(named)
          : naming.kind === "text"
            ? await workspace.newText(named, naming.parent)
            : await workspace.newFolder(named, naming.parent);
    if (problem === null) {
      // A folder made is seen where it stands, in the tree; a file made is opened.
      if (naming.kind === "folder") workspace.setFilesView("tree");
      endNaming();
    } else refused = problem;
  }

  /** What the field of a thing being named is called, and what it shows while empty. */
  const NAMING: Record<Making, { label: string; hint: string }> = {
    script: { label: "The name of the new script", hint: "name.zeff" },
    paper: { label: "The name of the new paper", hint: "name.typ" },
    text: { label: "The name of the new text file", hint: "name.txt" },
    folder: { label: "The name of the new folder", hint: "name" },
  };

  function focus(node: HTMLInputElement | HTMLSelectElement | HTMLButtonElement): void {
    node.focus();
  }

  // A file or a folder being renamed or moved, in its own row (`workspace.asking`).
  /** What is typed as the new name, or chosen as the folder to move into. */
  let answer = $state("");
  /** Why that cannot be done, as a sentence. */
  let problem = $state("");
  $effect(() => {
    const asking = workspace.asking;
    problem = "";
    if (asking?.kind === "move") answer = moves(asking.path)[0] ?? "";
  });

  /** The folders a path may be moved into: not where it is, and for a folder not itself or what lies in it. */
  function moves(path: string): string[] {
    return workspace.folders.filter(
      (folder) =>
        folder !== placeOf(path).parent && folder !== path && !folder.startsWith(`${path}/`),
    );
  }

  /**
   * The name of what is renamed, as its row first shows it: the name without its ending
   * selected, ready to be typed over.
   */
  function stem(node: HTMLInputElement): void {
    answer = node.value;
    node.focus();
    const dot = node.value.lastIndexOf(".");
    node.setSelectionRange(0, dot > 0 ? dot : node.value.length);
  }

  async function answered(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const asking = workspace.asking;
    if (asking === null || asking.kind === "delete") return;
    const to =
      asking.kind === "rename"
        ? inside(placeOf(asking.path).parent, answer.trim())
        : inside(answer, placeOf(asking.path).name);
    const refusal = await workspace.moveTo(asking.path, to);
    if (refusal === null) workspace.asking = null;
    else problem = refusal;
  }

  async function deleted(path: string): Promise<void> {
    const refusal = await workspace.deleteAt(path);
    if (refusal === null) workspace.asking = null;
    else problem = refusal;
  }

  /** Escape in a row that asks gives the question up, and the window stays. */
  function leave(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      workspace.asking = null;
    }
  }

  function addInto(folder: string): void {
    into = folder;
    chooser?.click();
  }

  /** The project itself as a row: what is made in it, and pasted into it. */
  const whole = $derived<Listed>({ path: "", name: project, kind: "folder" });

  /**
   * Do to a row what an item of its menu, or its key, asks. What is named is named in this
   * window, where it will stand; files are chosen here; the rest is the workspace's. What
   * is refused says why, and nothing is done.
   */
  function does(deed: Deed, node: Listed): void {
    const why = refusal(deed, node);
    if (why !== null) {
      workspace.problem = why;
      return;
    }
    if (deed === "new-script") name("script", node.path === "" ? "scripts" : node.path);
    else if (deed === "new-paper") name("paper", node.path);
    else if (deed === "new-text") name("text", node.path);
    else if (deed === "new-folder") name("folder", node.path);
    else if (deed === "add") addInto(node.path === "" ? "data" : node.path);
    else workspace.act(deed, node);
  }

  /** What can be done with a row: the items of its menu, in order (`file-actions.ts`). */
  function actionsOf(node: Listed): RowAction[] {
    const closed = workspace.closedWhy(node.path);
    return itemsOf(node, {
      opens: node.kind === "file" && closed === null,
      ...(closed === null ? {} : { closed }),
      copied: workspace.copiedFile,
    }).map((item) => ({
      name: item.name,
      run: () => does(item.deed, node),
      ...(item.keys === undefined ? {} : { keys: item.keys }),
      ...(item.why === undefined ? {} : { why: item.why }),
      ...(item.rule === true ? { rule: true } : {}),
    }));
  }

  /** The menu a right-click opens, where the pointer is; and the row it is the menu of. */
  let pointer = $state<ReturnType<typeof RowMenu> | null>(null);
  let pointed = $state<Listed | null>(null);

  /** A right-click on a row: its menu, where the pointer is. */
  function menuAt(event: MouseEvent, node: Listed): void {
    event.preventDefault();
    event.stopPropagation();
    const line = event.currentTarget as HTMLElement;
    const row = line.querySelector<HTMLElement>(".row");
    // From the keyboard the event has no place of its own: the menu opens under the row.
    const box = line.getBoundingClientRect();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    pointed = node;
    pointer?.showAt(
      keyboard ? box.left + 24 : event.clientX,
      keyboard ? box.bottom : event.clientY,
      row,
    );
  }

  /** A right-click on the empty part of the list: what is made in the project. */
  function menuOfAll(event: MouseEvent): void {
    // A field keeps the menu the browser gives it: what is copied is pasted from there.
    if ((event.target as HTMLElement).closest("form, [data-row]") !== null) return;
    event.preventDefault();
    pointed = whole;
    pointer?.showAt(event.clientX, event.clientY, field);
  }

  /**
   * The files chosen are taken, with the folder they were chosen for, before anything waits:
   * the chooser and the folder are then free for the next choice, which may come while these
   * are still being written. (Read after the wait, a second choice went into the first's
   * folder, and emptying the chooser could cut the second short.)
   */
  async function chosen(): Promise<void> {
    const files = [...(chooser?.files ?? [])];
    const folder = into;
    into = "data";
    if (chooser !== null) chooser.value = "";
    if (files.length > 0) await workspace.addFiles(files, folder);
  }

  /** Whether a file is the one its place shows now. */
  const shown = (path: string): boolean =>
    workspace.views.active === fileTab(path) ||
    (workspace.views.active === PAPER && workspace.views.paper.open === path);

  /**
   * Move the keys one row up or down: the row is marked, has the keyboard, and is brought
   * into view. ↑ from the first row goes back to the field.
   */
  function step(by: 1 | -1): void {
    if (stops.length === 0) return;
    const here = stops.findIndex((one) => one.path === at);
    if (by === -1 && here <= 0 && document.activeElement !== field) {
      field?.focus();
      return;
    }
    moved = stops[Math.max(0, Math.min(stops.length - 1, here + by))]?.path ?? null;
    void tick().then(() => {
      const row = list?.querySelector<HTMLElement>("[data-at]");
      row?.focus();
      row?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }

  function keys(event: KeyboardEvent): void {
    // A row that asks, and a menu, answer their own keys.
    if (event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (target.closest("form, [role='menu'], .confirm") !== null) {
      return;
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      step(event.key === "ArrowDown" ? 1 : -1);
    } else if (target === field) {
      // In the field ↵ opens the file the keys are on; every other key is the field's own.
      if (event.key === "Enter" && at !== null) {
        event.preventDefault();
        const on = stops.find((one) => one.path === at);
        if (on !== undefined) does("open", on);
      }
    } else {
      // The keys of the row the keyboard is on.
      const path = target.closest<HTMLElement>("[data-row]")?.dataset["row"];
      const on = stops.find((one) => one.path === path);
      if (on === undefined) return;
      const deed = deedOfKey(event);
      if (deed === null) {
        // What is typed on a row is typed in the field: a letter finds a file.
        const letter =
          event.key.length === 1 &&
          event.key !== " " &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey;
        if (letter) field?.focus();
        return;
      }
      // ↵ presses the row itself, which opens a file and folds or unfolds a folder.
      if (deed === "open") return;
      event.preventDefault();
      moved = on.path;
      does(deed, on);
    }
  }

  // When a question asked in a row ends, the keyboard is on the row the keys are on again,
  // or in the field, where nothing else has taken it.
  let busy = false;
  $effect(() => {
    const now = workspace.asking !== null || workspace.making !== null;
    if (busy && !now) {
      void tick().then(() => {
        if (document.activeElement !== document.body) return;
        (list?.querySelector<HTMLElement>("[data-at]") ?? field)?.focus();
      });
    }
    busy = now;
  });
</script>

<!-- The row in which a new script, paper, text file or folder is named, where it will stand. -->
{#snippet namingRow(depth: number)}
  {#if naming !== null}
    <li>
      <form class="naming" style:padding-left="{26 + depth * 18}px" onsubmit={make}>
        <input
          class="mono"
          data-kind="field"
          bind:value={named}
          use:focus
          aria-label={NAMING[naming.kind].label}
          placeholder={NAMING[naming.kind].hint}
          autocomplete="off"
          spellcheck="false"
          maxlength="120"
          oninput={() => (refused = "")}
          onkeydown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              endNaming();
            }
          }}
        />
        <button data-kind="form" type="submit">Create</button>
        <button data-kind="form" type="button" onclick={endNaming}>Cancel</button>
      </form>
      {#if refused}<p class="refused" role="alert">{refused}</p>{/if}
    </li>
  {/if}
{/snippet}

<!-- The row of a file or a folder being renamed or moved: the answer is given where it stands. -->
{#snippet askingRow(node: Listed, depth: number)}
  {@const asking = workspace.asking}
  {#if asking !== null && asking.path === node.path && asking.kind !== "delete"}
    <form
      class="naming"
      style:padding-left="{(node.kind === 'folder' ? 8 : 26) + depth * 18}px"
      onsubmit={answered}
    >
      {#if asking.kind === "rename"}
        <input
          class="mono"
          data-kind="field"
          value={node.name}
          use:stem
          aria-label="The new name of {node.name}"
          autocomplete="off"
          spellcheck="false"
          maxlength="120"
          oninput={(event) => {
            answer = event.currentTarget.value;
            problem = "";
          }}
          onkeydown={leave}
        />
        <button data-kind="form" type="submit">Rename</button>
      {:else}
        <select
          data-kind="field"
          bind:value={answer}
          use:focus
          aria-label="The folder to move {node.name} into"
          onkeydown={leave}
          onchange={() => (problem = "")}
        >
          {#each moves(node.path) as folder (folder)}
            <option value={folder}>{folder === "" ? "the project's own folder" : folder}</option>
          {/each}
        </select>
        <button data-kind="form" type="submit">Move</button>
      {/if}
      <button data-kind="form" type="button" onclick={() => (workspace.asking = null)}
        >Cancel</button
      >
    </form>
    {#if problem}<p class="refused" role="alert">{problem}</p>{/if}
  {:else if asking !== null && asking.path === node.path}
    <!-- A deletion is asked once, in the row: what goes, and that it cannot be brought back. -->
    {@const files = workspace.filesAt(node.path)}
    <div
      class="confirm"
      role="group"
      aria-label="Delete {node.name}?"
      style:padding-left="{(node.kind === 'folder' ? 8 : 26) + depth * 18}px"
    >
      <p>
        Delete <span class="mono">{node.name}</span>{node.kind === "file" || files === 0
          ? ""
          : files === 1
            ? " and the file in it"
            : ` and the ${files} files in it`}? It cannot be brought back.
      </p>
      <button data-kind="form" data-danger onkeydown={leave} onclick={() => void deleted(node.path)}
        >Delete</button
      >
      <button data-kind="form" use:focus onkeydown={leave} onclick={() => (workspace.asking = null)}
        >Keep</button
      >
    </div>
    {#if problem}<p class="refused" role="alert">{problem}</p>{/if}
  {/if}
{/snippet}

<!-- A file's size and when it changed, at the end of its row. -->
{#snippet facts(bytes: number, changed: number | null)}
  <em class="size">{size(bytes)}</em>
  <em class="when">{changedAt(changed, now)}</em>
{/snippet}

{#snippet rows(nodes: TreeNode[], depth: number, path: string)}
  <ul>
    {#if naming !== null && naming.parent === path}
      {@render namingRow(depth)}
    {/if}
    {#each nodes as node (node.path)}
      <li>
        {#if node.kind === "folder"}
          {@const folded = workspace.views.folded.includes(node.path)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="line" data-row={node.path} oncontextmenu={(event) => menuAt(event, node)}>
            <button
              class="row"
              data-kind="row"
              data-at={at === node.path ? "" : undefined}
              style:padding-left="{8 + depth * 18}px"
              aria-expanded={!folded}
              onclick={() => workspace.toggleFolder(node.path)}
            >
              <span class="chevron" class:open={!folded} aria-hidden="true">›</span>
              <span class="name">{node.name}</span>
              {#if node.children.length === 0}<em class="when">empty</em>{/if}
            </button>
            <RowMenu label="Actions for {node.path}" actions={actionsOf(node)} />
          </div>
          {@render askingRow(node, depth)}
          {#if !folded}
            {@render rows(node.children, depth + 1, node.path)}
          {/if}
        {:else}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="line" data-row={node.path} oncontextmenu={(event) => menuAt(event, node)}>
            {#if opens(node.path)}
              <button
                class="row file"
                data-kind="row"
                data-on={shown(node.path) ? "" : undefined}
                data-at={at === node.path ? "" : undefined}
                style:padding-left="{26 + depth * 18}px"
                onclick={() => void workspace.open(node.path)}
              >
                <span class="name">{node.name}</span>
                {@render facts(node.size, node.changed ?? null)}
              </button>
            {:else}
              <!-- A file that is not opened is no button; the arrow keys reach it, for its own keys. -->
              <div
                class="row file plain"
                tabindex="-1"
                title={workspace.closedWhy(node.path)}
                data-at={at === node.path ? "" : undefined}
                style:padding-left="{26 + depth * 18}px"
              >
                <span class="name">{node.name}</span>
                {@render facts(node.size, node.changed ?? null)}
              </div>
            {/if}
            <RowMenu label="Actions for {node.path}" actions={actionsOf(node)} />
          </div>
          {@render askingRow(node, depth)}
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

<!-- A file in the one list: its name, the part found marked, then its folder. -->
{#snippet words(found: Found)}
  {@const name = found.row.name}
  <span class="name"
    >{name.slice(0, found.at)}{#if found.length > 0}<mark
        >{name.slice(found.at, found.at + found.length)}</mark
      >{/if}{name.slice(found.at + found.length)}</span
  >
  <span class="in">{found.row.folder}</span>
  {@render facts(found.row.size, found.row.changed)}
{/snippet}

<!-- A press outside the window closes it; the keyboard closes it with Escape. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" onclick={(event) => event.target === event.currentTarget && close()}>
  <div
    class="box"
    role="dialog"
    aria-modal="true"
    aria-label="All the files of {project}"
    tabindex="-1"
    data-testid="files"
    onkeydown={keys}
  >
    <header>
      <h2 title={project}>{project}</h2>
      <span class="views" role="group" aria-label="How the files are listed">
        <button
          data-kind="view"
          aria-pressed={listing === "tree"}
          title="The files in their folders"
          onclick={() => workspace.setFilesView("tree")}>Tree</button
        >
        <button
          data-kind="view"
          aria-pressed={listing === "latest"}
          title="Every file in one list, the one changed last at the top"
          onclick={() => workspace.setFilesView("latest")}>Latest first</button
        >
      </span>
      <span class="gap"></span>
      <input
        class="find"
        data-kind="field"
        bind:this={field}
        bind:value={typed}
        use:focus
        oninput={() => (moved = null)}
        placeholder="Find a file"
        aria-label="Find a file"
        aria-controls="files-list"
        title="A part of a file's name, in any folder"
        autocomplete="off"
        spellcheck="false"
      />
      <button data-kind="tool" onclick={close}>Close</button>
    </header>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="list"
      id="files-list"
      bind:this={list}
      data-view={flat === null ? "tree" : "list"}
      oncontextmenu={menuOfAll}
    >
      {#if flat === null}
        {@render rows(workspace.tree, 0, "")}
      {:else}
        <ul>
          {#if naming !== null}
            {@render namingRow(0)}
          {/if}
          {#each flat as found (found.row.path)}
            {@const row = found.row}
            {@const node = { path: row.path, name: row.name, kind: "file" as const }}
            <li>
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div class="line" data-row={row.path} oncontextmenu={(event) => menuAt(event, node)}>
                {#if opens(row.path)}
                  <button
                    class="row file flat"
                    data-kind="row"
                    data-on={shown(row.path) ? "" : undefined}
                    data-at={at === row.path ? "" : undefined}
                    onclick={() => void workspace.open(row.path)}
                  >
                    {@render words(found)}
                  </button>
                {:else}
                  <div
                    class="row file plain flat"
                    tabindex="-1"
                    title={workspace.closedWhy(row.path)}
                    data-at={at === row.path ? "" : undefined}
                  >
                    {@render words(found)}
                  </div>
                {/if}
                <RowMenu label="Actions for {row.path}" actions={actionsOf(node)} />
              </div>
              {@render askingRow(node, 0)}
            </li>
          {:else}
            <li class="none" role="status">
              {#if typed.trim() === ""}
                The project has no files yet.
              {:else}
                No file has <span class="mono">{typed.trim()}</span> in its name.
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
    {#if workspace.problem}<p class="problem" role="alert">{workspace.problem}</p>{/if}
    {#if workspace.named !== null}
      <!-- Scripts that name a path no longer there: said, each a way to its place, none rewritten. -->
      <div
        class="named"
        role="group"
        aria-label="Scripts that name what is no longer there"
        aria-live="polite"
        data-testid="named"
      >
        <p>
          <span class="mono">{workspace.named.was}</span> is named in
          {workspace.named.where.length === 1 ? "a line" : `${workspace.named.where.length} lines`} of
          the project's scripts, which {workspace.named.where.length === 1 ? "is" : "are"} not changed:
        </p>
        <ul>
          {#each workspace.named.where as place (`${place.script}:${place.line}`)}
            <li>
              <button data-kind="link" onclick={() => void workspace.goTo(place.script, place.line)}
                >{place.script}, line {place.line}</button
              >
            </li>
          {/each}
        </ul>
        <button data-kind="tool" onclick={() => (workspace.named = null)}>Dismiss</button>
      </div>
    {/if}
    <RowMenu
      bare
      bind:this={pointer}
      label={pointed === null || pointed.path === ""
        ? "Actions for the project's files"
        : `Actions for ${pointed.path}`}
      actions={pointed === null ? [] : actionsOf(pointed)}
    />
    <footer>
      {#each actionsOf(whole).filter((action) => action.name !== "Paste") as action (action.name)}
        <button data-kind="tool" onclick={action.run}>{action.name}</button>
      {/each}
      {#if workspace.copiedFile !== null}
        <span class="copied" role="status" data-testid="copied-file"
          ><span class="mono">{placeOf(workspace.copiedFile).name}</span> is copied</span
        >
      {/if}
      <input
        bind:this={chooser}
        type="file"
        multiple
        hidden
        onchange={chosen}
        aria-label="Data files to add"
      />
    </footer>
  </div>
</div>

<style>
  /* The window stands in the middle of a veil, with no transform on it: the menus of its rows
     are placed by the window's own corners, which a transform would move. */
  .veil {
    align-items: flex-start;
    background: rgb(0 0 0 / 0.25);
    display: flex;
    inset: 0;
    justify-content: center;
    padding-top: 8vh;
    position: fixed;
    z-index: 40;
  }
  .box {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    display: flex;
    flex-direction: column;
    height: min(460px, 84vh);
    max-width: 94vw;
    outline: none;
    width: 620px;
  }
  header,
  footer {
    align-items: center;
    display: flex;
    flex: none;
    gap: 6px;
    padding: 8px 10px;
  }
  header {
    border-bottom: 1px solid var(--line);
  }
  footer {
    border-top: 1px solid var(--line);
    gap: 2px;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 8px 0 6px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .views {
    display: flex;
    flex: none;
    gap: 2px;
  }
  .gap {
    flex: 1;
  }
  .find {
    flex: 0 1 170px;
    min-width: 90px;
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 6px 8px;
  }
  .naming {
    align-items: center;
    display: flex;
    gap: 4px;
    height: 34px;
    padding-right: 4px;
  }
  /* The field, the list of folders and the buttons of a row that asks are drawn by the sheet
     of the controls (release 0.4.1, step 2; open decision #425): fields and form buttons.
     Here they are only placed. */
  .naming input,
  .naming select {
    flex: 1;
    min-width: 0;
  }
  .confirm {
    align-items: center;
    background: var(--soft);
    border-radius: var(--corner);
    display: flex;
    flex-wrap: wrap;
    gap: 2px 4px;
    margin: 2px 0 4px;
    padding-bottom: 6px;
    padding-right: 6px;
    padding-top: 6px;
  }
  .confirm p {
    color: var(--ink);
    flex: 1 1 100%;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.4;
    margin: 0 0 2px;
    overflow-wrap: anywhere;
  }
  .named {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    max-height: 32%;
    overflow: auto;
    padding: 10px 16px 10px;
  }
  .named p {
    margin: 0 0 4px;
    overflow-wrap: anywhere;
  }
  .named ul {
    margin: 0 0 4px;
  }
  .named li button {
    overflow-wrap: anywhere;
    text-align: left;
  }
  .refused {
    color: var(--warning);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.4;
    margin: 0;
    padding: 0 8px 6px 26px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .line {
    align-items: center;
    display: flex;
    gap: 2px;
  }
  .line .row {
    flex: 1;
    min-width: 0;
  }
  /* A row of the list: a row of the sheet of the controls where it is pressed, the open file
     marked by the line at its left. A file that cannot be opened is a row in grey. */
  .row {
    align-items: center;
    box-sizing: border-box;
    display: flex;
    gap: 7px;
    height: 30px;
    padding-right: 8px;
    text-align: left;
    white-space: nowrap;
    width: 100%;
  }
  .row.flat {
    padding-left: 10px;
  }
  div.row {
    color: var(--ink-2);
  }
  /* A file that is not opened, while the arrow keys are on it. */
  div.row[data-at] {
    background: var(--hover);
  }
  /* What is copied, said at the foot's end. */
  .copied {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: auto;
    min-width: 0;
    overflow: hidden;
    padding: 0 6px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* On the ground of a row pointed at, or of the row the arrow keys are on, a file's facts and
     a folder's mark are set a shade darker: at their usual grey they stood at 4.47 to 1 there
     in the light theme. */
  button.row:hover em,
  button.row:hover .in,
  button.row[data-at] em,
  button.row[data-at] .in,
  button.row:hover .chevron {
    color: var(--ink-2);
  }
  .row .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* In the one list a file's name and its folder are two columns, the folder in grey. */
  .row.flat .name {
    flex: 1 1 0;
    min-width: 0;
  }
  .row .in {
    color: var(--ink-3);
    flex: 0 0 26%;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* A file's size and when it changed: two columns at the row's end, the same in every row. */
  .row em {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-style: normal;
    font-weight: 400;
    text-align: right;
  }
  .row .size {
    margin-left: auto;
    width: calc(58px * var(--ui-scale, 1));
  }
  .row.flat .size {
    margin-left: 0;
  }
  .row > em:only-of-type {
    margin-left: auto;
  }
  .row .when {
    width: calc(82px * var(--ui-scale, 1));
  }
  /* The part of a name that was typed: heavier, in the accent, on no ground of its own. */
  mark {
    background: none;
    color: var(--accent);
    font-weight: 700;
  }
  .chevron {
    color: var(--ink-3);
    display: inline-block;
    text-align: center;
    transition: transform 0.12s;
    width: 11px;
  }
  .chevron.open {
    transform: rotate(90deg);
  }
  .none {
    color: var(--ink-2);
    padding: 8px 10px;
  }
  .problem {
    color: var(--warning);
    flex: none;
    margin: 0;
    padding: 6px 16px;
  }
</style>
