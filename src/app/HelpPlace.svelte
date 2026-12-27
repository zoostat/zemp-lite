<script lang="ts">
  // The Help place (open decisions #74 and #203; the owner's answers of 22 November 2026: Help
  // is a place, and its page is set in type, not shown as the terminal prints it). From
  // release 0.5 (step 12; open decision #387, points 1, 4 and 5, after the drawing the owner
  // chose on 13 December 2026) a page is one column of about 700 pixels in the middle of the
  // place, with **On this page** and **See also** at its right, and the place has no pane:
  // the index that stood at its left (**Topics**, from 0.2.3) is gone. What it gave is on the
  // front of Help, in the trail and in the search.
  //
  // The place's row holds **Home**, **Back** and **Forward**, the trail, and at its right end
  // the search field (`help/SearchField.svelte`); on the front the field stands large under
  // the title instead. The pages opened are a history (`help/history.ts`): Back and Forward
  // go through them, and Home returns to the front and is lit while one is there. ⌘[ and ⌘]
  // (Ctrl on other keyboards) and the mouse's two side buttons do as Back and Forward while
  // this place is shown, so that reading Help never leaves the app. The trail says where the
  // page stands, each step before the last a link (`help/trail.ts`): _Functions › stats ›
  // t_test_. A package's page, the codes by family, the methods and those of one topic are
  // lists set from the engine's index (`help/pages.ts`, `help/ListPage.svelte`), so that
  // every step of a trail has a page to open.
  //
  // The page is the engine's, a function's or a code's, set from its parts as the engine
  // gives them (`help/parts.ts`; #388; step 11). A page opened from a line of a script, by F1
  // on a name or by **Explain** on what was said of a line, keeps that line over its title,
  // with **Back to the script**; a code's page then gives the reader's line and what was said
  // of it first, under **In your script** (#387, point 4).
  import ComingPage from "../help/ComingPage.svelte";
  import HelpPage from "../help/HelpPage.svelte";
  import Named from "../theme/Named.svelte";
  import { onMount, tick } from "svelte";
  import { formsOf, shownOf } from "../help/forms";
  import { HOME, after, before, called, here } from "../help/history";
  import { HOME_WORDS } from "../help/home";
  import HomePage from "../help/HomePage.svelte";
  import ListPage from "../help/ListPage.svelte";
  import SearchField from "../help/SearchField.svelte";
  import { chooserPage, codesPage, packagePage, packagesPage, usingList } from "../help/pages";
  import { fromParts, languageList, methodsList, topicList } from "../help/methods";
  import { saidDoc, setOf } from "../help/parts";
  import type { HelpDoc, Use } from "../help/read";
  import { outlineOf, seeAlsoOf } from "../help/read";
  import { trailOf } from "../help/trail";
  import { headingsOf, readUsing } from "../using/read";
  import UsingPage from "../using/UsingPage.svelte";
  import Place from "./Place.svelte";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    inProject = true,
  }: {
    workspace: Workspace;
    /** Whether a project is open: with none, the front has no list of a script's functions. */
    inProject?: boolean;
  } = $props();

  // The Help place on the screen stands on a page: on Home, until one is opened.
  onMount(() => workspace.readyHelp());

  // The page shown: a list (a package's functions, the codes by family, the app's own pages),
  // a page of the app's own, Home, or the engine's print.
  const shown = $derived(workspace.help.stop);
  // Where the page shown was opened from in a script, while that holds (#387, point 4).
  const came = $derived(workspace.cameNow);
  // The file it was opened from, by its name: "your script" where the project has one script.
  const cameIn = $derived.by(() => {
    if (came === null) return "";
    const scripts = workspace.scripts.length;
    return scripts > 1 ? (came.path.split("/").at(-1) ?? came.path) : "your script";
  });
  // What was said of the reader's line, as the engine prints it: the code's page gives it
  // first. Only on the page of that code.
  const yours = $derived.by(() => {
    const said = came?.said;
    if (came === null || said === undefined || shown?.kind !== "code") return null;
    if (said.code !== shown.code) return null;
    return {
      code: came.text,
      said: [
        `${said.kind}[${said.code}]: ${said.message}`,
        ...said.help.map((line) => `  = help: ${line}`),
      ].join("\n"),
    };
  });
  const listed = $derived(
    shown?.kind === "package"
      ? packagePage(workspace.helpIndex, shown.name)
      : shown?.kind === "packages"
        ? packagesPage(workspace.helpIndex)
        : shown?.kind === "codes"
          ? codesPage(workspace.helpCodes)
          : shown?.kind === "using" && shown.page === null
            ? usingList()
            : shown?.kind === "method" && shown.name === null
              ? methodsList(workspace.helpMethods)
              : shown?.kind === "topic"
                ? topicList(workspace.helpMethods, shown.name)
                : shown?.kind === "language" && shown.name === null
                  ? languageList(workspace.helpLanguage)
                  : null,
  );
  // A method's page or a page of the language (release 0.4, step 4), set from the parts the
  // engine gives; none where the engine had no such page, whose sentence is then the page.
  const parted = $derived(
    (shown?.kind === "method" || shown?.kind === "language") &&
      shown.name !== null &&
      workspace.help.parts !== undefined
      ? fromParts(workspace.help.parts)
      : null,
  );
  // A page of Using Zemp Lite, read from its text; a slip in a page is said, not hidden.
  const own = $derived.by(() => {
    if (shown?.kind !== "using" || shown.page === null || workspace.help.page === "") return null;
    try {
      return { doc: readUsing(workspace.help.page), slip: "" };
    } catch (error) {
      return { doc: null, slip: error instanceof Error ? error.message : String(error) };
    }
  });
  // The page "Coming from R or Stata" (release 0.4, step 24), as its file was fetched.
  const coming = $derived(shown?.kind === "coming" ? (workspace.help.coming ?? null) : null);
  // The front: the page Help starts on. It is drawn at once, with its search field, and its
  // lists come with the engine's index, so that the field is one field from the first
  // drawing: letters typed while the index is on its way stay in it.
  const front = $derived(shown === null || shown.kind === "home");
  const home = $derived(front ? workspace.helpIndex : null);
  // The engine's record of a name or of a code, set from its parts (open decision #388;
  // release 0.5, step 11): nothing reads the page's text. A name with two functions (#215)
  // has a page for each, told apart by what it is called on; the bare name is the chooser of
  // the two, a list as a package's page is, set from the index. A name typed that is a
  // package's, the methods' or the language's shows Help's own list of it.
  const found = $derived(
    shown?.kind === "name" || shown?.kind === "code" ? (workspace.help.found ?? null) : null,
  );
  const set = $derived(found === null || found.record === null ? null : setOf(found.record));
  const named = $derived(
    shown?.kind === "name" && found !== null
      ? shownOf(found.record, workspace.helpIndex, shown.name, shown.form)
      : null,
  );
  const chooser = $derived(
    named?.kind === "chooser" && shown?.kind === "name"
      ? chooserPage(workspace.helpIndex, shown.name)
      : set?.kind === "chooser"
        ? chooserPage(workspace.helpIndex, set.name)
        : null,
  );
  const ofRecord = $derived(
    set?.kind === "package"
      ? packagePage(workspace.helpIndex, set.name)
      : set?.kind === "methods"
        ? methodsList(workspace.helpMethods)
        : set?.kind === "language"
          ? languageList(workspace.helpLanguage)
          : null,
  );
  const list = $derived(listed ?? chooser ?? ofRecord);
  // The page of the record; or, where the engine has no page of the name, its sentence.
  const recorded = $derived(
    found === null
      ? null
      : set?.kind === "doc"
        ? set
        : found.record === null && found.message !== ""
          ? { doc: saidDoc(found.message), titled: false, illustrated: false }
          : null,
  );
  const NONE: HelpDoc = { entries: [], notes: [] };
  const doc = $derived(parted ?? recorded?.doc ?? NONE);
  const of = $derived(named?.kind === "one" ? named.of.words : undefined);
  // The sections of the page open, listed as a part of the page (open decision #220, item 7,
  // which replaces the pane of #211, item 13): those of the engine's page, or of one of the
  // app's own. The front and a page that is a list have none. A code's page opened from a
  // line of a script begins with **In your script**.
  const YOURS = -1;
  const sections = $derived(
    own !== null
      ? own.doc === null
        ? []
        : headingsOf(own.doc).map((part) => ({ ...part, entry: false }))
      : coming !== null
        ? (coming.page?.packages ?? []).map((pkg, line) => ({
            line,
            title: pkg.name,
            entry: false,
          }))
        : front || list !== null
          ? []
          : [
              ...(yours === null ? [] : [{ line: YOURS, title: "In your script", entry: false }]),
              ...outlineOf(doc),
            ],
  );
  // The names the page gives under See also, for the list beside it (release 0.3.1, step
  // 11b; open decision #245): of the engine's page of a function or a code, as it is shown.
  const also = $derived(
    own === null && !front && list === null && recorded !== null ? seeAlsoOf(doc) : [],
  );
  const trail = $derived(
    trailOf(shown ?? HOME, workspace.helpIndex, workspace.helpCodes, workspace.helpMethods),
  );
  // The script open in the project, for the front's list of the functions it calls; none
  // where no project is open.
  const script = $derived(inProject ? (workspace.buffers[workspace.scriptPath]?.text ?? "") : null);

  // The section in view: the last whose heading has reached the top of the page's own pane.
  // A section near the page's end cannot reach the top: one gone to from the pane at the
  // right stays the section marked while the page stands at its end.
  let pane = $state<HTMLElement | null>(null);
  let inView = $state<number | null>(null);
  // The list stands at the right of the page's text where the place is wide enough to hold
  // both, and once under the page's title where it is not.
  const BESIDE = 860;
  let width = $state(0);
  const beside = $derived(width >= BESIDE);
  $effect(() => {
    if (pane === null) return;
    const seen = new ResizeObserver(() => {
      width = pane?.clientWidth ?? 0;
    });
    seen.observe(pane);
    width = pane.clientWidth;
    return () => seen.disconnect();
  });
  let asked: number | null = null;
  function watch(): void {
    if (pane === null) return;
    const top = pane.getBoundingClientRect().top;
    let found: number | null = null;
    for (const part of pane.querySelectorAll<HTMLElement>("[data-line]")) {
      if (part.getBoundingClientRect().top - top <= 8) found = Number(part.dataset["line"]);
    }
    const atEnd = pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1;
    if (atEnd && asked !== null && (found === null || asked > found)) found = asked;
    else asked = null;
    inView = found;
  }
  // A new page is read from its top; the codes opened at a family, from that family's heading.
  $effect(() => {
    const now = workspace.help.stop;
    if (pane !== null) pane.scrollTop = 0;
    inView = null;
    asked = null;
    const family = now?.kind === "codes" ? now.family : null;
    if (family === null) return;
    void tick().then(() => {
      const line = list?.groups.findIndex((group) => group.key === family) ?? -1;
      if (line >= 0) goTo(line);
    });
  });
  function goTo(line: number): void {
    const part = pane?.querySelector<HTMLElement>(`[data-line="${line}"]`);
    if (pane === null || part === null || part === undefined) return;
    pane.scrollTop += part.getBoundingClientRect().top - pane.getBoundingClientRect().top;
    inView = line;
    asked = line;
  }

  /**
   * A function a method uses, or a page of the language names, opened: where its name has
   * two functions, the one it is called on; otherwise the page of its name.
   */
  function openUse(use: Use): void {
    const forms = formsOf(workspace.helpIndex, use.name);
    const one = forms.length > 1 ? forms.find((each) => each.words === use.on) : undefined;
    void (one === undefined
      ? workspace.showHelp(use.name)
      : workspace.showHelpStop({ kind: "name", name: use.name, form: one.form }));
  }

  // Where Back and Forward go, and whether Home is the page shown.
  const earlier = $derived(before(workspace.helpHistory));
  const later = $derived(after(workspace.helpHistory));
  const atHome = $derived(here(workspace.helpHistory)?.kind === "home");

  /**
   * ⌘[ and ⌘]: back and forward through the pages of Help, not of the browser. And `/`, typed
   * where nothing is being typed, puts the cursor in the search field (release 0.3.1, step
   * 11a), which is in the place's row or, on the front, under the title.
   */
  function keys(event: KeyboardEvent): void {
    if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const at = event.target as HTMLElement | null;
      const typing =
        at !== null && (at.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName));
      if (typing) return;
      event.preventDefault();
      workspace.searchHelp();
      return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
    if (event.key !== "[" && event.key !== "]") return;
    event.preventDefault();
    void (event.key === "[" ? workspace.helpBack() : workspace.helpForward());
  }

  /**
   * The mouse's side buttons (the fourth and the fifth): the browser is kept from going back
   * or forward on them, at the press and at the release, and the release goes through Help.
   */
  function side(event: MouseEvent): void {
    if (event.button !== 3 && event.button !== 4) return;
    event.preventDefault();
    if (event.type !== "mouseup") return;
    void (event.button === 3 ? workspace.helpBack() : workspace.helpForward());
  }
</script>

{#snippet search()}
  <SearchField {workspace} big />
{/snippet}

<!-- The sections of the page open: a part of the page, with no pane and no shade. -->
{#snippet onThisPage(where: "beside" | "under")}
  {#if sections.length > 0}
    <nav class="otp {where}" aria-label="On this page">
      <b>On this page</b>
      <ul class="outline">
        {#each sections as section (section.line)}
          <li class:entry={section.entry}>
            <button
              data-kind="row"
              aria-current={section.line === inView ? "location" : undefined}
              onclick={() => goTo(section.line)}
              ><!-- (One piece in the row: its words, and the space before the app's name, stay together.) --><span
                ><Named text={section.title} /></span
              ></button
            >
          </li>
        {/each}
      </ul>
    </nav>
    <!-- Beside the page, under its sections: the page's See also, each name opening its page.
         Where the list stands under the title the page's own section is all there is. -->
    {#if where === "beside" && also.length > 0}
      <nav class="also" aria-label="See also">
        <b>See also</b>
        <ul>
          {#each also as name (name)}
            <li>
              <button
                class="mono"
                data-kind="link"
                title="Open the page of {name}"
                onclick={() => void workspace.showHelp(name)}>{name}</button
              >
            </li>
          {/each}
        </ul>
      </nav>
    {/if}
  {/if}
{/snippet}

{#snippet under()}
  {#if !beside}{@render onThisPage("under")}{/if}
{/snippet}

{#snippet controls()}
  <!-- **Home**, a button of its own, first in the bar and in one place on every page (release
       0.5, step 10; open decision #476, point 5): on the home page it is marked. -->
  <button
    class="step home"
    data-kind="view"
    aria-current={atHome ? "page" : undefined}
    title="Home: where Help starts"
    onclick={() => void workspace.showHelpHome()}
  >
    <svg viewBox="0 0 16 16" aria-hidden="true"
      ><path d="M2.5 7.5 8 3l5.5 4.5M4 6.5V13h8V6.5" /></svg
    >
    <span>Home</span>
  </button>
  <div class="nav" role="group" aria-label="Moving through Help">
    <button
      class="step"
      data-kind="tool"
      data-sign
      aria-label="Back"
      title={earlier === null
        ? "No earlier page of Help has been opened"
        : `Back: ${called(earlier, workspace.helpIndex)}`}
      disabled={earlier === null}
      onclick={() => void workspace.helpBack()}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
    </button>
    <button
      class="step"
      data-kind="tool"
      data-sign
      aria-label="Forward"
      title={later === null
        ? "No later page: this is the last one opened"
        : `Forward: ${called(later, workspace.helpIndex)}`}
      disabled={later === null}
      onclick={() => void workspace.helpForward()}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
    </button>
  </div>
  <!-- Home has no trail: its button is marked as the page open. -->
  {#if trail.length > 0}
    <nav class="trail" aria-label="Where this page stands">
      <ol>
        {#each trail as step, at (at)}
          <li class:last={step.to === null}>
            {#if at > 0}<span class="then" class:beside={step.beside} aria-hidden="true"
                >{step.beside ? "," : "›"}</span
              >{/if}
            {#if step.to !== null}
              <button
                class:mono={step.name}
                data-kind="link"
                onclick={() => step.to !== null && void workspace.showHelpStop(step.to)}
                ><Named text={step.label} /></button
              >
            {:else}
              <span class="here" class:mono={step.name} aria-current="page" data-testid="help-title"
                ><Named text={step.label} /></span
              >
            {/if}
          </li>
        {/each}
      </ol>
    </nav>
  {/if}
  <!-- The search field, at the row's right end; on the front it stands under the title. -->
  {#if !front}
    <span class="gap"></span>
    <SearchField {workspace} />
  {/if}
{/snippet}

<svelte:window onkeydown={keys} onmousedown={side} onmouseup={side} onauxclick={side} />

<div class="help" data-testid="help">
  <Place {workspace} name="Help" bar={controls}>
    <div class="page" bind:this={pane} onscroll={watch}>
      <div
        class="with"
        class:beside={beside && sections.length > 0}
        class:front
        class:wide={coming !== null}
      >
        <div class="text">
          {#if came !== null}
            <!-- A page opened from a line of a script keeps that line, with the way back to
                 it (release 0.5, step 12; open decision #387, point 4; a code's page had
                 its way back from release 0.3.1, step 6b). -->
            <p class="came" data-testid="help-came">
              <span class="from"
                >Opened from {cameIn}, line {came.line}{came.text === "" ? "" : ":"}
                {#if came.text !== ""}<code class="mono">{came.text}</code>{/if}</span
              >
              <button data-kind="link" onclick={() => void workspace.backToScript()}
                >Back to the script</button
              >
            </p>
          {/if}
          {#if workspace.helpRest !== null}
            <!-- A function's page without the rest of it (release 0.5, step 4): the help
                 file comes a moment after the start, and the page opens whole when it has. -->
            <p class="rest" role="note" aria-live="polite" data-testid="help-rest">
              {#if workspace.helpRest.state === "coming"}
                The rest of this page is on its way: it opens here when it has come.
              {:else}
                {workspace.helpRest.words}.
                <button data-kind="tool" onclick={() => workspace.bringHelp()}>Try again</button>
              {/if}
            </p>
          {/if}
          {#if list !== null}
            <ListPage {list} onopen={(to) => void workspace.showHelpStop(to)} />
          {:else if own !== null}
            {#if own.doc !== null}
              <UsingPage doc={own.doc} {under} onopen={(to) => void workspace.showHelpStop(to)} />
            {:else}
              <p class="quiet" data-testid="help-page">This page cannot be shown: {own.slip}.</p>
            {/if}
          {:else if front}
            <HomePage
              index={home}
              families={workspace.helpCodes}
              methods={workspace.helpMethods}
              language={workspace.helpLanguage}
              {script}
              lately={workspace.helpLately}
              {search}
              onopen={(to) => void workspace.showHelpStop(to)}
            />
          {:else if parted !== null}
            <HelpPage
              doc={parted}
              titled
              {under}
              runs={workspace.exampleRuns}
              onname={(name) => void workspace.showHelp(name)}
              oncode={(code) => void workspace.showCode(code)}
              onuse={openUse}
              onopen={(to) => void workspace.showHelpStop(to)}
            />
          {:else if coming !== null}
            <ComingPage {coming} {under} onopen={(to) => void workspace.showHelpStop(to)} />
          {:else if recorded === null}
            <!-- A list before the engine has given its index, or where it cannot. -->
            <p class="quiet">{HOME_WORDS.waiting}</p>
          {:else}
            <HelpPage
              {doc}
              {of}
              {under}
              {yours}
              titled={recorded.titled}
              runs={workspace.exampleRuns}
              illustrated={recorded.illustrated}
              onname={(name) => void workspace.showHelp(name)}
              oncode={(code) => void workspace.showCode(code)}
              onuse={openUse}
              onopen={(to) => void workspace.showHelpStop(to)}
            />
          {/if}
        </div>
        {#if beside && sections.length > 0}
          <div class="right">{@render onThisPage("beside")}</div>
        {/if}
      </div>
    </div>
  </Place>
</div>

<style>
  .help {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  /* The trail: one line, the steps before the last links; a long one is cut at its end. */
  .trail {
    flex: 0 1 auto;
    font-size: calc(13.5px * var(--ui-scale, 1));
    min-width: 0;
  }
  .trail ol {
    align-items: center;
    display: flex;
    list-style: none;
    margin: 0;
    overflow: hidden;
    padding: 0;
    white-space: nowrap;
  }
  .trail li {
    align-items: center;
    display: flex;
    flex: none;
  }
  .trail li.last {
    flex: 0 1 auto;
    min-width: 3.5em;
  }
  .trail .then {
    color: var(--ink-3);
    padding: 0 6px;
  }
  /* The second package of a name two packages have: "data, results". */
  .trail .then.beside {
    padding-left: 0;
  }
  .trail .here {
    color: var(--ink);
    font-weight: 600;
    overflow: hidden;
    padding: 1px 3px;
    text-overflow: ellipsis;
  }
  .nav {
    align-items: center;
    display: flex;
    flex: none;
    gap: 2px;
  }
  /* Back, Forward and Home are drawn by the sheet of the controls (release 0.4.1, step 2;
     open decision #425): two toolbar signs, and a view marked while Home is the page open. */
  .step svg {
    fill: none;
    height: 16px;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.7;
    width: 16px;
  }
  .gap {
    flex: 1;
  }
  .page {
    container-type: inline-size;
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 24px 24px 60px;
  }
  /* The page: one column of 700 pixels in the middle of the place (#387, point 1). */
  .with {
    --column: 700px;
    margin: 0 auto;
    max-width: var(--column);
  }
  /* Beside it, the list of its sections: one ground, no rule between them. */
  .with.beside {
    align-items: start;
    display: grid;
    gap: 40px;
    grid-template-columns: minmax(0, var(--column)) 180px;
    justify-content: center;
    max-width: calc(var(--column) + 220px);
  }
  /* The front is a column of its own width; the table of every function beside R and Stata,
     three columns of code, is wider than a page of prose. */
  .with.front {
    --column: 760px;
  }
  .with.wide {
    --column: 1000px;
  }
  .text {
    min-width: 0;
  }
  .quiet {
    color: var(--ink-2);
  }
  /* The line a page was opened from: a quiet box over its title, the way back at its end. */
  .came {
    align-items: baseline;
    border: 1px solid var(--line);
    border-radius: var(--corner);
    color: var(--ink-2);
    display: flex;
    flex-wrap: wrap;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 6px 12px;
    margin: 0 0 22px;
    padding: 10px 12px;
  }
  .came .from {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .came code {
    color: var(--ink);
    font-size: max(12.5px, 0.95em);
  }
  .came button {
    margin-left: auto;
  }
  .rest {
    color: var(--ink-2);
    margin: 0 0 14px;
  }
  .otp {
    font-size: calc(13px * var(--ui-scale, 1));
  }
  /* Beside the text the list, with See also under it, stays in view as the page is read. */
  .right {
    max-height: calc(100vh - 160px);
    overflow: auto;
    position: sticky;
    top: 0;
  }
  /* Under the title it is a short block of the page's own, before the first section. */
  .otp.under {
    border-bottom: 1px solid var(--line);
    margin: 0 0 14px;
    padding: 0 0 10px;
  }
  .otp b,
  .also b {
    color: var(--ink-3);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 0 6px;
  }
  /* See also: the names the page gives, each a link in the code's face. */
  .also {
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 20px 0 0;
  }
  .also ul {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    list-style: none;
    margin: 0;
    padding: 0 2px 2px 0;
  }
  .outline {
    border-left: 1px solid var(--line-strong);
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* A section of the page is a row of the list: the one in view has the sheet's line at its
     left, which lies over the list's own hairline. */
  .outline button {
    align-items: center;
    display: flex;
    margin-left: -1px;
    padding: 3px 8px 3px 12px;
    width: 100%;
  }
  .outline .entry button {
    font-weight: 600;
  }
</style>
