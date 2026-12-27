<script lang="ts">
  // The search field of the Help place (release 0.2.3, step 7; open decision #211, part 4).
  // From release 0.5 (step 12; open decision #387) it stands at the right end of the place's
  // row, and on the front of Help large, under the title. From step 14 (#387, point 2, after
  // the chosen drawing) what it finds opens as a panel under it from the second letter typed,
  // refreshed at each key: a row of the kinds, each a word with its count, which narrows the
  // list; the list at the left, every match with its name, what it is, its one line and why
  // it matched; at the right a preview of the match chosen (`FoundPreview.svelte`); and the
  // keys at the foot. Where nothing is found there is a sentence and the nearest names.
  //
  // The first match is chosen from the start. ↑ and ↓ move, Return opens the page of the one
  // chosen, ⌘Return (Ctrl on other keyboards) copies its example, Esc closes, and `/` puts
  // the cursor in the field from anywhere in the place that is not itself a field
  // (`HelpPlace.svelte`). A name typed that several functions have (#215) opens the short
  // page of them all, as it always did: until ↓ chooses one, the preview shows that page and
  // no match is marked, so that Return opens what the preview shows. A screen reader is told
  // a combobox and its list. Nothing is asked of any server.
  import { isMac } from "../app/mac";
  import type { Workspace } from "../app/workspace-state.svelte";
  import Named from "../theme/Named.svelte";
  import { USING } from "../using/pages";
  import { COMING_LINE, COMING_TITLE } from "./coming";
  import FoundPreview from "./FoundPreview.svelte";
  import { untitled } from "./history";
  import { FOUND_WORDS, previewOf, severalTyped, type Detail } from "./preview";
  import {
    asTyped,
    countsOf,
    entriesOf,
    ofGroup,
    search,
    LEAST,
    type Entry,
    type GroupKey,
    type Match,
    type OwnPage,
  } from "./search";

  // `big` is the field of the front: as wide as its column, in a larger type.
  let { workspace, big = false }: { workspace: Workspace; big?: boolean } = $props();

  // The app's own pages are searched with the engine's: by their titles and their one lines;
  // and so is the page of every function beside R and Stata (release 0.4, step 24).
  const own: OwnPage[] = [
    ...USING.map((page): OwnPage => ({
      title: page.title,
      words: page.line,
      to: { kind: "using", page: page.slug },
    })),
    { title: COMING_TITLE, words: COMING_LINE, to: { kind: "coming" } },
  ];
  const entries = $derived(
    entriesOf(
      workspace.helpIndex,
      workspace.helpCodes,
      own,
      workspace.helpMethods,
      workspace.helpLanguage,
    ),
  );
  const mac = isMac();
  let typed = $state("");
  let open = $state(false);
  /** The kind the list was narrowed to; it holds while something of that kind is found. */
  let narrowed = $state<GroupKey>("all");
  /**
   * The match an arrow, the pointer or a kind chose, by its key; none until one has. It is
   * known by its key and not by its place, since the list grows when the engine's help file
   * comes (its pages give more names of R and Stata), and what was chosen stays chosen.
   */
  let moved = $state<string | null>(null);
  /** What copying an example came to, until another match is chosen. */
  let said = $state("");
  let field = $state<HTMLInputElement | null>(null);
  let panel = $state<HTMLElement | null>(null);

  const found = $derived(search(entries, typed));
  const counts = $derived(countsOf(found.matches));
  const group = $derived<GroupKey>(
    counts.some((one) => one.key === narrowed && one.count > 0) ? narrowed : "all",
  );
  /** What the list offers: the matches, or the nearest names under the sentence. */
  const offered = $derived<(Entry & Partial<Match>)[]>(
    found.matches.length > 0 ? ofGroup(found.matches, group) : (found.nothing?.nearest ?? []),
  );
  /** The functions of the name typed, where it is several and none has been chosen. */
  const several = $derived(
    moved === null && (group === "all" || group === "functions")
      ? severalTyped(typed, workspace.helpIndex)
      : null,
  );
  /** The match chosen, by its place in the list. */
  const marked = $derived.by(() => {
    if (offered.length === 0 || several !== null) return null;
    return Math.max(
      0,
      offered.findIndex((one) => keyOf(one) === moved),
    );
  });
  const chosen = $derived(marked === null ? null : (offered[marked] ?? null));
  // Until the engine has given its index (a moment, the first time Help is shown) there is
  // nothing to search, and the list waits for it: it never says "nothing" of what it has not read.
  const ready = $derived(workspace.helpIndex !== null);
  const shown = $derived(open && ready && (found.matches.length > 0 || found.nothing !== null));
  const KINDS = {
    function: "function",
    package: "package",
    dataset: "dataset",
    code: "message",
    page: "page",
    method: "method",
    language: "language",
  } as const;

  const keyOf = (one: Entry) => `${one.kind} ${one.name} ${one.packages.join(" ")} ${one.of ?? ""}`;

  // The preview: what the index says of the match chosen stands at once, and what the
  // engine's page adds follows. Asked for again when the index is read again, which it is
  // when the engine's help file has come. An answer for a match no longer chosen is dropped.
  const chosenKey = $derived(shown && chosen !== null ? keyOf(chosen) : null);
  let detail = $state.raw<{ key: string; got: Detail | null } | null>(null);
  $effect(() => {
    const key = chosenKey;
    if (key === null || workspace.helpIndex === null) return;
    const to = offered.find((one) => keyOf(one) === key)?.to;
    if (to === undefined) return;
    let asked = true;
    workspace
      .helpPreview(to)
      .catch(() => null)
      .then((got) => {
        if (asked) detail = { key, got };
      });
    return () => (asked = false);
  });
  const preview = $derived(
    chosen === null
      ? null
      : previewOf(
          chosen,
          workspace.helpIndex,
          detail !== null && detail.key === chosenKey ? detail.got : null,
        ),
  );

  /**
   * The line of a match in three: before the word that matched, the word, and after. A
   * method found otherwise than by its one line gives its call in the line's place.
   */
  function cut(one: Entry & Partial<Match>): [string, string, string] {
    // The backticks that set code apart in a one line are the preview's to draw.
    const line = untitled(one.words);
    const word = one.rule === "words" ? (one.word ?? null) : null;
    const at = word === null ? -1 : line.indexOf(word);
    if (word === null || at < 0) return [line, "", ""];
    return [line.slice(0, at), word, line.slice(at + word.length)];
  }

  function close(): void {
    open = false;
    moved = null;
    said = "";
  }

  /** Choose a match by its place; what was said of the one before goes. */
  function choose(at: number | null): void {
    const one = at === null ? undefined : offered[at];
    const key = one === undefined ? null : keyOf(one);
    if (key !== moved) said = "";
    moved = key;
  }

  /** Narrow the list to a kind: its first match is chosen, and the cursor is in the field. */
  function narrow(key: GroupKey): void {
    narrowed = key;
    said = "";
    moved = null;
    field?.focus();
  }

  /** Open a page, and leave the field empty. */
  function go(one: Entry): void {
    typed = "";
    narrowed = "all";
    close();
    void workspace.showHelpStop(one.to);
  }

  /**
   * Return: the page of the match chosen. Where none was moved to, what was typed may be a
   * name the list does not hold: one that several functions have opens their short page; a
   * function of the project's own, its page; a code written whole, what the engine says of
   * it; and otherwise the first match (`showHelpTyped`).
   */
  function enter(): void {
    const name = typed.trim();
    const meant = moved !== null || group !== "all" || chosen?.rule === "exact";
    if (chosen !== null && meant) return go(chosen);
    const first = offered[0]?.to ?? null;
    const all = several?.name ?? null;
    typed = "";
    narrowed = "all";
    close();
    if (all !== null) void workspace.showHelpStop({ kind: "name", name: all });
    else if (/^[WZ]\d{4}$/i.test(name)) void workspace.showCode(name.toUpperCase());
    else if (name !== "") void workspace.showHelpTyped(name, first);
  }

  /**
   * ⌘Return: the statements of the chosen match's example, put on the clipboard. An example
   * already in the preview is copied at once, since a browser lets a page copy only as the key
   * is pressed; one the engine has not given yet is asked for, with its help file.
   */
  async function copy(): Promise<void> {
    if (several !== null) {
      said = FOUND_WORDS.several(several.name);
      return;
    }
    const one = chosen;
    if (one === null) return;
    const key = keyOf(one);
    const name = one.of === undefined ? one.name : `${one.name} ${one.of}`;
    let example = preview?.example ?? null;
    if (example === null && (detail?.key !== key || preview?.short === true)) {
      await workspace.helpWhole();
      const got = await workspace.helpPreview(one.to).catch(() => null);
      example = previewOf(one, workspace.helpIndex, got).example;
    }
    let words: string = FOUND_WORDS.noExample(name);
    if (example !== null) {
      words = await navigator.clipboard.writeText(example.join("\n")).then(
        () => FOUND_WORDS.copied(name),
        () => FOUND_WORDS.notCopied,
      );
    }
    if (chosen !== null && keyOf(chosen) === key) said = words;
  }

  function keys(event: KeyboardEvent): void {
    const inField = event.target === field;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!shown || offered.length === 0) {
        open = true;
        return;
      }
      event.preventDefault();
      const last = offered.length - 1;
      if (event.key === "ArrowDown") choose(marked === null ? 0 : Math.min(last, marked + 1));
      // Up from the first of a name's functions is the name as typed again.
      else if (marked !== null) choose(marked === 0 ? null : marked - 1);
      bringIntoView();
    } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      if (!shown) return;
      event.preventDefault();
      event.stopPropagation();
      void copy();
    } else if (event.key === "Enter" && inField) {
      event.preventDefault();
      enter();
    } else if (event.key === "Escape" && shown) {
      // The list closes; what was typed stays, and the key goes no further.
      event.preventDefault();
      event.stopPropagation();
      if (!inField) field?.focus();
      close();
    }
  }

  /** The match the arrows chose is brought into the list's view, and nothing else is moved. */
  function bringIntoView(): void {
    requestAnimationFrame(() => {
      const list = panel?.querySelector<HTMLElement>(".list");
      if (list === null || list === undefined) return;
      const row = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (row === null) {
        list.scrollTop = 0;
        return;
      }
      const [seen, at] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
      // The first is shown with the line over it.
      if (marked === 0) list.scrollTop = 0;
      else if (at.top < seen.top) list.scrollTop -= seen.top - at.top + 4;
      else if (at.bottom > seen.bottom) list.scrollTop += at.bottom - seen.bottom + 4;
    });
  }

  // The pointer chooses the match it is moved to. A list that scrolls under a pointer at rest
  // is no move of the pointer: its place on the screen is the same.
  let pointer = "";
  function point(event: PointerEvent, at: number): void {
    const now = `${event.screenX} ${event.screenY}`;
    if (now === pointer) return;
    pointer = now;
    choose(at);
  }

  // The panel is as high as the drawing has it, and never reaches past the end of the place.
  const HIGH = 510;
  const LOW = 220;
  let high = $state(HIGH);
  function measure(): void {
    if (field === null) return;
    const place = field.closest('[data-testid="help"]')?.getBoundingClientRect().bottom;
    const room = (place ?? window.innerHeight) - field.getBoundingClientRect().bottom - 16;
    high = Math.max(LOW, Math.min(HIGH, room));
  }
  $effect(() => {
    if (shown) measure();
  });

  // **Help: search**, of ⌘K, puts the cursor in the field from any place: once the field is
  // on the screen and the list of commands has closed.
  $effect(() => {
    const input = field;
    if (!workspace.helpSearchAsked || input === null) return;
    workspace.helpSearchAsked = false;
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  });
</script>

<svelte:window onresize={measure} />

<!-- The keys are the field's, and hold while a kind has the keyboard. The panel closes when
     the keyboard leaves the two of them. -->
<div
  class="search"
  class:big
  role="presentation"
  onkeydown={keys}
  onfocusout={(event) => {
    const to = event.relatedTarget;
    if (!(to instanceof Node && event.currentTarget.contains(to))) close();
  }}
>
  <input
    bind:this={field}
    bind:value={typed}
    type="text"
    data-kind="field"
    data-fit={big ? "" : undefined}
    role="combobox"
    aria-label="Search Help: a function, a package, a dataset, a code, or an R or Stata name"
    aria-expanded={shown}
    aria-controls="help-found"
    aria-autocomplete="list"
    aria-activedescendant={shown && marked !== null ? `help-found-${marked}` : undefined}
    placeholder="Search: a name, a word, R or Stata"
    title="Search Help by a function's name, a word of what it does, an R or a Stata name, or a code. / puts the cursor here"
    autocomplete="off"
    spellcheck="false"
    oninput={() => {
      open = true;
      choose(null);
      said = "";
    }}
    onfocus={() => (open = true)}
    onclick={() => (open = true)}
  />
  {#if shown}
    <!-- A press on the panel is not to take the cursor from the field before it is answered. -->
    <div
      class="found"
      bind:this={panel}
      style:--high="{high}px"
      onmousedown={(event) => event.preventDefault()}
      role="presentation"
    >
      {#if found.nothing !== null}
        <p class="nothing" role="status">{found.nothing.sentence}</p>
      {:else}
        <div class="kinds" role="group" aria-label={FOUND_WORDS.kinds}>
          {#each counts as one (one.key)}
            <button
              data-kind="view"
              aria-pressed={one.key === group}
              disabled={one.count === 0}
              title={one.count === 0 ? FOUND_WORDS.none : undefined}
              onclick={() => narrow(one.key)}
              ><span><Named text={one.words} /></span>
              <span class="count">{one.count}</span></button
            >
          {/each}
        </div>
      {/if}
      {#if offered.length > 0 || found.nothing === null}
        <div class="body">
          <div class="list">
            {#if found.nothing === null}
              <p class="many" data-testid="found-many">
                {offered.length} for <b>{asTyped(typed)}</b>
              </p>
            {/if}
            <ul id="help-found" role="listbox" aria-label="What was found">
              {#each offered as one, at (keyOf(one))}
                {@const [before, word, after] = cut(one)}
                <!-- The keyboard chooses from the field above; the list answers the pointer. -->
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <li
                  id="help-found-{at}"
                  role="option"
                  data-kind="item"
                  aria-selected={at === marked}
                  onclick={() => go(one)}
                  onpointermove={(event) => point(event, at)}
                >
                  <span class="first">
                    <span
                      class="name"
                      class:mono={one.kind !== "page" &&
                        one.kind !== "method" &&
                        one.kind !== "language"}><Named text={one.name} /></span
                    >
                    <!-- A function of a name that has two says which it is (#215). -->
                    {#if one.of !== undefined}<span class="form">{one.of}</span>{/if}
                    <span class="kind">{KINDS[one.kind]}</span>
                  </span>
                  {#if one.kind === "method" && one.rule !== "words" && one.usage !== undefined}
                    <span class="words call mono">{one.usage}</span>
                  {:else}
                    <span class="words">{before}<b>{word}</b>{after}</span>
                  {/if}
                  {#if one.why}
                    <span class="why">matched {one.why}</span>
                  {/if}
                </li>
              {/each}
            </ul>
          </div>
          <FoundPreview shown={preview} {several} />
        </div>
      {:else}
        <!-- Nothing is offered: the list the field names is there, and empty. -->
        <ul id="help-found" role="listbox" aria-label="What was found" hidden></ul>
      {/if}
      <p class="foot">
        <span>{FOUND_WORDS.keys(mac)}</span>
        <span class="said" aria-live="polite" data-testid="found-said">{said}</span>
      </p>
    </div>
  {:else if open && [...typed.trim()].length < LEAST}
    <!-- The list is not open yet: its place is named, so that the field's own words hold. -->
    <ul id="help-found" role="listbox" aria-label="What was found" hidden></ul>
  {/if}
</div>

<style>
  /* The field, with the panel of what was found under it. */
  .search {
    flex: none;
    position: relative;
    width: min(300px, 34vw);
  }
  .search.big {
    width: 100%;
  }
  /* The field is drawn by the sheet of the controls (release 0.4.1, step 2; open decision
     #425). */
  input {
    box-sizing: border-box;
    min-width: 0;
    text-overflow: ellipsis;
    width: 100%;
  }
  /* On the front it is the first thing on the page: higher, in a larger type, with the
     corner every field has. */
  .big input {
    font-size: calc(16px * var(--ui-scale, 1));
    height: 46px;
    padding: 0 14px;
  }
  input::placeholder {
    color: var(--ink-3);
  }
  /* What was found: a panel under the field, over the page. On the front it is as wide as the
     field. In the row it hangs from the field's right end, as wide, and never wider than the
     window leaves beside the menu of the places. */
  .found {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    box-sizing: border-box;
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    margin-top: 4px;
    max-height: var(--high);
    overflow: hidden;
    position: absolute;
    right: 0;
    top: 100%;
    width: min(760px, calc(100vw - 110px));
    z-index: 30;
  }
  .big .found {
    left: 0;
    width: 100%;
  }
  .nothing {
    border-bottom: 1px solid var(--line);
    color: var(--ink-2);
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    padding: 10px 14px;
  }
  /* The kinds: words of the sheet, each with its count, the one shown underlined. */
  .kinds {
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 2px 4px;
    padding: 4px 6px 0;
  }
  .kinds .count {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    margin-left: 2px;
  }
  .kinds button[aria-pressed="true"] .count,
  .kinds button:hover .count {
    color: var(--ink-2);
  }
  /* The list and the preview, each scrolling by itself, a hairline between them. The height is
     one height, so that the panel does not jump as the keys narrow the list. */
  .body {
    display: flex;
    flex: 0 1 430px;
    min-height: 0;
  }
  .list {
    border-right: 1px solid var(--line);
    box-sizing: border-box;
    flex: none;
    overflow: auto;
    padding: 6px;
    width: 43%;
  }
  .many {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    overflow-wrap: anywhere;
    padding: 4px 8px 6px;
  }
  .many b {
    color: var(--ink);
    font-weight: 600;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* A match is a choice of the list, drawn by the sheet; it holds two or three short lines, so
     it is as high as they need. The one chosen has the ground a choice has. */
  li {
    cursor: pointer;
    display: block;
    padding: 6px 8px;
  }
  /* Only the one chosen is marked: a row merely under a pointer at rest is not. */
  li[aria-selected="false"]:hover {
    background: transparent;
  }
  .first {
    align-items: baseline;
    display: flex;
    gap: 6px;
  }
  .name {
    color: var(--ink);
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Which function of its name: said beside the name. */
  .form {
    color: var(--ink-2);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .kind {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: auto;
  }
  /* The one line, cut at the row's end: the preview has it whole. */
  .words {
    color: var(--ink-2);
    display: block;
    font-size: calc(13px * var(--ui-scale, 1));
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Without the colours of code, which are too faint on the ground of the one chosen: the
     preview has them. */
  .words.call {
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .words b {
    color: var(--ink);
    font-weight: 600;
  }
  .why {
    color: var(--accent);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  /* On that ground the faintest ink is one step stronger. */
  li[aria-selected="true"] .kind {
    color: var(--ink-2);
  }
  .foot {
    border-top: 1px solid var(--line);
    color: var(--ink-3);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 2px 16px;
    justify-content: space-between;
    margin: 0;
    padding: 6px 14px;
  }
  .said {
    color: var(--ink);
  }
  /* Too narrow for two columns: the list alone. */
  @container (max-width: 540px) {
    .list {
      border-right: 0;
      width: 100%;
    }
    .body :global(.preview) {
      display: none;
    }
  }
</style>
