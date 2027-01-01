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
  // From step 8 (open decision #394, points 4 and 6) a ⇧-click and a ⌘-click choose several
  // rows, which are moved or deleted together after one question that counts them; a row, or
  // the rows chosen, dragged onto a folder move there; and files dragged from the computer
  // onto a folder are added there (`several.ts`).
  //
  // Until 0.4.1 the files were the Project pane at the left of Script and of Paper (#203).
  // The rows, their menus (#208), and the way a file is named, renamed, moved and deleted in
  // its own row are the pane's, and nothing of how a file is kept is changed.
  import { onDestroy, onMount, tick } from "svelte";
  import type { TreeNode } from "../project/projects";
  import { fixed, inside, own, placeOf, topmost } from "../project/files";
  import { changedAt, filesOf, find, latestFirst, type Found } from "./all-files";
  import { deedOfKey, itemsOf, refusal, type Deed } from "./file-actions";
  import { noteOf, roomWords, whatOf, whenOf } from "./deleted-words";
  import { comparedWords, headOf, listWords, momentOf, rowOf } from "./versions-words";
  import {
    WHY,
    changeName,
    changedWords,
    leftWords,
    linesWords,
    pieces,
    wouldWords,
  } from "./naming-words";
  import { size } from "./format";
  import { isMac } from "./mac";
  import { ROWS, carried, dropped, question, rangeOf, takes, toggled } from "./several";
  import RowMenu, { type RowAction } from "./RowMenu.svelte";
  import { PAPER, fileTab } from "./views";
  import type { Making, Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  /** How many of the lines that name a path the note lists before it counts the rest. */
  const LISTED = 20;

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
  // What is in Recently deleted is counted again too: a thing may have had its 30 days.
  onMount(() => {
    void workspace.refresh();
    void workspace.countDeleted();
  });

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

  // Recently deleted (release 0.5, step 34; open decision #394, point 7): the window shows
  // it in place of the files, each thing with **Put back** and **Delete for good**.
  /** The thing of Recently deleted asked whether it is to go for good, by its folder's name. */
  let goingForGood = $state<string | null>(null);
  /** Whether **Empty** has been pressed and is asked once more. */
  let emptying = $state(false);
  /** Why a thing could not be put back, as a sentence. */
  let notBack = $state("");

  function backToFiles(): void {
    workspace.leaveVersions();
    workspace.deletedShown = false;
    workspace.deletedSaid = "";
    goingForGood = null;
    emptying = false;
    notBack = "";
  }

  async function putBack(id: string): Promise<void> {
    goingForGood = null;
    emptying = false;
    notBack = (await workspace.putBack(id)) ?? "";
  }

  async function forGood(id: string): Promise<void> {
    goingForGood = null;
    notBack = "";
    await workspace.deleteForGood(id);
  }

  async function emptyAll(): Promise<void> {
    emptying = false;
    notBack = "";
    await workspace.emptyDeleted();
  }

  /** Escape in a question of Recently deleted gives the question up. */
  function leaveDeleted(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      goingForGood = null;
      emptying = false;
    }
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
      imports: workspace.imports(node.path),
      copied: workspace.copiedFile,
    }).map((item) => ({
      name: item.name,
      run: () => does(item.deed, node),
      ...(item.keys === undefined ? {} : { keys: item.keys }),
      ...(item.why === undefined ? {} : { why: item.why }),
      ...(item.rule === true ? { rule: true } : {}),
    }));
  }

  // Several rows chosen together (step 8; open decision #394, point 6).
  /** The rows a ⇧-click or a ⌘-click chose, by their paths. */
  let picked = $state<string[]>([]);
  /** The row the choosing began at: a ⇧-click chooses from it. */
  let began = $state<string | null>(null);
  /** The rows chosen that are drawn now, in the order they were chosen. */
  const several = $derived(picked.filter((path) => stops.some((one) => one.path === path)));
  /** What the chosen rows are asked together: the folder to move into, or whether to delete. */
  let together = $state<"move" | "delete" | null>(null);
  let into2 = $state("");
  /** Why the several cannot be moved or deleted, as a sentence. */
  let unable = $state("");

  /** The folders the chosen rows may all be moved into. */
  const targets = $derived(workspace.folders.filter((folder) => takes(folder, topmost(several))));
  /** The chosen rows as the question before a deletion counts them. */
  const counted = $derived(
    topmost(several).map((path) => {
      const kind = stops.find((one) => one.path === path)?.kind ?? "file";
      return { kind, files: kind === "folder" ? workspace.filesAt(path) : 1 };
    }),
  );

  function clear(): void {
    picked = [];
    began = null;
    together = null;
    unable = "";
  }

  /**
   * What was asked of the chosen rows is done, and they are chosen no more. The rows leave
   * the list before the answer comes, so a row may be chosen meanwhile: it stays chosen.
   */
  function finished(asked: readonly string[]): void {
    if (picked.every((path) => asked.includes(path))) clear();
    else picked = picked.filter((path) => !asked.includes(path));
  }

  /** Where a choosing with ⇧ begins: the row it began at while that row is drawn, or the row the keys are on. */
  function origin(): string | null {
    return began !== null && stops.some((one) => one.path === began) ? began : at;
  }

  /** A row that takes the keyboard (by Tab, or by a press) is the row the keys are on. */
  function onto(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    if (!target.classList.contains("row")) return;
    const path = target.closest<HTMLElement>("[data-row]")?.dataset["row"];
    if (path !== undefined) moved = path;
  }

  /**
   * A press on a row. With ⇧ it chooses from where the choosing began to this row; with ⌘
   * (Ctrl on Windows and Linux) it adds this row, or takes it out; alone it opens a file, and
   * folds or unfolds a folder, as before, and nothing stays chosen.
   */
  function pressed(event: MouseEvent, node: Listed): void {
    const command = isMac() ? event.metaKey : event.ctrlKey;
    if (event.shiftKey || command) {
      const from = origin();
      picked = event.shiftKey
        ? rangeOf(
            stops.map((one) => one.path),
            from,
            node.path,
          )
        : toggled(several, node.path);
      began = event.shiftKey ? from : node.path;
      moved = node.path;
      together = null;
      unable = "";
      return;
    }
    clear();
    began = node.path;
    if (node.kind === "folder") workspace.toggleFolder(node.path);
    else if (opens(node.path)) void workspace.openFile(node.path);
  }

  function askTogether(what: "move" | "delete"): void {
    unable = "";
    into2 = targets[0] ?? "";
    together = what;
  }

  async function moveTogether(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const asked = several;
    const refusal = await workspace.moveSeveral(asked, into2);
    if (refusal === null) finished(asked);
    else unable = refusal;
  }

  async function deleteTogether(): Promise<void> {
    const asked = several;
    const refusal = await workspace.deleteSeveral(asked);
    if (refusal === null) finished(asked);
    else unable = refusal;
  }

  /** Escape in the question asked of several gives it up; the rows stay chosen. */
  function leaveTogether(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      together = null;
      unable = "";
    }
  }

  /** What is done with the rows chosen together: the items of their menu. */
  const togetherActions: RowAction[] = [
    { name: "Move to", run: () => askTogether("move") },
    { name: "Delete", run: () => askTogether("delete") },
  ];

  // Rows dragged (step 8; open decision #394, point 4).
  /** The paths being dragged from this window; none while nothing is. */
  let dragging = $state<string[]>([]);
  /** The folder the drag is over, where it may be dropped. */
  let over = $state<string | null>(null);

  /** A row may be dragged unless the engine and Zemp open it by its name. */
  const drags = (path: string): boolean => !fixed(path) && !own(path);

  /** A drag begins on a row: it carries the row, or the rows chosen where it is one of them. */
  function dragStart(event: DragEvent, node: Listed): void {
    const paths =
      several.length > 1 && several.includes(node.path) ? topmost(several) : [node.path];
    dragging = paths;
    event.dataTransfer?.setData(ROWS, carried(paths));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  }

  function dragEnd(): void {
    dragging = [];
    over = null;
  }

  /** What a folder is given by a drag over it: rows of the project, files of the computer, or nothing it takes. */
  function given(event: DragEvent, folder: string): "rows" | "files" | null {
    const types = [...(event.dataTransfer?.types ?? [])];
    if (types.includes(ROWS)) {
      return dragging.length === 0 || takes(folder, dragging) ? "rows" : null;
    }
    return types.includes("Files") && !own(folder) ? "files" : null;
  }

  function dragOver(event: DragEvent, folder: string): void {
    const kind = given(event, folder);
    if (kind === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = kind === "rows" ? "move" : "copy";
    over = folder;
  }

  function dragLeave(event: DragEvent, folder: string): void {
    const line = event.currentTarget as HTMLElement;
    if (over === folder && !line.contains(event.relatedTarget as Node | null)) over = null;
  }

  /** Rows dropped on a folder move there, all or none; files of the computer are added there. */
  async function drop(event: DragEvent, folder: string): Promise<void> {
    const kind = given(event, folder);
    over = null;
    if (kind === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (kind === "rows") {
      const paths = dropped(event.dataTransfer?.getData(ROWS) ?? "");
      dragging = [];
      if (paths === null) return;
      const refusal = await workspace.moveSeveral(paths, folder);
      if (refusal === null) finished(paths);
      else workspace.problem = refusal;
    } else {
      const files = [...(event.dataTransfer?.files ?? [])];
      if (files.length === 0) return;
      await workspace.addFiles(files, folder);
      workspace.unfoldFolder(folder);
    }
  }

  /**
   * A file of the computer dropped beside the folders is not opened by the browser in the
   * app's place: the window takes the drop and does nothing with it.
   */
  function dropBeside(event: DragEvent): void {
    if ([...(event.dataTransfer?.types ?? [])].includes("Files")) {
      event.preventDefault();
      if (event.type === "dragover" && event.dataTransfer) event.dataTransfer.dropEffect = "none";
    }
  }

  /** The menu a right-click opens, where the pointer is; and the row it is the menu of. */
  let pointer = $state<ReturnType<typeof RowMenu> | null>(null);
  let pointed = $state<Listed | null>(null);
  /** Whether that menu is of the rows chosen together. */
  let pointedSeveral = $state(false);

  /** A right-click on a row: its menu, where the pointer is; on one of several chosen, theirs. */
  function menuAt(event: MouseEvent, node: Listed): void {
    event.preventDefault();
    event.stopPropagation();
    pointedSeveral = several.length > 1 && several.includes(node.path);
    if (!pointedSeveral) clear();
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
    pointedSeveral = false;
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
      // Escape closes one thing at a time: a version compared, then the versions or Recently
      // deleted, then the window.
      if (workspace.versionCompared !== null) workspace.leaveCompare();
      else if (workspace.deletedShown || workspace.versionsShown !== null) backToFiles();
      else close();
    } else if (
      workspace.deletedShown ||
      workspace.versionsShown !== null ||
      target.closest("form, [role='menu'], .confirm") !== null
    ) {
      return;
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const by = event.key === "ArrowDown" ? 1 : -1;
      if (event.shiftKey && target !== field && target.closest("[data-row]") !== null) {
        // ⇧↓ and ⇧↑ choose from where the choosing began to the row the keys go to.
        const from = origin();
        const here = stops.findIndex((one) => one.path === at);
        const to = stops[Math.max(0, Math.min(stops.length - 1, here + by))]?.path ?? null;
        if (to === null) return;
        moved = to;
        began = from;
        picked = rangeOf(
          stops.map((one) => one.path),
          from,
          to,
        );
        void tick().then(() => list?.querySelector<HTMLElement>("[data-at]")?.focus());
      } else {
        clear();
        began = null;
        step(by);
      }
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
      // Delete on one of several chosen asks of them all, once.
      if (deed === "delete" && several.length > 1 && several.includes(on.path)) {
        askTogether("delete");
      } else does(deed, on);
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
    <!-- A deletion is asked once, in the row: what goes, and where it is kept (step 34). -->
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
            : ` and the ${files} files in it`}? It goes to Recently deleted for 30 days.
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

<!-- A sentence with its paths set as code, where it writes them between backticks. -->
{#snippet coded(text: string)}
  {#each text.split("`") as part, at (at)}{#if at % 2 === 1}<span class="mono">{part}</span
      >{:else}{part}{/if}{/each}
{/snippet}

<!-- That a row is one of those chosen together, for a screen reader: the eye has its ground. -->
{#snippet heard(path: string)}
  {#if several.includes(path)}<span class="heard">, chosen</span>{/if}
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
          <div
            class="line"
            data-row={node.path}
            data-drop={over === node.path ? "" : undefined}
            draggable={drags(node.path)}
            ondragstart={(event) => dragStart(event, node)}
            ondragend={dragEnd}
            ondragover={(event) => dragOver(event, node.path)}
            ondragleave={(event) => dragLeave(event, node.path)}
            ondrop={(event) => void drop(event, node.path)}
            oncontextmenu={(event) => menuAt(event, node)}
          >
            <button
              class="row"
              data-kind="row"
              data-at={at === node.path ? "" : undefined}
              data-chosen={several.includes(node.path) ? "" : undefined}
              style:padding-left="{8 + depth * 18}px"
              aria-expanded={!folded}
              onclick={(event) => pressed(event, node)}
            >
              <span class="chevron" class:open={!folded} aria-hidden="true">›</span>
              <span class="name">{node.name}</span>
              {#if node.children.length === 0}<em class="when">empty</em>{/if}
              {@render heard(node.path)}
            </button>
            <RowMenu label="Actions for {node.path}" actions={actionsOf(node)} />
          </div>
          {@render askingRow(node, depth)}
          {#if !folded}
            {@render rows(node.children, depth + 1, node.path)}
          {/if}
        {:else}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class="line"
            data-row={node.path}
            draggable={drags(node.path)}
            ondragstart={(event) => dragStart(event, node)}
            ondragend={dragEnd}
            oncontextmenu={(event) => menuAt(event, node)}
          >
            {#if opens(node.path)}
              <button
                class="row file"
                data-kind="row"
                data-on={shown(node.path) ? "" : undefined}
                data-at={at === node.path ? "" : undefined}
                data-chosen={several.includes(node.path) ? "" : undefined}
                style:padding-left="{26 + depth * 18}px"
                onclick={(event) => pressed(event, node)}
              >
                <span class="name">{node.name}</span>
                {@render facts(node.size, node.changed ?? null)}
                {@render heard(node.path)}
              </button>
            {:else}
              <!-- A file that is not opened is no button; the arrow keys reach it, for its own
                   keys, and a ⇧-click or a ⌘-click chooses it. -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div
                class="row file plain"
                tabindex="-1"
                title={workspace.closedWhy(node.path)}
                data-at={at === node.path ? "" : undefined}
                data-chosen={several.includes(node.path) ? "" : undefined}
                style:padding-left="{26 + depth * 18}px"
                onclick={(event) => pressed(event, node)}
              >
                <span class="name">{node.name}</span>
                {@render facts(node.size, node.changed ?? null)}
                {@render heard(node.path)}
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
    class:wide={workspace.versionCompared !== null}
    role="dialog"
    aria-modal="true"
    aria-label="All the files of {project}"
    tabindex="-1"
    data-testid="files"
    onkeydown={keys}
    ondragover={dropBeside}
    ondrop={dropBeside}
  >
    {#if workspace.versionsShown !== null}
      {@const shown = workspace.versionsShown}
      {@const beside = workspace.versionCompared}
      <!-- A file's earlier versions (release 0.5, step 36; open decision #400): listed by
           time, one set beside the file as it is, one put back. -->
      <header>
        <h2>Versions</h2>
        <span class="of mono" title={shown.path}>{shown.path}</span>
        <span class="gap"></span>
        {#if beside !== null}
          {#key beside.at}
            <button data-kind="tool" use:focus onclick={() => workspace.leaveCompare()}
              >Back to the versions</button
            >
          {/key}
        {:else}
          <button data-kind="tool" use:focus onclick={backToFiles}>Back to the files</button>
        {/if}
        <button data-kind="tool" onclick={close}>Close</button>
      </header>
      {#if beside !== null}
        <p class="room" data-testid="compared-said">
          {@render coded(comparedWords(shown.path, beside.at, now, beside.changed))}
        </p>
        <div class="list beside" data-testid="compared">
          <table>
            <colgroup>
              <col class="n" /><col class="sign" /><col />
              <col class="n" /><col class="sign" /><col />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" colspan="3">As it was {momentOf(beside.at, now)}</th>
                <th scope="col" colspan="3">As it is</th>
              </tr>
            </thead>
            <tbody>
              {#each beside.rows as row, at (at)}
                <tr data-changed={row.changed ? "" : undefined}>
                  <td class="n">{row.was?.line ?? ""}</td>
                  <td class="sign">{row.changed && row.was !== null ? "−" : ""}</td>
                  <td class="text mono">{row.was?.text ?? ""}</td>
                  <td class="n">{row.now?.line ?? ""}</td>
                  <td class="sign">{row.changed && row.now !== null ? "+" : ""}</td>
                  <td class="text mono">{row.now?.text ?? ""}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if workspace.problem}<p class="problem" role="alert">{workspace.problem}</p>{/if}
        <footer>
          <button
            data-kind="tool"
            title={beside.changed === 0
              ? "The file is as this version has it"
              : "Put the file back as it was then, and keep what it is now as a version"}
            disabled={beside.changed === 0}
            onclick={() => void workspace.restoreVersion(beside.at)}>Restore this version</button
          >
        </footer>
      {:else}
        <div class="list deleted" data-testid="versions-list">
          <p class="room" data-testid="versions-room">
            {@render coded(listWords(shown.path, shown.versions))}
          </p>
          <ul>
            {#each shown.versions as one (one.at)}
              <li data-version={one.at}>
                <div class="line was">
                  <span class="about">
                    <span class="name">{headOf(one.at, now)}</span>
                    <span class="facts"><em>{rowOf(one, now)}</em></span>
                  </span>
                  <button
                    data-kind="tool"
                    aria-label="Compare the version of {momentOf(one.at, now)}"
                    title="Beside the file as it is, the lines that differ marked"
                    onclick={() => void workspace.compareVersion(one.at)}>Compare</button
                  >
                  <button
                    data-kind="tool"
                    aria-label="Restore the version of {momentOf(one.at, now)}"
                    title="Put the file back as it was then, and keep what it is now as a version"
                    onclick={() => void workspace.restoreVersion(one.at)}>Restore</button
                  >
                </div>
              </li>
            {/each}
          </ul>
        </div>
        {#if workspace.versionRestored !== null}
          <div
            class="took"
            role="group"
            aria-label="The restore just made"
            aria-live="polite"
            data-testid="restored-note"
          >
            <p>{@render coded(workspace.versionsSaid)}</p>
            <button
              data-kind="tool"
              title="Put the file back as it was before the restore"
              onclick={() => void workspace.undoRestore()}>Undo</button
            >
          </div>
        {:else if workspace.versionsSaid !== ""}
          <p class="said" aria-live="polite" data-testid="versions-said">
            {@render coded(workspace.versionsSaid)}
          </p>
        {/if}
        {#if workspace.problem}<p class="problem" role="alert">{workspace.problem}</p>{/if}
      {/if}
    {:else if workspace.deletedShown}
      <header>
        <h2>Recently deleted</h2>
        <span class="gap"></span>
        <button data-kind="tool" use:focus onclick={backToFiles}>Back to the files</button>
        <button data-kind="tool" onclick={close}>Close</button>
      </header>
      <div class="list deleted" data-testid="deleted-list">
        <p class="room" data-testid="deleted-room">{roomWords(workspace.recentlyDeleted)}</p>
        <ul>
          {#each workspace.recentlyDeleted as one (one.id)}
            <li data-deleted={one.path}>
              <div class="line was">
                <span class="about">
                  <span class="name mono" title={one.path}>{one.path}</span>
                  <span class="facts"><em>{whatOf(one)}</em>, <em>{whenOf(one, now)}</em></span>
                </span>
                <button
                  data-kind="tool"
                  aria-label="Put back {one.path}"
                  title="To where it was, or beside what has its name now"
                  onclick={() => void putBack(one.id)}>Put back</button
                >
                <button
                  data-kind="tool"
                  aria-label="Delete {one.path} for good"
                  onclick={() => {
                    emptying = false;
                    goingForGood = one.id;
                  }}>Delete for good</button
                >
              </div>
              {#if goingForGood === one.id}
                <div class="confirm" role="group" aria-label="Delete {one.path} for good?">
                  <p>
                    Delete <span class="mono">{one.path}</span> for good? It cannot be brought back.
                  </p>
                  <button
                    data-kind="form"
                    data-danger
                    onkeydown={leaveDeleted}
                    onclick={() => void forGood(one.id)}>Delete for good</button
                  >
                  <button
                    data-kind="form"
                    use:focus
                    onkeydown={leaveDeleted}
                    onclick={() => (goingForGood = null)}>Keep</button
                  >
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      </div>
      {#if workspace.deletedSaid !== ""}
        <p class="said" aria-live="polite" data-testid="deleted-said">
          {@render coded(workspace.deletedSaid)}
        </p>
      {/if}
      {#if notBack}<p class="problem" role="alert">{notBack}</p>{/if}
      {#if workspace.problem}<p class="problem" role="alert">{workspace.problem}</p>{/if}
      <footer>
        {#if emptying}
          <div class="confirm" role="group" aria-label="Empty Recently deleted?">
            <p>
              Delete {workspace.recentlyDeleted.length === 1
                ? "the 1 file or folder"
                : `all ${workspace.recentlyDeleted.length} files and folders`} in Recently deleted for
              good? {workspace.recentlyDeleted.length === 1 ? "It" : "They"} cannot be brought back.
            </p>
            <button
              data-kind="form"
              data-danger
              onkeydown={leaveDeleted}
              onclick={() => void emptyAll()}>Empty</button
            >
            <button
              data-kind="form"
              use:focus
              onkeydown={leaveDeleted}
              onclick={() => (emptying = false)}>Keep</button
            >
          </div>
        {:else}
          <button
            data-kind="tool"
            title={workspace.recentlyDeleted.length === 0
              ? "Nothing is in Recently deleted"
              : "Delete for good all that is in Recently deleted"}
            disabled={workspace.recentlyDeleted.length === 0}
            onclick={() => {
              goingForGood = null;
              emptying = true;
            }}>Empty</button
          >
        {/if}
      </footer>
    {:else}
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
        onfocusin={onto}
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
                <div
                  class="line"
                  data-row={row.path}
                  oncontextmenu={(event) => menuAt(event, node)}
                >
                  {#if opens(row.path)}
                    <button
                      class="row file flat"
                      data-kind="row"
                      data-on={shown(row.path) ? "" : undefined}
                      data-at={at === row.path ? "" : undefined}
                      data-chosen={several.includes(row.path) ? "" : undefined}
                      onclick={(event) => pressed(event, node)}
                    >
                      {@render words(found)}
                      {@render heard(row.path)}
                    </button>
                  {:else}
                    <!-- svelte-ignore a11y_click_events_have_key_events -->
                    <div
                      class="row file plain flat"
                      tabindex="-1"
                      title={workspace.closedWhy(row.path)}
                      data-at={at === row.path ? "" : undefined}
                      data-chosen={several.includes(row.path) ? "" : undefined}
                      onclick={(event) => pressed(event, node)}
                    >
                      {@render words(found)}
                      {@render heard(row.path)}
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
      {#if several.length > 1}
        <!-- The rows chosen together: how many, and what is done with them all. -->
        <div class="several" role="group" aria-label="The rows chosen" data-testid="several">
          {#if together === "move"}
            <form class="naming" onsubmit={moveTogether}>
              <select
                data-kind="field"
                bind:value={into2}
                use:focus
                aria-label="The folder to move the {several.length} chosen into"
                onkeydown={leaveTogether}
                onchange={() => (unable = "")}
              >
                {#each targets as folder (folder)}
                  <option value={folder}
                    >{folder === "" ? "the project's own folder" : folder}</option
                  >
                {/each}
              </select>
              <button data-kind="form" type="submit" disabled={targets.length === 0}>Move</button>
              <button data-kind="form" type="button" onclick={() => (together = null)}
                >Cancel</button
              >
            </form>
          {:else if together === "delete"}
            <div class="confirm" role="group" aria-label="Delete the {several.length} chosen?">
              <p>{question(counted)}</p>
              <button
                data-kind="form"
                data-danger
                onkeydown={leaveTogether}
                onclick={() => void deleteTogether()}>Delete</button
              >
              <button
                data-kind="form"
                use:focus
                onkeydown={leaveTogether}
                onclick={() => (together = null)}>Keep</button
              >
            </div>
          {:else}
            <span class="count" role="status">{several.length} chosen</span>
            <button data-kind="tool" onclick={() => askTogether("move")}>Move to</button>
            <button data-kind="tool" onclick={() => askTogether("delete")}>Delete</button>
            <button data-kind="tool" onclick={clear}>Clear</button>
          {/if}
        </div>
        {#if unable}<p class="problem" role="alert">{unable}</p>{/if}
      {/if}
      {#if workspace.problem}<p class="problem" role="alert">{workspace.problem}</p>{/if}
      {#if workspace.unkept !== null}
        <!-- What could not be kept for 30 days is where it was: it may still be deleted. -->
        <div
          class="took"
          role="group"
          aria-label="Delete it without keeping it"
          data-testid="unkept"
        >
          <p>
            Delete <span class="mono">{workspace.unkept}</span> for good instead? It then cannot be brought
            back.
          </p>
          <button data-kind="form" data-danger onclick={() => void workspace.deleteUnkept()}
            >Delete for good</button
          >
          <button data-kind="form" onclick={() => (workspace.unkept = null)}>Keep</button>
        </div>
      {/if}
      {#if workspace.justDeleted !== null}
        <!-- The delete just made: where what went is, and the way to take it back (step 34). -->
        <div
          class="took"
          role="group"
          aria-label="The delete just made"
          aria-live="polite"
          data-testid="deleted-note"
        >
          <p>{@render coded(noteOf(workspace.justDeleted))}</p>
          <button data-kind="tool" onclick={() => void workspace.undoDelete()}>Undo</button>
        </div>
      {:else if workspace.deletedSaid !== ""}
        <p class="said" aria-live="polite" data-testid="deleted-said">
          {@render coded(workspace.deletedSaid)}
        </p>
      {/if}
      {#if workspace.named !== null || workspace.linesChanged !== null}
        <!-- Lines that name a path no longer there: said, each a way to its place; changed
             only where the reader asks, after he has seen the lines as they would stand. -->
        <div
          class="named"
          class:showing={workspace.linesShown !== null}
          role="group"
          aria-label="Lines that name what is no longer there"
          aria-live="polite"
          data-testid="named"
        >
          {#if workspace.linesChanged !== null}
            {@const done = workspace.linesChanged}
            <div class="done">
              <p data-testid="lines-changed">
                {#if done.count > 0}{@render coded(
                    changedWords(
                      done.count,
                      done.files.map((one) => one.file),
                    ),
                  )}{/if}
                {@render coded(done.since)}
              </p>
              {#if done.files.length > 0}
                <button
                  data-kind="tool"
                  title="Put the lines back as they were"
                  onclick={() => void workspace.undoLines()}>Undo</button
                >
              {/if}
            </div>
          {/if}
          {#if workspace.linesShown !== null}
            {@const changes = workspace.linesShown.lines.filter((one) => one.now !== null)}
            {@const left = workspace.linesShown.lines.filter((one) => one.now === null)}
            <p>{wouldWords(changes.length)}</p>
            <ul class="changes" data-testid="lines-shown">
              {#each changes as one (`${one.file}:${one.line}`)}
                <li data-line={`${one.file}:${one.line}`}>
                  <span class="place">{one.file}, line {one.line}</span>
                  <del class="mono"
                    >{#each pieces(one.was, one.marks.was) as piece, at (at)}{#if piece.marked}<mark
                          >{piece.text}</mark
                        >{:else}{piece.text}{/if}{/each}</del
                  >
                  <ins class="mono"
                    >{#each pieces(one.now ?? "", one.marks.now) as piece, at (at)}{#if piece.marked}<mark
                          >{piece.text}</mark
                        >{:else}{piece.text}{/if}{/each}</ins
                  >
                </li>
              {/each}
            </ul>
            {#if left.length > 0}
              <p>{leftWords(left.length)}</p>
              <ul data-testid="lines-left">
                {#each left as one (`${one.file}:${one.line}`)}
                  <li>
                    <button data-kind="link" onclick={() => void workspace.goTo(one.file, one.line)}
                      >{one.file}, line {one.line}</button
                    >{#if one.why !== null}<span class="why">: {@render coded(WHY[one.why])}</span
                      >{/if}
                  </li>
                {/each}
              </ul>
            {/if}
            <div class="pair">
              <button data-kind="tool" onclick={() => void workspace.changeLines()}
                >{changeName(changes.length)}</button
              >
              <button data-kind="tool" onclick={() => workspace.leaveLines()}>Leave them</button>
            </div>
          {:else if workspace.named !== null}
            {@const named = workspace.named}
            {@const after = workspace.linesChanged !== null}
            {#if named.where.length > 0}
              {#if after}
                <p>{leftWords(named.where.length)}</p>
              {:else}
                <p>
                  <span class="mono">{named.was}</span>{#each named.also ?? [] as other (other)}, <span
                      class="mono">{other}</span
                    >{/each}
                  {(named.also ?? []).length === 0 ? "is" : "are"} named in
                  {linesWords(named.where.length)} of the project's files, which {named.where
                    .length === 1
                    ? "is"
                    : "are"} not changed:
                </p>
              {/if}
              <ul data-testid="lines-named">
                {#each named.where.slice(0, LISTED) as place (`${place.script}:${place.line}`)}
                  <li>
                    <button
                      data-kind="link"
                      onclick={() => void workspace.goTo(place.script, place.line)}
                      >{place.script}, line {place.line}</button
                    >{#if after && place.why !== undefined}<span class="why"
                        >: {@render coded(WHY[place.why])}</span
                      >{/if}
                  </li>
                {/each}
                {#if named.where.length > LISTED}
                  <li class="more">and {named.where.length - LISTED} more</li>
                {/if}
              </ul>
            {/if}
            <div class="pair">
              {#if (named.sure ?? 0) > 0}
                <button data-kind="tool" onclick={() => void workspace.showLines()}
                  >Change these lines too</button
                >
              {/if}
              <button data-kind="tool" onclick={() => workspace.dismissNamed()}>Dismiss</button>
            </div>
          {:else}
            <div class="pair">
              <button data-kind="tool" onclick={() => workspace.dismissNamed()}>Dismiss</button>
            </div>
          {/if}
        </div>
      {/if}
      <RowMenu
        bare
        bind:this={pointer}
        label={pointedSeveral
          ? `Actions for the ${several.length} chosen`
          : pointed === null || pointed.path === ""
            ? "Actions for the project's files"
            : `Actions for ${pointed.path}`}
        actions={pointedSeveral ? togetherActions : pointed === null ? [] : actionsOf(pointed)}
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
        <span class="gap"></span>
        <button
          data-kind="tool"
          data-testid="recently-deleted"
          title={workspace.recentlyDeleted.length === 0
            ? "Files and folders deleted in the last 30 days: none now"
            : `Files and folders deleted in the last 30 days: ${workspace.recentlyDeleted.length} now`}
          onclick={() => void workspace.showDeleted()}>Recently deleted</button
        >
        <input
          bind:this={chooser}
          type="file"
          multiple
          hidden
          onchange={chosen}
          aria-label="Data files to add"
        />
      </footer>
    {/if}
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
  .named .why,
  .named .more {
    color: var(--ink-2);
  }
  /* The lines as they would stand take more of the window, and their buttons stay in view. */
  .named.showing {
    max-height: 62%;
    padding-bottom: 0;
  }
  .named .pair {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 6px;
  }
  .named.showing .pair {
    background: var(--window);
    border-top: 1px solid var(--line);
    bottom: 0;
    margin: 0 -16px;
    padding: 6px 10px;
    position: sticky;
  }
  .named .done {
    align-items: center;
    color: var(--ink);
    display: flex;
    flex-wrap: wrap;
    gap: 2px 6px;
    margin: 0 0 6px;
  }
  .named .done p {
    flex: 1 1 240px;
    margin: 0;
  }
  /* Each line as it is and as it would stand, the path marked in both. */
  .changes {
    list-style: none;
    margin: 0 0 6px;
    padding: 0;
  }
  .changes li {
    display: grid;
    margin: 0 0 6px;
  }
  .changes del,
  .changes ins {
    color: var(--ink);
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow-wrap: anywhere;
    padding: 1px 6px;
    text-decoration: none;
    white-space: pre-wrap;
  }
  .changes del {
    color: var(--ink-2);
  }
  .changes ins {
    background: color-mix(in srgb, var(--accent) 7%, transparent);
  }
  .changes mark {
    background: none;
    color: inherit;
  }
  .changes del mark {
    text-decoration: line-through;
  }
  .changes ins mark {
    background: color-mix(in srgb, var(--accent) 18%, transparent);
    border-radius: 2px;
    font-weight: 600;
  }
  /* The note after a delete, and what could not be kept: a sentence and its buttons. */
  .took {
    align-items: center;
    border-top: 1px solid var(--line);
    color: var(--ink);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 2px 6px;
    line-height: 1.45;
    padding: 6px 10px 6px 16px;
  }
  .took p {
    flex: 1 1 240px;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .said {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0;
    overflow-wrap: anywhere;
    padding: 8px 16px;
  }
  /* A file's versions: the file's path beside the heading, and a version beside the file as
     it is, line by line, in a window as wide as two texts want. */
  .of {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .box.wide {
    height: min(640px, 90vh);
    width: 1040px;
  }
  .beside {
    padding: 0;
  }
  .beside table {
    border-collapse: collapse;
    table-layout: fixed;
    width: 100%;
  }
  .beside th {
    background: var(--window);
    border-bottom: 1px solid var(--line);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    padding: 5px 10px;
    position: sticky;
    text-align: left;
    top: 0;
  }
  .beside th + th,
  .beside td:nth-child(4) {
    border-left: 1px solid var(--line);
  }
  .beside td {
    color: var(--ink);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.6;
    padding: 0 4px;
    vertical-align: top;
  }
  .beside col.n {
    width: 3.4em;
  }
  .beside col.sign {
    width: 1.4em;
  }
  .beside td.n {
    color: var(--ink-2);
    text-align: right;
    user-select: none;
  }
  .beside td.sign {
    font-weight: 700;
    text-align: center;
    user-select: none;
  }
  .beside .text {
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  /* A line that differs: a ground of the accent on the side that has it, and its sign. */
  .beside tr[data-changed] td {
    background: color-mix(in srgb, var(--accent) 9%, transparent);
  }
  /* Recently deleted: its room, then a row for each thing with what it was and its buttons. */
  .room {
    color: var(--ink-2);
    margin: 0;
    padding: 8px 10px 6px;
  }
  .was {
    gap: 2px 4px;
    padding: 4px 0 4px 10px;
  }
  .about {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .was .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .facts {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .facts em {
    font-style: normal;
  }
  .deleted .confirm {
    padding-left: 10px;
  }
  footer .confirm {
    flex: 1;
    margin: 0;
    padding-left: 10px;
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
  /* A row chosen with others: a ground of the accent, light enough for its words. */
  .row[data-chosen] {
    background: color-mix(in srgb, var(--accent) 16%, transparent);
  }
  /* Said to a screen reader, and not drawn. */
  .heard {
    clip-path: inset(50%);
    height: 1px;
    overflow: hidden;
    position: absolute;
    white-space: nowrap;
    width: 1px;
  }
  /* The folder a drag is over, where it may be dropped. */
  .line[data-drop] {
    border-radius: var(--corner);
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  /* The rows chosen together: how many, and what is done with them. */
  .several {
    align-items: center;
    border-top: 1px solid var(--line);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 2px 4px;
    padding: 6px 10px;
  }
  .several .count {
    color: var(--ink);
    font-size: calc(13px * var(--ui-scale, 1));
    margin-right: 8px;
  }
  .several .naming,
  .several .confirm {
    flex: 1;
    margin: 0;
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
