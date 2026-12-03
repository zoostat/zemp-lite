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
  // on the clipboard the statement that gives what the view shows. Nothing here writes a
  // statement into the script: the viewer is read-only.
  import { decimalsIn, withDecimals } from "./decimals";
  import type { Workspace } from "../app/workspace-state.svelte";
  import type { Bars, Rows } from "../engine/messages";
  import { counted } from "../margin/notes";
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
    kindOf,
    missingCells,
    printedValues,
    repeated,
    summaryCells,
    tabulated,
    type Key,
  } from "./properties";
  import { named, viewAsZeff } from "./zeff";

  let { workspace }: { workspace: Workspace } = $props();

  /** Rows fetched at a time, the height of a row and of the header, in pixels. */
  const PAGE = 200;
  const ROW = 25;
  const HEAD = 58;

  const frames = $derived(workspace.frames);
  /** The line of the statement that made a frame, from the last run. */
  const lineOf = (name: string) =>
    workspace.lastRun?.info.find((one) => one.name === name && one.frame !== null)?.line ?? null;
  const chosen = $derived(
    frames.find((one) => one.name === workspace.views.data.frame)?.name ?? frames[0]?.name ?? null,
  );
  // The frames of the run as a menu of the place's row (release 0.3.1, step 8a; open decision
  // #245, which revises the Frames pane of #203): each by its name, its size and the line of
  // the statement that made it.
  const framesMenu = $derived<RowAction[]>(
    frames.map((frame) => {
      const line = lineOf(frame.name);
      return {
        name: `${frame.name} · ${counted(frame.rows)} × ${counted(frame.variables)}${
          line === null ? "" : ` · line ${line}`
        }`,
        run: () => workspace.showFrame(frame.name),
      };
    }),
  );
  // What the place shows: the grid, or the variables of the frame in its place.
  const variablesShown = $derived(workspace.views.panes.data.variables);
  /**
   * The header of the frame as the engine writes it, in two parts: its name with the dot
   * after it, which the menu's button already says and the row does not draw again, and the
   * rest, its size and what it is a panel of.
   */
  const facts = $derived.by(() => {
    const header = first?.header ?? chosen ?? "";
    return chosen !== null && header.startsWith(`${chosen} · `)
      ? { name: `${chosen} · `, rest: header.slice(chosen.length + 3) }
      : { name: "", rest: header };
  });

  // The pages fetched of the frame shown, by their number; the frame's header and variables.
  let pages = $state<Record<number, string[][]>>({});
  // The pages already asked for: not shown, so kept as a plain record.
  let asked: Record<number, true> = {};
  let first = $state<Rows | null>(null);
  let shownFor = $state<string | null>(null);
  let problem = $state("");
  // Each fetch of the pages afresh: an answer to an earlier one is not shown.
  let generation = 0;

  // How the frame is shown: the view state, kept with the project.
  const view = $derived(
    chosen === null ? { where: "", sort: null, search: "" } : workspace.viewOf(chosen),
  );

  async function fetchPage(name: string, page: number): Promise<void> {
    if (asked[page]) return;
    asked[page] = true;
    const asking = generation;
    try {
      const found = await workspace.rows(name, page * PAGE, PAGE);
      if (name !== shownFor || asking !== generation) return;
      pages = { ...pages, [page]: found.rows };
      if (page === 0) first = found;
    } catch (error) {
      if (asking === generation) problem = (error as Error).message;
    }
  }

  // A new frame chosen, a new run or a new view: the pages fetched afresh.
  $effect(() => {
    const name = chosen;
    void workspace.lastRun?.startedAt;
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
  const hidden = $derived(chosen === null ? [] : (workspace.views.data.hidden[chosen] ?? []));
  const shown = $derived(
    (first?.variables ?? [])
      .map((variable, at) => ({ variable, at }))
      .filter(({ variable }) => !hidden.includes(variable.name)),
  );
  let finding = $state("");
  const listed = $derived(
    (first?.variables ?? []).filter((one) =>
      one.name.toLowerCase().includes(finding.trim().toLowerCase()),
    ),
  );
  function hide(name: string, hide: boolean): void {
    if (chosen === null) return;
    workspace.setHidden(chosen, hide ? [...hidden, name] : hidden.filter((one) => one !== name));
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
    chosen === null || inspected === null
      ? null
      : JSON.stringify([
          chosen,
          inspected.name,
          inspected.type,
          inspected.bars?.levels !== undefined,
          kept,
          workspace.lastRun?.startedAt ?? 0,
        ]),
  );
  $effect(() => {
    const now = asking;
    answers = null;
    refused = "";
    lengthBars = null;
    if (now === null) return;
    const [frame, name, type, few, where] = JSON.parse(now) as [
      string,
      string,
      string,
      boolean,
      string,
    ];
    const base = viewAsZeff(frame, { where, sort: null }) ?? named(frame);
    const statements = statementsOf(base, {
      name,
      type,
      bars: few ? { counts: [], levels: [] } : null,
    });
    let old = false;
    void workspace
      .askAfter(statements.map((one) => one.statement))
      .then((answer) => {
        if (old) return;
        answers = Object.fromEntries(
          statements.map((one, at) => [one.key, answer.printed[at] ?? ""]),
        );
        refused = answer.said;
        // The lengths' histogram is the engine's own, read from the header of their frame.
        if (statements.some((one) => one.key === "lengthsFrame") && answer.said === "") {
          return workspace.rows(LENGTHS_FRAME, 0, 1).then((page) => {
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
  const summary = $derived(answers?.summary ? summaryCells(answers.summary) : null);
  const quartiles = $derived(answers?.quartiles ? printedValues(answers.quartiles) : []);
  const absent = $derived(answers?.missing ? missingCells(answers.missing) : null);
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
    return rows.filter(([, cell]) => cell !== "");
  });
  /**
   * The few figures the line under the table says of the column selected: for a number its
   * mean, sd, min, median and max; for anything else what the pane's statistics have, but the
   * count of rows, which the row over the table says.
   */
  const brief = $derived.by((): [string, string][] => {
    const number = ["mean", "sd", "min", "median", "max"];
    return kind?.number
      ? number.flatMap((name) => statistics.filter(([said]) => said === name))
      : statistics.filter(([name]) => name !== "N");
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
    }
  });
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  function search(text: string): void {
    searching = text;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (chosen !== null) workspace.setView(chosen, { search: searching });
    }, 250);
  }
  function keep(): void {
    if (chosen !== null) workspace.setView(chosen, { where: condition.trim() });
  }
  function clearView(): void {
    condition = "";
    searching = "";
    if (chosen !== null) workspace.setView(chosen, { where: "", sort: null, search: "" });
  }
  /** Sorted by a variable: none, then up, then down, then none again. */
  function sortBy(name: string): void {
    if (chosen === null) return;
    const now = view.sort;
    const next =
      now === null || now.variable !== name
        ? { variable: name, desc: false }
        : now.desc
          ? null
          : { variable: name, desc: true };
    workspace.setView(chosen, { sort: next });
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
    const searched = view.search === "" ? "" : " · the search is the viewer's and is not in it";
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
    if (span === null || chosen === null) return;
    const columns = shown.slice(span.left, span.right + 1).map(({ at }) => at);
    const found = await workspace.rows(chosen, span.top, span.bottom - span.top + 1);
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

  // The small distribution in a header: a bar for each bin or value, as high as its count.
  function described(bars: Bars): string {
    if (bars.levels !== undefined) {
      return bars.levels
        .map((level, at) => `${level} ${counted(bars.counts[at] ?? 0)}`)
        .join(" · ");
    }
    return `${bars.counts.length} bins of the engine's histogram`;
  }
  const most = (bars: Bars) => Math.max(1, ...bars.counts);

  // Each column as wide as its header or its widest cell of the first page, within bounds. The
  // header holds the name (in the code face) over the type and the count of NA (in the text
  // face), beside the sort and hide buttons, which take about 34 pixels with the padding.
  // Where the pointer is a finger those two buttons are 32 pixels each (open decision #243),
  // and the column is made wider by as much, so that the name is not squeezed out of its header.
  const finger = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const widths = $derived(
    (first?.variables ?? []).map((variable, at) => {
      const facts =
        variable.type.length +
        (variable.missing > 0 ? ` · ${counted(variable.missing)} NA`.length : 0);
      const head = Math.max(variable.name.length * 8, facts * 7) + (finger ? 88 : 52);
      const longest = Math.max(
        0,
        ...(first?.rows ?? []).slice(0, 100).map((row) => (row[at] ?? "").length),
      );
      return Math.min(Math.max(head, longest * 8 + 24, 64), 280);
    }),
  );
  const numberWidth = $derived(Math.max(String(total).length * 8 + 22, 48));
</script>

<svelte:window onmouseup={() => (dragging = false)} />

{#snippet variables()}
  {#if first === null}
    <p class="quiet">No frame is shown.</p>
  {:else if inspected === null}
    <!-- The list of the frame's variables: each shown in the grid or hidden, and chosen by its name. -->
    <div class="vars-head">
      <span>Variables</span>
      <span class="about" data-testid="shown-count"
        >{counted(shown.length)} of {counted(first.variables.length)} shown</span
      >
    </div>
    <div class="vars-tools">
      <input
        class="find"
        type="search"
        placeholder="Find a variable"
        aria-label="Find a variable"
        bind:value={finding}
      />
      <button class="word" onclick={() => chosen !== null && workspace.setHidden(chosen, [])}
        >Show all</button
      >
      <button
        class="word"
        onclick={() =>
          chosen !== null &&
          workspace.setHidden(
            chosen,
            (first?.variables ?? []).map((one) => one.name),
          )}>Hide all</button
      >
    </div>
    <ul class="vars">
      {#each listed as variable (variable.name)}
        <li>
          <input
            type="checkbox"
            checked={!hidden.includes(variable.name)}
            aria-label="Show {variable.name} in the grid"
            onchange={(event) => hide(variable.name, !event.currentTarget.checked)}
          />
          <button class="vpick" onclick={() => workspace.chooseVariable(variable.name)}
            ><span class="mono">{variable.name}</span>
            <span class="about">{variable.type}</span></button
          >
        </li>
      {/each}
    </ul>
  {:else}
    <!-- One variable, in place of the list (open decision #203): looked at, never changed here. -->
    <div class="one" data-testid="inspector">
      <button class="word back" onclick={() => workspace.chooseVariable(null)}
        >‹ All variables</button
      >
      <h3 class="mono">{inspected.name}</h3>
      <p class="label" data-testid="variable-label">
        {#if inspected.label === ""}<span class="quiet-word">no label</span
          >{:else}{inspected.label}{/if}
      </p>
      <dl class="facts" data-testid="variable-facts">
        <dt>Type</dt>
        <dd class="mono">{inspected.type}{inspected.ordered ? " · ordered" : ""}</dd>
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
              : ` · ${absent.share} %`}{/if}
        </dd>
      </dl>
      <button class="word" onclick={() => hide(inspected.name, !hidden.includes(inspected.name))}
        >{hidden.includes(inspected.name) ? "Show in the grid" : "Hide from the grid"}</button
      >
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
          <h4>Descriptive statistics</h4>
          <table class="stats" data-testid="variable-statistics">
            <tbody>
              {#each statistics as [name, cell] (name)}
                <tr><th scope="row">{name}</th><td class="mono">{cell}</td></tr>
              {/each}
            </tbody>
          </table>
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
        {#if values !== null && !identifier}
          <h4>Values</h4>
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
                  ><th scope="row">{values.total.value}</th><td class="mono">{values.total.n}</td
                  ><td class="mono">{values.total.share}</td></tr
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
        <!-- What the engine said where it gave no table: its own sentence, never a blank. -->
        {#if unread !== "" || refused !== ""}
          <pre class="mono summary" data-testid="variable-said">{unread !== ""
              ? unread
              : refused}</pre>
        {/if}
      {/if}
      <p class="looking">For looking only: a variable is changed in the script, not here.</p>
    </div>
  {/if}
{/snippet}

{#snippet row()}
  <!-- The row of Data (open decision #245): the frame, chosen from a menu, with its size and
       the line that made it; what the place shows; the two fields; and Copy as Zeff. -->
  {#if chosen === null}
    <h2 class="mono" data-testid="frame-header">No frame</h2>
  {:else}
    <RowMenu label="Frames of the run" words="{chosen} ▾" actions={framesMenu} />
    <h2 class="facts" data-testid="frame-header" title={first?.header ?? chosen}>
      <span class="said-apart">{facts.name}</span>{facts.rest}
    </h2>
    {#if lineOf(chosen) !== null}
      <span class="about line" data-testid="frame-line">· line {lineOf(chosen)}</span>
    {/if}
  {/if}
  {#if first !== null && (view.where !== "" || view.search !== "" || first.kept !== first.total)}
    <span class="count" data-testid="kept-count"
      >{counted(first.kept)} of {counted(first.total)} rows</span
    >
  {/if}
  {#if hidden.length > 0}
    <span class="about"
      >{counted(hidden.length)} hidden ·
      <button class="word" onclick={() => chosen !== null && workspace.setHidden(chosen, [])}
        >show all</button
      ></span
    >
  {/if}
  <span class="shows" role="group" aria-label="What the place shows">
    <button
      aria-pressed={!variablesShown}
      title="The rows of the frame"
      onclick={() => workspace.setPane("data", "variables", false)}>Data</button
    >
    <button
      aria-pressed={variablesShown}
      title="Show or hide the variables of the frame"
      onclick={() => workspace.setPane("data", "variables", !variablesShown)}>Variables</button
    >
  </span>
  {#if chosen !== null}
    <label class="where">
      <span>Keep rows where</span>
      <input
        class="mono"
        type="text"
        spellcheck="false"
        placeholder="year >= 2010"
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
    <button class="word edged" onclick={keep}>Keep</button>
    <input
      class="find search"
      type="search"
      placeholder="Search the cells"
      aria-label="Search the cells"
      value={searching}
      oninput={(event) => search(event.currentTarget.value)}
    />
    {#if span !== null}
      <button class="word edged" onclick={() => void copyCells()}
        >Copy {counted(span.bottom - span.top + 1)} × {counted(span.right - span.left + 1)} cells</button
      >
    {/if}
    <button
      class="word edged"
      disabled={statement === null}
      title="The statement that gives what the view shows, put on the clipboard"
      onclick={copyView}>Copy as Zeff</button
    >
    {#if view.where !== "" || view.sort !== null || view.search !== ""}
      <button class="word" onclick={clearView}>Clear</button>
    {/if}
  {/if}
{/snippet}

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
        {#if copied}<p class="said" data-testid="data-copied">{copied}</p>{/if}
      {/if}
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
      {#if variablesShown}
        <!-- The variables of the frame, in place of the grid: each shown in the grid or hidden,
             and one looked at with its properties (open decision #209). -->
        <section class="variables" aria-label="Variables" data-pane="variables">
          {@render variables()}
        </section>
      {:else if first !== null}
        <div
          class="grid mono"
          role="grid"
          aria-label="The rows of {first.name}"
          aria-rowcount={total + 1}
          tabindex="0"
          onkeydown={keydown}
          bind:this={grid}
          bind:clientHeight={height}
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
              {#each shown as { variable, at }, index (variable.name)}
                <span
                  class="cell headcell"
                  class:frozen-2={index === 0}
                  class:right={variable.right}
                  class:chosen={variable.name === inspected?.name}
                  style:width="{widths[at]}px"
                  style:left={index === 0 ? `${numberWidth}px` : undefined}
                  role="columnheader"
                  aria-label={variable.name}
                >
                  <button
                    class="pick"
                    aria-pressed={variable.name === inspected?.name}
                    title="Select {variable.name}: its summary is said under the table"
                    onclick={() => workspace.selectVariable(variable.name)}
                    ><span class="vname" title={variable.name}>{variable.name}</span><span
                      class="vfacts"
                      >{variable.type}{#if variable.missing > 0}<span class="miss">
                          · {counted(variable.missing)} NA</span
                        >{/if}</span
                    >{#if variable.bars !== null}{@const bars = variable.bars}<svg
                        class="spark"
                        viewBox="0 0 {bars.counts.length} 12"
                        preserveAspectRatio="none"
                        role="img"
                        aria-label={described(bars)}
                        data-testid="spark"
                        ><title>{described(bars)}</title
                        >{#each bars.counts as count, bin (bin)}<rect
                            x={bin + 0.08}
                            width="0.84"
                            y={12 - (12 * count) / most(bars)}
                            height={(12 * count) / most(bars)}
                          />{/each}</svg
                      >{/if}</button
                  ><button
                    class="sort"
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
                  ><button
                    class="hide"
                    aria-label="Hide {variable.name}"
                    title="Hide from the grid"
                    onclick={() => hide(variable.name, true)}>×</button
                  >
                </span>
              {/each}
            </div>
            {#each visible as row (row)}
              {@const cells = rowAt(row)}
              <div
                class="row"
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
                  {#each shown as { variable, at }, index (variable.name)}
                    {@const cell = cells[at] ?? ""}
                    <span
                      class="cell"
                      class:frozen-2={index === 0}
                      class:right={variable.right}
                      class:na={cell === "NA"}
                      class:match={matches(cell)}
                      class:of-chosen={variable.name === inspected?.name}
                      class:selected={inRange(row, index)}
                      style:width="{widths[at]}px"
                      style:left={index === 0 ? `${numberWidth}px` : undefined}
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
        <!-- The line under the table (open decision #245): the column selected, with the
             engine's own figures of it, and the way to all its properties. -->
        <p class="selected-line" data-testid="column-summary" aria-live="polite">
          {#if inspected === null}
            <span class="quiet-words"
              >Press a column's head to select it and see its summary here.</span
            >
          {:else}
            <span>Selected <b class="mono">{inspected.name}</b></span>
            <span>{inspected.type}</span>
            {#if answers === null}
              <span class="quiet-words" data-testid="column-asking">asking the engine…</span>
            {:else}
              {#each brief as [name, cell] (name)}
                <span data-testid="column-figure">{name} <b class="mono">{cell}</b></span>
              {/each}
            {/if}
            {#if inspected.missing > 0}
              <span class="missing">{counted(inspected.missing)} NA</span>
            {:else}
              <span class="quiet-words">no NA</span>
            {/if}
            <span class="gap"></span>
            <button class="word" onclick={() => workspace.chooseVariable(inspected.name)}
              >All its properties</button
            >
          {/if}
        </p>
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
    font-size: 15px;
    font-weight: 600;
    margin: 4px 14px 0;
  }
  .one .word {
    align-self: flex-start;
    margin: 0 8px;
  }
  .about {
    color: var(--ink-3);
    display: block;
    font-size: 12.5px;
  }
  .main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  h2 {
    font-size: 13.5px;
    font-weight: 500;
    margin: 0;
  }
  /* The frame's size and what it is a panel of, beside the menu that names it. The name is
     in the heading for a screen reader, and is not drawn a second time. */
  h2.facts {
    color: var(--ink-3);
    flex: 0 1000 auto;
    font-size: 12.5px;
    font-weight: 400;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .said-apart {
    clip-path: inset(50%);
    height: 1px;
    overflow: hidden;
    position: absolute;
    white-space: nowrap;
    width: 1px;
  }
  .about.line {
    display: inline;
    flex: none;
    margin-left: -8px;
    white-space: nowrap;
  }
  /* What the place shows: Data, the rows of the frame, or Variables. Two words in one box,
     the one shown on the window's ground. */
  .shows {
    background: var(--soft);
    border: 1px solid var(--line);
    border-radius: 8px;
    display: inline-flex;
    flex: none;
    padding: 1px;
  }
  .shows button {
    background: transparent;
    border: 0;
    border-radius: 6px;
    color: var(--ink-2);
    font: inherit;
    font-weight: 600;
    height: 25px;
    padding: 0 10px;
  }
  .shows button[aria-pressed="true"] {
    background: var(--window);
    box-shadow: 0 1px 2px rgb(0 0 0 / 12%);
    color: var(--ink);
  }
  .shows button:focus-visible {
    outline: 2px solid var(--accent);
  }
  .word.edged {
    border: 1px solid var(--line-strong);
    border-radius: 7px;
    color: var(--ink);
    flex: none;
    font-size: 13px;
    font-weight: 600;
    height: 27px;
    padding: 0 10px;
    white-space: nowrap;
  }
  .word.edged:hover:not(:disabled) {
    background: var(--window);
    border-color: var(--accent);
  }
  /* The variables of the frame, in place of the grid: a column of their own at the left. */
  .variables {
    flex: 1;
    max-width: 520px;
    min-height: 0;
    overflow: auto;
    padding-top: 6px;
  }
  @media (pointer: coarse) {
    .shows button,
    .word.edged {
      height: 32px;
    }
  }
  .word {
    background: none;
    border: 0;
    border-radius: 6px;
    color: var(--ink-2);
    cursor: pointer;
    font: inherit;
    font-size: 13px;
    padding: 2px 6px;
  }
  .word:hover {
    background: var(--soft);
  }
  .grid {
    flex: 1;
    font-size: 12.5px;
    min-height: 0;
    overflow: auto;
    position: relative;
  }
  .grid:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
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
  .row.head {
    background: var(--window);
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-weight: 500;
    position: sticky;
    z-index: 3;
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
  .frozen-2 {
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
  .pick {
    background: none;
    border: 0;
    color: inherit;
    cursor: pointer;
    flex: 1;
    font: inherit;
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
    font-size: 12.5px;
    font-weight: 400;
  }
  .miss {
    color: var(--warning);
  }
  .hide {
    background: none;
    border: 0;
    border-radius: 4px;
    color: var(--ink-3);
    cursor: pointer;
    flex: none;
    opacity: 0;
    padding: 0 4px;
  }
  .headcell:hover .hide,
  .hide:focus-visible {
    opacity: 1;
  }
  .vars-head {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    font-size: 13px;
    justify-content: space-between;
    padding: 8px 14px 4px;
  }
  .vars-tools {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 0 10px 4px 14px;
  }
  .find {
    background: var(--soft);
    border: 0;
    border-radius: 6px;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    padding: 3px 8px;
    width: 100%;
  }
  .vars {
    flex: 1;
    list-style: none;
    margin: 0;
    min-height: 0;
    overflow-y: auto;
    padding: 0 10px 12px 14px;
  }
  .vars li {
    align-items: center;
    display: flex;
    gap: 6px;
  }
  .vpick {
    background: none;
    border: 0;
    color: var(--ink);
    cursor: pointer;
    display: flex;
    flex: 1;
    font: inherit;
    font-size: 13px;
    gap: 8px;
    justify-content: space-between;
    padding: 2px 0;
    text-align: left;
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
    font-size: 13px;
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
  .one h4 {
    color: var(--ink-3);
    font-size: 12.5px;
    font-weight: 500;
    letter-spacing: 0.05em;
    margin: 14px 14px 6px;
    text-transform: uppercase;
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
    font-size: 13px;
    line-height: 1.45;
    margin: 8px 0;
  }
  /* The first values of a text, each in full and wrapped; an empty one said to be so. */
  .texts {
    color: var(--ink);
    font-size: 13px;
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
    font-size: 12.5px;
    justify-content: space-between;
    margin: 2px 14px 0;
  }
  .stats {
    border-collapse: collapse;
    font-size: 13px;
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
    font-size: 12.5px;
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
  .looking {
    background: var(--soft);
    border-radius: 6px;
    color: var(--ink-3);
    font-size: 12.5px;
    margin: 14px;
    padding: 8px 10px;
  }
  .summary {
    font-size: 12.5px;
    margin: 8px 0 0;
    overflow: auto;
    padding: 6px 14px 8px;
    white-space: pre;
  }
  .quiet {
    color: var(--ink-3);
    padding: 10px 14px;
  }
  .count {
    color: var(--ink-2);
    font-size: 13px;
  }
  /* The two fields of the row: each a box with its words inside it, the first with its label
     before what is typed. They share what room the row has, and never give up the room a
     condition or a value needs: the frame's facts give way before them. */
  .where {
    align-items: center;
    border: 1px solid var(--line);
    border-radius: 7px;
    box-sizing: border-box;
    color: var(--ink-3);
    display: flex;
    flex: 1.3 1 200px;
    font-size: 13px;
    gap: 6px;
    height: 27px;
    min-width: 200px;
    padding: 0 4px 0 9px;
    white-space: nowrap;
  }
  .where:focus-within,
  .search:focus {
    border-color: var(--accent);
  }
  .where input {
    background: transparent;
    border: 0;
    color: var(--ink);
    flex: 1;
    font-size: 12.5px;
    min-width: 60px;
    outline: none;
    padding: 0;
  }
  .search {
    background: transparent;
    border: 1px solid var(--line);
    border-radius: 7px;
    box-sizing: border-box;
    flex: 1 1 130px;
    height: 27px;
    min-width: 120px;
    outline: none;
    padding: 0 9px;
    width: auto;
  }
  @media (pointer: coarse) {
    .where,
    .search {
      height: 32px;
    }
  }
  .word:disabled {
    color: var(--ink-3);
    cursor: default;
  }
  .word:disabled:hover {
    background: none;
  }
  .said {
    color: var(--ink-2);
    font-size: 12.5px;
    margin: 0;
    padding: 4px 14px;
    white-space: pre-wrap;
  }
  .said.problem {
    color: var(--error);
  }
  .spark {
    display: block;
    fill: var(--ink-3);
    height: 12px;
    margin-top: 2px;
    opacity: 0.7;
    width: 100%;
  }
  .headcell.chosen .spark {
    fill: var(--accent);
  }
  .sort {
    background: none;
    border: 0;
    border-radius: 4px;
    color: var(--ink-3);
    cursor: pointer;
    flex: none;
    font: inherit;
    padding: 0 3px;
  }
  .sort.on {
    color: var(--accent);
  }
  .sort:hover {
    background: var(--soft);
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
  .selected-line {
    align-items: center;
    background: var(--softer);
    border-top: 1px solid var(--line);
    box-sizing: border-box;
    color: var(--ink-3);
    display: flex;
    flex: none;
    font-size: 12.5px;
    gap: 14px;
    margin: 0;
    min-height: 26px;
    overflow: hidden;
    padding: 0 10px;
    white-space: nowrap;
  }
  .selected-line b {
    color: var(--ink);
    font-size: 12.5px;
    font-weight: 600;
  }
  .selected-line .missing {
    color: var(--warning);
  }
  .selected-line .gap {
    flex: 1;
  }
  .selected-line .word {
    color: var(--accent);
    flex: none;
    font-size: 12.5px;
    font-weight: 600;
  }
  .grid {
    user-select: none;
  }
  .problem {
    color: var(--error);
    padding: 6px 14px;
  }
</style>
