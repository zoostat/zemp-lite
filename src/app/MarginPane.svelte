<script lang="ts">
  // The margin editor (open decision #174; its design, sections 5 to 7), Zemp Lite's editor
  // from the 0.2 alpha in place of the Inline layout. The script fills the column; a note
  // beside each statement says what it made and how large it is; the whole output of a
  // statement unfolds under it when the reader asks, and a script opens with every output
  // folded. Running never moves the code. From 0.2.1 the place stands on the frame of #203:
  // Outline at its left, the notes its right pane, and Fold all and Unfold all in its bar;
  // all three change only the view. The run's line is at the foot of the window (from 0.3.2;
  // open decision #263). From 0.5 (open decision #476, point 2) the bar begins with the
  // script's name and **Open script ▾**, and the notes' button, among those at its right, is
  // called **Margin**. The column is 920 pixels of code at the usual code size (100
  // characters), wider with the code, and the 300 pixels of the notes beside it.
  import { tick, untrack } from "svelte";
  import Editor from "../editor/Editor.svelte";
  import { coloursOf } from "../project/file-kinds";
  import { notesOf } from "../margin/notes";
  import { stood, type Stood } from "../margin/stale";
  import { trailOf } from "../margin/trail";
  import type { Note } from "../margin/notes";
  import { offLines, placed } from "../output/place";
  import { runProblems } from "../output/problems";
  import PictureFile from "../plots/PictureFile.svelte";
  import PlotViewer from "../plots/PlotViewer.svelte";
  import { sectionAt } from "../editor/sections";
  import OutlinePane from "./OutlinePane.svelte";
  import { paneOf } from "./panes";
  import Place from "./Place.svelte";
  import { held } from "./steady";
  import HelpBeside from "./HelpBeside.svelte";
  import HelpPlace from "./HelpPlace.svelte";
  import PaperPlace from "./PaperPlace.svelte";
  import Splitter from "./Splitter.svelte";
  import CallCard from "./CallCard.svelte";
  import CallStrip from "./CallStrip.svelte";
  import { BESIDE_WIDTH, DATA, HELP, PAPER, PLOTS, besideShown } from "./views";
  import DataViewer from "../data/DataViewer.svelte";
  import { readOnlyWords } from "../project/text";
  import type { Workspace } from "./workspace-state.svelte";
  import type { RunKey } from "../editor/runkey";
  import { callsAround } from "../help/call";
  import { cardOf, listed as argumentsListed, paramsOf, ticksOf, type Row } from "../editor/card";
  import { valuesOf, writeRow, writeValue } from "../editor/card-write";
  import type { Calling } from "../editor/signature";
  import { ticked } from "../editor/strip";
  import { bars } from "../theme/bars.svelte";
  import { editing } from "../theme/editing.svelte";
  import CodeSizes from "./CodeSizes.svelte";
  import type { Command } from "./commands";
  import { isMac } from "./mac";
  import RowMenu, { type RowAction } from "./RowMenu.svelte";
  import { scriptsHead, scriptsOf } from "./scripts-menu";
  import ShownFile from "./ShownFile.svelte";
  import RunButtons from "./RunButtons.svelte";
  import { BlockType, EditorView } from "@codemirror/view";
  import { followBy } from "./follow";

  let {
    workspace,
    lasting = true,
  }: {
    workspace: Workspace;
    /** Whether the browser keeps projects after the page is loaded again, which Paper says of a newer release. */
    lasting?: boolean;
  } = $props();

  // The margin editor shows the file of the tab shown, or the script Run runs where no tab is open.
  const path = $derived(workspace.activePath ?? workspace.scriptPath);
  const buffer = $derived(workspace.buffers[path]);
  const run = $derived(workspace.lastRun);
  // The last run belongs to this script only where it is the one that ran. Until the script
  // is run in this visit, its page shows its last output as the project's records have it,
  // laid out when the project was opened (open decision #179; release 0.5, step 26).
  const ours = $derived(workspace.pageRun(path));
  // How each result stands to the script as it is now. The engine says it of the results
  // of the script's last recorded run, by what each rests on, so that a changed file or
  // function marks them though the script is as it ran (release 0.5, step 27); the others
  // are marked by the engine's reading of the script after the last edit. Until the engine
  // has read an edited script, every result is marked edited, as in 0.1.
  const marked = $derived.by((): Map<number, Stood> => {
    if (ours === null || buffer === undefined) return new Map();
    const judged = workspace.standingOf(path, buffer.text, ours);
    if (buffer.text === ours.text) {
      return judged === null ? new Map() : stood(ours, ours.text, ours.ranges ?? [], judged);
    }
    const now = workspace.now;
    if (now === null || now.path !== path || now.text !== buffer.text) {
      return new Map(
        (ours.ranges ?? []).map((range) => [range.line, { mark: "edited" as const, line: null }]),
      );
    }
    return stood(ours, now.text, now.ranges, judged);
  });
  // The lines an error's trail names in this file, each with a note of what the call there
  // was given, or of the error raised there (the design, 7.16.1); nothing is run again.
  const trailNotes = $derived.by((): Note[] => {
    const last = workspace.lastRun;
    if (last === null) return [];
    const found: Note[] = [];
    for (const statement of last.statements) {
      if (statement.state !== "failed") continue;
      // The engine's own record of the error that stopped the run at this statement, with
      // its chain as fields (open decision #175, C22).
      const error = last.info.find((one) => one.line === statement.line)?.error ?? null;
      const code = typeof error?.["code"] === "string" ? error["code"] : null;
      for (const link of trailOf(error)) {
        if (link.file !== path || found.some((note) => note.line === link.line)) continue;
        found.push({
          line: link.line,
          main: link.raised ? "error" : link.pass ? "loop" : (link.text.split("(")[0] ?? ""),
          sub: link.text,
          // A step of an error's trail has no result of its own to head.
          heading: "",
          tags: link.raised && code !== null ? [{ text: code, kind: "error" }] : [],
          state: link.raised ? "failed" : "fresh",
          opens: false,
          place: null,
        });
      }
    }
    return found;
  });
  const notes = $derived.by(() => {
    const own = ours === null ? [] : notesOf(ours, marked);
    const extra = trailNotes.filter((note) => !own.some((one) => one.line === note.line));
    return [...own, ...extra].sort((a, b) => a.line - b.line);
  });
  const unfolded = $derived(workspace.views.script.unfolded[path] ?? []);
  const notesShown = $derived(workspace.views.panes.script.notes);
  // An output is shown under its statement where the reader unfolded it; what failed, and
  // what belongs to no statement, is always shown. A run is stopped from the top bar.
  const blocks = $derived(
    ours === null
      ? []
      : offLines(placed(ours), path, ours).filter(
          (one) =>
            one.block.line === null ||
            one.block.state === "failed" ||
            unfolded.includes(one.block.line),
        ),
  );
  /**
   * What **Export ▾** lists (release 0.3.2, step 9; open decision #263): the script with its
   * output as a PDF or as one HTML page, and the script alone, which is the script set as a
   * PDF with no output (the owner's answer of 3 December 2026).
   */
  // The notes beside the statements: their button, **Margin**, stands among the controls.
  const notesPane = $derived(paneOf(workspace, "script", "notes", null));
  // The column of Help beside the script (release 0.5, step 13; open decision #387, point
  // 3): F1 in the script, and **Help** in the row, open and close it. A file shown to be
  // read, which is no script, has none.
  const besidePane = $derived(paneOf(workspace, "script", "help", null));
  // Which groups of the bar's right end show a button, so that a rule stands between two.
  const exports = $derived(bars.script.export && path.endsWith(".zeff"));
  const folding = $derived(
    bars.script.fold || bars.script.unfold || bars.script.notes || bars.script.help,
  );

  // **Open script ▾**: the project's scripts, each with when it last ran, and a new one.
  const listed = $derived<RowAction[]>([
    ...scriptsOf(workspace.scripts, workspace.views.script.ran, Date.now()).map((one) => ({
      id: one.path,
      name: one.name,
      note: one.ran,
      mono: true,
      on: one.path === path,
      run: () => void workspace.open(one.path),
    })),
    {
      id: "new:",
      name: "New script",
      rule: workspace.scripts.length > 0,
      run: () => {
        workspace.make("script", "scripts");
        workspace.openFiles();
      },
    },
  ]);

  const exporting: RowAction[] = [
    { name: "Script with output, as PDF", run: () => void workspace.exportScript("ask", "pdf") },
    { name: "Script with output, as HTML", run: () => void workspace.exportScript("ask", "html") },
    { name: "The script alone", run: () => void workspace.exportScript("alone", "pdf") },
  ];
  const margin = $derived(
    notesShown
      ? {
          basis:
            ours === null
              ? `trail:${workspace.lastRun?.startedAt ?? ""}`
              : `${ours.startedAt}:${trailNotes.length}`,
          notes,
          unfolded,
          onnote: (line: number) => workspace.toggleUnfolded(path, line),
          // A frame's note opens the frame in Data; a plot's, the plot in Plots.
          onplace: (note: Note) => {
            if (note.place === "data") workspace.openData(note.main);
            else if (note.place === "plots") workspace.openPlotAt(note.line);
          },
        }
      : null,
  );
  /** The statements with an output to unfold. */
  const opening = $derived(notes.filter((note) => note.opens).map((note) => note.line));
  // What Fold all, Unfold all and Export ▾ do, as lines of ⌘K while a script is shown (release
  // 0.4.1, step 15; open decision #403, point 9): a button switched off is still found there.
  const scriptShown = $derived(
    ![PLOTS, DATA, HELP, PAPER].includes(workspace.views.active as string),
  );
  $effect(() => {
    const lines: Command[] = !scriptShown
      ? []
      : [
          {
            name: "Script: fold all outputs",
            hint: "an error stays",
            run: () => workspace.setUnfolded(path, []),
          },
          ...(opening.length === 0
            ? []
            : [
                {
                  name: "Script: unfold all outputs",
                  hint: "each under its statement",
                  run: () => workspace.setUnfolded(path, opening),
                },
              ]),
          ...(path.endsWith(".zeff") && !workspace.running
            ? [
                {
                  name: "Script: export with output, as PDF",
                  run: () => void workspace.exportScript("ask", "pdf"),
                },
                {
                  name: "Script: export with output, as HTML",
                  run: () => void workspace.exportScript("ask", "html"),
                },
                {
                  name: "Script: export the script alone, as PDF",
                  run: () => void workspace.exportScript("alone", "pdf"),
                },
              ]
            : []),
        ];
    untrack(() => (workspace.scriptCommands = lines));
  });
  $effect(() => () => (workspace.scriptCommands = []));
  // What the check found when it refused the script, shown above the results kept.
  const refusal = $derived(workspace.refusal);
  const refused = $derived(
    refusal !== null && refusal.script === path
      ? {
          basis: String(refusal.startedAt),
          placed: offLines(placed(refusal), path, refusal),
          edited: workspace.refusalEdited,
        }
      : null,
  );
  const output = $derived({
    basis:
      (ours ?? run) === null
        ? ""
        : `${(ours ?? run)?.startedAt}:${blocks.map((one) => one.block.line).join(",")}`,
    placed: blocks,
    edited: false,
    // An output is marked where its result is no longer the script's (`src/margin/stale.ts`).
    stale: (line: number | null): "edited" | "stale" | null => {
      if (line === null) return null;
      const at = marked.get(line);
      const live = at?.mark ?? "fresh";
      if (live !== "fresh") return live;
      // The engine's word of a result of the recorded run stands in place of the mark a run
      // of less than the script left on it.
      if (at?.sure === true) return null;
      return ours?.statements.find((one) => one.line === line)?.mark ?? null;
    },
    why: (line: number | null): string | null =>
      line === null ? null : (marked.get(line)?.why ?? null),
    refused,
    // What each statement made, as its note names it, for the header of its output.
    named: (line: number) => {
      const heading = notes.find((note) => note.line === line)?.heading ?? "";
      return heading === "" ? null : heading;
    },
    oncancel: () => workspace.cancel(),
    onfold: (line: number) => workspace.toggleUnfolded(path, line),
    workspace,
  });

  $effect(() => {
    if (workspace.ready && buffer === undefined) void workspace.open(path);
  });

  // The width of the place an output unfolds in, in characters of the print's own font: the
  // engine prints its tables at that width (the design, 7.4). A hidden run of a hundred
  // characters in that font gives a character's width; the output spans the code's column and
  // the notes', less its edge, its padding and its hairlines.
  let probe = $state<HTMLElement | null>(null);
  $effect(() => {
    const at = sheet;
    const ruler = probe;
    if (at === null || ruler === null) return;
    const measure = () => {
      const content = at.querySelector<HTMLElement>(".cm-content");
      const char = ruler.getBoundingClientRect().width / 100;
      if (content === null || !(char > 0)) return;
      workspace.setPrintWidth((content.clientWidth - 16 - 32 - 2) / char);
    };
    const watch = new ResizeObserver(measure);
    watch.observe(at);
    watch.observe(ruler);
    measure();
    return () => watch.disconnect();
  });

  // The errors of the engine's check on the script's lines (open decision #377): the lines
  // are checked when the script is shown, and again when typing in it pauses.
  $effect(() => {
    if (workspace.ready && buffer?.loaded && !buffer.readOnly) {
      workspace.wantLineErrors(path, buffer.text);
    }
  });
  const explain = (code: string, line: number) => void workspace.explainLine(path, code, line);
  const errors = $derived.by(() => {
    const found = workspace.lineErrors[path];
    return found === undefined || buffer?.readOnly === true
      ? null
      : { text: found.text, errors: found.errors, onpage: explain };
  });
  // What the last run said of the script's lines (release 0.4, step 13): the error that
  // stopped it, red, and its warnings, amber; nothing while a run goes.
  const ranLines = $derived.by(() => {
    const ran = workspace.ranOf(path);
    return ran === null || buffer?.readOnly === true
      ? null
      : {
          text: ran.text,
          errors: runProblems(ran, path),
          onpage: explain,
          basis: `${ran.startedAt}:${ran.state}`,
        };
  });
  // The language server's errors are those same errors, told at every key: they are shown by
  // the lines above, after a pause, and only what else it says is underlined as it comes.
  const underlined = $derived(
    (workspace.diagnostics[path] ?? []).filter((one) => one.severity !== 1),
  );

  // The engine's reading of the script as it stands, for the marks and for Run to here.
  $effect(() => {
    if (workspace.ready && buffer?.loaded && !buffer.readOnly) {
      workspace.readStatements(path, buffer.text);
    }
  });
  // The engine is asked whether the results of the recorded run on the page still stand,
  // each time the script, the project's files or the page's run change, and once a run has
  // ended (release 0.5, step 27).
  $effect(() => {
    void buffer?.text;
    void ours;
    void workspace.filesChanged;
    if (workspace.ready && !workspace.running && buffer?.loaded && path.endsWith(".zeff")) {
      untrack(() => workspace.askStanding());
    }
  });
  // A text file that is no script, shown to be read (#228).
  const reading = $derived(buffer?.readOnly === true);
  // Run to here on every statement's line number but the first, which has nothing before it.
  // (What a press does is one function for the life of the place, as the run key's are below.
  // The engine reads a script twice after an edit, at once for this place and a moment after
  // the last key for the others; with a function made at each reading the words were drawn
  // afresh at the second, on the same lines, and a press that fell then was lost: release
  // 0.4, step 27a.)
  const runBefore = (line: number) => void workspace.runPart("to", line);
  const runto = $derived.by(() => {
    const now = workspace.now;
    if (now === null || now.path !== path || buffer === undefined || now.text !== buffer.text) {
      return null;
    }
    const lines = now.ranges.filter((one) => one.kind === "statement").map((one) => one.line);
    return { lines: lines.slice(1), onrun: runBefore };
  });

  // The run key on the cursor's line (#255): the statements of the script as the engine reads
  // it as it stands, what one of them reads, and the run that ⌘↵ makes.
  const mac = isMac();
  // (Each is one function for the life of the place, reading the script shown when it is
  // called: the key is then not drawn afresh each time the engine reads the script.)
  const readBefore = (line: number) => workspace.readBefore(path, line);
  const runStatement = (line: number) => void workspace.runStatement(line);
  const runkey = $derived.by((): RunKey | null => {
    if (reading || buffer === undefined) return null;
    const now = workspace.now;
    const read = now !== null && now.path === path && now.text === buffer.text;
    return {
      statements: read
        ? now.ranges
            .filter((one) => one.kind === "statement")
            .map((one) => ({ line: one.line, end: one.end }))
        : null,
      running: workspace.running,
      mac,
      needs: readBefore,
      onrun: runStatement,
      hidden: !editing.runKey,
    };
  });

  /** ⌥⇧↵: unfold or fold the output of the statement at the cursor. */
  function unfoldAt(line: number): void {
    const range = ours?.ranges?.find(
      (one) => one.kind === "statement" && one.line <= line && line <= one.end,
    );
    if (range !== undefined && notes.some((note) => note.line === range.line && note.opens)) {
      workspace.toggleUnfolded(path, range.line);
    }
  }

  // The page stays where the reader is while a run replaces its output (see `steady.ts`).
  let pane = $state<HTMLElement | null>(null);
  let sheet = $state<HTMLElement | null>(null);
  let editor = $state<ReturnType<typeof Editor> | null>(null);

  // The call the cursor is in (release 0.5, steps 38 to 40; open decision #404, points 4 to
  // 7): its card in the notes' column, or its usage in the strip at the foot of the script
  // while the call is written, with how much of the script the strip lies over. Which of the
  // two is the reader's choice in Settings; where the card cannot be drawn, the notes being
  // hidden or the engine not listing the usage's arguments, the strip stands in its place.
  // What the call writes is read once, for both: the card's rows, and the strip's ticks.
  let calling = $state.raw<Calling | null>(null);
  let strip = $state(0);
  const read = $derived(
    calling !== null && argumentsListed(calling.usage)
      ? cardOf(calling.usage, calling.call, calling.at, workspace.lineProblems(path), calling.text)
      : null,
  );
  const carded = $derived(read !== null && notesShown && editing.card);
  const inStrip = $derived(
    calling === null || !calling.strip || carded
      ? null
      : read === null
        ? calling.usage
        : ticked(calling.usage, ticksOf(read)),
  );
  const covered = $derived(inStrip === null ? 0 : strip);

  let cardShown = $state<ReturnType<typeof CallCard> | null>(null);
  /** What a press on a row of the card, or on one of its values, writes into the script. */
  function writeFromCard(pressed: Row, value: string | null): void {
    if (calling === null) return;
    const { usage, call: shown } = calling;
    // After a name that takes one of a fixed list its values are offered, as when it is typed.
    const list = value === null && pressed.param !== null && valuesOf(pressed.param).length > 0;
    editor?.writeCall((text, at) => {
      // The card follows the script a moment behind, since the engine is asked about each
      // change of it: a press made in that moment is of the call as it stands by now.
      const call = callsAround(text, at).find((one) => one.open === shown.open);
      if (call === undefined || call.name !== shown.name) return null;
      const row = cardOf(usage, call, at, [], text).rows.find((one) => one.name === pressed.name);
      if (row === undefined) return null;
      const params = paramsOf(usage, call.dotted);
      return value === null
        ? writeRow(row, params, call, at, text)
        : writeValue(row, params, call, at, text, value);
    }, list);
  }

  // The script shown again from another place, or another script: the view as far down as the
  // reader left it, unless a line of it has just been asked for. The results are drawn, and the
  // lines measured, a moment after the script is: until then the view may not reach so far.
  const loaded = $derived(buffer?.loaded === true);
  $effect(() => {
    const scroller = pane;
    const of = path;
    if (scroller === null || !loaded) return;
    const asked = untrack(() => workspace.reveal);
    if (asked !== null && asked.path === of && asked.count > workspace.done.reveal) return;
    const top = workspace.leftAt[of]?.top ?? 0;
    const back = () => {
      if (pane === scroller && path === of) scroller.scrollTop = top;
    };
    void tick().then(() => {
      back();
      if (top > 0) requestAnimationFrame(() => requestAnimationFrame(back));
    });
  });
  /** Where the reader left the script shown: what was selected, and how far down the view was. */
  function leave(of: string, part: { anchor: number; head: number } | { top: number }): void {
    const was = workspace.leftAt[of] ?? { anchor: 0, head: 0, top: 0 };
    workspace.leftAt[of] = { ...was, ...part };
  }

  // The column of Help beside the script. It stands beside a script alone, at the width the
  // project keeps for it, and at no more than leaves the rest of the window its room (360
  // pixels in a window of 1,024: `besideShown`).
  let whole = $state<HTMLElement | null>(null);
  let windowWidth = $state(typeof window === "undefined" ? 1280 : window.innerWidth);
  const scripted = $derived(path.endsWith(".zeff") && buffer?.readOnly !== true);
  const besideOpen = $derived(besidePane.open && scripted && buffer?.loaded === true);
  const besideDrawn = $derived(besideShown(workspace.views.beside.width, windowWidth));
  /** Where the cursor is in the script shown, as the editor tells it. */
  let place = $state<{ path: string; line: number; character: number } | null>(null);
  // The column follows the cursor: asked a moment after the cursor or the script last moved,
  // and again when the check or a run says something new of the script's lines.
  $effect(() => {
    if (!besideOpen) return;
    const at = place?.path === path ? place : { path, line: 0, character: 0 };
    // What the column is of: the text, and what was said of its lines.
    void buffer?.text;
    void workspace.lineErrors[path];
    void workspace.ranOf(path);
    const timer = setTimeout(() => void workspace.followBeside(at.path, at.line, at.character), 80);
    return () => clearTimeout(timer);
  });
  let release: (() => void) | null = null;
  // Just before a run takes the old results off the page: hold its height, and note the
  // reader's place in the script, which is the statement, with its output, at the top of
  // their view. The editor says which, and where it stands when the results are new.
  $effect(() => {
    const hold = () => {
      if (release === null && pane !== null && sheet !== null && editor !== null) {
        release = held(sheet, pane, editor.place());
      }
    };
    return workspace.beforeRun(hold);
  });
  // After a statement run alone has ended and its result is drawn: the view shows the
  // result and the line the cursor has moved on to, which is never left out of view (open
  // decision #257, as amended on 3 December 2026). Where everything stands is asked of the
  // editor itself, which knows the height of every line and result of the script, drawn or
  // not: in a long script it draws only the lines near the window.
  $effect(() => {
    const asked = workspace.followed;
    if (asked === null || asked.path !== path) return;
    void tick().then(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const scroller = pane;
          const editor = scroller?.querySelector<HTMLElement>(".cm-editor") ?? null;
          const view = editor === null ? null : EditorView.findFromDOM(editor);
          if (scroller === null || view === null) return;
          const doc = view.state.doc;
          const now = workspace.now;
          const ranges =
            now !== null && now.path === path
              ? now.ranges.filter((one) => one.kind === "statement")
              : [];
          const own = ranges
            .slice()
            .reverse()
            .find((one) => one.line <= asked.line) ?? {
            line: asked.line,
            end: asked.line,
          };
          if (own.line > doc.lines) return;
          // Down the page from the top of the script, as the editor measures; `from` is where
          // the script begins in the window.
          const from = view.documentTop;
          const partsAt = (line: number) => {
            const block = view.lineBlockAt(doc.line(Math.min(line, doc.lines)).from);
            return Array.isArray(block.type) ? block.type : [block];
          };
          const first = partsAt(own.line).find((part) => part.type === BlockType.Text);
          // What stands under the statement's last line: its result, and what was said of it.
          const under = partsAt(own.end).filter((part) => part.type === BlockType.WidgetAfter);
          const head = under[0];
          const tail = under[under.length - 1];
          const result =
            head === undefined || tail === undefined
              ? null
              : { top: head.top, bottom: tail.bottom };
          if (first === undefined) return;
          // The cursor's line, where it has moved on to one under the statement.
          const at = doc.lineAt(view.state.selection.main.head).number;
          const cursor =
            asked.stay || at <= own.end
              ? undefined
              : partsAt(at).find((part) => part.type === BlockType.Text);
          const within = scroller.getBoundingClientRect();
          const by = followBy({
            view: { top: within.top, bottom: within.bottom },
            statement: from + first.top,
            result:
              result === null ? null : { top: from + result.top, bottom: from + result.bottom },
            cursor:
              cursor === undefined
                ? null
                : { top: from + cursor.top, bottom: from + cursor.bottom },
          });
          if (by !== 0) scroller.scrollTop += by;
        }),
      ),
    );
  });
  // After the results of a run that has ended are drawn: give the reader's place back.
  $effect(() => {
    if (run?.state !== "running" && release !== null) {
      const done = release;
      release = null;
      void tick().then(() => requestAnimationFrame(done));
    }
  });
</script>

<svelte:window bind:innerWidth={windowWidth} />

{#if workspace.views.active === PLOTS}
  <!-- The Plots place, on its own frame of panes; or a picture file of the project, opened. -->
  {#if workspace.picture !== null}
    <PictureFile {workspace} />
  {:else}
    <PlotViewer {workspace} />
  {/if}
{:else if workspace.views.active === DATA}
  <DataViewer {workspace} />
{:else if workspace.views.active === HELP}
  <HelpPlace {workspace} />
{:else if workspace.views.active === PAPER}
  <PaperPlace {workspace} {lasting} />
{:else}
  {#snippet outline()}
    <OutlinePane
      sections={workspace.sections}
      current={workspace.cursor?.path === path
        ? (sectionAt(workspace.sections, workspace.cursor.line)?.line ?? null)
        : null}
      running={workspace.running}
      ongo={(section) => void workspace.goTo(path, section.line, true)}
      onrun={(section) => void workspace.runSection(section)}
    />
  {/snippet}
  {#snippet start()}
    <!-- What the place shows, and the project's other scripts (release 0.5, step 9; open
         decision #476, point 2). -->
    <ShownFile {workspace} {path} />
    {#if bars.script.open}
      <RowMenu
        label="The scripts of the project"
        words="Open script ▾"
        head={scriptsHead(workspace.scripts)}
        wide
        actions={listed}
      />
    {/if}
  {/snippet}
  {#snippet controls()}
    <!-- The right end of Script's row, in the order of #476, point 2: the export and the code's
         size; what folds the outputs, and Margin; Check and Run; a thin rule between groups. -->
    <span class="copied" aria-live="polite" data-testid="copied">{workspace.copied}</span>
    <span class="gap"></span>
    <!-- Each button stands while its switch of Settings → Bars is on (release 0.4.1, step
         15; open decision #403, point 9). -->
    {#if exports}
      <!-- Export ▾ (open decision #263): a small menu in place of the one long word. -->
      <RowMenu
        label="Export"
        words="Export ▾"
        outlined
        disabled={workspace.running}
        why="A run is under way"
        actions={exporting}
      />
    {/if}
    {#if bars.script.size}<CodeSizes />{/if}
    {#if (exports || bars.script.size) && folding}
      <span class="rule" aria-hidden="true"></span>
    {/if}
    {#if bars.script.fold}
      <button
        class="view"
        data-kind="tool"
        onclick={() => workspace.setUnfolded(path, [])}
        title="Fold every output. An error stays">Fold all</button
      >
    {/if}
    {#if bars.script.unfold}
      <button
        class="view"
        data-kind="tool"
        onclick={() => workspace.setUnfolded(path, opening)}
        disabled={opening.length === 0}
        title={opening.length === 0
          ? "Nothing to unfold: no statement has an output"
          : "Unfold every output under its statement"}>Unfold all</button
      >
    {/if}
    {#if bars.script.notes}
      <button
        class="view"
        data-kind="view"
        aria-pressed={notesPane.open}
        title={notesPane.title}
        onclick={() => notesPane.set(!notesPane.open)}>{notesPane.label}</button
      >
    {/if}
    {#if bars.script.help && scripted}
      <button
        class="view"
        data-kind="view"
        aria-pressed={besidePane.open}
        title="{besidePane.title}: F1 in the script"
        onclick={() => besidePane.set(!besidePane.open)}>{besidePane.label}</button
      >
    {/if}
    {#if (exports || bars.script.size || folding) && (bars.script.check || bars.script.run)}
      <span class="rule" aria-hidden="true"></span>
    {/if}
    <RunButtons {workspace} check={bars.script.check} run={bars.script.run} />
  {/snippet}
  <Place
    {workspace}
    name="Script"
    left={[{ ...paneOf(workspace, "script", "outline", outline), link: bars.script.outline }]}
    {start}
    bar={controls}
  >
    {#if workspace.exportAsking === path}
      <!-- A script that has not been run has no output to set: the reader says which is meant. -->
      <div class="asking" role="group" aria-label="Export script with output">
        <span>
          <!-- What an earlier visit left on the page (step 26) is no run of this one: the
               engine has nothing of it to set, and no figure. -->
          <span class="mono">{path}</span>
          {workspace.restored[path] === undefined
            ? "has not been run, so it has no output to set."
            : "has not been run in this visit, so its output is not here to set."}
        </span>
        <button
          class="word strong"
          data-kind="form"
          onclick={() => void workspace.exportScript("run")}>Run, then export</button
        >
        <button class="word" data-kind="form" onclick={() => void workspace.exportScript("alone")}
          >Export the script alone</button
        >
        <button class="word" data-kind="form" onclick={() => (workspace.exportAsking = null)}
          >Cancel</button
        >
      </div>
    {/if}
    {#if reading}
      <p class="reading" role="note" data-testid="read-only">
        {readOnlyWords(path, workspace.writerOf(path))}
      </p>
    {/if}
    <div class="place" bind:this={whole}>
      <div
        class="script"
        style:--zemp-margin={notesShown ? "300px" : "0px"}
        style:--zemp-call-bar={carded
          ? "color-mix(in srgb, var(--accent) 45%, transparent)"
          : undefined}
      >
        <section
          class="margin"
          aria-label="Script with its notes and output"
          bind:this={pane}
          onscroll={() => pane !== null && leave(path, { top: pane.scrollTop })}
        >
          <div class="sheet" bind:this={sheet} data-width={workspace.printWidth}>
            <span class="probe mono" aria-hidden="true" bind:this={probe}>{"0".repeat(100)}</span>
            {#if buffer?.loaded}
              {#key path}
                <Editor
                  bind:this={editor}
                  text={buffer.text}
                  label={reading ? "The file, read only" : "The script"}
                  language={coloursOf(path, reading)}
                  readOnly={reading}
                  onchange={(text) => workspace.edit(path, text)}
                  onrun={() => void workspace.run()}
                  inline={output}
                  notes={margin}
                  onask={reading
                    ? undefined
                    : (line, selected) => void workspace.askHere(path, line, selected)}
                  onunfold={unfoldAt}
                  onstatement={runStatement}
                  advance={workspace.advance?.path === path ? workspace.advance : null}
                  {runto}
                  {runkey}
                  oncursor={(line) => (workspace.cursor = { path, line })}
                  reveal={workspace.reveal?.path === path ? workspace.reveal : null}
                  inserting={workspace.inserting?.path === path ? workspace.inserting : null}
                  undoable={workspace.lineChanges[path] ?? null}
                  laid={workspace.laid?.path === path ? workspace.laid : null}
                  oninserted={(count) => workspace.inserted(count)}
                  takingback={workspace.takingBack?.path === path ? workspace.takingBack : null}
                  diagnostics={underlined}
                  {errors}
                  runLines={ranLines}
                  opening={workspace.opening?.path === path ? workspace.opening : null}
                  onhover={(line, character) => workspace.hoverCard(path, line, character)}
                  oncomplete={(line, character) => workspace.complete(path, line, character)}
                  onlater={(name, line) => workspace.completeLater(path, name, line)}
                  onusage={reading
                    ? undefined
                    : (line, character) => workspace.signature(path, line, character)}
                  onshowusage={(now) => (calling = now)}
                  {covered}
                  onentercard={() => cardShown?.enter() ?? false}
                  oncardleft={() => cardShown?.left() ?? null}
                  done={workspace.done}
                  left={workspace.leftAt[path] ?? null}
                  onleave={(
                    (of) => (anchor: number, head: number) =>
                      leave(of, { anchor, head })
                  )(path)}
                  onhelp={(name, line, character) =>
                    void (scripted
                      ? workspace.openHelpAt(path, name, line, character)
                      : name !== "" && workspace.showHelpAt(path, name, line, character))}
                  onbeside={scripted ? () => besidePane.set(!besidePane.open) : undefined}
                  onplace={(line, character) => (place = { path, line, character })}
                  onchosen={(chosen) => {
                    if (chosen !== null) workspace.chosen = { path, ...chosen };
                    else if (workspace.chosen?.path === path) workspace.chosen = null;
                  }}
                  onindent={(line, character, typed) =>
                    workspace.indent(path, line, character, typed)}
                >
                  {#snippet over()}
                    {#if carded && read !== null && calling !== null}
                      <CallCard
                        bind:this={cardShown}
                        card={read}
                        call={calling.call.open}
                        top={calling.top}
                        onfix={(fix) => void editor?.fix(fix)}
                        onrow={(row) => writeFromCard(row, null)}
                        onvalue={writeFromCard}
                        onleave={() => editor?.focus()}
                      />
                    {/if}
                  {/snippet}
                </Editor>
              {/key}
            {/if}
          </div>
        </section>
        {#if inStrip !== null}
          <CallStrip usage={inStrip} bind:height={strip} />
        {/if}
      </div>
      {#if besideOpen}
        <Splitter
          orientation="vertical"
          label="The width of Help beside the script"
          value={besideDrawn}
          least={BESIDE_WIDTH.least}
          most={BESIDE_WIDTH.most}
          ondrag={(x) => workspace.setBesideWidth((whole?.getBoundingClientRect().right ?? 0) - x)}
          onstep={(direction) => workspace.setBesideWidth(besideDrawn - direction * 16)}
        />
        <HelpBeside
          shown={workspace.beside}
          width={besideDrawn}
          onpage={(shown) => void workspace.openBeside(shown)}
          onclose={() => {
            besidePane.set(false);
            editor?.focus();
          }}
          onfix={(fix) => editor?.fix(fix) ?? false}
        />
      {/if}
    </div>
  </Place>
{/if}

<style>
  .place {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  /* The script, with the strip over its last lines while a call is written. */
  .script {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
    position: relative;
  }
  .margin {
    background: var(--window);
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .probe {
    font-size: calc(var(--code-size, 14px) - 1px);
    position: absolute;
    visibility: hidden;
    white-space: pre;
  }
  .sheet {
    position: relative;
    margin: 0 auto;
    /* 920 pixels of code: its line numbers and 100 characters, the longest line Zeff's
       formatter leaves (Language Reference, section 3), so that formatted code never wraps
       beside its notes where the window gives the room. */
    /* The code's column holds a line of 100 characters on one row, with the room every line
       leaves at its right end for the run key (62 pixels; open decision #255), and the notes. */
    max-width: calc(920px * var(--code-scale, 1) + 62px + var(--zemp-margin, 0px));
    padding: 0 18px;
  }
  .rule {
    background: var(--line);
    flex: none;
    height: 20px;
    margin: 0 -2px;
    width: 1px;
  }
  .gap {
    flex: 1;
  }
  .reading {
    background: var(--softer);
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    flex: none;
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 8px 18px;
  }
  .asking {
    align-items: center;
    background: var(--softer);
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    font-size: calc(13.5px * var(--ui-scale, 1));
    gap: 8px;
    padding: 8px 14px;
  }
  .copied {
    color: var(--ok);
    font-size: calc(13px * var(--ui-scale, 1));
  }
  /* Fold all and Unfold all, at the row's right end, are toolbar buttons, and the three
     answers of the line that asks before a script not yet run is exported are form buttons:
     the sheet of the controls draws both (release 0.4.1, step 2; open decision #425). */
  .view {
    margin-left: -8px;
  }
</style>
