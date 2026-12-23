<script lang="ts">
  // The table's bar (release 0.4.1, step 17b; open decision #437, revamped, point 7): a row of
  // its own under Paper's bar while the cursor is in a table typed in the paper, in the place
  // of the equation's bar, gone when the cursor leaves the table. From the left: the table
  // with its number and the cursor's cell, said as the cursor goes from cell to cell;
  // **Merge ▾**, **Split**, **Row ▾**, **Column ▾**, **Lines ▾**; and after them **Across
  // pages** and **Landscape**, which stay pressed while they are on.
  //
  // Every change is tried on the page while it is pointed at, as a choice of Insert is (step
  // 16a), and made by the click as one edit that ⌘Z takes back. A change that cannot be made
  // where the cursor is stays in its place, greyed, and says why. What each change writes is
  // `paper/tables/changes.ts`'s.
  import TableMenu, { type Line } from "./TableMenu.svelte";
  import {
    LOOKS,
    WHY,
    lookOf,
    offers,
    whereWords,
    type Offer,
    type Pick,
    type Typed,
  } from "../paper/tables/changes";

  let {
    typed,
    number,
    across,
    turned,
    onmake,
    ontry,
    onacross,
    ontryacross,
    onturn,
    ontryturn,
    onuntry,
  }: {
    /** The typed table the cursor is in. */
    typed: Typed;
    /** The number Typst gives the table; `null` where it has not numbered it yet. */
    number: number | null;
    /** Whether the table is let run across pages, and whether it is turned on a page of its own. */
    across: boolean;
    turned: boolean;
    /** A change of the table is chosen: it is made. */
    onmake: (pick: Pick) => void;
    /** A change is pointed at: the pages are drawn as they would be with it made. */
    ontry: (pick: Pick) => void;
    /** **Across pages** is pressed, and pointed at. */
    onacross: () => void;
    ontryacross: () => void;
    /** **Landscape** is pressed, and pointed at. */
    onturn: () => void;
    ontryturn: () => void;
    /** None is pointed at any more; `left`, where the pointer has left what was tried. */
    onuntry: (left: boolean) => void;
  } = $props();

  const all = $derived(offers(typed.table, typed.cell, typed.other));
  const look = $derived(lookOf(typed.table));

  /** A line of a menu: a change by its name, greyed with its reason where it cannot be made. */
  const line = (name: string, offer: Offer, pick: Pick): Extract<Line, { kind: "item" }> => ({
    kind: "item",
    name,
    run: () => onmake(pick),
    tryIt: () => ontry(pick),
    unable: offer.why,
  });
  const rule: Line = { kind: "rule" };

  const merge = $derived([
    line("Merge the cells selected", all.selected, (now) => now.selected),
    line("Merge with the cell to the right", all.right, (now) => now.right),
    line("Merge with the cell below", all.below, (now) => now.below),
  ]);
  const row = $derived([
    line("Add a row above", all.rowAbove, (now) => now.rowAbove),
    line("Add a row below", all.rowBelow, (now) => now.rowBelow),
    rule,
    line("Delete this row", all.rowDelete, (now) => now.rowDelete),
  ]);
  const column = $derived([
    line("Add a column to the left", all.columnLeft, (now) => now.columnLeft),
    line("Add a column to the right", all.columnRight, (now) => now.columnRight),
    rule,
    line("Delete this column", all.columnDelete, (now) => now.columnDelete),
  ]);
  const lines = $derived([
    ...LOOKS.map((one): Line => ({
      ...line(one.name, all.look(one.look), (now) => now.look(one.look)),
      look: one.look,
      on: look === one.look,
    })),
    rule,
    line(
      all.underDrawn ? "Hide the line under this row" : "Draw a line under this row",
      all.under,
      (now) => now.under,
    ),
  ]);
</script>

<div
  class="bar"
  role="toolbar"
  aria-label="Table: its cells, its lines and its place on the page"
  data-testid="table-bar"
>
  <span class="name" role="note" aria-live="polite" data-testid="table-name"
    >{whereWords(typed, number)}</span
  >
  <span class="divider" aria-hidden="true"></span>
  <TableMenu label="Merge" title="Make one cell of several" lines={merge} {onuntry} />
  <button
    data-kind="tool"
    disabled={all.split.why !== null}
    title={all.split.why ?? "Make a merged cell the cells it was again, the new ones empty"}
    onpointerenter={() => {
      if (all.split.why === null) ontry((now) => now.split);
    }}
    onpointerleave={() => onuntry(true)}
    onclick={() => onmake((now) => now.split)}>Split</button
  >
  <span class="divider" aria-hidden="true"></span>
  <TableMenu label="Row" title="Add a row, or delete this one" lines={row} {onuntry} />
  <TableMenu label="Column" title="Add a column, or delete this one" lines={column} {onuntry} />
  <span class="divider" aria-hidden="true"></span>
  <TableMenu label="Lines" title="The lines the table is drawn with" {lines} {onuntry} />
  <!-- What is switched on and off: on a line of their own where the pane is too narrow for
       one row, as in the equation's bar. -->
  <span class="rest">
    <button
      data-kind="view"
      aria-pressed={across}
      disabled={typed.label === null}
      title={typed.label === null
        ? WHY.label
        : across
          ? "The table runs across pages. Press to keep it whole on one page"
          : typed.table.heads > 0
            ? "Let the table go on at the top of the next page, under its headings again"
            : "Let the table go on at the top of the next page"}
      onpointerenter={() => {
        if (typed.label !== null) ontryacross();
      }}
      onpointerleave={() => onuntry(true)}
      onclick={onacross}>Across pages</button
    >
    <button
      data-kind="view"
      aria-pressed={turned}
      title={turned
        ? "The table stands on a turned page of its own. Press to put it back among the text"
        : "Set the table on a page of its own, turned on its side"}
      onpointerenter={ontryturn}
      onpointerleave={() => onuntry(true)}
      onclick={onturn}>Landscape</button
    >
  </span>
</div>

<style>
  /* A row as the equation's bar is one, which goes on to a second line where the pane is
     narrow. Its controls are drawn by the sheet of the controls (open decision #425): what
     is here places them. */
  .bar {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 4px 2px;
    padding: 4px 8px 3px 10px;
  }
  .name {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    margin-right: 2px;
    white-space: nowrap;
  }
  .divider {
    align-self: stretch;
    background: var(--line);
    flex: none;
    margin: 4px 4px;
    width: 1px;
  }
  .rest {
    align-items: center;
    display: flex;
    flex: 1;
    gap: 2px;
    padding-left: 9px;
  }
</style>
