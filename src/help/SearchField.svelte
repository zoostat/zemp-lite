<script lang="ts">
  // The search field of the Help place (release 0.2.3, step 7; open decision #211, part 4).
  // From release 0.5 (step 12; open decision #387) it stands at the right end of the place's
  // row, and on the front of Help large, under the title: the index at the left, at whose top
  // it stood from 0.3.1, is gone. From the second letter typed a panel stands under the
  // field with what `search.ts` finds, refreshed at each key: up to eight matches, each with
  // what it is, its name, its one line and why it matched; or, where nothing is found, a
  // sentence and the nearest names. ↑ and ↓ move through the list, ↵ opens the one marked,
  // Esc closes it, and `/` puts the cursor in the field from anywhere in the place that is
  // not itself a field (`HelpPlace.svelte`). With none marked ↵ opens the page of the name or
  // the code as typed. A screen reader is told a combobox and its list. Nothing is asked of
  // any server.
  import type { Workspace } from "../app/workspace-state.svelte";
  import Named from "../theme/Named.svelte";
  import { USING } from "../using/pages";
  import { COMING_LINE, COMING_TITLE } from "./coming";
  import { entriesOf, search, LEAST, type Entry, type Match, type OwnPage } from "./search";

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
  let typed = $state("");
  let open = $state(false);
  /** The match marked, by its place in the list; none until an arrow marks one. */
  let marked = $state<number | null>(null);
  let field = $state<HTMLInputElement | null>(null);

  const found = $derived(search(entries, typed));
  /** What the list offers: the matches, or the nearest names under the sentence. */
  const offered = $derived<(Entry & Partial<Match>)[]>(
    found.matches.length > 0 ? found.matches : (found.nothing?.nearest ?? []),
  );
  // Until the engine has given its index (a moment, the first time Help is shown) there is
  // nothing to search, and the list waits for it: it never says "nothing" of what it has not read.
  const ready = $derived(workspace.helpIndex !== null);
  const shown = $derived(open && ready && (found.matches.length > 0 || found.nothing !== null));
  const KINDS = {
    function: "function",
    package: "package",
    dataset: "dataset",
    code: "code",
    page: "page",
    method: "method",
    language: "language",
  } as const;

  /** The one line of a match in three: before the word that matched, the word, and after. */
  function cut(one: Entry & Partial<Match>): [string, string, string] {
    const word = one.rule === "words" ? (one.word ?? null) : null;
    const at = word === null ? -1 : one.words.indexOf(word);
    if (word === null || at < 0) return [one.words, "", ""];
    return [one.words.slice(0, at), word, one.words.slice(at + word.length)];
  }

  function close(): void {
    open = false;
    marked = null;
  }

  /**
   * Open a page of the list, or, with none marked, the page of what was typed where that is a
   * name, and otherwise the first match offered (`showHelpTyped`); the field is left empty.
   */
  function go(one: Entry | null): void {
    const name = typed.trim();
    const first = offered[0]?.to ?? null;
    typed = "";
    close();
    if (one !== null) {
      void workspace.showHelpStop(one.to);
    } else if (name !== "") {
      void (/^[WZ]\d{4}$/i.test(name)
        ? workspace.showCode(name.toUpperCase())
        : workspace.showHelpTyped(name, first));
    }
  }

  function keys(event: KeyboardEvent): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!shown || offered.length === 0) {
        open = true;
        return;
      }
      event.preventDefault();
      const last = offered.length - 1;
      if (event.key === "ArrowDown") marked = marked === null ? 0 : Math.min(last, marked + 1);
      else marked = marked === null || marked === 0 ? null : marked - 1;
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(marked === null ? null : (offered[marked] ?? null));
    } else if (event.key === "Escape" && shown) {
      // The list closes; what was typed stays, and the key goes no further.
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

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

<div class="search" class:big>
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
      marked = null;
    }}
    onfocus={() => (open = true)}
    onblur={close}
    onkeydown={keys}
  />
  {#if shown}
    <!-- A press on the list is not to take the cursor from the field before it is answered. -->
    <div class="found" onmousedown={(event) => event.preventDefault()} role="presentation">
      {#if found.nothing !== null}
        <p class="nothing" role="status">{found.nothing.sentence}</p>
      {/if}
      <ul id="help-found" role="listbox" aria-label="What was found">
        {#each offered as one, at (`${one.kind} ${one.name} ${one.packages.join(" ")} ${one.of ?? ""}`)}
          {@const [before, word, after] = cut(one)}
          <!-- The keyboard chooses from the field above; the list answers the pointer. -->
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <li
            id="help-found-{at}"
            role="option"
            data-kind="item"
            aria-selected={at === marked}
            onclick={() => go(one)}
            onpointermove={() => (marked = at)}
          >
            <span class="kind">{KINDS[one.kind]}</span>
            <span class="what">
              <span
                class="name"
                class:mono={one.kind !== "page" && one.kind !== "method" && one.kind !== "language"}
                >{one.name}</span
              >
              <!-- A function of a name that has two says which it is, before its package (#215). -->
              {#if one.of !== undefined}<span class="form">{one.of}</span>{/if}
              {#if one.packages.length > 0}
                <span class="of"><Named text={one.packages.join(", ")} /></span>
              {/if}
              <span class="words">{before}<b>{word}</b>{after}</span>
              {#if one.why}
                <span class="why">matched {one.why}</span>
              {/if}
            </span>
          </li>
        {/each}
      </ul>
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
  /* What was found: a panel under the field, over the page, each match a few short lines. In
     the row it hangs from the field's right end, and is wider than the field. */
  .found {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    box-sizing: border-box;
    margin-top: 4px;
    max-height: min(70vh, 520px);
    overflow: auto;
    padding: 4px 0 6px;
    position: absolute;
    right: 0;
    top: 100%;
    width: min(440px, 80vw);
    z-index: 30;
  }
  .big .found {
    left: 0;
    width: 100%;
  }
  .nothing {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    padding: 6px 8px 4px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* A match is a choice of the list, drawn by the sheet; it holds a few short lines, so its
     words break and it is as high as they need. The one marked, by the arrow keys or by the
     pointer, has the ground a choice has under the pointer. */
  li {
    cursor: pointer;
    display: block;
    padding: 5px 8px;
    white-space: normal;
  }
  li[aria-selected="true"] {
    background: var(--hover);
  }
  .kind {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-right: 6px;
  }
  .name {
    color: var(--ink);
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
  }
  .of {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: 6px;
  }
  /* Which function of its name: said beside the name, before the package. */
  .form {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: 6px;
  }
  .words {
    color: var(--ink-2);
    display: block;
    font-size: calc(13px * var(--ui-scale, 1));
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
  li[aria-selected="true"] .kind,
  li[aria-selected="true"] .of {
    color: var(--ink-2);
  }
</style>
