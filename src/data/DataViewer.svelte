<script lang="ts">
  // The Data place (open decision #75, as the owner answered it; the margin editor's design,
  // section 8): the frames of the last run at the left, each by the statement that made it, and
  // the frame chosen as a grid. The grid draws only the rows near its window and asks the
  // engine for them a page at a time, so a frame of any length scrolls without a pause; every
  // cell is written as the engine prints it, a missing value `NA`, never blank. The header and
  // the row numbers with the first variable stay in place as the grid is scrolled. The view
  // can be kept to the rows of a condition, sorted by a variable and searched, each done by
  // the engine (step 14b); each header draws the variable's distribution as the engine bins
  // it; a range of cells can be copied as the engine wrote them; and Copy as Zeff (#114) puts
  // on the clipboard the statement that gives what the view shows. Nothing here changes a
  // frame: an edit made in Variables (release 0.4, step 9) is the statement it writes, shown
  // first and put into the script only when asked.
  import { tick, untrack } from "svelte";
  import { textSize } from "../theme/textsize.svelte";
  import { decimalsIn, withDecimals } from "./decimals";
  import { frameKey, framesCount, framesHead, framesOffered, type KeptFrame } from "./frames";
  import { frozenOf, frozenWith, laidOut, refusedSaid } from "./frozen";
  import {
    byShares,
    dictionaryAsked,
    examplesAsked,
    examplesOf,
    hasLabels,
    largestOf,
    panelOf,
    readersOf,
    sharesOf,
    sortOf,
    summaryRows,
    type Said,
  } from "./dictionary";
  import {
    convertsTo,
    notCarried,
    placeFor,
    refusal,
    statementFor,
    type Edit,
    type Now,
    type Placed,
  } from "./edits";
  import {
    UNFOLDED,
    countOfSuggestions,
    keyOf,
    kindsAsked,
    kindsOf,
    namesSomething,
    noSuggestion,
    ofPanel,
    placeholders,
    statementOf,
    wordsOf,
    type Kinds,
    type Suggestion,
  } from "./kinds";
  import type { Workspace } from "../app/workspace-state.svelte";
  import type { Bars, Rows, Variable } from "../engine/messages";
  import { counted } from "../margin/notes";
  import { afterName } from "../output/printed-head";
  import Place from "../app/Place.svelte";
  import RowMenu, { type RowAction } from "../app/RowMenu.svelte";
  import {
    FEW_TEXT,
    LENGTHS,
    LENGTHS_FRAME,
    asked as statementsOf,
    differingLine,
    emptyCells,
    firstValues,
    isWhole,
    isCounted,
    kindOf,
    missingCells,
    missingOf,
    printedValues,
    repeated,
    summaryCells,
    tabulated,
    typeInWords,
    type Key,
  } from "./properties";
  import { columnWidth, headFacts, headLine, headTitle } from "./widths";
  import { named, viewAsZeff } from "./zeff";

  let { workspace }: { workspace: Workspace } = $props();

  /** Rows fetched at a time, the height of a row and of the header, in pixels. */
  const PAGE = 200;
  const ROW = 25;
  const HEAD = 58;

  // The frames of every script's latest run (release 0.4, step 7; open decision #298, point
  // 6), grouped by script, and the one the place shows: a frame is known by its script and
  // its name, since two scripts may bind one name to different frames.
  const groups = $derived(workspace.frameGroups);
  const frame = $derived(workspace.shownFrame);
  const chosen = $derived(frame?.name ?? null);
  /** The run that made the frame shown: a run of its script afresh fetches its rows afresh. */
  const madeAt = $derived(
    frame === null ? 0 : (workspace.framesBy[frame.script]?.run.startedAt ?? 0),
  );
  // The frames as a menu of the place's row (release 0.3.1, step 8a; open decision #245): each
  // by its name, its size and the line of the statement that made it, under its script and
  // the time of its run, an edited script's group hatched (#298, points 4 and 6).
  const framesMenu = $derived<RowAction[]>(
    groups.flatMap((group) =>
      framesOffered(group).map((one) => ({
        ...one,
        mono: true,
        stale: workspace.editedSince(group.script),
        on: one.id === frame?.key,
        run: () => workspace.showFrame(one.id),
      })),
    ),
  );
  /** The frame's script as the row names it: its file's name, or its path where two share one. */
  const scriptName = $derived(
    frame === null ? "" : (groups.find((group) => group.script === frame.script)?.name ?? ""),
  );
  // What the place shows: the grid, or the variables of the frame in its place.
  const variablesShown = $derived(workspace.views.panes.data.variables);
  /**
   * The frame's size, and what it is a panel of, as the engine writes them after its name in
   * the frame's header: said once, at the grid's foot (release 0.5, step 10; open decision
   * #476, point 3). The bar has the name.
   */
  const facts = $derived.by(() => {
    const header = first?.header ?? "";
    return (chosen === null ? null : afterName(header, chosen)) ?? header;
  });

  // The pages fetched of the frame shown, by their number; the frame's header and variables.
  let pages = $state<Record<number, string[][]>>({});
  // The pages already asked for: not shown, so kept as a plain record.
  let asked: Record<number, true> = {};
  let first = $state<Rows | null>(null);
  let shownFor = $state<KeptFrame | null>(null);
  let problem = $state("");
  // Each fetch of the pages afresh: an answer to an earlier one is not shown.
  let generation = 0;
  // Whether the last filter asked for was cancelled, until a condition is kept again or
  // another frame is shown.
  let stopped = $state(false);
  // A filter the engine has been making for a moment: said, with the control that stops it.
  // One that is made at once is not said, so that the line does not flicker.
  let filterGoing = $state(false);
  $effect(() => {
    if (workspace.filtering === 0) {
      filterGoing = false;
      return;
    }
    const timer = setTimeout(() => (filterGoing = true), 200);
    return () => clearTimeout(timer);
  });

  // How the frame is shown: the view state, kept with the project.
  const view = $derived(
    frame === null ? { where: "", sort: null, search: "" } : workspace.viewOf(frame),
  );

  async function fetchPage(of: KeptFrame, page: number): Promise<void> {
    if (asked[page]) return;
    asked[page] = true;
    const asking = generation;
    try {
      const found = await workspace.rows(of, page * PAGE, PAGE);
      if (of.key !== shownFor?.key || asking !== generation) return;
      if (found.filter?.stopped === true) {
        // The filter was stopped and not by the control here, which sets the condition
        // aside itself: every row stays, and the condition is set aside.
        stopped = true;
        workspace.setView(of, { where: "" });
        return;
      }
      pages = { ...pages, [page]: found.rows };
      if (page === 0) first = found;
    } catch (error) {
      if (asking === generation) problem = (error as Error).message;
    }
  }

  // A new frame chosen, a new run or a new view: the pages fetched afresh.
  $effect(() => {
    void frame?.key;
    void madeAt;
    const name = untrack(() => frame);
    void [view.where, view.sort?.variable, view.sort?.desc, view.search];
    generation += 1;
    pages = {};
    asked = {};
    problem = "";
    selection = null;
    shownFor = name;
    if (name !== null) void fetchPage(name, 0);
    else first = null;
  });

  // The window of the grid, and the rows near it.
  let grid = $state<HTMLElement | null>(null);
  let top = $state(0);
  let height = $state(600);
  // The rows the view keeps: the grid is as long as they are.
  const total = $derived(first?.kept ?? 0);
  const from = $derived(Math.max(0, Math.floor(top / ROW) - 20));
  const to = $derived(Math.min(total, Math.ceil((top + height) / ROW) + 20));
  // (The header stands above the first row: a row's place is the header's height and its own.)
  $effect(() => {
    if (shownFor === null || first === null) return;
    for (
      let page = Math.floor(from / PAGE);
      page <= Math.floor(Math.max(to - 1, 0) / PAGE);
      page++
    ) {
      void fetchPage(shownFor, page);
    }
  });
  const rowAt = (row: number) => pages[Math.floor(row / PAGE)]?.[row % PAGE] ?? null;
  // The decimals each column of numbers is drawn with, so that its points stand in line (open
  // decision #232, P3): the most any of its values has, among the pages fetched. Only what
  // is drawn is filled with zeros; a cell copied or searched is the engine's own figure.
  const decimals = $derived.by(() => {
    const most: number[] = [];
    for (const rows of Object.values(pages)) {
      for (const row of rows) {
        row.forEach((cell, at) => {
          const has = decimalsIn(cell);
          if (has !== null && has > (most[at] ?? 0)) most[at] = has;
        });
      }
    }
    return most;
  });

  // The variables hidden from the grid (the owner's ruling of 18 November 2026): the view's
  // alone, kept for each frame; a hidden variable is still listed and in every result.
  const hidden = $derived(frame === null ? [] : workspace.hiddenOf(frame));
  const shown = $derived(
    (first?.variables ?? [])
      .map((variable, at) => ({ variable, at }))
      .filter(({ variable }) => !hidden.includes(variable.name)),
  );
  /** The panel the frame is, from its header: its unit and its time, for the role of each. */
  const panel = $derived(panelOf(first?.header ?? ""));
  const roleOf = (name: string) =>
    panel?.unit === name ? "panel unit" : panel?.time === name ? "panel time" : "";
  /** The type as the engine names it, with `labels` where its values carry labels. */
  const typeShown = (one: Variable) => `${one.type}${hasLabels(one) ? ", labels" : ""}`;
  /** The values column: a labelled variable's codes and labels, a category's count of levels. */
  function valuesOf(one: Variable): string {
    if (hasLabels(one))
      return one.codes === null
        ? (one.labels ?? []).map((label) => label.join(" ")).join(", ")
        : one.codes.map((code) => `${code.code} ${code.shown}`).join(", ");
    if (/^Category\b/.test(one.type) && one.bars?.levels !== undefined)
      return `${counted(one.bars.levels.length)} levels`;
    return "";
  }

  // Suggested kinds (open decision #305; release 0.4, step 10). They are the engine's own
  // table for the frame, `suggest_kinds` (release 0.5, step 23): a suggestion is shown with
  // what was seen and the statement that would make it so, and changes nothing. Asked of the
  // whole frame when the dictionary or a card is shown, and again when the run changes.
  let kinds = $state<Kinds | null>(null);
  const kindsWanted = $derived(variablesShown || workspace.views.data.variable !== null);
  const kindsAsking = $derived(
    frame === null || first === null || !kindsWanted
      ? null
      : JSON.stringify([frame.name, frame.script, madeAt, first.variables.map((one) => one.name)]),
  );
  $effect(() => {
    const now = kindsAsking;
    kinds = null;
    if (now === null) return;
    const [of, script, , names] = JSON.parse(now) as [string, string, number, string[]];
    let old = false;
    void workspace
      .askAfter([kindsAsked(of)], script, UNFOLDED)
      .then((answer) => {
        if (!old) kinds = kindsOf(answer.printed[0] ?? "", names);
      })
      .catch(() => {
        if (!old) kinds = kindsOf("", names);
      });
    return () => {
      old = true;
    };
  });
  // The engine's closing lines name twenty variables at most. The card of one they only
  // counted asks of that variable alone.
  const kindsAlone = $derived.by(() => {
    const name = workspace.views.data.variable;
    if (kindsAsking === null || kinds?.cut !== true || frame === null || name === null) return null;
    if (kinds.why[name] !== undefined) return null;
    if (kinds.suggestions.some((one) => one.variable === name)) return null;
    return JSON.stringify([frame.name, frame.script, name]);
  });
  $effect(() => {
    const now = kindsAlone;
    if (now === null) return;
    const [of, script, name] = JSON.parse(now) as [string, string, string];
    let old = false;
    void workspace
      .askAfter([kindsAsked(of, name)], script, UNFOLDED)
      .then((answer) => {
        const why = kindsOf(answer.printed[0] ?? "", [name]).why[name];
        if (!old && kinds !== null && why !== undefined) kinds.why[name] = why;
      })
      .catch(() => undefined);
    return () => {
      old = true;
    };
  });

  /** The suggestions shown: those not put off by **Not now**, a panel's two together. */
  const putOff = $derived(frame === null ? [] : workspace.putOffOf(frame));
  const suggestions = $derived.by((): Suggestion[] => {
    const all = kinds?.suggestions ?? [];
    const off = (one: Suggestion) => putOff.includes(keyOf(one));
    const panelOff = all.some((one) => ofPanel(one) && off(one));
    return all.filter((one) => !(ofPanel(one) ? panelOff : off(one)));
  });
  const suggestionOf = (name: string): Suggestion | null =>
    suggestions.find((one) => one.variable === name) ?? null;
  /** The distinct values of a code or a panel's unit, whose mean has no meaning. */
  const asCode = (name: string): string | null => namesSomething(suggestionOf(name));

  // The dictionary (#266, the row Variables): Find over names and labels, and the chips.
  let finding = $state("");
  type Chip = "all" | "number" | "labelled" | "category" | "missing" | "suggested";
  let chip = $state<Chip>("all");
  const inChip = (one: Variable, which: Chip) =>
    which === "all" ||
    (which === "missing"
      ? one.missing > 0
      : which === "suggested"
        ? suggestionOf(one.name) !== null
        : sortOf(one) === which);
  const chips = $derived(
    (
      [
        ["all", "All"],
        ["number", "Numbers"],
        ["labelled", "Labelled"],
        ["category", "Categories"],
        ["missing", "With missing"],
      ] as [Chip, string][]
    )
      .map(([which, words]) => ({
        which,
        words,
        count: (first?.variables ?? []).filter((one) => inChip(one, which)).length,
      }))
      // **Suggestions N** (#305, point 3), where the frame has any: a panel is one of them.
      .concat(
        suggestions.length === 0
          ? []
          : [
              {
                which: "suggested" as Chip,
                words: "Suggestions",
                count: countOfSuggestions(suggestions),
              },
            ],
      ),
  );
  // The last suggestion accepted or put off: the dictionary shows every variable again.
  $effect(() => {
    if (chip === "suggested" && kinds !== null && suggestions.length === 0) chip = "all";
  });
  const found = (text: string) => text.toLowerCase().includes(finding.trim().toLowerCase());
  const listed = $derived(
    (first?.variables ?? []).filter(
      (one) => inChip(one, chip) && (found(one.name) || found(one.label)),
    ),
  );
  /** A name or a label cut where Find matched it, for the match to be marked. */
  function marked(text: string): [string, string, string] {
    const wanted = finding.trim().toLowerCase();
    const at = wanted === "" ? -1 : text.toLowerCase().indexOf(wanted);
    return at < 0
      ? [text, "", ""]
      : [text.slice(0, at), text.slice(at, at + wanted.length), text.slice(at + wanted.length)];
  }

  // The summary column (#266; #306 and the owner's answer of 12 December 2026 for the shares):
  // what the engine prints for a few statements of the whole frame as the view keeps it.
  let summaries = $state<Record<string, string> | null>(null);
  const dictionaryAsking = $derived(
    frame === null || first === null || !variablesShown
      ? null
      : JSON.stringify([
          frame.name,
          first.filter?.ok === false ? "" : view.where,
          frame.script,
          madeAt,
          first.variables.length,
        ]),
  );
  $effect(() => {
    const now = dictionaryAsking;
    summaries = null;
    if (now === null) return;
    const [of, where, script] = JSON.parse(now) as [string, string, string];
    const variables = untrack(() => first?.variables ?? []);
    const base = viewAsZeff(of, { where, sort: null }) ?? named(of);
    const asked = dictionaryAsked(base, variables);
    const statements = [
      ...(asked.numbers === null ? [] : [asked.numbers]),
      ...asked.each.flatMap((one) => one.statements),
    ];
    let old = false;
    void workspace
      .askAfter(statements, script)
      .then((answer) => {
        if (old) return;
        const printed = [...answer.printed];
        const said: Record<string, string> = {};
        const numbers = asked.numbers === null ? {} : summaryRows(printed.shift() ?? "");
        for (const [name, cells] of Object.entries(numbers)) {
          said[name] = `mean ${cells["mean"] ?? ""} sd ${cells["sd"] ?? ""}`;
        }
        for (const one of asked.each) {
          const got = one.statements.map(() => printed.shift() ?? "");
          const variable = variables.find((each) => each.name === one.name);
          if (one.how === "shares" && variable !== undefined) {
            said[one.name] = sharesOf(got[0] ?? "", variable)?.line ?? "";
          } else if (one.how === "largest") {
            const largest = largestOf(got[0] ?? "");
            said[one.name] = largest === null ? "" : `largest ${largest.value} ${largest.share}%`;
          } else if (one.how === "range") {
            const [least, greatest] = got.map((cell) => printedValues(cell)[0] ?? "");
            said[one.name] = least && greatest ? `${least} to ${greatest}` : "";
          } else {
            const distinct = printedValues(got[0] ?? "")[0] ?? "";
            said[one.name] = distinct === "" ? "" : `distinct ${distinct}`;
          }
        }
        summaries = said;
      })
      .catch(() => {
        if (old) return;
        summaries = {};
      });
    return () => {
      old = true;
    };
  });
  function hide(name: string, hide: boolean): void {
    if (frame === null) return;
    workspace.setHidden(frame, hide ? [...hidden, name] : hidden.filter((one) => one !== name));
  }
  /** Show every variable in the grid, or none. */
  function hideAll(hide: boolean): void {
    if (frame === null) return;
    workspace.setHidden(frame, hide ? (first?.variables ?? []).map((one) => one.name) : []);
  }

  // The variable chosen, shown in the Variables pane in place of the list.
  const inspected = $derived(
    (first?.variables ?? []).find((one) => one.name === workspace.views.data.variable) ?? null,
  );
  // Its properties (open decision #203): what the engine prints for a few statements asked
  // after the script, by the variable's type (`properties.ts`), on the frame as the view shows
  // it, so a condition's statistics are the condition's. Asked again when the variable, the
  // frame, the condition or the run changes; `null` while the engine is asked.
  let answers = $state<Partial<Record<Key, string>> | null>(null);
  let refused = $state("");
  // For a text of many values (open decision #209): the engine's histogram of the lengths of
  // its values, from the frame the pane had the engine make for them.
  let lengthBars = $state<Bars | null>(null);
  const kept = $derived(first?.filter?.ok === false ? "" : view.where);
  const asking = $derived(
    frame === null || inspected === null
      ? null
      : JSON.stringify([
          frame.name,
          inspected.name,
          inspected.type,
          inspected.bars?.levels !== undefined,
          kept,
          frame.script,
          madeAt,
        ]),
  );
  $effect(() => {
    const now = asking;
    answers = null;
    refused = "";
    lengthBars = null;
    if (now === null) return;
    const [of, name, type, few, where, script] = JSON.parse(now) as [
      string,
      string,
      string,
      boolean,
      string,
      string,
    ];
    const base = viewAsZeff(of, { where, sort: null }) ?? named(of);
    const statements = [
      ...statementsOf(base, {
        name,
        type,
        bars: few ? { counts: [], levels: [] } : null,
      }),
      // Its five examples, by #265's rule (release 0.4, step 8).
      ...(isCounted(type)
        ? [{ key: "examples" as Key, statement: examplesAsked(base, name) }]
        : []),
    ];
    if (statements.length === 0) {
      answers = {};
      return;
    }
    let old = false;
    void workspace
      .askAfter(
        statements.map((one) => one.statement),
        script,
      )
      .then((answer) => {
        if (old) return;
        answers = Object.fromEntries(
          statements.map((one, at) => [one.key, answer.printed[at] ?? ""]),
        );
        refused = answer.said;
        // The lengths' histogram is the engine's own, read from the header of their frame.
        if (statements.some((one) => one.key === "lengthsFrame") && answer.said === "") {
          // Their frame is made by the statements just asked, after the script's own text.
          const lengths = {
            key: frameKey(script, LENGTHS_FRAME),
            script,
            name: LENGTHS_FRAME,
            rows: 0,
            variables: 0,
            line: null,
          };
          return workspace.rows(lengths, 0, 1).then((page) => {
            if (old) return;
            lengthBars = page.variables.find((one) => one.name === LENGTHS)?.bars ?? null;
          });
        }
        return undefined;
      })
      .catch((error: Error) => {
        if (old) return;
        answers = {};
        refused = error.message;
      });
    return () => {
      old = true;
    };
  });
  const kind = $derived(inspected === null ? null : kindOf(inspected));
  /** The heading of the card's table of values: a category's levels, or the value labels. */
  const valuesHeading = $derived(
    inspected === null
      ? "Values"
      : /^Category\b/.test(inspected.type)
        ? "Levels"
        : hasLabels(inspected)
          ? "Value labels"
          : "Values",
  );
  const examples = $derived(answers?.examples ? examplesOf(answers.examples) : null);
  const shares = $derived(
    inspected !== null && byShares(inspected) && answers?.values
      ? sharesOf(answers.values, inspected)
      : null,
  );
  /** The statements of the frame's script, each by its first line and its text. */
  const said = $derived.by((): Said[] => {
    const run = frame === null ? null : workspace.framesBy[frame.script]?.run;
    if (run === undefined || run === null) return [];
    const lines = run.text.split("\n");
    return run.info.map((one) => ({
      line: one.line,
      text: lines.slice(one.line - 1, one.end).join("\n"),
    }));
  });
  const madeBy = $derived(
    frame === null || frame.line === null
      ? null
      : (said.find((one) => one.line === frame.line) ?? null),
  );
  const readers = $derived(
    inspected === null || frame === null || frame.line === null
      ? []
      : readersOf(said, inspected.name, frame.line),
  );
  /** A statement on one line, cut where it is long. */
  const brief = (text: string) => {
    const line = text.replace(/\s+/g, " ").trim();
    return line.length > 44 ? `${[line.slice(0, 42), " "].join("")}…` : line;
  };

  // Edits in Variables (open decision #266, the row Edits in Variables; release 0.4, step 9).
  // A variable's name, its label, its value labels, its type and a category's levels are
  // edited in its card, the same in both tabs, begun there or from the variable's row in the
  // dictionary. Each edit
  // is the statement it writes (`edits.ts`), shown first; **Add to script** puts it after the
  // statement that made the frame, and nothing changes until the script runs.
  let editing = $state<{ frame: string; variable: string; edit: Edit } | null>(null);
  const isCategory = (one: Variable) => /^Category\b/.test(one.type);
  const nowOf = (one: Variable): Now => ({
    label: one.label,
    labels: hasLabels(one)
      ? (one.codes ?? []).map((code) => ({ code: code.code, text: code.shown }))
      : [],
    levels: isCategory(one) ? (one.bars?.levels ?? []) : [],
    ordered: one.ordered,
  });
  /** The edits a variable offers: each by its kind and the words of its button. */
  function editsOf(one: Variable): { kind: Edit["kind"]; word: string; of: string }[] {
    return [
      { kind: "name" as const, word: "Name", of: "name" },
      { kind: "label" as const, word: "Label", of: "label" },
      ...(one.codes !== null
        ? [{ kind: "labels" as const, word: "Value labels", of: "value labels" }]
        : []),
      ...(convertsTo(one.type).length > 0
        ? [{ kind: "type" as const, word: "Type", of: "type" }]
        : []),
      ...(isCategory(one) && (one.bars?.levels?.length ?? 0) > 0
        ? [{ kind: "levels" as const, word: "Levels", of: "levels" }]
        : []),
    ];
  }
  const offers = (one: Variable, kind: Edit["kind"]) =>
    editsOf(one).some((offered) => offered.kind === kind);
  /** Begin an edit of a variable, from its row or its card: its card is opened for it. */
  function begin(one: Variable, kind: Edit["kind"]): void {
    if (frame === null || !offers(one, kind)) return;
    if (inspected?.name !== one.name) workspace.selectVariable(one.name);
    const now = nowOf(one);
    const edit: Edit =
      kind === "name"
        ? { kind, to: one.name }
        : kind === "label"
          ? { kind, text: one.label }
          : kind === "labels"
            ? {
                kind,
                labels: (one.codes ?? []).map((code) => ({
                  code: code.code,
                  text: hasLabels(one) ? code.shown : "",
                })),
              }
            : kind === "type"
              ? { kind, to: convertsTo(one.type)[0] ?? "Str" }
              : { kind, levels: [...now.levels], ordered: now.ordered };
    editing = { frame: frameKey(frame.script, frame.name), variable: one.name, edit };
    copiedEdit = false;
  }
  // An edit is of the variable whose card is open: another variable, another frame or the
  // card closed ends it, and nothing is written. It is kept from one tab to the other, as
  // the card is.
  $effect(() => {
    const shown = frame !== null ? frameKey(frame.script, frame.name) : null;
    const variable = inspected?.name ?? null;
    const held = untrack(() => editing);
    if (held !== null && (shown !== held.frame || variable !== held.variable)) editing = null;
  });
  const edit = $derived(editing?.edit ?? null);
  /** Why the edit cannot be written, in words; `null` where it can. */
  const unwritten = $derived(
    edit === null || inspected === null
      ? null
      : refusal(
          inspected.name,
          edit,
          (first?.variables ?? []).map((one) => one.name).filter((one) => one !== inspected.name),
          nowOf(inspected),
        ),
  );
  const written = $derived(
    edit === null || inspected === null || frame === null || unwritten !== null
      ? null
      : statementFor(frame.name, inspected.name, edit, inspected.label),
  );
  // Where it goes: after the last statement of the script, as it now stands, that makes the
  // frame (the plan's finding 9.9). Asked of the engine when an edit begins and when the
  // script's text changes; `undefined` while it is asked.
  let scriptNow = $state<Placed[] | null | undefined>(undefined);
  /** The suggestion of the variable whose card is open, and the statement it would write. */
  const suggested = $derived(inspected === null ? null : suggestionOf(inspected.name));
  $effect(() => {
    const script = !placing || frame === null ? null : frame.script;
    if (script === null) {
      scriptNow = undefined;
      return;
    }
    // Read so that an edit of the script asks again.
    void workspace.buffers[script]?.text;
    let stale = false;
    void workspace.statementsNow(script).then((statements) => {
      if (!stale) scriptNow = statements;
    });
    return () => {
      stale = true;
    };
  });
  const place = $derived(
    scriptNow === undefined || scriptNow === null || frame === null
      ? null
      : placeFor(scriptNow, frame.name),
  );
  const writable = $derived(
    frame !== null && workspace.buffers[frame.script]?.readOnly !== true && scriptNow !== null,
  );
  /** Why a statement cannot be added to the script from here, as a greyed button says it. */
  const noPlace = $derived(
    scriptNow === undefined
      ? "The script is still being read"
      : !writable
        ? `${scriptName} cannot be written to here`
        : place === null
          ? `No statement of ${scriptName} makes ${frame?.name ?? "this frame"}`
          : null,
  );
  /** The statements after that place that name the variable: a new name is not theirs yet. */
  const namedAfter = $derived(
    edit?.kind !== "name" || place === null || inspected === null || !scriptNow
      ? []
      : readersOf(scriptNow, inspected.name, place.after).map((one) => one.line),
  );
  const listOf = (lines: number[]) =>
    lines.length < 2
      ? lines.join("")
      : `${lines.slice(0, -1).join(", ")} and ${String(lines.at(-1))}`;
  let copiedEdit = $state(false);
  async function addEdit(): Promise<void> {
    if (written === null || place === null || frame === null || !writable) return;
    const statement = written;
    const { script } = frame;
    const { after } = place;
    editing = null;
    await workspace.addAfter(script, after, statement);
  }
  async function copyEdit(): Promise<void> {
    if (written === null) return;
    const what = `copied ${written}`;
    await copy(written, what);
    // Said by the button only where the browser let the text be copied; where it did not,
    // the row says so in its own words.
    copiedEdit = copied === what;
  }
  // A suggestion's card: **Accept** writes its statement as an edit's is written, and **Not
  // now** hides it for the project. For a yes or no, Accept first asks what 0 and 1 mean, with
  // no and yes standing in, and then reads **Write into the script**.
  let accepting = $state<{ key: string; values: { value: string; word: string }[] } | null>(null);
  $effect(() => {
    const key = suggested === null ? null : keyOf(suggested);
    const held = untrack(() => accepting);
    if (held !== null && held.key !== key) accepting = null;
  });
  const suggestedStatement = $derived(
    suggested === null || frame === null
      ? null
      : statementOf(
          frame.name,
          suggested,
          suggestions,
          accepting === null ? null : accepting.values.map((one) => one.word),
        ),
  );
  const placing = $derived(editing !== null || suggestedStatement !== null);
  const wordsWanted = $derived(
    accepting !== null && accepting.values.some((one) => one.word.trim() === ""),
  );
  async function accept(): Promise<void> {
    if (suggested === null || frame === null || suggestedStatement === null) return;
    if (accepting === null && placeholders(suggested).length > 0) {
      accepting = { key: keyOf(suggested), values: placeholders(suggested) };
      return;
    }
    if (place === null || !writable || wordsWanted) return;
    const statement = suggestedStatement;
    const { script } = frame;
    const { after } = place;
    accepting = null;
    await workspace.addAfter(script, after, statement);
  }
  function notNow(): void {
    if (suggested === null || frame === null) return;
    workspace.putOff(
      frame,
      ofPanel(suggested) ? suggestions.filter(ofPanel).map(keyOf) : [keyOf(suggested)],
    );
  }
  function moveLevel(at: number, by: number): void {
    if (editing === null || editing.edit.kind !== "levels") return;
    const levels = editing.edit.levels;
    const to = at + by;
    if (to < 0 || to >= levels.length) return;
    const [moved] = levels.splice(at, 1);
    if (moved !== undefined) levels.splice(to, 0, moved);
    copiedEdit = false;
  }
  /** The field an edit begins in takes the keys. */
  function first_field(node: HTMLElement, wanted = true): void {
    if (!wanted) return;
    node.focus();
    if (node instanceof HTMLInputElement) node.select();
  }
  const summary = $derived(answers?.summary ? summaryCells(answers.summary) : null);
  const quartiles = $derived(answers?.quartiles ? printedValues(answers.quartiles) : []);
  const absent = $derived(
    inspected !== null && first !== null && !isCounted(inspected.type)
      ? missingOf(inspected.missing, first.filter?.ok ? first.filter.rows : first.total)
      : answers?.missing
        ? missingCells(answers.missing)
        : null,
  );
  const values = $derived(answers?.values ? tabulated(answers.values) : null);
  // A text of many values: its rows by what they hold, its lengths, its first values, its repeats.
  const held = $derived(answers?.empty ? emptyCells(answers.empty) : null);
  const lengths = $derived(answers?.lengthRange ? printedValues(answers.lengthRange) : []);
  const firstFive = $derived(answers?.first ? firstValues(answers.first) : null);
  const repeats = $derived(answers?.repeats ? repeated(answers.repeats) : null);
  const one = (key: Key) => (answers?.[key] ? (printedValues(answers[key])[0] ?? "") : "");
  // A variable whose every value differs (step 21): the line the pane adds, and for a text of
  // few values its first and its last value in the order of the rows.
  const differing = $derived(
    inspected === null || answers === null || absent === null
      ? null
      : differingLine(inspected, one("distinct"), absent.present, lengths),
  );
  const isText = $derived(inspected !== null && /^Str\b/.test(inspected.type));
  /** A text of few values whose every value differs: an identifier, shown with no chart. */
  const identifier = $derived(differing !== null && isText && kind?.few === true);
  const ends = $derived(
    identifier
      ? [answers?.firstRow, answers?.lastRow].flatMap((printed) =>
          printed ? (firstValues(printed) ?? []).slice(0, 1) : [],
        )
      : [],
  );
  /**
   * A number's least and greatest value: for a whole number the engine's print of the value
   * itself (`0`, `1`), as the median is; for any other the cell of its summary (`3.530`).
   */
  const extremes = $derived.by((): { min: string; max: string } => {
    const whole = inspected !== null && isWhole(inspected.type);
    return {
      min: (whole ? one("least") : "") || (summary?.["min"] ?? ""),
      max: (whole ? one("greatest") : "") || (summary?.["max"] ?? ""),
    };
  });
  /** The statistics as rows of a name and the engine's cell, by the variable's kind. */
  const statistics = $derived.by((): [string, string][] => {
    if (answers === null || kind === null) return [];
    const rows: [string, string][] = [];
    if (kind.number && summary !== null) {
      rows.push(["N", summary["N"] ?? ""], ["mean", summary["mean"] ?? ""]);
      rows.push(["sd", summary["sd"] ?? ""], ["min", extremes.min]);
      rows.push(["first quartile", quartiles[0] ?? ""], ["median", quartiles[1] ?? ""]);
      rows.push(["third quartile", quartiles[2] ?? ""], ["max", extremes.max]);
    } else if (kind.longText && held !== null) {
      rows.push(["rows with text", held.text], ["rows of empty text", held.empty]);
      rows.push(["shortest", lengths[0] ?? ""], ["median length", lengths[1] ?? ""]);
      rows.push(["longest", lengths[2] ?? ""]);
    } else if (absent !== null) {
      rows.push(["N", absent.present]);
      if (kind.moment) rows.push(["min", one("least")], ["max", one("greatest")]);
    }
    if (one("distinct") !== "") rows.push(["distinct values", one("distinct")]);
    // A code's card leaves out its mean (#305, point 3), and its sd with it.
    const code = inspected !== null && asCode(inspected.name) !== null;
    return rows.filter(
      ([name, cell]) => cell !== "" && !(code && (name === "mean" || name === "sd")),
    );
  });
  /** What the engine said where a print is not the table or the values asked for. */
  const unread = $derived(
    answers === null
      ? ""
      : [
          kind?.number && summary === null ? (answers.summary ?? "") : "",
          kind?.few && values === null ? (answers.values ?? "") : "",
          kind?.longText && held === null ? (answers.empty ?? "") : "",
          kind?.longText && firstFive === null ? (answers.first ?? "") : "",
          kind?.longText && repeats === null ? (answers.repeats ?? "") : "",
          absent === null ? (answers.missing ?? "") : "",
        ]
          .filter((text) => text !== "")
          .join(""),
  );
  const visible = $derived(Array.from({ length: Math.max(0, to - from) }, (_, at) => from + at));

  // A row that a point of a plot asked for (Zemp Specification, section 7, Inspect; open
  // decision #350, point 2): the grid goes to it and marks it. A point's row is its place in
  // the frame as the run left it, so a filter, an order or a search is set aside first, and
  // the foot says so.
  let rowShown = $state<number | null>(null);
  let setAside = $state(false);
  $effect(() => {
    const asked = workspace.rowAsked;
    if (asked === null || frame === null || frame.key !== asked.frame) return;
    if (first === null || grid === null) return;
    if (view.where !== "" || view.sort !== null || view.search !== "") {
      untrack(() => {
        setAside = true;
        clearView();
      });
      return;
    }
    // The rows of the whole frame are there to go to: none kept back by a filter still going.
    if (first.kept !== first.total) return;
    const row = Math.min(Math.max(asked.row, 1), Math.max(first.total, 1)) - 1;
    const scroller = grid;
    untrack(() => {
      workspace.rowAsked = null;
      rowShown = row;
      selection = null;
      void tick().then(() => {
        scroller.scrollTop = Math.max(0, row * ROW - Math.max(height - HEAD, ROW) / 2);
      });
    });
  });
  // Another frame, or a filter, an order or a search set: the row asked for is marked no longer.
  $effect(() => {
    void [frame?.key, view.where, view.sort?.variable, view.search];
    if (untrack(() => workspace.rowAsked) === null) {
      rowShown = null;
      setAside = false;
    }
  });

  // The condition and the search as they are typed: the condition is given to the engine on
  // Enter, the search a moment after the last key.
  let condition = $state("");
  let searching = $state("");
  let typedFor: string | null = null;
  $effect(() => {
    if (chosen !== typedFor) {
      typedFor = chosen;
      condition = view.where;
      searching = view.search;
      stopped = false;
    }
  });
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  function search(text: string): void {
    searching = text;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (frame !== null) workspace.setView(frame, { search: searching });
    }, 250);
  }
  /**
   * Cancel the filter the engine is making (release 0.5, step 28): every row stays, and the
   * condition is set aside. It stays typed in its field, where Keep asks for it again.
   */
  function cancelFilter(): void {
    workspace.cancelFilter();
    stopped = true;
    if (frame !== null) workspace.setView(frame, { where: "" });
  }
  function keep(): void {
    stopped = false;
    if (frame !== null) workspace.setView(frame, { where: condition.trim() });
  }
  function clearView(): void {
    condition = "";
    searching = "";
    if (frame !== null) workspace.setView(frame, { where: "", sort: null, search: "" });
  }
  /** Sorted by a variable: none, then up, then down, then none again. */
  function sortBy(name: string): void {
    if (frame === null) return;
    const now = view.sort;
    const next =
      now === null || now.variable !== name
        ? { variable: name, desc: false }
        : now.desc
          ? null
          : { variable: name, desc: true };
    workspace.setView(frame, { sort: next });
  }
  const wanted = $derived(view.search.toLowerCase());
  const matches = (cell: string) => wanted !== "" && cell.toLowerCase().includes(wanted);

  // What was copied from here, in words.
  let copied = $state("");
  async function copy(text: string, what: string): Promise<void> {
    await workspace.copyFromData(text, what);
    copied = workspace.copied;
  }
  const statement = $derived(
    chosen === null ? null : viewAsZeff(chosen, { where: view.where, sort: view.sort }),
  );
  function copyView(): void {
    if (statement === null) return;
    const searched = view.search === "" ? "" : ", without the search, which is the viewer's alone";
    void copy(statement, `copied ${statement}${searched}`);
  }

  // A range of cells: from the cell pressed to the one the mouse is let go over, or the one
  // pressed with Shift; columns by their place among the variables shown.
  let selection = $state<{ r0: number; c0: number; r1: number; c1: number } | null>(null);
  let dragging = false;
  const span = $derived(
    selection === null
      ? null
      : {
          top: Math.min(selection.r0, selection.r1),
          bottom: Math.max(selection.r0, selection.r1),
          left: Math.min(selection.c0, selection.c1),
          right: Math.max(selection.c0, selection.c1),
        },
  );
  const inRange = (row: number, column: number) =>
    span !== null &&
    row >= span.top &&
    row <= span.bottom &&
    column >= span.left &&
    column <= span.right;
  function press(event: MouseEvent, row: number, column: number): void {
    if (event.button !== 0) return;
    if (event.shiftKey && selection !== null) {
      selection = { ...selection, r1: row, c1: column };
    } else {
      selection = { r0: row, c0: column, r1: row, c1: column };
      dragging = true;
    }
    grid?.focus();
  }
  function over(row: number, column: number): void {
    if (dragging && selection !== null) selection = { ...selection, r1: row, c1: column };
  }
  async function copyCells(): Promise<void> {
    if (span === null || frame === null) return;
    const columns = drawn.slice(span.left, span.right + 1).map(({ at }) => at);
    const found = await workspace.rows(frame, span.top, span.bottom - span.top + 1);
    const text = found.rows.map((row) => columns.map((at) => row[at] ?? "").join("\t")).join("\n");
    const rows = found.rows.length;
    await copy(
      `${text}\n`,
      `copied ${counted(rows)} row${rows === 1 ? "" : "s"} × ${counted(columns.length)} column${columns.length === 1 ? "" : "s"} of cells`,
    );
  }
  function keydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c" && span !== null) {
      event.preventDefault();
      void copyCells();
    } else if (event.key === "Escape") {
      selection = null;
    }
  }

  // Columns ▾ (#266): a list under its button, inside the window, closed by Escape, by a
  // press elsewhere, and when the window changes size.
  let columnsOpen = $state(false);
  let columnsButton = $state<HTMLButtonElement | null>(null);
  let columnsList = $state<HTMLElement | null>(null);
  let columnsAt = $state({ left: 0, top: 0, most: 0 });
  function openColumns(): void {
    if (columnsButton === null) return;
    const at = columnsButton.getBoundingClientRect();
    const wide = 268;
    columnsAt = {
      left: Math.max(8, Math.min(at.right - wide, window.innerWidth - wide - 8)),
      top: at.bottom + 4,
      most: Math.max(window.innerHeight - at.bottom - 16, 120),
    };
    columnsOpen = true;
    void tick().then(() => columnsList?.querySelector<HTMLElement>("input, button")?.focus());
  }

  // The small distribution in a chart: a bar for each bin or value, as high as its count.
  function described(bars: Bars): string {
    if (bars.levels !== undefined) {
      return bars.levels.map((level, at) => `${level} ${counted(bars.counts[at] ?? 0)}`).join(", ");
    }
    return `${bars.counts.length} bins of the engine's histogram`;
  }
  const most = (bars: Bars) => Math.max(1, ...bars.counts);

  // Each column as wide as its name and its widest value of the first page (`widths.ts`;
  // release 0.4.1, step 3; open decision #425, point 6). The head holds the name over the kind
  // and the count of NA, beside the sort button; a number's type is in the head's tooltip and
  // in Variables, not under its name. Where the pointer is a finger the head's two buttons are
  // 32 pixels each (open decision #243), and the column is made wider by as much.
  const finger = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const widths = $derived(
    (first?.variables ?? []).map((variable, at) =>
      columnWidth(
        variable.name,
        headLine(typeInWords(variable), variable.missing),
        (first?.rows ?? []).slice(0, 100).map((row) => row[at] ?? ""),
        finger,
      ),
    ),
  );
  const numberWidth = $derived(Math.max(String(total).length * 8 + 22, 48));

  // Frozen columns, chosen by the reader (open decision #390; release 0.4, step 27b): until
  // a choice is made, the first column, or a panel's unit and time. They are drawn first, in
  // the frame's order, and take at most half the grid's width (`frozen.ts`).
  let gridWidth = $state(0);
  const frozenNames = $derived(
    frame === null || first === null
      ? []
      : frozenOf(
          workspace.frozenOf(frame),
          first.variables.map((one) => one.name),
          panel,
        ),
  );
  const laid = $derived(
    laidOut(
      shown.map((one) => ({ ...one, name: one.variable.name, width: widths[one.at] ?? 0 })),
      frozenNames,
      numberWidth,
      gridWidth,
    ),
  );
  /** The columns as the grid draws them: the frozen first, each with where it stands. */
  const drawn = $derived(
    laid.columns.map(({ column, frozen, left }) => ({
      variable: column.variable,
      at: column.at,
      frozen,
      left,
    })),
  );
  function freeze(name: string, on: boolean): void {
    if (frame === null) return;
    workspace.setFrozen(frame, frozenWith(frozenNames, name, on));
  }
  // The menu of a column's head, opened by the right button or the keyboard's menu key: the
  // click on the head still opens the variable's card (#266).
  let headMenu = $state<{ name: string; left: number; top: number } | null>(null);
  let headMenuList = $state<HTMLElement | null>(null);
  function openHeadMenu(event: MouseEvent, name: string): void {
    event.preventDefault();
    const target = (event.currentTarget as HTMLElement).getBoundingClientRect();
    // From the keyboard the event has no place of its own: the menu stands under the head.
    const fromKeys = event.clientX === 0 && event.clientY === 0;
    const wide = 200;
    headMenu = {
      name,
      left: Math.max(
        8,
        Math.min(fromKeys ? target.left : event.clientX, window.innerWidth - wide - 8),
      ),
      top: Math.min(fromKeys ? target.bottom : event.clientY, window.innerHeight - 48),
    };
    void tick().then(() => headMenuList?.querySelector<HTMLElement>("button")?.focus());
  }
  // ⌘K's **Freeze columns** opens Columns ▾, where each variable has its pin.
  $effect(() => {
    if (!workspace.freezeAsked || first === null || columnsButton === null) return;
    workspace.freezeAsked = false;
    if (!columnsOpen) openColumns();
  });
</script>

<svelte:window
  onmouseup={() => (dragging = false)}
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (columnsOpen && !columnsList?.contains(target) && !columnsButton?.contains(target)) {
      columnsOpen = false;
    }
    if (headMenu !== null && !headMenuList?.contains(target)) headMenu = null;
  }}
  onresize={() => {
    columnsOpen = false;
    headMenu = null;
  }}
/>

<!-- What stands in a column's head: its name, and under it its kind (unless it is a number's,
     which the tooltip and Variables say) and how many of its values are missing. -->
{#snippet under(variable: Variable)}
  {@const facts = headFacts(typeInWords(variable), variable.missing)}
  <span class="vname">{variable.name}</span>{#if facts.kind !== "" || facts.missing !== ""}<span
      class="vfacts"
      >{facts.kind}{#if facts.missing !== ""}<span class="miss" data-testid="head-missing"
          >{facts.kind === "" ? "" : ", "}{facts.missing}</span
        >{/if}</span
    >{/if}
{/snippet}

{#snippet variables()}
  <!-- The dictionary (#266, the row Variables): one row a variable, as a statistician's
       codebook has it, with a sketch of its distribution and a summary; a row pressed opens the
       variable's card at the right, the same card as Data's. -->
  {#if first !== null}
    <div class="dict-tools">
      <input
        class="find"
        data-kind="field"
        type="search"
        placeholder="Find a variable or a label"
        aria-label="Find a variable or a label"
        bind:value={finding}
      />
      <span class="chips" role="group" aria-label="Which variables">
        {#each chips as one (one.which)}
          <button
            class="chip"
            data-kind="view"
            aria-pressed={chip === one.which}
            onclick={() => (chip = one.which)}><b>{one.words}</b> {one.count}</button
          >
        {/each}
      </span>
    </div>
    {#if suggestions.length > 0}
      {@const count = countOfSuggestions(suggestions)}
      <!-- The band (#305, point 3): why kinds are suggested, and that nothing changes unseen. -->
      <p class="band" data-testid="suggestions-band">
        <span class="sg">suggested</span>
        <span
          ><b>Some variables here carry no labels, value labels or categories.</b> From their values
          alone, Zemp Lite makes {count === 1 ? "one suggestion" : `${count} suggestions`}. Nothing
          changes until you accept one, which writes its statement into the script for you to see.</span
        >
      </p>
    {/if}
    <div class="dict-and-card">
      <div class="dict">
        <table aria-label="The variables of {first.name}" data-testid="dictionary">
          <thead>
            <tr>
              <th scope="col" aria-label="Number"></th>
              <th scope="col">Variable and label</th>
              <th scope="col">Type</th>
              <th scope="col">Values</th>
              <th scope="col">Missing</th>
              <th scope="col">Measure</th>
              <th scope="col">Distribution</th>
              <th scope="col">Summary</th>
              {#if suggestions.length > 0}<th scope="col" class="kind">Suggested</th>{/if}
            </tr>
          </thead>
          <tbody>
            {#each listed as variable (variable.name)}
              {@const at = (first?.variables ?? []).indexOf(variable)}
              {@const [nb, nm, na] = marked(variable.name)}
              {@const [lb, lm, la] = marked(variable.label)}
              <tr
                class:sel={variable.name === inspected?.name}
                data-testid="dictionary-row"
                data-name={variable.name}
              >
                <td class="no">{at + 1}</td>
                <td>
                  <span class="named"
                    ><button
                      class="vpick"
                      data-kind="row"
                      aria-pressed={variable.name === inspected?.name}
                      onclick={() => workspace.selectVariable(variable.name)}
                      ><span class="vn mono"
                        >{nb}{#if nm !== ""}<mark>{nm}</mark>{/if}{na}</span
                      ></button
                    >{#if editing?.variable === variable.name}<span
                        class="pencil"
                        data-testid="row-editing">editing</span
                      >{/if}</span
                  >
                  <span class="vl"
                    ><button
                      class="starts"
                      data-kind="row"
                      tabindex="-1"
                      title="Edit the label"
                      aria-label="Edit the label of {variable.name}"
                      onclick={() => begin(variable, "label")}
                      >{#if variable.label === ""}<span class="dash">no label</span
                        >{:else}{lb}{#if lm !== ""}<mark>{lm}</mark>{/if}{la}{/if}</button
                    >{#if variable.unit !== ""}<span class="u">{`, ${variable.unit}`}</span
                      >{/if}</span
                  >
                </td>
                <td
                  >{#if offers(variable, "type")}<button
                      class="starts"
                      data-kind="row"
                      tabindex="-1"
                      title="Edit the type"
                      aria-label="Edit the type of {variable.name}"
                      onclick={() => begin(variable, "type")}
                      ><span class="ty mono">{typeShown(variable)}</span></button
                    >{:else}<span class="ty mono">{typeShown(variable)}</span>{/if}</td
                >
                <td class="vals">
                  {#if valuesOf(variable) === ""}<span class="dash">—</span
                    >{:else if offers(variable, isCategory(variable) ? "levels" : "labels")}<button
                      class="starts"
                      data-kind="row"
                      tabindex="-1"
                      title={isCategory(variable) ? "Edit the levels" : "Edit the value labels"}
                      aria-label="Edit the {isCategory(variable)
                        ? 'levels'
                        : 'value labels'} of {variable.name}"
                      onclick={() => begin(variable, isCategory(variable) ? "levels" : "labels")}
                      >{valuesOf(variable)}</button
                    >{:else}{valuesOf(variable)}{/if}
                </td>
                <td>
                  {#if variable.missing === 0}
                    <span class="dash">none</span>
                  {:else}
                    {@const share = (100 * variable.missing) / Math.max(first?.kept ?? 1, 1)}
                    <span class="miss-cell"
                      ><b>{counted(variable.missing)}</b><svg
                        width="30"
                        height="6"
                        aria-hidden="true"
                        ><rect width="30" height="6" rx="3" class="track" /><rect
                          width={Math.min(30, Math.max(3, share * 3))}
                          height="6"
                          rx="3"
                          class="fill"
                        /></svg
                      ></span
                    >
                  {/if}
                </td>
                <td>
                  <span class="meas"
                    >{variable.measure === ""
                      ? "—"
                      : variable.measure}{#if roleOf(variable.name) !== ""}<span class="role"
                        >{roleOf(variable.name)}</span
                      >{/if}</span
                  >
                </td>
                <td>
                  {#if variable.bars !== null}
                    {@const bars = variable.bars}
                    <svg
                      class="sketch"
                      viewBox="0 0 {bars.counts.length} 12"
                      preserveAspectRatio="none"
                      role="img"
                      aria-label={described(bars)}
                      >{#each bars.counts as count, bin (bin)}<rect
                          x={bin + 0.1}
                          width="0.8"
                          y={12 - (12 * count) / most(bars)}
                          height={(12 * count) / most(bars)}
                        />{/each}</svg
                    >
                  {/if}
                </td>
                <td class="sum" data-testid="dictionary-summary">
                  {#if summaries === null}<span class="dash">…</span
                    >{:else if asCode(variable.name) !== null}distinct {asCode(
                      variable.name,
                    )}{:else}{#if isCounted(variable.type)}{summaries[variable.name] ??
                        ""}{:else}<span class="dash">—</span>{/if}{/if}
                </td>
                {#if suggestions.length > 0}
                  {@const suggestion = suggestionOf(variable.name)}
                  <td class="kind" data-testid="dictionary-suggested">
                    {#if suggestion === null}<span class="dash">—</span>{:else}<span class="sg"
                        >{suggestion.kind}</span
                      >{/if}
                  </td>
                {/if}
              </tr>
            {/each}
          </tbody>
        </table>
        {#if listed.length === 0}
          <p class="quiet">No variable is named or labelled so.</p>
        {/if}
      </div>
      {#if inspected !== null}
        <aside class="card" aria-label="The variable {inspected.name}" data-testid="variable-card">
          <div class="card-tools">
            <button data-kind="tool" onclick={() => workspace.setPane("data", "variables", false)}
              >Show in Grid ›</button
            >
            <span class="gap"></span>
            <button
              class="close"
              data-kind="tool"
              data-sign
              aria-label="Close the card"
              title="Close the card"
              onclick={() => workspace.selectVariable(inspected.name)}>×</button
            >
          </div>
          <div class="one">
            {@render card(inspected)}
          </div>
        </aside>
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet foot()}
  <!-- The line under the grid (open decision #266; release 0.5, step 10, #476, point 3): the
   frame's size, and while rows are kept how many and the statement that keeps them; the
   columns shown; the script and the line that made the frame, a link to that line; and,
   until a head is pressed, how a variable's card is opened. In the Variables tab too, under
   the list. The parts are spaced, with no sign between them. -->
  {#if first !== null && frame !== null}
    {#if rowShown !== null}
      <!-- A line of its own, above the foot: the foot's words stay as they are. -->
      <p class="foot" data-testid="row-asked" role="status">
        <span
          ><b>Row {counted(rowShown + 1)}</b>, the row of the point in the plot{setAside
            ? ". The filter, the order and the search were set aside to show it"
            : ""}</span
        >
      </p>
    {/if}
    <p class="foot" data-testid="data-foot">
      {#if first.kept !== first.total || view.where !== "" || view.search !== ""}
        <span
          ><span data-testid="kept-count"
            ><b class="mono">{counted(first.kept)}</b> of {counted(first.total)} rows</span
          > kept</span
        >
        {#if statement !== null && view.where !== ""}
          <span class="mono kept-by" data-testid="kept-by">{statement}</span>
        {/if}
      {:else}
        <b data-testid="frame-size">{facts}</b>
      {/if}
      <span>{counted(shown.length)} of {counted(first.variables.length)} columns shown</span>
      <span class="made" data-testid="frame-line"
        >made by {#if frame.line === null}{scriptName}{:else}{@const { script, line } =
            frame}<button
            class="line-link"
            data-kind="link"
            title="Open {scriptName} at line {line}, which made {frame.name}"
            onclick={() => void workspace.goTo(script, line)}>{scriptName}, line {line}</button
          >{/if}</span
      >
      {#if inspected === null && !variablesShown && first.kept === first.total && view.where === ""}
        <span class="quiet-words">Press a column's head for its card</span>
      {/if}
    </p>
  {/if}
{/snippet}

{#snippet whereAdded()}
  <!-- Where a statement written here goes: after the statement that makes the frame. -->
  {#if scriptNow === undefined}
    …
  {:else if !writable}
    {scriptName} cannot be written to here: copy the statement.
  {:else if place === null}
    No statement of {scriptName} makes <span class="mono">{frame?.name}</span>: copy the statement,
    and put it where it belongs.
  {:else}
    Added after line {place.after} of {scriptName}, where
    <span class="mono">{frame?.name}</span> is made. Nothing changes until the script runs.
    {#if place.before > 0}
      {place.before === 1 ? "One statement" : `${place.before} statements`} above it
      {place.before === 1 ? "reads" : "read"}
      <span class="mono">{frame?.name}</span> as it was, and
      {place.before === 1 ? "does" : "do"} not see the change.
    {/if}
  {/if}
{/snippet}

{#snippet card(inspected: Variable)}
  <!-- The variable's card (#266): the same in the Data tab, at the grid's right, and in the
       Variables tab. Its name, label, value labels, type and levels are edited in it: each
       edit as the statement it writes, never a change made here. -->
  <h3 class="mono">{inspected.name}</h3>
  {#if roleOf(inspected.name) !== ""}<span class="role">{roleOf(inspected.name)}</span>{/if}
  <p class="label" data-testid="variable-label">
    {#if inspected.label === ""}<span class="quiet-word">no label</span
      >{:else}{inspected.label}{/if}
  </p>
  {#if editing === null || edit === null}
    <p class="edits" data-testid="variable-edits">
      <span class="quiet-words">Edit</span>
      {#each editsOf(inspected) as offered (offered.kind)}
        <button
          data-kind="form"
          aria-label="Edit the {offered.of} of {inspected.name}"
          onclick={() => begin(inspected, offered.kind)}>{offered.word}</button
        >
      {/each}
    </p>
  {:else}
    {@const held = editing.edit}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <form
      class="edit"
      aria-label="Edit {inspected.name}"
      data-testid="variable-edit"
      onsubmit={(event) => event.preventDefault()}
      onkeydown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          editing = null;
        }
      }}
      oninput={() => (copiedEdit = false)}
    >
      {#if held.kind === "name"}
        <label
          ><span>New name</span><input
            class="mono"
            data-kind="field"
            type="text"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            value={held.to}
            oninput={(event) => (held.to = event.currentTarget.value)}
            use:first_field
          /></label
        >
      {:else if held.kind === "label"}
        <label
          ><span>Label</span><input
            data-kind="field"
            type="text"
            autocomplete="off"
            value={held.text}
            oninput={(event) => (held.text = event.currentTarget.value)}
            use:first_field
          /></label
        >
      {:else if held.kind === "labels"}
        <fieldset>
          <legend>Value labels</legend>
          {#each held.labels as one, at (one.code)}
            <label class="coded"
              ><span class="mono">{one.code}</span><input
                data-kind="field"
                type="text"
                autocomplete="off"
                aria-label="Label of {one.code}"
                value={one.text}
                oninput={(event) => (one.text = event.currentTarget.value)}
                use:first_field={at === 0}
              /></label
            >
          {/each}
        </fieldset>
      {:else if held.kind === "type"}
        <label
          ><span>New type</span><select
            class="mono"
            data-kind="field"
            value={held.to}
            onchange={(event) => {
              held.to = event.currentTarget.value as typeof held.to;
              copiedEdit = false;
            }}
            use:first_field
            >{#each convertsTo(inspected.type) as type (type)}<option value={type}>{type}</option
              >{/each}</select
          ></label
        >
      {:else}
        <fieldset>
          <legend>Levels, in their order</legend>
          <ol class="levels">
            {#each held.levels as level, at (level)}
              <li>
                <span>{level}</span>
                <button
                  type="button"
                  data-kind="tool"
                  data-sign
                  aria-label="Move {level} up"
                  title={at === 0 ? "This is the first level" : "Move up"}
                  disabled={at === 0}
                  onclick={() => moveLevel(at, -1)}>↑</button
                >
                <button
                  type="button"
                  data-kind="tool"
                  data-sign
                  aria-label="Move {level} down"
                  title={at === held.levels.length - 1 ? "This is the last level" : "Move down"}
                  disabled={at === held.levels.length - 1}
                  onclick={() => moveLevel(at, 1)}>↓</button
                >
              </li>
            {/each}
          </ol>
          <label class="check"
            ><input
              type="checkbox"
              checked={held.ordered}
              onchange={(event) => {
                held.ordered = event.currentTarget.checked;
                copiedEdit = false;
              }}
            /> Ordered</label
          >
        </fieldset>
      {/if}
      <h4>The Zeff it writes</h4>
      {#if written === null}
        <p class="quiet-words" data-testid="edit-unwritten">{unwritten}</p>
      {:else}
        <pre class="mono writes" data-testid="edit-statement">{written}</pre>
      {/if}
      <div class="edit-buttons">
        <button
          type="button"
          data-kind="form"
          disabled={written === null || place === null || !writable}
          title={written === null
            ? (unwritten ?? "There is no statement to add yet")
            : (noPlace ?? undefined)}
          onclick={() => void addEdit()}>Add to script</button
        >
        <button
          type="button"
          data-kind="form"
          disabled={written === null}
          title={written === null ? (unwritten ?? "There is no statement to copy yet") : undefined}
          onclick={() => void copyEdit()}>Copy</button
        >
        <button type="button" data-kind="form" onclick={() => (editing = null)}>Cancel</button>
        <span class="quiet-words" role="status">{copiedEdit ? "Copied" : ""}</span>
      </div>
      <p class="saying" data-testid="edit-where">
        {@render whereAdded()}
        {#if scriptNow !== undefined && writable && place !== null}
          {#if namedAfter.length > 0}
            {namedAfter.length === 1 ? "Line" : "Lines"}
            {listOf(namedAfter)} after it
            {namedAfter.length === 1 ? "names" : "name"}
            <span class="mono">{inspected.name}</span>: change the name there too.
          {/if}
          {#if written !== null}{notCarried(held, inspected.unit, hasLabels(inspected))}{/if}
        {/if}
      </p>
    </form>
  {/if}
  <dl class="facts" data-testid="variable-facts">
    <dt>Type</dt>
    <dd class="mono">{inspected.type}{inspected.ordered ? ", ordered" : ""}</dd>
    {#if inspected.unit !== ""}
      <dt>Unit</dt>
      <dd>{inspected.unit}</dd>
    {/if}
    {#if inspected.measure !== ""}
      <dt>Measure</dt>
      <dd>{inspected.measure}</dd>
    {/if}
    <dt>Rows</dt>
    <dd class="mono">{absent === null ? "…" : absent.rows}</dd>
    <dt>Missing</dt>
    <dd class="mono" class:na={absent !== null && absent.share !== null}>
      {#if absent === null}…{:else}{absent.missing}{absent.share === null
          ? ""
          : `, ${absent.share} %`}{/if}
    </dd>
  </dl>
  {#if editing === null && kinds !== null}
    {@const none = noSuggestion(inspected.name, kinds.why[inspected.name])}
    {#if suggested !== null}
      {@const said = wordsOf(suggested, suggestions)}
      <!-- A suggested kind (#305): what was seen, the statement that would make it so, and
           the two buttons. Nothing changes until it is accepted. -->
      <h4>Suggested</h4>
      <div class="suggested" data-testid="variable-suggested">
        <p><b>{said.title}</b> {said.reason}</p>
        {#if accepting !== null}
          {@const words = accepting}
          <div class="words">
            {#each words.values as one, at (one.value)}
              <label
                ><span class="mono">{one.value} =&gt;</span><input
                  data-kind="field"
                  type="text"
                  autocomplete="off"
                  aria-label="What {one.value} means"
                  value={one.word}
                  oninput={(event) => (one.word = event.currentTarget.value)}
                  use:first_field={at === 0}
                /></label
              >
            {/each}
          </div>
        {/if}
        {#if suggestedStatement !== null}
          <pre class="mono writes" data-testid="suggested-statement">{suggestedStatement}</pre>
        {/if}
        <div class="edit-buttons">
          {#if suggestedStatement !== null}
            <button
              data-kind="form"
              disabled={place === null || !writable || wordsWanted}
              title={wordsWanted
                ? "Give a word for each of the two values first"
                : (noPlace ?? undefined)}
              onclick={() => void accept()}
              >{accepting !== null ? "Write into the script" : "Accept"}</button
            >
          {/if}
          <button data-kind="form" onclick={notNow}>Not now</button>
        </div>
        {#if suggestedStatement !== null}
          <p class="saying" data-testid="suggested-where">{@render whereAdded()}</p>
        {/if}
      </div>
    {:else if none !== ""}
      <h4>Suggested</h4>
      <div class="suggested plain" data-testid="variable-unsuggested">
        <p><b>No suggestion.</b> {none}</p>
      </div>
    {/if}
  {/if}
  {#if inspected.bars !== null && !identifier}
    {@const bars = inspected.bars}
    <h4>Distribution</h4>
    <svg
      class="shape"
      viewBox="0 0 {bars.counts.length} 12"
      preserveAspectRatio="none"
      role="img"
      aria-label={described(bars)}
      data-testid="variable-shape"
      ><title>{described(bars)}</title>{#each bars.counts as count, bin (bin)}<rect
          x={bin + 0.08}
          width="0.84"
          y={12 - (12 * count) / most(bars)}
          height={(12 * count) / most(bars)}
        />{/each}</svg
    >
    {#if kind?.number && summary !== null && bars.levels === undefined}
      <p class="ends mono"><span>{extremes.min}</span><span>{extremes.max}</span></p>
    {/if}
  {:else if kind?.longText && lengthBars !== null}
    <!-- A text of many values has no chart of its values: the lengths of its values have. -->
    {@const bars = lengthBars}
    <h4>Lengths, in characters</h4>
    <svg
      class="shape"
      viewBox="0 0 {bars.counts.length} 12"
      preserveAspectRatio="none"
      role="img"
      aria-label="The lengths of the values: {described(bars)}"
      data-testid="variable-lengths"
      ><title>The lengths of the values: {described(bars)}</title
      >{#each bars.counts as count, bin (bin)}<rect
          x={bin + 0.08}
          width="0.84"
          y={12 - (12 * count) / most(bars)}
          height={(12 * count) / most(bars)}
        />{/each}</svg
    >
    {#if lengths.length === 3}
      <p class="ends mono"><span>{lengths[0]}</span><span>{lengths[2]}</span></p>
    {/if}
  {/if}
  {#if answers === null}
    <p class="quiet" data-testid="variable-asking">…</p>
  {:else}
    {#if statistics.length > 0}
      <h4>Numbers</h4>
      <table class="stats" data-testid="variable-statistics">
        <tbody>
          {#each statistics as [name, cell] (name)}
            <tr><th scope="row">{name}</th><td class="mono">{cell}</td></tr>
          {/each}
        </tbody>
      </table>
    {/if}
    {#if asCode(inspected.name) !== null}
      <p class="saying" data-testid="variable-code">
        Its mean is not shown: a number that names something has no mean worth reading.
      </p>
    {/if}
    {#if differing !== null}
      <p class="saying" data-testid="variable-differing">{differing}</p>
      {#if identifier && ends.length === 2}
        <table class="stats" data-testid="variable-ends">
          <tbody>
            <tr><th scope="row">first value</th><td class="mono">{ends[0]}</td></tr>
            <tr><th scope="row">last value</th><td class="mono">{ends[1]}</td></tr>
          </tbody>
        </table>
      {/if}
    {/if}
    {#if shares !== null}
      <!-- The shares (#306): by label in the order of the codes, then the missing count. -->
      <p class="shares mono" data-testid="variable-shares">{shares.line}</p>
    {/if}
    {#if values !== null && !identifier}
      <h4>{valuesHeading}</h4>
      <table class="stats" data-testid="variable-values">
        <thead>
          <tr><th scope="col">value</th><th scope="col">N</th><th scope="col">%</th></tr>
        </thead>
        <tbody>
          {#each values.rows as row (row.value)}
            <tr
              ><th scope="row" class="mono">{row.value}</th><td class="mono">{row.n}</td><td
                class="mono">{row.share}</td
              ></tr
            >
          {/each}
        </tbody>
        {#if values.total !== null}
          <tfoot>
            <tr
              ><th scope="row">{values.total.value}</th><td class="mono">{values.total.n}</td><td
                class="mono">{values.total.share}</td
              ></tr
            >
          </tfoot>
        {/if}
      </table>
    {/if}
    {#if isText && kind?.few && !identifier}
      <p class="saying" data-testid="variable-few-text">{FEW_TEXT}</p>
    {/if}
    {#if kind?.longText && firstFive !== null && firstFive.length > 0}
      <h4>The first {firstFive.length === 1 ? "value" : `${firstFive.length} values`}</h4>
      <ol class="texts" data-testid="variable-first">
        {#each firstFive as text, at (at)}
          <li class:none={text === ""}>{text === "" ? "an empty text" : text}</li>
        {/each}
      </ol>
    {/if}
    {#if kind?.longText && repeats !== null}
      <h4>Values that repeat</h4>
      {#if repeats.length === 0}
        <p class="quiet" data-testid="variable-repeats">No value repeats.</p>
      {:else}
        <table class="stats repeats" data-testid="variable-repeats">
          <thead>
            <tr><th scope="col">value</th><th scope="col">rows</th></tr>
          </thead>
          <tbody>
            {#each repeats as row (row.value)}
              <tr><th scope="row">{row.value}</th><td class="mono">{row.copies}</td></tr>
            {/each}
          </tbody>
        </table>
      {/if}
    {/if}
    {#if examples !== null && examples.values.length > 0}
      <h4>Examples</h4>
      <p class="examples mono" data-testid="variable-examples">
        {[...examples.values, ...(examples.more ? [""] : [])].join(", ")}{examples.more ? "…" : ""}
      </p>
    {/if}
    {#if absent !== null}
      <h4>Missing values</h4>
      <p class="saying" data-testid="variable-missing">
        {#if absent.missing === "0"}No value is missing.{:else}{absent.missing} of {absent.rows}
          values are missing{absent.share === null ? "" : `, ${absent.share} %`}: read as NA.{/if}
        {#if inspected.missingCodes !== undefined && absent.missing !== "0"}
          Their codes in the file: {inspected.missingCodes.join(", ")}.{/if}
      </p>
    {/if}
    <h4>In the script</h4>
    <div class="in-script" data-testid="variable-script">
      {#if madeBy !== null}
        <p>
          Made by <button
            class="line-link"
            data-kind="link"
            onclick={() => frame !== null && void workspace.goTo(frame.script, madeBy.line)}
            >line {madeBy.line}</button
          > <span class="mono">{brief(madeBy.text)}</span>
        </p>
      {/if}
      {#if readers.length === 0}
        <p class="quiet-words">Not read by the script after that.</p>
      {:else}
        {#each readers as reader, at (reader.line)}
          <p>
            {at === 0 ? "Read by " : ""}<button
              class="line-link"
              data-kind="link"
              onclick={() => frame !== null && void workspace.goTo(frame.script, reader.line)}
              >line {reader.line}</button
            > <span class="mono">{brief(reader.text)}</span>
          </p>
        {/each}
      {/if}
    </div>
    <!-- What the engine said where it gave no table: its own sentence, never a blank. -->
    {#if unread !== "" || refused !== ""}
      <pre class="mono summary" data-testid="variable-said">{unread !== "" ? unread : refused}</pre>
    {/if}
  {/if}
{/snippet}

{#snippet row()}
  <!-- The row of Data (open decision #245; from release 0.4, #266 and #298; from 0.5, #476,
       point 3): the frame's name; **Open frame ▾**, every frame of every script's latest run;
       how many there are; what the place shows; the two fields; Columns; and Copy as Zeff.
       The frame's size and what made it stand at the grid's foot. -->
  {#if frame === null}
    <h2 class="mono" data-testid="frame-header">No frame</h2>
  {:else}
    <h2 class="mono" data-testid="frame-header" title={first?.header ?? frame.name}>
      {frame.name}
    </h2>
    <RowMenu
      label="Frames of each script's latest run"
      words="Open frame ▾"
      head={framesHead(groups)}
      actions={framesMenu}
      wide
    />
    <span class="about" class:gives={textSize.size !== "standard"} data-testid="frame-count"
      >{framesCount(groups)}</span
    >
  {/if}
  <span class="shows" role="group" aria-label="What the place shows">
    <button
      data-kind="view"
      aria-pressed={!variablesShown}
      title="The rows of the frame"
      onclick={() => workspace.setPane("data", "variables", false)}>Grid</button
    >
    <button
      data-kind="view"
      aria-pressed={variablesShown}
      title="Show or hide the variables of the frame"
      onclick={() => workspace.setPane("data", "variables", !variablesShown)}>Variables</button
    >
  </span>
  {#if frame !== null}
    <!-- At the interface's larger text sizes the words before the field go into it, as its
         example, so that the row keeps to the window (release 0.4, step 16). -->
    <label class="where" data-kind="field">
      {#if textSize.size === "standard"}<span>Keep rows where</span>{/if}
      <input
        class="mono"
        type="text"
        spellcheck="false"
        placeholder={textSize.size === "standard"
          ? "a condition, such as x > 0"
          : "Keep rows where: such as x > 0"}
        aria-label="Keep rows where"
        bind:value={condition}
        onkeydown={(event) => {
          if (event.key === "Enter") keep();
          else if (event.key === "Escape") {
            condition = "";
            keep();
          }
        }}
      />
    </label>
    <button data-kind="tool" onclick={keep}>Keep</button>
    <input
      class="search"
      data-kind="field"
      type="search"
      placeholder="Search the cells"
      aria-label="Search the cells"
      value={searching}
      oninput={(event) => search(event.currentTarget.value)}
    />
    {#if span !== null}
      <button data-kind="tool" onclick={() => void copyCells()}
        >Copy {counted(span.bottom - span.top + 1)} × {counted(span.right - span.left + 1)} cells</button
      >
    {/if}
    {#if first !== null}
      <!-- Columns (#266): which of the frame's variables the grid shows, the whole of what
           the Variables tab did until 0.4. Hiding is the view's alone. -->
      <button
        data-kind="tool"
        bind:this={columnsButton}
        aria-haspopup="dialog"
        aria-expanded={columnsOpen}
        data-testid="columns-button"
        aria-label="Columns, {counted(shown.length)} of {counted(first.variables.length)} shown"
        onclick={(event) => {
          event.stopPropagation();
          if (columnsOpen) columnsOpen = false;
          else openColumns();
        }}>Columns ▾</button
      >
    {/if}
    <button
      data-kind="tool"
      disabled={statement === null}
      title={statement === null
        ? "No frame is shown"
        : "The statement that gives what the view shows, put on the clipboard"}
      onclick={copyView}>Copy as Zeff</button
    >
    {#if view.where !== "" || view.sort !== null || view.search !== ""}
      <button data-kind="tool" onclick={clearView}>Clear</button>
    {/if}
  {/if}
{/snippet}

{#if columnsOpen && first !== null}
  <div
    class="columns"
    data-menu
    role="dialog"
    tabindex="-1"
    aria-label="Columns shown"
    bind:this={columnsList}
    style:left="{columnsAt.left}px"
    style:top="{columnsAt.top}px"
    style:max-height="{columnsAt.most}px"
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        columnsOpen = false;
        columnsButton?.focus();
      }
    }}
  >
    <div class="columns-head">
      <span class="about" data-testid="columns-count"
        >{counted(shown.length)} of {counted(first.variables.length)} shown</span
      >
      <span class="gap"></span>
      <button data-kind="tool" onclick={() => hideAll(false)}>Show all</button>
      <button data-kind="tool" onclick={() => hideAll(true)}>Hide all</button>
    </div>
    <ul>
      {#each first.variables as variable (variable.name)}
        <li>
          <label data-kind="row">
            <input
              type="checkbox"
              checked={!hidden.includes(variable.name)}
              aria-label="Show {variable.name} in the grid"
              onchange={(event) => hide(variable.name, !event.currentTarget.checked)}
            />
            <span class="mono">{variable.name}</span>
            <span class="about">{typeInWords(variable)}</span>
          </label>
          <!-- The pin (#390): the column frozen at the grid's left, or set free. -->
          <button
            class="pin"
            data-kind="tool"
            data-sign
            aria-pressed={frozenNames.includes(variable.name)}
            aria-label="Freeze {variable.name}"
            title={frozenNames.includes(variable.name)
              ? `${variable.name} is frozen at the grid's left: press to set it free`
              : `Freeze ${variable.name} at the grid's left`}
            onclick={() => freeze(variable.name, !frozenNames.includes(variable.name))}
            ><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"
              ><path d="M6 1.5h4l-.6 4.2 2.6 2.4v1.4H8.7V14L8 15l-.7-1V9.5H4V8.1l2.6-2.4z" /></svg
            ></button
          >
        </li>
      {/each}
    </ul>
  </div>
{/if}

{#if headMenu !== null}
  {@const name = headMenu.name}
  {@const frozen = frozenNames.includes(name)}
  <div
    class="head-menu"
    data-menu
    role="menu"
    tabindex="-1"
    aria-label="The column {name}"
    bind:this={headMenuList}
    style:left="{headMenu.left}px"
    style:top="{headMenu.top}px"
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        headMenu = null;
      }
    }}
  >
    <button
      data-kind="item"
      role="menuitem"
      onclick={() => {
        freeze(name, !frozen);
        headMenu = null;
      }}>{frozen ? "Unfreeze" : "Freeze this column"}</button
    >
  </div>
{/if}

<div class="data" data-testid="data">
  <Place {workspace} name="Data" bar={row}>
    <div class="main">
      {#if chosen !== null}
        {#if first?.filter && first.filter.said !== ""}
          <p
            class="said mono"
            class:problem={!first.filter.ok}
            role={first.filter.ok ? undefined : "alert"}
            data-testid="filter-said"
          >
            {first.filter.said}
          </p>
        {/if}
        {#if filterGoing}
          <p class="said going" aria-live="polite" data-testid="filter-going">
            <span>The engine is keeping the rows of the condition</span>
            <button data-kind="tool" title="Stop keeping the rows" onclick={cancelFilter}
              >Cancel</button
            >
          </p>
        {:else if stopped}
          <p class="said" aria-live="polite" data-testid="filter-stopped">
            The filter was cancelled, and every row is shown.
          </p>
        {/if}
        {#if copied}<p class="said" data-testid="data-copied">{copied}</p>{/if}
        {#if !variablesShown && laid.refused.length > 0}
          <p class="said" data-testid="frozen-said">{refusedSaid(laid.refused)}</p>
        {/if}
      {/if}
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      {#if variablesShown}
        <!-- The variables of the frame, in place of the grid: each shown in the grid or hidden,
             and one looked at with its properties (open decision #209). -->
        <section class="variables" aria-label="Variables" data-pane="variables">
          {@render variables()}
        </section>
        {@render foot()}
      {:else if first !== null}
        <div class="values">
          <div class="table">
            <div
              class="grid mono"
              role="grid"
              aria-label="The rows of {first.name}"
              aria-rowcount={total + 1}
              tabindex="0"
              onkeydown={keydown}
              bind:this={grid}
              bind:clientHeight={height}
              bind:clientWidth={gridWidth}
              onscroll={() => (top = grid?.scrollTop ?? 0)}
            >
              <div
                class="sheet"
                style:height="{HEAD + total * ROW}px"
                style:width="{numberWidth +
                  shown.reduce((sum, one) => sum + (widths[one.at] ?? 0), 0)}px"
              >
                <div class="row head" role="row" aria-rowindex={1} style:top="0px">
                  <span class="cell num frozen" style:width="{numberWidth}px" role="columnheader"
                  ></span>
                  {#each drawn as { variable, at, frozen, left }, index (variable.name)}
                    <span
                      class="cell headcell"
                      class:frozen-2={frozen}
                      class:frozen-last={frozen && index === laid.count - 1}
                      data-frozen={frozen ? "" : undefined}
                      class:right={variable.right}
                      class:chosen={variable.name === inspected?.name}
                      style:width="{widths[at]}px"
                      style:left={frozen ? `${left}px` : undefined}
                      role="columnheader"
                      aria-label={variable.name}
                    >
                      <button
                        class="pick"
                        data-kind="row"
                        aria-pressed={variable.name === inspected?.name}
                        title={headTitle(variable.name, typeInWords(variable), variable.label)}
                        onclick={() => workspace.selectVariable(variable.name)}
                        oncontextmenu={(event) => openHeadMenu(event, variable.name)}
                        >{@render under(variable)}</button
                      ><button
                        class="sort"
                        data-kind="row"
                        class:on={view.sort?.variable === variable.name}
                        aria-label="Sort by {variable.name}"
                        title={view.sort?.variable === variable.name
                          ? view.sort.desc
                            ? "Sorted down: press to stop sorting"
                            : "Sorted up: press to sort down"
                          : "Sort up"}
                        onclick={() => sortBy(variable.name)}
                        >{view.sort?.variable === variable.name
                          ? view.sort.desc
                            ? "↓"
                            : "↑"
                          : "↕"}</button
                      >
                    </span>
                  {/each}
                </div>
                {#each visible as row (row)}
                  {@const cells = rowAt(row)}
                  <div
                    class="row"
                    class:asked={row === rowShown}
                    role="row"
                    aria-rowindex={row + 2}
                    style:top="{HEAD + row * ROW}px"
                    data-testid="data-row"
                  >
                    <span class="cell num frozen" style:width="{numberWidth}px" role="rowheader"
                      >{row + 1}</span
                    >
                    {#if cells === null}
                      <span class="cell quiet">…</span>
                    {:else}
                      {#each drawn as { variable, at, frozen, left }, index (variable.name)}
                        {@const cell = cells[at] ?? ""}
                        <span
                          class="cell"
                          class:frozen-2={frozen}
                          class:frozen-last={frozen && index === laid.count - 1}
                          class:right={variable.right}
                          class:na={cell === "NA"}
                          class:match={matches(cell)}
                          class:of-chosen={variable.name === inspected?.name}
                          class:selected={inRange(row, index)}
                          style:width="{widths[at]}px"
                          style:left={frozen ? `${left}px` : undefined}
                          role="gridcell"
                          tabindex="-1"
                          aria-selected={inRange(row, index)}
                          onmousedown={(event) => press(event, row, index)}
                          onmouseenter={() => over(row, index)}
                          >{variable.right ? withDecimals(cell, decimals[at] ?? 0) : cell}</span
                        >
                      {/each}
                    {/if}
                  </div>
                {/each}
              </div>
            </div>
            {@render foot()}
          </div>
          {#if inspected !== null}
            <!-- A column's head pressed opens the variable's card at the right (#266); until
                 then the grid has the whole width. -->
            <aside
              class="card"
              aria-label="The variable {inspected.name}"
              data-testid="variable-card"
            >
              <div class="card-tools">
                <button data-kind="tool" onclick={() => workspace.chooseVariable(inspected.name)}
                  >Show in Variables ›</button
                >
                <span class="gap"></span>
                <button
                  class="close"
                  data-kind="tool"
                  data-sign
                  aria-label="Close the card"
                  title="Close the card"
                  onclick={() => workspace.selectVariable(inspected.name)}>×</button
                >
              </div>
              <div class="one">
                {@render card(inspected)}
              </div>
            </aside>
          {/if}
        </div>
      {:else if chosen === null}
        <p class="quiet">Run the script: the frames it makes are shown here.</p>
      {/if}
    </div>
  </Place>
</div>

<style>
  .data {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* One variable, in the Variables pane. */
  .one {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .one h3 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 4px 14px 0;
  }
  .about {
    color: var(--ink-3);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  h2 {
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
  }
  /* The frame's name, first in the row: cut short only where the row has no room for it. */
  [data-testid="frame-header"] {
    flex: 0 1 auto;
    font-weight: 600;
    min-width: 4em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  [data-testid="frame-count"] {
    flex: none;
    white-space: nowrap;
  }
  /* With the interface's text larger, a window of 1,024 pixels has no room for the count: the
     head of the menu beside it has it. */
  @media (max-width: 1099px) {
    [data-testid="frame-count"].gives {
      display: none;
    }
  }
  /* What the place shows: Data, the rows of the frame, or Variables. Two views side by side,
     with no box round them (release 0.4.1, step 2; open decision #425, point 3): the one shown
     is in ink with the place's line under it, as the sheet of the controls draws a view. The
     buttons of the row, of the card and of an edit are drawn by that sheet too
     (`controls.css`); what is left here places them. */
  .shows {
    display: inline-flex;
    flex: none;
    gap: 2px;
  }
  /* The variables of the frame, in place of the grid: a column of their own at the left. */
  /* The Variables tab: the dictionary's tools over it, and the card at its right. */
  .variables {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .grid {
    flex: 1;
    font-size: calc(12.5px * var(--ui-scale, 1));
    min-height: 0;
    overflow: auto;
    position: relative;
  }
  .sheet {
    position: relative;
  }
  .row {
    display: flex;
    height: 25px;
    left: 0;
    position: absolute;
  }
  /* The row a point of a plot asked for. */
  .row.asked {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
    z-index: 2;
  }
  .row.head {
    background: var(--window);
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-weight: 500;
    position: sticky;
    z-index: 3;
  }
  /* The grid ends where its columns end: a hairline after the last of them. */
  .row > .cell:last-child {
    box-shadow: inset -1px 0 0 var(--line);
  }
  .cell {
    border-bottom: 1px solid var(--line);
    box-sizing: border-box;
    flex: none;
    line-height: 24px;
    overflow: hidden;
    padding: 0 8px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A column of numbers: set to the right, in figures of one width. */
  .right {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .num {
    color: var(--ink-3);
    text-align: right;
  }
  .frozen,
  .frozen-2 {
    background: var(--window);
    position: sticky;
    z-index: 2;
  }
  .frozen {
    left: 0;
  }
  .frozen-last {
    border-right: 1px solid var(--line-strong);
  }
  .na {
    color: var(--warning);
  }
  .row.head {
    height: 44px;
  }
  .headcell {
    align-items: center;
    display: flex;
    gap: 2px;
    line-height: 1.2;
    padding: 0 2px 0 8px;
  }
  .headcell.chosen {
    background: var(--accent-soft);
  }
  /* A column's name, pressed for its card: a cell of the grid's head, as high as the head
     makes it. The chosen column is marked by its cell, so the name carries no line of its own. */
  .headcell .pick {
    box-shadow: none;
    color: inherit;
    flex: 1;
    font-weight: inherit;
    min-height: 0;
    min-width: 0;
    padding: 0;
    text-align: inherit;
  }
  .vname,
  .vfacts {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .vfacts {
    color: var(--ink-3);
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
  }
  .miss {
    color: var(--warning);
  }
  .label {
    color: var(--ink-2);
    margin: 0;
    padding: 0 14px 4px;
  }
  .quiet-word {
    color: var(--ink-3);
    font-style: italic;
  }
  .facts {
    display: grid;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 3px 14px;
    grid-template-columns: auto 1fr;
    margin: 4px 0 8px;
    padding: 0 14px;
  }
  .facts dt {
    color: var(--ink-3);
  }
  .facts dd {
    color: var(--ink);
    margin: 0;
  }
  /* A part of the card: a plain heading, not small capitals (#386, point 2). */
  .one h4 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 14px 14px 6px;
  }
  /* The variable's distribution, drawn from the engine's bins or counts as its header is. */
  .shape {
    display: block;
    fill: var(--accent);
    height: 96px;
    margin: 0 14px;
    opacity: 0.8;
    width: calc(100% - 28px);
  }
  /* A sentence the pane says of a variable, in words: what kind it looks like. */
  .saying {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 8px 0;
  }
  /* The first values of a text, each in full and wrapped; an empty one said to be so. */
  .texts {
    color: var(--ink);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0 0 10px;
    padding: 0 0 0 22px;
  }
  .texts li {
    overflow-wrap: anywhere;
    padding: 2px 0;
  }
  .texts li.none {
    color: var(--ink-3);
    font-style: italic;
  }
  .repeats th[scope="row"] {
    font-weight: 400;
    overflow-wrap: anywhere;
    white-space: normal;
  }
  .ends {
    color: var(--ink-3);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    justify-content: space-between;
    margin: 2px 14px 0;
  }
  .stats {
    border-collapse: collapse;
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0 14px;
    width: calc(100% - 28px);
  }
  .stats th,
  .stats td {
    border-bottom: 1px solid var(--line);
    font-weight: 400;
    padding: 3px 0;
    text-align: left;
  }
  .stats td {
    padding-left: 10px;
    text-align: right;
  }
  .stats thead th {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .stats thead th + th {
    padding-left: 10px;
    text-align: right;
  }
  .stats tfoot th,
  .stats tfoot td {
    border-bottom: 0;
    border-top: 1px solid var(--line-strong);
    color: var(--ink-2);
  }
  .summary {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 8px 0 0;
    overflow: auto;
    padding: 6px 14px 8px;
    white-space: pre;
  }
  .quiet {
    color: var(--ink-3);
    padding: 10px 14px;
  }
  /* The two fields of the row, each drawn as a field by the sheet of the controls. The first
     is its label: one box with its words inside it, before what is typed. They share what room
     the row has, and never give up the room a condition or a value needs: the frame's facts
     give way before them. */
  .where {
    align-items: center;
    display: flex;
    flex: 2 1 290px;
    gap: 6px;
    min-width: 170px;
    white-space: nowrap;
  }
  .where span {
    color: var(--ink-3);
  }
  /* The keyboard in that field is shown on the box's own edge, as on every field (release
     0.4.1, step 2; open decision #425, point 3): the box is the field, so what is typed in has
     no edge and no line of its own inside it. */
  .where:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .where input::placeholder {
    font-family: "Atkinson Hyperlegible Next", sans-serif;
  }
  .where input {
    background: transparent;
    border: 0;
    flex: 1;
    font-size: calc(12.5px * var(--ui-scale, 1));
    min-width: 40px;
    outline: none;
    padding: 0;
  }
  .search {
    flex: 1 1 120px;
    min-width: 64px;
  }
  .said {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 4px 14px;
    white-space: pre-wrap;
  }
  .said.going {
    align-items: center;
    display: flex;
    gap: 10px;
  }
  .said.problem {
    color: var(--error);
  }
  /* The sign that sorts by a column: a cell of the head too, grey until the column is sorted. */
  .headcell .sort {
    color: var(--ink-3);
    flex: none;
    min-height: 0;
    padding: 0 3px;
  }
  .headcell .sort.on {
    color: var(--accent);
  }
  .cell.match {
    background: var(--tint);
  }
  /* The column selected: a tint down its cells, under the cells chosen to copy. */
  .cell.of-chosen {
    background: color-mix(in srgb, var(--accent) 7%, var(--window));
  }
  .cell.selected {
    background: var(--accent-soft);
  }
  /* The line under the table: the column selected and the engine's figures of it. */
  .grid {
    user-select: none;
  }
  .problem {
    color: var(--error);
    padding: 6px 14px;
  }
  /* The grid and, once a column's head is pressed, the variable's card at its right (#266). */
  .values {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
  }
  .table {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .card {
    border-left: 1px solid var(--line);
    display: flex;
    flex: none;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    width: 320px;
  }
  .card-tools {
    align-items: center;
    display: flex;
    padding: 6px 8px 0;
  }
  .card-tools .gap {
    flex: 1;
  }
  .card-tools .close {
    font-size: calc(16px * var(--ui-scale, 1));
  }
  /* The line under the grid: the rows, the statement that keeps them, the columns. */
  .foot {
    align-items: baseline;
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 4px 18px;
    margin: 0;
    padding: 6px 14px;
  }
  .foot b {
    color: var(--ink);
    font-weight: 600;
  }
  .foot .kept-by {
    color: var(--ink);
  }
  .foot .quiet-words {
    color: var(--ink-3);
    margin-left: auto;
  }
  /* Columns ▾: the variables of the frame, each shown in the grid or not. The sheet of the
     controls draws its box, as it draws a menu's. */
  .columns {
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow-y: auto;
    padding: 6px 0;
    position: fixed;
    width: 268px;
    z-index: 30;
  }
  .columns-head {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 4px;
    padding: 0 4px 4px 10px;
  }
  .columns-head .about {
    display: inline;
  }
  .columns-head .gap {
    flex: 1;
  }
  .columns ul {
    list-style: none;
    margin: 0;
    padding: 4px 0 0;
  }
  .columns label {
    align-items: center;
    cursor: pointer;
    display: flex;
    gap: 8px;
    padding: 0 12px;
  }
  .columns li {
    align-items: center;
    display: flex;
    padding-right: 8px;
  }
  .columns li label {
    flex: 1;
    min-width: 0;
  }
  /* The pin of a column (#390): a toolbar sign, drawn in outline until the column is frozen
     and filled once it is. */
  .pin svg {
    fill: none;
    stroke: currentcolor;
    stroke-linejoin: round;
    stroke-width: 1.2;
  }
  .pin[aria-pressed="true"] svg {
    fill: currentcolor;
  }
  /* The menu of a column's head (#390): its box and its choice are the sheet's. */
  .head-menu {
    display: flex;
    flex-direction: column;
    min-width: 180px;
    padding: 4px;
    position: fixed;
    z-index: 30;
  }
  .columns label .about {
    display: inline;
    margin-left: auto;
  }
  /* The dictionary of Variables (#266): one row a variable, the card at its right. */
  .dict-tools {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 10px;
    padding: 6px 14px;
  }
  .dict-tools .find {
    width: 250px;
  }
  /* Which variables are listed: views, the chosen one with the place's line under it. */
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
  }
  .chip b {
    font-weight: 600;
  }
  .dict-and-card {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .dict {
    flex: 1;
    min-width: 0;
    overflow: auto;
  }
  /* The dictionary is as wide as its columns, and ends where they end (#425, point 6). */
  .dict table {
    border-collapse: collapse;
    font-size: calc(12.5px * var(--ui-scale, 1));
    width: auto;
  }
  .dict thead th,
  .dict tbody td {
    padding-right: 28px;
  }
  .dict thead th {
    background: var(--window);
    border-bottom: 1px solid var(--line);
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    padding: 7px 8px;
    position: sticky;
    text-align: left;
    top: 0;
    white-space: nowrap;
    z-index: 1;
  }
  .dict tbody td {
    border-bottom: 1px solid var(--line);
    padding: 6px 8px;
    vertical-align: middle;
    white-space: nowrap;
  }
  .dict tr.sel td {
    background: var(--accent-soft);
  }
  .dict tr.sel td:first-child {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .dict .no {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    text-align: right;
    width: 26px;
  }
  /* A variable's name, pressed for its card: a cell of the table, as high as its words. The
     chosen variable is marked by its row, so the name carries no line of its own. */
  .dict .vpick {
    box-shadow: none;
    display: block;
    min-height: 0;
    padding: 0;
  }
  .dict .vn {
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 500;
  }
  .dict .vl {
    color: var(--ink-3);
    display: flex;
    max-width: 190px;
    min-width: 0;
    overflow: hidden;
  }
  /* A long label is cut inside its own button, and the unit after it stays whole. */
  .dict .vl .starts {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dict .vl .u {
    flex: none;
    white-space: nowrap;
  }
  .dict mark {
    background: color-mix(in srgb, var(--warning) 35%, transparent);
    border-radius: 2px;
    color: inherit;
  }
  /* A variable's type as the engine names it: grey words in the code face, not a boxed chip
     (#386, point 2). */
  .ty {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .dash {
    color: var(--ink-3);
  }
  .dict .vals,
  .dict .sum {
    color: var(--ink-2);
  }
  .dict .sum {
    min-width: 150px;
    white-space: normal;
  }
  /* The card's parts keep their own height; the card scrolls. */
  .card > .one {
    flex: none;
  }
  .card .shares,
  .card .examples,
  .card .in-script,
  .card [data-testid="variable-missing"] {
    margin-left: 14px;
    margin-right: 14px;
  }
  .miss-cell {
    align-items: center;
    display: inline-flex;
    gap: 7px;
  }
  .miss-cell b {
    color: var(--warning);
    font-weight: 600;
  }
  .miss-cell .track {
    fill: var(--soft);
  }
  .miss-cell .fill {
    fill: var(--warning);
  }
  .meas {
    color: var(--ink-2);
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }
  /* A variable's part in a panel ("panel unit"): plain grey words, not a pill (#386, point 2). */
  .role {
    color: var(--ink-2);
    display: inline-block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    margin-top: 2px;
    width: max-content;
  }
  /* Suggested kinds: the band over the dictionary, the kind in its column, and the card's box. */
  .sg {
    color: var(--ink-2);
    display: inline-block;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    white-space: nowrap;
  }
  /* The column Suggested stays in sight where the table is wider than its place. */
  .dict .kind {
    background: var(--window);
    box-shadow: inset 1px 0 0 var(--line);
    position: sticky;
    right: 0;
  }
  .dict thead th.kind {
    z-index: 2;
  }
  .dict tr.sel td.kind {
    background: var(--accent-soft);
  }
  .band {
    align-items: baseline;
    background: var(--warning-soft);
    border-bottom: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 10px;
    line-height: 1.4;
    margin: 0;
    padding: 7px 14px;
  }
  .band b {
    color: var(--ink);
  }
  .suggested {
    border: 1px solid color-mix(in srgb, var(--warning) 55%, var(--line));
    border-radius: var(--corner);
    margin: 0 14px 4px;
    padding: 8px 10px;
  }
  .suggested.plain {
    border-color: var(--line);
  }
  .suggested p {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0 0 8px;
  }
  .suggested.plain p {
    margin: 0;
  }
  .suggested p b {
    color: var(--ink);
  }
  .suggested .saying {
    margin: 0;
  }
  .suggested .words {
    display: flex;
    gap: 10px;
    margin-bottom: 8px;
  }
  .suggested .words label {
    align-items: center;
    display: flex;
    flex: 1;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 6px;
    min-width: 0;
  }
  .suggested .words span {
    flex: none;
  }
  .suggested .words input {
    min-width: 0;
    width: 100%;
  }
  /* An edit: where it begins, its fields, and the statement it writes. What begins one is a
     cell of the table, as high as its words and in their colour, with the pointer of a place
     that is typed in. */
  .starts {
    color: inherit;
    cursor: text;
    margin: 0;
    min-height: 0;
    padding: 0;
  }
  .named {
    align-items: baseline;
    display: flex;
    gap: 6px;
  }
  .named .vpick {
    flex: none;
  }
  .pencil {
    color: var(--accent);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
  }
  .edits {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 6px;
    margin: 4px 14px 8px;
  }
  .edit {
    margin: 6px 14px 10px;
  }
  .edit h4 {
    margin-left: 0;
    margin-right: 0;
  }
  .edit .saying {
    margin-left: 0;
    margin-right: 0;
  }
  .edit label,
  .edit fieldset {
    border: 0;
    display: block;
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    min-width: 0;
    padding: 0;
  }
  .edit label > span,
  .edit legend {
    color: var(--ink-2);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-bottom: 3px;
    padding: 0;
  }
  .edit input[type="text"],
  .edit select {
    width: 100%;
  }
  .edit .coded {
    align-items: center;
    display: flex;
    gap: 8px;
    margin-bottom: 6px;
  }
  .edit .coded > span {
    color: var(--ink);
    flex: none;
    margin: 0;
    min-width: 2ch;
    text-align: right;
  }
  .edit .levels {
    list-style: none;
    margin: 0 0 6px;
    padding: 0;
  }
  .edit .levels li {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 2px;
    padding: 1px 0;
  }
  .edit .levels li span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .edit .check {
    align-items: center;
    display: flex;
    gap: 6px;
  }
  .writes {
    background: var(--soft);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    overflow-wrap: anywhere;
    padding: 8px 10px;
    white-space: pre-wrap;
  }
  .edit-buttons {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 8px 0 6px;
  }
  .sketch {
    display: block;
    fill: var(--accent);
    height: 22px;
    opacity: 0.6;
    width: 80px;
  }
  .shares {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 4px 0;
  }
  .examples {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
  }
  .in-script p {
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 2px 0;
  }
  /* A line of the script, gone to when pressed: a link, its number in the code's letters. */
  .line-link {
    font-family: "JetBrains Mono", monospace;
  }
  /* The numbers, as tiles: three to a row. */
  .stats[data-testid="variable-statistics"] tbody {
    display: grid;
    gap: 6px;
    grid-template-columns: repeat(3, 1fr);
  }
  .stats[data-testid="variable-statistics"] tr {
    border: 1px solid var(--line);
    border-radius: var(--corner);
    display: flex;
    flex-direction: column;
    padding: 5px 8px;
  }
  .stats[data-testid="variable-statistics"] th,
  .stats[data-testid="variable-statistics"] td {
    border: 0;
    padding: 0;
    text-align: left;
  }
  .stats[data-testid="variable-statistics"] th {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
  }
</style>
