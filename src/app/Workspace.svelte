<script lang="ts">
  // The workspace of a project (Zemp Specification, section 5; open decision #203): the top
  // bar, the place shown on its frame of panes, and a line at the foot.
  import type { Engine } from "../engine/engine";
  import { fixed, placeOf } from "../project/files";
  import type { Keeping } from "../project/keeping";
  import { browserStorage } from "../theme/theme.svelte";
  import type { Project, Projects } from "../project/projects";
  import { closePopOuts } from "../plots/popout";
  import type { TreeNode } from "../project/projects";
  import { closing, switchClosing } from "../theme/brackets.svelte";
  import { editing } from "../theme/editing.svelte";
  import { codeLarger, codeSize, codeSmaller, codeUsual } from "../theme/codesize.svelte";
  import { switchTheme, theme } from "../theme/theme.svelte";
  import { sectionAt } from "../editor/sections";
  import { after, before, called } from "../help/history";
  import type { Apart } from "./apart";
  import type { Command } from "./commands";
  import { chosenWords } from "../editor/formatting";
  import ConsoleLine from "./ConsoleLine.svelte";
  import ConsolePane from "./ConsolePane.svelte";
  import FilesWindow from "./FilesWindow.svelte";
  import FindWindow from "./FindWindow.svelte";
  import ImportWindow from "./ImportWindow.svelte";
  import MarginPane from "./MarginPane.svelte";
  import RunPanel from "../margin/RunPanel.svelte";
  import EngineLine from "./EngineLine.svelte";
  import Palette from "./Palette.svelte";
  import SideMenu from "./SideMenu.svelte";
  import { pasteInto, refusal, type Deed, type Row } from "./file-actions";
  import { exportKeys, findKeys, isExportKey, isFindKey, isOpenKey, openKeys } from "./keys";
  import { keyOf, placeOfKey } from "./sidemenu";
  import { paneCommand } from "./panes";
  import PastRuns from "./PastRuns.svelte";
  import PackageWindow from "./PackageWindow.svelte";
  import { adoptZip, zipRefusal } from "../project/from-zip";
  import ReportWindow from "./ReportWindow.svelte";
  import Splitter from "./Splitter.svelte";
  import TopBar from "./TopBar.svelte";
  import {
    CONSOLE_HEIGHT,
    CONSOLE_WIDTH,
    SETTINGS,
    consoleFits,
    consoleMost,
    fileTab,
  } from "./views";
  import SettingsPlace from "./SettingsPlace.svelte";
  import { settingRows } from "./setting-rows";
  import type { Papers } from "../paper/lazy";
  import { isPaper } from "../paper/place";
  import { Workspace, editable } from "./workspace-state.svelte";

  let {
    project,
    engine,
    language = null,
    papers = null,
    keeping = "may-clear",
    projects = null,
    lasting = true,
    apart = null,
    onapart = () => {},
    onclose,
    onask = () => {},
    onfinish = () => {},
  }: {
    project: Project;
    engine: Engine;
    language?: Engine | null;
    /** The Paper module of this window: its files fetched ahead, or when a paper is first opened. */
    papers?: Papers | null;
    /** What the browser does with the projects, for the reminder to export. */
    keeping?: Keeping;
    /** The projects of this browser, and whether it keeps them, for Settings' This browser. */
    projects?: Projects | null;
    lasting?: boolean;
    /**
     * A page of Help, or Settings, that the address asked for: shown once, and `onapart` then
     * says it was.
     */
    apart?: Apart | null;
    onapart?: () => void;
    onclose: () => void;
    /** A question about this project, which the start screen asks in the project's row. */
    onask?: (kind: "rename" | "duplicate" | "delete") => void;
    /** Finish on a shared computer: the project is closed and the projects screen opens with its band. */
    onfinish?: () => void;
  } = $props();

  // One project to a window: this component is made anew for each project it shows.
  // svelte-ignore state_referenced_locally
  const workspace = new Workspace(project, engine, language, browserStorage(), papers);
  $effect(() => {
    workspace.keeping = keeping;
  });
  // An address of Help (release 0.2.4, step 3) given while the project is open: the page it
  // names is opened in the Help place of this project. And an address of Settings likewise
  // (release 0.4.1, step 20b).
  $effect(() => {
    if (apart === null) return;
    const asked = apart;
    onapart();
    if (asked.place === "settings") workspace.openSettings();
    else void workspace.showHelpStop(asked.stop);
  });

  let palette = $state(false);
  /**
   * The files that ⌘K and **Add files** of **Projects ▾** add to the project are chosen here;
   * the window of all the files has a chooser of its own.
   */
  let chooser = $state<HTMLInputElement | null>(null);

  /** The folder the files chosen next are added into. */
  let into = "data";

  // The files are taken, with their folder, before anything waits, so that a next choice
  // finds the chooser free.
  async function chosen(): Promise<void> {
    const files = [...(chooser?.files ?? [])];
    const folder = into;
    into = "data";
    if (chooser !== null) chooser.value = "";
    if (files.length > 0) await workspace.addFiles(files, folder);
  }

  /**
   * **Open a replication package**, of ⌘K (release 0.5, step 30; open decision #117): a zip
   * is chosen here, unpacked into a new project by the way the projects screen opens one,
   * and that project is opened in the place of this one. What cannot be opened is said at
   * the foot, and this project stays.
   */
  let zipChooser = $state<HTMLInputElement | null>(null);
  async function zipChosen(): Promise<void> {
    const file = zipChooser?.files?.[0];
    if (zipChooser !== null) zipChooser.value = "";
    if (file === undefined || projects === null) return;
    try {
      const device = (navigator as { deviceMemory?: number }).deviceMemory;
      const archive = new Uint8Array(await file.arrayBuffer());
      const made = await adoptZip(projects, archive, file.name, device);
      closePopOuts();
      await workspace.settle();
      window.location.hash = `#/p/${encodeURIComponent(made.folder)}`;
    } catch (error) {
      workspace.status = zipRefusal(error);
    }
  }
  // The console, a pane under the place shown or beside it (release 0.5, step 32; open
  // decision #435, point 1). A window with no room for it beside a place has it under it.
  let inner = $state({ width: window.innerWidth, height: window.innerHeight });
  let ground = $state<HTMLElement | null>(null);
  const stands = $derived(workspace.views.console);
  const fits = $derived(consoleFits(inner.width));
  const beside = $derived(stands.beside && fits);
  /** Its size as it is drawn: as last dragged, and no more than leaves the place its room. */
  const most = $derived(
    beside ? consoleMost("width", inner.width) : consoleMost("height", inner.height),
  );
  const size = $derived(Math.min(beside ? stands.width : stands.height, most));

  function dragged(x: number, y: number): void {
    const box = ground?.getBoundingClientRect();
    if (box === undefined) return;
    const asked = beside ? box.right - x : box.bottom - y;
    workspace.resizeConsole(beside ? "width" : "height", Math.min(asked, most));
  }

  /** Where the keyboard was before it went to the console, to which it goes back. */
  let came: HTMLElement | null = null;

  /** ⌃`: the console opened with the keyboard on its line; from the console, back again. */
  function toConsole(): void {
    const here = document.activeElement as HTMLElement | null;
    if (stands.open && here?.closest('[data-testid="console"]') != null) return back();
    came = here === document.body ? null : here;
    workspace.openConsole();
  }

  /** The keyboard back to where it was: the script, where it was nowhere in particular. */
  function back(): void {
    const to =
      came !== null && came.isConnected && came.getClientRects().length > 0
        ? came
        : document.querySelector<HTMLElement>('.cm-content[aria-label="The script"]');
    if (to !== null) to.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  }

  function closeConsole(): void {
    workspace.setConsole("open", false);
    back();
  }
  let side = $state<ReturnType<typeof SideMenu> | null>(null);
  // The keys as this computer writes them.
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  /** Each setting found by its name in ⌘K: its row of Settings, its name, and its group. */
  const SETTING_ROWS = settingRows(mac);

  /**
   * A question about the project as a whole (to rename, duplicate or delete it): it is
   * asked on the start screen, in the project's own row, once what is typed is written.
   */
  function asking(kind: "rename" | "duplicate" | "delete"): void {
    closePopOuts();
    void workspace.settle().then(() => onask(kind));
  }

  async function close(): Promise<void> {
    closePopOuts();
    await workspace.settle();
    onclose();
  }

  /** The files the editor opens, each by its path. */
  function files(nodes: TreeNode[]): string[] {
    return nodes.flatMap((node) =>
      node.kind === "folder"
        ? files(node.children)
        : editable(node.path) || isPaper(node.path) || workspace.readable[node.path] === true
          ? [node.path]
          : [],
    );
  }

  // The section the cursor is in, which ⌘K offers to run.
  const atSection = $derived(
    workspace.cursor === null ? null : sectionAt(workspace.sections, workspace.cursor.line),
  );

  // The file the Script place shows, which ⌘K offers to save to the computer.
  const shownFile = $derived(workspace.activePath ?? workspace.scriptPath);
  // Where Back and Forward of Help would go, for their commands.
  const formats = $derived(workspace.formats);
  const helpEarlier = $derived(before(workspace.helpHistory));
  const helpLater = $derived(after(workspace.helpHistory));

  // The commands of ⌘K: every control of the window, and what has no button of its own.
  // The keys of Export project, where this browser leaves them to the app (#247, K4).
  const exportKey = exportKeys();
  // The keys of the window of all the project's files (#403, point 3).
  const openKey = openKeys();

  /** A script or a folder is named in its row of the window of all the files, which opens. */
  function make(kind: "script" | "folder"): void {
    workspace.make(kind, kind === "script" ? "scripts" : "");
    workspace.openFiles();
  }

  /** Files are chosen from this computer; the window opens, so that what is added is seen. */
  function add(): void {
    workspace.openFiles();
    chooser?.click();
  }

  /**
   * What an item of a file's or a folder's menu in **Files ▸** asks, or its key (release
   * 0.4.1, step 7; open decision #394). Files are chosen from this computer here. What is
   * refused, or goes wrong, is said in the window of all the files, which opens for it.
   */
  function deed(asked: Deed, row: Row): void {
    if (refusal(asked, row) === null && asked === "add") {
      into = row.path === "" ? "data" : row.path;
      workspace.openFiles();
      chooser?.click();
    } else if (refusal(asked, row) === null && asked === "paste") {
      void workspace.paste(pasteInto(row)).then((made) => {
        if (made === null) workspace.openFiles();
      });
    } else {
      workspace.act(asked, row);
      if (workspace.problem !== "") workspace.openFiles();
    }
  }

  /** A file is renamed, moved or deleted in its own row of that window, its folder unfolded. */
  function ask(kind: "rename" | "move" | "delete", path: string): void {
    workspace.unfoldFolder(placeOf(path).parent);
    workspace.asking = { kind, path };
    workspace.openFiles();
  }

  const commands = $derived<Command[]>([
    { name: "Run the script", hint: "⌘⇧↵", run: () => void workspace.run() },
    // A run is stopped from here in the places that have no Run to read Stop (Data, Plots, Help).
    ...(workspace.running && workspace.status !== "checking"
      ? [
          {
            name: "Stop the run",
            hint: "what has finished is kept",
            run: () => workspace.cancel(),
          },
        ]
      : []),
    { name: "Check the script", hint: "nothing is run", run: () => void workspace.check() },
    // The run's two panels, which the foot's buttons opened until 0.3.2: its facts are still
    // opened by the run's part of the bar; what it said, from here.
    ...(workspace.lastRun === null
      ? []
      : [
          {
            name: "Run: what the run said",
            hint: "every warning, note and error, with its line",
            run: () => (workspace.panel = "said"),
          },
          {
            name: "Run: the run's facts",
            hint: "the engine, the seed, where the time and the memory went",
            run: () => (workspace.panel = "facts"),
          },
        ]),
    // The project itself is renamed, copied and deleted on the start screen, in its own row:
    // the project is closed first, what is typed being written.
    ...(
      [
        ["rename", "Project: rename", "another name, typed on the start screen"],
        ["duplicate", "Project: duplicate", "a copy under another name"],
        ["delete", "Project: delete", "asked once, on the start screen"],
      ] as const
    ).map(([kind, name, hint]) => ({
      name,
      hint,
      run: () => asking(kind),
    })),
    // The window of all the project's files (open decision #403, point 3).
    {
      name: "Project: all files",
      hint: `every file, as a tree or the one changed last first (${openKey})`,
      run: () => workspace.openFiles(),
    },
    // Recently deleted, in that window (release 0.5, step 34; open decision #394, point 7).
    {
      name: "Project: recently deleted",
      hint: "what was deleted in the last 30 days, to put back or delete for good",
      run: () => void workspace.showDeleted(),
    },
    // Find in project (open decision #399, the finding).
    {
      name: "Find in project",
      hint: `every script, paper and text file (${findKeys()})`,
      run: () => workspace.openFind(),
    },
    // What that window's foot makes, in the window, which is opened for it.
    ...(["script", "folder"] as const).map((kind) => ({
      name: `Project: new ${kind}`,
      hint:
        kind === "script"
          ? "in scripts, named in its row of the files"
          : "at the project's top, named in its row of the files",
      run: () => make(kind),
    })),
    {
      name: "Project: add files",
      hint: "from this computer, into data",
      run: add,
    },
    {
      name: "Project: export",
      hint: `the whole project as a zip, saved to this computer${exportKey === null ? "" : ` (${exportKey})`}`,
      run: () => void workspace.exportProject(),
    },
    {
      name: `File: save a copy of ${shownFile.split("/").pop()}`,
      hint: `${shownFile}, saved to this computer`,
      run: () => void workspace.saveCopy(shownFile),
    },
    // The file shown is renamed and moved in its row of the files' window, which is opened for it.
    ...(fixed(shownFile)
      ? []
      : (["rename", "move"] as const).map((kind) => ({
          name: `File: ${kind} ${shownFile.split("/").pop()}`,
          hint:
            kind === "rename"
              ? "a new name, typed in its row of the files"
              : "another folder, chosen in its row of the files",
          run: () => ask(kind, shownFile),
        }))),
    {
      name: `File: duplicate ${shownFile.split("/").pop()}`,
      hint: "a copy beside it, under a name with copy in it",
      run: () => void workspace.duplicate(shownFile),
    },
    ...(fixed(shownFile)
      ? []
      : [
          {
            name: `File: delete ${shownFile.split("/").pop()}`,
            hint: "asked once, in its row of the files",
            run: () => ask("delete", shownFile),
          },
        ]),
    // What **Export ▾** of Script's row lists (open decision #263), for the script shown.
    ...(
      [
        ["Export: script with output, as PDF", "with what it printed, said and drew", "ask", "pdf"],
        [
          "Export: script with output, as HTML",
          "one page that opens in any browser",
          "ask",
          "html",
        ],
        ["Export: the script alone", "set as a PDF, with no output", "alone", "pdf"],
      ] as const
    ).map(([name, what, how, kind]) => ({
      name,
      hint: `${shownFile.endsWith(".zeff") ? shownFile : workspace.scriptPath}, ${what}`,
      run: () => {
        workspace.show(fileTab(shownFile.endsWith(".zeff") ? shownFile : workspace.scriptPath));
        void workspace.exportScript(how, kind);
      },
    })),
    {
      name: "Past runs",
      hint: "the runs recorded in this project, each with its record",
      run: () => void workspace.openPastRuns(),
    },
    {
      name: "Report a problem",
      hint: "a bug report built here, nothing sent",
      run: () => void workspace.reportProblem(),
    },
    {
      name: "Place: Script",
      hint: `the script with its notes (${keyOf("script", mac)})`,
      run: () => workspace.show(fileTab(workspace.scriptPath)),
    },
    {
      name: "Place: Data",
      hint: `the frames of the run (${keyOf("data", mac)})`,
      run: () => workspace.openData(),
    },
    // Frozen columns in Data (open decision #390): chosen by the pins of Columns ▾.
    ...(workspace.shownFrame !== null
      ? [
          {
            name: "Freeze columns",
            hint: "in Data, by the pins of Columns ▾",
            run: () => workspace.askFreeze(),
          },
          {
            name: "Unfreeze all",
            hint: "the frame's first column frozen again, or a panel's unit and time",
            run: () => workspace.unfreezeAll(),
          },
        ]
      : []),
    {
      name: "Place: Plots",
      hint: `the plots of the run (${keyOf("plots", mac)})`,
      run: () => workspace.openPlots(),
    },
    {
      name: "Place: Paper",
      hint: `a paper of the project, its source beside its page (${keyOf("paper", mac)})`,
      run: () => workspace.openPaper(),
    },
    {
      name: "Paper: new paper",
      hint: "a Typst file, made in the folder paper of the project",
      run: () => workspace.askNewPaper(),
    },
    // The paper the place has open is closed there; its file stays in the project.
    ...(workspace.paperShown.kind === "none"
      ? []
      : [
          {
            name: `Paper: export PDF ${workspace.paperShown.path.split("/").pop()}`,
            hint: "the paper as a PDF, set by Typst, saved to this computer",
            run: () => {
              workspace.openPaper();
              void workspace.exportPdf();
            },
          },
          {
            name: `Paper: close ${workspace.paperShown.path.split("/").pop()}`,
            hint: "the file stays in the project",
            run: () => {
              workspace.openPaper();
              workspace.closePaper();
            },
          },
        ]),
    // After each place's panes, what the buttons of its bar do where the place alone can do
    // it (open decision #403, point 9): a button switched off in Settings → Bars is found
    // here. The panes come first, so that "paper show page" still finds the page's pane
    // before **Show in page**.
    paneCommand(workspace, "script", "outline"),
    paneCommand(workspace, "script", "notes"),
    // The column of Help beside the script (release 0.5, step 13; open decision #387).
    paneCommand(workspace, "script", "help"),
    ...workspace.scriptCommands,
    paneCommand(workspace, "data", "variables"),
    paneCommand(workspace, "plots", "about"),
    paneCommand(workspace, "paper", "outline"),
    paneCommand(workspace, "paper", "page"),
    ...workspace.paperCommands,
    {
      name: "Place: Help",
      hint: `⇧F1 in the script opens the page of the name at the cursor (${keyOf("help", mac)})`,
      run: () => workspace.openHelp(),
    },
    {
      name: "Help: home",
      hint: "where Help starts: the search, the methods by topic, and Using Zemp Lite",
      run: () => void workspace.showHelpHome(),
    },
    {
      name: "Help: search",
      hint: "the cursor in the search field of Help (/ in Help)",
      run: () => workspace.searchHelp(),
    },
    // Back and Forward through the pages of Help opened, where there is one to go to.
    ...(helpEarlier === null
      ? []
      : [
          {
            name: "Help: back",
            hint: `to ${called(helpEarlier, workspace.helpIndex)} (⌘[ in Help)`,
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
            hint: `to ${called(helpLater, workspace.helpIndex)} (⌘] in Help)`,
            run: () => {
              workspace.openHelp();
              void workspace.helpForward();
            },
          },
        ]),
    // The script shown, or the statements selected in it (release 0.5, step 37; #376).
    ...(formats === null
      ? []
      : [
          {
            name: "Format the script",
            hint:
              workspace.chosen?.path === formats
                ? chosenWords(workspace.chosen)
                : `the whole of ${formats.split("/").pop()}, as zeff fmt does`,
            run: () => void workspace.format(formats),
          },
        ]),
    ...(workspace.cursor !== null
      ? [
          {
            name: "Run the statement at the cursor",
            hint: "⌘↵ in the script",
            run: () => void workspace.runStatement(workspace.cursor?.line ?? 1),
          },
          // The same, the cursor left where it is (open decision #257); where Settings has
          // the cursor stay after ⌘↵, the other: the cursor moved on (#300, point 3).
          editing.stay
            ? {
                name: "Run the statement and move on",
                hint: "the cursor goes to the next statement",
                run: () => void workspace.runStatement(workspace.cursor?.line ?? 1, false),
              }
            : {
                name: "Run the statement and stay",
                hint: "the cursor does not move on",
                run: () => void workspace.runStatement(workspace.cursor?.line ?? 1, true),
              },
          ...(atSection === null
            ? []
            : [
                {
                  name: "Run section",
                  hint: `${atSection.title}, lines ${atSection.line} to ${atSection.end}`,
                  run: () => void workspace.runSection(atSection),
                },
              ]),
          {
            name: "Run to here",
            hint: `the statements before line ${workspace.cursor.line}`,
            run: () => void workspace.runPart("to", workspace.cursor?.line ?? 1),
          },
          {
            name: "Run from here",
            hint: `line ${workspace.cursor.line} and what follows`,
            run: () => void workspace.runPart("from", workspace.cursor?.line ?? 1),
          },
        ]
      : []),
    // The script from its first line with nothing from before (open decision #180): the
    // console's statements dropped, and no result read from the cache (release 0.5, step 27).
    ...(workspace.running
      ? []
      : [
          {
            name: "Run from a fresh session",
            hint: "every statement computed again",
            run: () => void workspace.runFresh(),
          },
        ]),
    {
      name: theme.name === "dark" ? "Theme: light" : "Theme: dark",
      hint: `now ${theme.name}`,
      run: switchTheme,
    },
    { name: "Code text: larger", hint: `now ${codeSize.px}`, run: codeLarger },
    { name: "Code text: smaller", hint: `now ${codeSize.px}`, run: codeSmaller },
    { name: "Code text: default size", hint: "14", run: codeUsual },
    // Brackets and quotes closed as they are typed (open decision #254): on until switched off.
    {
      name: "Close brackets and quotes as typed",
      hint: closing.on ? "now on" : "now off",
      run: switchClosing,
    },
    // On a shared computer (open decision #304, point 2): the band of the projects screen.
    {
      name: "Finish on a shared computer",
      hint: "save your projects, then remove them",
      run: () => {
        closePopOuts();
        void workspace.settle().then(onfinish);
      },
    },
    // Settings, and each setting by its name (open decision #300, point 1).
    { name: "Settings", hint: mac ? "⌘," : "Ctrl ,", run: () => workspace.openSettings() },
    ...SETTING_ROWS.map(([row, name, group]) => ({
      name: `Settings: ${name}`,
      hint: group,
      run: () => workspace.openSettings(row),
    })),
    // The page of keys, by its name (open decision #403, point 10).
    {
      name: "Keyboard shortcuts",
      hint: "every key, in Help",
      run: () => void workspace.showHelpStop({ kind: "using", page: "keyboard-shortcuts" }),
    },
    { name: "Console: type a statement", hint: "⌃`", run: () => workspace.openConsole() },
    // The statements run, searchable (release 0.4, step 14; open decision #302, point 4).
    { name: "History: the statements run", hint: "⌃R", run: () => workspace.openHistory() },
    ...(workspace.otherEngine !== null
      ? [
          {
            name: `Project: move to Zeff ${workspace.carried}`,
            hint: `it names ${workspace.otherEngine}`,
            run: () => void workspace.moveEngine(),
          },
        ]
      : []),
    { name: "Output: clear", run: () => workspace.clear() },
    { name: "Open the plot viewer", run: () => workspace.openPlots() },
    ...files(workspace.tree).map((path) => ({
      name: `Open file: ${path}`,
      run: () => void workspace.openFile(path),
    })),
    { name: "New project", run: () => void close().then(() => (window.location.hash = "#/new")) },
    ...(projects === null
      ? []
      : [
          {
            name: "Open a replication package",
            hint: "or a project's zip, as a new project",
            run: () => zipChooser?.click(),
          },
        ]),
    ...(workspace.packageOpened === null
      ? []
      : [
          {
            name: "Replication package: its first page",
            hint: "what the package holds and how to run it, as its author's Zeff wrote it",
            run: () => void workspace.openPackagePage(),
          },
        ]),
    { name: "Projects: back to the projects of this browser", run: () => void close() },
  ]);

  function keys(event: KeyboardEvent): void {
    const command = event.metaKey || event.ctrlKey;
    const place = placeOfKey(event);
    if (command && event.key.toLowerCase() === "k") {
      // One window at a time: the list of commands takes the place of the window of the files.
      event.preventDefault();
      workspace.closeFiles();
      palette = !palette;
    } else if (place !== null) {
      // ⌘1 to ⌘5: the places of the side menu. A browser has the same keys for its tabs; the
      // app takes them while it has the keyboard.
      event.preventDefault();
      palette = false;
      workspace.closeFiles();
      side?.open(place);
    } else if (isOpenKey(event)) {
      // ⌘O: the window of all the project's files, from any place (open decision #403, point
      // 3); pressed again, it closes. The browser's own Open File is not what is meant here.
      event.preventDefault();
      palette = false;
      if (workspace.filesOpen) workspace.closeFiles();
      else workspace.openFiles();
    } else if (isFindKey(event)) {
      // ⇧⌘F: Find in project, from any place (open decision #399); pressed again, it closes.
      event.preventDefault();
      palette = false;
      if (workspace.findOpen) workspace.closeFind();
      else workspace.openFind();
    } else if (exportKey !== null && isExportKey(event)) {
      // ⇧⌘E: Export project, from any place (open decision #247, K4).
      event.preventDefault();
      palette = false;
      void workspace.exportProject();
    } else if (event.key === "F8" && !command && !event.altKey) {
      // F8: the next error or warning on the script's lines, opened; ⇧F8 the one before
      // (open decision #377, rule 7), from any place.
      event.preventDefault();
      palette = false;
      void workspace.nextProblem(event.shiftKey);
    } else if (command && event.key === "," && !event.altKey && !event.shiftKey) {
      // ⌘,: Settings (open decision #300, point 1). Where a browser keeps the key for its own
      // settings, the gear and ⌘K remain.
      event.preventDefault();
      palette = false;
      workspace.openSettings();
    } else if (event.ctrlKey && event.key === "`") {
      event.preventDefault();
      toConsole();
    } else if (event.key === "Enter" && command && !event.defaultPrevented) {
      // Run from the keyboard wherever the focus is (the editor answers these keys itself).
      event.preventDefault();
      void workspace.run();
    }
  }
</script>

<!-- A page that is being left writes what waits to be written, as far as the browser lets it. -->
<svelte:window
  onkeydown={keys}
  onpagehide={() => workspace.leave()}
  onresize={() => (inner = { width: window.innerWidth, height: window.innerHeight })}
/>

<TopBar
  {workspace}
  onclose={() => void close()}
  onpalette={() => (palette = true)}
  onexport={() => void workspace.exportProject()}
  onrename={() => asking("rename")}
  onreport={() => void workspace.reportProblem()}
  onpastruns={() => void workspace.openPastRuns()}
  onnew={make}
  onadd={add}
  ondeed={deed}
/>

<EngineLine {workspace} />

<!-- The side menu at the left of every place (open decision #245), and the place beside it. -->
<div class="work">
  <SideMenu {workspace} onclose={() => void close()} bind:this={side} />
  <div class="ground" class:beside bind:this={ground}>
    <div class="held">
      {#if workspace.views.active === SETTINGS}
        <SettingsPlace {workspace} {projects} {lasting} {keeping} />
      {:else}
        <MarginPane {workspace} {lasting} />
      {/if}
    </div>
    {#if stands.open}
      <Splitter
        orientation={beside ? "vertical" : "horizontal"}
        label={beside ? "The width of the console" : "The height of the console"}
        value={size}
        least={beside ? CONSOLE_WIDTH.least : CONSOLE_HEIGHT.least}
        {most}
        ondrag={dragged}
        onstep={(direction) =>
          workspace.resizeConsole(
            beside ? "width" : "height",
            Math.min(size - direction * 20, most),
          )}
      />
      <div
        class="asking"
        style:height={beside ? null : `${size}px`}
        style:width={beside ? `${size}px` : null}
      >
        <ConsolePane {workspace} {beside} {fits} onclose={closeConsole} />
      </div>
    {/if}
  </div>
</div>

<ConsoleLine {workspace} onconsole={toConsole} />
{#if workspace.panel !== null}
  {#key workspace.panel}
    <RunPanel {workspace} kind={workspace.panel} onclose={() => (workspace.panel = null)} />
  {/key}
{/if}

<ReportWindow {workspace} />
<PackageWindow {workspace} />
<PastRuns {workspace} />
<ImportWindow {workspace} />
{#if workspace.filesOpen}
  <FilesWindow {workspace} />
{/if}
{#if workspace.findOpen}
  <FindWindow {workspace} />
{/if}
<input
  bind:this={chooser}
  type="file"
  multiple
  hidden
  onchange={chosen}
  aria-label="Files to add to the project's data"
/>
<input
  bind:this={zipChooser}
  type="file"
  accept=".zip,application/zip"
  hidden
  onchange={zipChosen}
  aria-label="A replication package to open, or the zip of a project"
/>
{#if palette}
  <Palette {commands} onclose={() => (palette = false)} />
{/if}

<style>
  .work {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .ground {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .ground.beside {
    flex-direction: row;
  }
  .asking {
    flex: none;
    min-width: 0;
  }
  .held {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
</style>
