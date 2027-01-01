<script lang="ts">
  // The menu of a row (release 0.2.2, step 3: a project's row of the start screen; step 4: a
  // file's or a folder's row of the project's files). A small button at the row's end, named for
  // its row and a stop of the Tab key; pressed, it lists what can be done with the row. The
  // arrow keys move through the list, Escape and a press elsewhere close it, and focus goes
  // back to the button. An item that does not apply to a row is not in its list.
  //
  // From release 0.4.1, step 6 (open decision #403, point 2) an item may open a list of its
  // own beside it, as **Files ▸** of **Projects ▾** does: under the pointer, by a press, or by
  // → from the keyboard; ← and Escape go back to the item. Such a list may be a tree: a
  // folder's item folds and unfolds what it holds, and the lists stay open.
  //
  // From step 7 (open decision #394, points 1 and 5) a menu may open where the pointer is,
  // with no button of its own (`bare`, `showAt`): the menu a right-click on a row opens. And
  // an item may have a menu of its own for a right-click on it (`context`), and keys of its
  // own (`pressed`): a file or a folder of **Files ▸** has those of its row.

  import { tick } from "svelte";
  import { pointing } from "../help/pointer";

  export interface RowAction {
    name: string;
    run: () => void;
    /**
     * The keys that do the same, where it has them (release 0.3.2, step 10: **Export
     * project**, ⇧⌘E): shown at the item's end and told to a screen reader, and no part of
     * the item's words.
     */
    keys?: string;
    /**
     * What is said of it at its end, quietly (release 0.5, step 9: when a script of **Open
     * script ▾** last ran); told to a screen reader after its name.
     */
    note?: string;
    /** Whether its name is a file's, set in the code's letters. */
    mono?: boolean;
    /**
     * The group it is listed under, where the list has groups (release 0.4, step 7: the
     * frames of **Frames ▾** under their script and the time of its run): a heading before
     * the first item of each group, and the items of a group a group to a screen reader.
     */
    group?: string;
    /** Whether its group is of a script edited since its run: the heading is hatched and says so. */
    stale?: boolean;
    /**
     * What tells it from the other items of its list, where two may have one name (two files
     * of one name in two folders); its name where none is given.
     */
    id?: string;
    /** The list that opens beside it (release 0.4.1, step 6: the files of **Files ▸**). */
    sub?: RowAction[];
    /** Whether a thin rule stands before it: the first item of a part of the list. */
    rule?: boolean;
    /** How deep it stands in a tree: an item in a folder at the top is 1. */
    depth?: number;
    /** For a folder of a tree: whether it is unfolded. Choosing it folds or unfolds it. */
    unfolded?: boolean;
    /** Whether choosing it leaves the lists open (a folder folded or unfolded). */
    stays?: boolean;
    /** Whether it is the one shown now (the file open): marked, and said to a screen reader. */
    on?: boolean;
    /** Why it cannot be chosen: it is then greyed, and says so as its tooltip. */
    why?: string;
    /**
     * The menu a right-click on it opens, where the pointer is (release 0.4.1, step 7: the
     * actions of a file or a folder of **Files ▸**). An item that has one is reached by the
     * keyboard and the pointer even where it cannot be chosen.
     */
    context?: RowAction[];
    /**
     * A key pressed while the keyboard is on it, which the list has no use of its own for:
     * `"close"` where the key was the item's and the lists close, `"stay"` where it was and
     * they stay, `null` where it was not.
     */
    pressed?: (event: KeyboardEvent) => "close" | "stay" | null;
  }

  let {
    label,
    actions,
    symbol = "⋯",
    words,
    outlined = false,
    disabled = false,
    why,
    wide = false,
    head = null,
    bare = false,
  }: {
    label: string;
    actions: RowAction[];
    /** What the button shows: three dots for "more", a plus for "add". */
    symbol?: string;
    /**
     * Words in place of a symbol (release 0.3.1, step 4: **Projects ▾** of the top bar): the
     * button is then a word of its bar, named by what it says, and `label` names its list.
     */
    words?: string;
    /**
     * Whether the worded button has an outline (release 0.3.2, step 9: **Export ▾** of
     * Script's row, which stands among controls that have one), and whether it is unavailable.
     */
    outlined?: boolean;
    disabled?: boolean;
    /**
     * Why the button is unavailable, said as its tooltip while it is greyed (release 0.4.1,
     * step 4; open decision #425, point 4: a greyed control says why).
     */
    why?: string;
    /**
     * Whether the list is wide enough for a line of several facts (release 0.4, step 6: the
     * scripts of **Every script ▾**, each with its count of plots and the time of its run).
     */
    wide?: boolean;
    /** What the whole list is of, in a quiet line at its head ("3 scripts in the project"). */
    head?: string | null;
    /** Whether it has no button: the list is opened where the pointer is, by `showAt`. */
    bare?: boolean;
  } = $props();

  /** The items in their groups, in order; one group with no heading where none is named. */
  const sets = $derived.by(() => {
    const all: { name: string | null; stale: boolean; actions: RowAction[] }[] = [];
    for (const action of actions) {
      const name = action.group ?? null;
      const last = all.at(-1);
      if (last !== undefined && last.name === name) last.actions.push(action);
      else all.push({ name, stale: action.stale === true, actions: [action] });
    }
    return all;
  });

  let open = $state(false);
  let button = $state<HTMLButtonElement | null>(null);
  let list = $state<HTMLElement | null>(null);
  /**
   * Where the list stands: under the button, or over it where the window has no room below,
   * and always inside the window. One of `top` and `bottom` is set, in pixels from that edge.
   */
  let place = $state<{ left: number; top: number | null; bottom: number | null; most: number }>({
    left: 0,
    top: 0,
    bottom: null,
    most: 0,
  });

  /** What tells an item from the others of its list. */
  const keyOf = (action: RowAction): string => action.id ?? action.name;

  /** The items of a list the keyboard can be on: a greyed one is passed over. */
  function itemsOf(of: HTMLElement | null): HTMLElement[] {
    return [...(of?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])];
  }
  const items = (): HTMLElement[] => itemsOf(list);

  /** The item whose own list is open beside it, by its key; `null` where none is. */
  let beside = $state<string | null>(null);
  let sublist = $state<HTMLElement | null>(null);
  /** Where that list stands: at the item's right, or at its left where the window ends. */
  let subplace = $state<{ left: number; top: number; most: number }>({ left: 0, top: 0, most: 0 });
  const opened = $derived(actions.find((action) => keyOf(action) === beside) ?? null);
  /** The pointer has left the item for another: its list goes after a moment, unless reached. */
  let leaving: ReturnType<typeof setTimeout> | undefined;

  /** Open the list of an item beside it; from the keyboard, with the focus on its first item. */
  function showBeside(action: RowAction, item: HTMLElement, keyboard: boolean): void {
    clearTimeout(leaving);
    const at = item.getBoundingClientRect();
    // Beside the first list, clear of its edge: at its right, or at its left where the window ends.
    const first = (list ?? item).getBoundingClientRect();
    const width = 288;
    const right = first.right + 2;
    const left =
      right + width <= window.innerWidth - 8 ? right : Math.max(8, first.left - width - 2);
    // Its first item level with the item it opens from, and never less than 160 pixels of it.
    const top = Math.max(8, Math.min(at.top - 5, window.innerHeight - 172));
    subplace = { left, top, most: window.innerHeight - top - 12 };
    beside = keyOf(action);
    if (keyboard) void tick().then(() => itemsOf(sublist)[0]?.focus());
  }

  /** Close the list beside an item; `back` gives the focus to that item again. */
  function hideBeside(back: boolean): void {
    clearTimeout(leaving);
    const was = beside;
    beside = null;
    if (back && was !== null) {
      items()
        .find((item) => item.dataset["key"] === was)
        ?.focus();
    }
  }

  /** What is pointed at is answered, and not what opened under a pointer at rest. */
  const pointed = pointing();
  /** The pointer is on an item of the first list: its own list opens, and another's goes. */
  function itemPointed(action: RowAction, item: HTMLElement): void {
    if (!(list?.contains(item) ?? false)) return;
    if (action.sub !== undefined) {
      if (beside !== keyOf(action)) showBeside(action, item, false);
      else clearTimeout(leaving);
    } else if (beside !== null) {
      clearTimeout(leaving);
      leaving = setTimeout(() => hideBeside(false), 320);
    }
  }

  /** A list's own edge and padding, above and below together, in pixels. */
  const EDGE = 10;

  /** The room a list of these items needs: each about 32 pixels, its rules, and its own edge. */
  const roomFor = (of: RowAction[]): number =>
    of.length * 32 + of.filter((action) => action.rule === true).length * 9 + 12;

  function show(): void {
    if (button === null) return;
    const at = button.getBoundingClientRect();
    const left = Math.max(8, Math.min(at.left, window.innerWidth - (wide ? 368 : 228)));
    const needs =
      roomFor(actions) +
      sets.filter((set) => set.name !== null).length * 28 +
      (head === null ? 0 : 32);
    const below = window.innerHeight - at.bottom - 12;
    const above = at.top - 12;
    // (The list's own edge and padding, ten pixels, are over and above the height it is let.)
    place =
      below >= needs || below >= above
        ? { left, top: at.bottom + 4, bottom: null, most: Math.max(below - EDGE, 64) }
        : {
            left,
            top: null,
            bottom: window.innerHeight - at.top + 4,
            most: Math.max(above - EDGE, 64),
          };
    open = true;
    // The first item is where the keyboard begins: once the list is drawn, which `tick` waits
    // for (a moment sooner, on a slow machine, there was no item yet to take the focus).
    void tick().then(() => items()[0]?.focus());
  }

  /** Where a list of these items stands when it opens at a point: under it, or over it where the window ends. */
  function placeAt(
    x: number,
    y: number,
    of: RowAction[],
  ): { left: number; top: number | null; bottom: number | null; most: number } {
    const left = Math.max(8, Math.min(x, window.innerWidth - 228));
    const below = window.innerHeight - y - 12;
    const above = y - 12;
    return below >= roomFor(of) || below >= above
      ? { left, top: y, bottom: null, most: Math.max(below - EDGE, 64) }
      : { left, top: null, bottom: window.innerHeight - y, most: Math.max(above - EDGE, 64) };
  }

  /** What has the keyboard again when a list opened at a point closes. */
  let from: HTMLElement | null = null;

  /**
   * Open the list where the pointer is (a right-click on a row): `back` has the keyboard
   * again when it closes. The items are those the menu has when it is drawn next, so they
   * may be set in the same moment.
   */
  export function showAt(x: number, y: number, back: HTMLElement | null = null): void {
    from = back;
    beside = null;
    point = null;
    void tick().then(() => {
      if (actions.length === 0) return;
      place = placeAt(x, y, actions);
      open = true;
      void tick().then(() => items()[0]?.focus());
    });
  }

  /** The menu of an item, opened by a right-click on it, where the pointer is; `null` where none is. */
  let point = $state<{
    key: string;
    name: string;
    actions: RowAction[];
    place: { left: number; top: number | null; bottom: number | null; most: number };
  } | null>(null);
  let pointlist = $state<HTMLElement | null>(null);

  function showPoint(action: RowAction, event: MouseEvent): void {
    if (action.context === undefined || action.context.length === 0) return;
    event.preventDefault();
    clearTimeout(leaving);
    // From the keyboard the event has no place of its own: the menu opens under the item.
    const item = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    const [x, y] = keyboard ? [item.left + 24, item.bottom] : [event.clientX, event.clientY];
    point = {
      key: keyOf(action),
      name: action.name,
      actions: action.context,
      place: placeAt(x, y, action.context),
    };
    void tick().then(() => itemsOf(pointlist)[0]?.focus());
  }

  /** Close the menu of an item; `back` gives the focus to that item again. */
  function hidePoint(back: boolean): void {
    const was = point?.key;
    point = null;
    if (back && was !== undefined) {
      [...itemsOf(sublist), ...items()].find((item) => item.dataset["key"] === was)?.focus();
    }
  }

  function close(back = true): void {
    if (!open) return;
    clearTimeout(leaving);
    beside = null;
    point = null;
    open = false;
    if (back) (button ?? from)?.focus();
    from = null;
  }

  function keys(event: KeyboardEvent): void {
    const pointed = pointlist !== null && pointlist.contains(event.target as Node);
    const inner = !pointed && sublist !== null && sublist.contains(event.target as Node);
    const all = pointed ? itemsOf(pointlist) : inner ? itemsOf(sublist) : items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = (index: number) => all[(index + all.length) % all.length]?.focus();
    const on = pointed
      ? undefined
      : (inner ? (opened?.sub ?? []) : actions).find(
          (action) => keyOf(action) === all[at]?.dataset["key"],
        );
    const here = inner ? undefined : on;
    // In the menu of an item, ← and Escape go back to the item; so do they in a list beside
    // an item; and → on an item with a list opens it.
    if (pointed && (event.key === "Escape" || event.key === "ArrowLeft")) hidePoint(true);
    else if (inner && (event.key === "Escape" || event.key === "ArrowLeft")) hideBeside(true);
    else if (event.key === "ArrowRight" && here?.sub !== undefined) {
      showBeside(here, all[at] as HTMLElement, true);
    } else if (event.key === "Escape") close();
    else if (event.key === "ArrowDown") to(at + 1);
    else if (event.key === "ArrowUp") to(at - 1);
    else if (event.key === "Home") to(0);
    else if (event.key === "End") to(all.length - 1);
    else if (event.key === "Tab") {
      close(false);
      return;
    } else {
      // A key of the item's own (a file's F2 or Delete): the lists close where it says so,
      // and the focus is left to what the key opened.
      const done = on?.pressed?.(event) ?? null;
      if (done === null) return;
      if (done === "close") close(false);
    }
    event.preventDefault();
    event.stopPropagation();
  }

  /**
   * Keys as a screen reader is told them: `⇧⌘E` and `Ctrl ⇧ E` are `Meta+Shift+E` and
   * `Control+Shift+E`; a key alone (`F2`, `Delete`, `↵`) is its own name.
   */
  function shortcut(keys: string): string {
    const key = keys
      .replace(/[⇧⌘\s]|Ctrl/g, "")
      .replace("↵", "Enter")
      .replace("⌫", "Backspace");
    const held = keys.includes("⌘") ? "Meta+" : keys.includes("Ctrl") ? "Control+" : "";
    return `${held}${keys.includes("⇧") ? "Shift+" : ""}${key}`;
  }

  function choose(action: RowAction, item: HTMLElement): void {
    // An item that cannot be chosen, and is reached for its own menu's sake, does nothing.
    if (action.why !== undefined) return;
    if (action.sub !== undefined) {
      // A press on an item with a list of its own opens that list, the focus on its first item.
      showBeside(action, item, true);
      return;
    }
    if (action.stays !== true) close();
    action.run();
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    const target = event.target as Node;
    if (!open) return;
    if (pointlist?.contains(target)) return;
    // A press outside the menu of an item closes it; one outside every list closes them all.
    if (point !== null) point = null;
    if (!list?.contains(target) && !sublist?.contains(target) && !button?.contains(target)) {
      close(false);
    }
  }}
  onresize={() => close(false)}
/>

{#if actions.length > 0}
  {#if !bare}<button
      class={words === undefined ? "more" : "worded"}
      class:outlined
      data-kind="tool"
      data-sign={words === undefined ? "" : undefined}
      {disabled}
      bind:this={button}
      aria-label={words === undefined ? label : undefined}
      title={disabled && why !== undefined ? why : label}
      aria-haspopup="menu"
      aria-expanded={open}
      onclick={(event) => {
        event.stopPropagation();
        if (open) close();
        else show();
      }}
    >
      {#if words === undefined}<span aria-hidden="true">{symbol}</span>{:else}{words}{/if}
    </button>{/if}
  {#if open}
    {#snippet item(action: RowAction)}
      {#if action.rule}<div class="rule" role="separator"></div>{/if}
      <button
        data-kind="item"
        role="menuitem"
        tabindex="-1"
        data-key={keyOf(action)}
        data-keys={action.keys ?? action.note}
        class:mono={action.mono}
        data-beside={action.sub === undefined ? undefined : ""}
        data-folder={action.unfolded === undefined
          ? undefined
          : action.unfolded
            ? "open"
            : "folded"}
        aria-label={action.note !== undefined
          ? `${action.name}, ${action.note}`
          : action.keys === undefined && action.sub === undefined && action.unfolded === undefined
            ? undefined
            : action.name}
        aria-keyshortcuts={action.keys === undefined ? undefined : shortcut(action.keys)}
        aria-haspopup={action.sub === undefined ? undefined : "menu"}
        aria-expanded={action.sub === undefined ? action.unfolded : beside === keyOf(action)}
        aria-current={action.on === true ? "true" : undefined}
        aria-disabled={action.why !== undefined && action.context !== undefined
          ? "true"
          : undefined}
        disabled={action.why !== undefined && action.context === undefined}
        title={action.why}
        oncontextmenu={(event) => showPoint(action, event)}
        style:padding-left={action.depth === undefined ? undefined : `${10 + action.depth * 16}px`}
        onclick={(event) => choose(action, event.currentTarget)}
        onpointerenter={(event) => {
          const item = event.currentTarget;
          pointed(event, () => itemPointed(action, item));
        }}
        onpointermove={(event) => {
          const item = event.currentTarget;
          pointed(event, () => itemPointed(action, item));
        }}>{action.name}</button
      >
    {/snippet}
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div
      class="list"
      class:wide
      data-menu
      role="menu"
      aria-label={label}
      bind:this={list}
      style:left="{place.left}px"
      style:top={place.top === null ? null : `${place.top}px`}
      style:bottom={place.bottom === null ? null : `${place.bottom}px`}
      style:max-height="{place.most}px"
      onkeydown={keys}
    >
      {#if head !== null}<div class="ghead head">{head}</div>{/if}
      {#each sets as set, at (at)}
        {#if set.name === null}
          {#each set.actions as action (keyOf(action))}{@render item(action)}{/each}
        {:else}
          <div
            role="group"
            aria-label={set.stale ? `${set.name}, edited since its run` : set.name}
            data-testid="menu-group"
          >
            <div class="ghead mono" class:stale={set.stale} aria-hidden="true">
              {set.name}{#if set.stale}<span class="tag">(edited)</span>{/if}
            </div>
            {#each set.actions as action (keyOf(action))}{@render item(action)}{/each}
          </div>
        {/if}
      {/each}
    </div>
    {#if opened?.sub !== undefined}
      <!-- The list of an item, beside it: reached by the pointer, by a press, or by →. -->
      <!-- svelte-ignore a11y_interactive_supports_focus -->
      <div
        class="list beside"
        data-menu
        role="menu"
        aria-label={opened.name}
        bind:this={sublist}
        style:left="{subplace.left}px"
        style:top="{subplace.top}px"
        style:max-height="{subplace.most}px"
        onkeydown={keys}
        onpointerenter={() => clearTimeout(leaving)}
      >
        {#each opened.sub as action (keyOf(action))}{@render item(action)}{/each}
      </div>
    {/if}
    {#if point !== null}
      <!-- The menu of an item, where the pointer is: a right-click on a file or a folder. -->
      <!-- svelte-ignore a11y_interactive_supports_focus -->
      <div
        class="list point"
        data-menu
        role="menu"
        aria-label="Actions for {point.key}"
        bind:this={pointlist}
        style:left="{point.place.left}px"
        style:top={point.place.top === null ? null : `${point.place.top}px`}
        style:bottom={point.place.bottom === null ? null : `${point.place.bottom}px`}
        style:max-height="{point.place.most}px"
        onkeydown={keys}
        onpointerenter={() => clearTimeout(leaving)}
      >
        {#each point.actions as action (keyOf(action))}{@render item(action)}{/each}
      </div>
    {/if}
  {/if}
{/if}

<style>
  /* The button, the list and its items are drawn by the sheet of the controls (release 0.4.1,
     step 2; open decision #425): a toolbar button (the three dots a sign alone), a menu, and
     its items. What is here places them. */
  .more {
    font-size: calc(15px * var(--ui-scale, 1));
  }
  .list {
    display: flex;
    flex-direction: column;
    min-width: 180px;
    overflow-y: auto;
    padding: 4px;
    position: fixed;
    width: max-content;
    max-width: 220px;
    z-index: 30;
  }
  .list.wide {
    max-width: 360px;
  }
  /* The list of an item, beside it: wide enough for a file's name in its folders. */
  .list.beside {
    max-width: 288px;
    min-width: 200px;
    z-index: 31;
  }
  /* The menu of an item, over the lists it was opened from. */
  .list.point {
    z-index: 32;
  }
  /* An item that cannot be chosen but has a menu of its own is greyed as one that is off. */
  .list button[aria-disabled="true"] {
    color: var(--ink-3);
    cursor: default;
  }
  /* A thin rule between the parts of a list. */
  .rule {
    border-top: 1px solid var(--line);
    flex: none;
    margin: 4px 0;
  }
  /* An item with a list of its own shows it by a mark at its end, which is no part of its
     name; the folder of a tree by a mark before its name, turned when it is unfolded. Both
     are drawn here, and the item is named to a screen reader by its word alone. */
  .list button[data-beside] {
    display: flex;
    gap: 18px;
    justify-content: space-between;
  }
  .list button[data-beside]::after {
    color: var(--ink-3);
    content: "▸";
  }
  .list button[data-folder]::before {
    color: var(--ink-3);
    content: "›";
    display: inline-block;
    flex: none;
    margin-right: 6px;
    text-align: center;
    transition: transform 0.12s;
    width: 11px;
  }
  .list button[data-folder="open"]::before {
    transform: rotate(90deg);
  }
  /* An unfolded folder of a tree has no ground for being unfolded: its mark says it. */
  .list button[aria-expanded="true"]:not([data-beside]):not(:hover):not(:focus) {
    background: transparent;
  }
  /* The file open now: by the line at its left, as a row of a list has it. */
  .list button[aria-current="true"] {
    box-shadow: inset 2px 0 0 var(--pc, var(--accent));
    font-weight: 600;
  }
  /* A long name goes on to a second row inside the list's width, as it did. */
  .list button {
    flex: none;
    padding-block: 5px;
    white-space: normal;
  }
  /* The heading of a group of items: a script and the time of its run. */
  .ghead {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 6px 12px 2px;
  }
  /* What the whole list is of, at its head. */
  .ghead.head {
    border-bottom: 1px solid var(--line);
    margin-bottom: 4px;
    padding-bottom: 6px;
  }
  .ghead.stale {
    background: repeating-linear-gradient(
      135deg,
      transparent 0 6px,
      color-mix(in srgb, var(--warning) 14%, transparent) 6px 8px
    );
  }
  /* Plain words after the name, in brackets (release 0.4.1, step 4: no tag). */
  .ghead .tag {
    color: var(--warning);
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-weight: 400;
    margin-left: 6px;
  }
  /* The item the keys are at. */
  .list button:focus {
    background: var(--hover);
  }
  /* The keys of an item, at its end: drawn from the item's own note of them, so that the
     item's words are its name alone. */
  .list button[data-keys] {
    align-items: baseline;
    display: flex;
    gap: 18px;
    justify-content: space-between;
  }
  .list button[data-keys]::after {
    color: var(--ink-3);
    content: attr(data-keys);
    font-weight: 400;
    font-family: "Atkinson Hyperlegible Next", sans-serif;
    font-size: calc(12.5px * var(--ui-scale, 1));
    white-space: nowrap;
  }
</style>
