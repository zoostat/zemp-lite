<script lang="ts">
  // The console, a pane of the window (release 0.5, step 32; open decision #435, points 1, 2,
  // 4, 6 and 10 to 12): it asks questions of the script as it last ran, and changes the script
  // only when the reader says so. It stands under the place shown, or beside it, and stays
  // open from place to place. At its head, what it asks after, its history and its view; each
  // statement asked with its answer under it; at the right the names it has made, and the
  // script's; and at its foot the line one types on, which grows.
  import Code from "../editor/Code.svelte";
  import { pieces } from "../editor/errors";
  import Figure from "../plots/Figure.svelte";
  import AskLine from "./AskLine.svelte";
  import BarMenu, { type Entry as Line } from "./BarMenu.svelte";
  import { cut, mended, type Entry, type Slip } from "./console";
  import { isMac } from "./mac";
  import { narrowed } from "./ranlist";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    beside,
    fits,
    onclose,
  }: {
    workspace: Workspace;
    /** Whether it is drawn beside the place, and not under it. */
    beside: boolean;
    /** Whether the window is wide enough for it to stand beside a place. */
    fits: boolean;
    /** Esc and **Close**: the pane is closed, and the keyboard goes back to where it was. */
    onclose: () => void;
  } = $props();

  const mac = isMac();
  const after = $derived(workspace.consoleAfter);
  const made = $derived(workspace.consoleNames);
  const own = $derived(workspace.scriptNames);
  const names = $derived(workspace.views.console.names);

  let line = $state<ReturnType<typeof AskLine> | null>(null);
  let answers = $state<HTMLElement | null>(null);
  let inside = $state(0);
  /** The height of the pane, which its list of statements run stays within. */
  let tall = $state(0);

  // Asked for from elsewhere: ⌃` and ⌘K put the keyboard on the line, ⌃R opens the history.
  $effect(() => {
    const wanted = workspace.consoleWanted;
    if (wanted === null || line === null || !workspace.ready) return;
    workspace.consoleWanted = null;
    if (wanted === "history") openList();
    else if (!listing) line.focus();
  });

  // The newest answer is kept in view, also while its plot is being drawn.
  $effect(() => {
    void workspace.entries.length;
    void inside;
    if (answers !== null) answers.scrollTop = answers.scrollHeight;
  });

  /** The answers the reader has opened whole, by the number of their statement. */
  let whole = $state<Record<number, boolean>>({});

  function open(entry: Entry): void {
    // The page stays where it is: only a new answer brings the end into view.
    const at = answers?.scrollTop ?? 0;
    whole = { ...whole, [entry.id]: !(whole[entry.id] ?? false) };
    requestAnimationFrame(() => {
      if (answers !== null) answers.scrollTop = at;
    });
  }

  function ask(text: string): void {
    void workspace.enter(text);
  }

  // Statements chosen at the left, to go into the script together (point 5).
  let picked = $state<number[]>([]);
  const chosenHere = $derived(
    workspace.entries.filter((one) => picked.includes(one.id) && may(one)).map((one) => one.id),
  );

  /** Whether a statement asked may go into the script: it ran, and is no word to the console. */
  const may = (entry: Entry): boolean => entry.state === "done" && !entry.statement.startsWith(":");

  function pick(id: number, on: boolean): void {
    picked = on ? [...picked, id] : picked.filter((one) => one !== id);
  }

  async function putIn(ids: readonly number[]): Promise<void> {
    if (await workspace.intoScript(ids)) picked = [];
  }

  /** Whether the answer of a statement is one to keep in view: it printed something. */
  const viewable = (entry: Entry): boolean =>
    may(entry) && entry.printed !== "" && workspace.askedPlot(entry) === null;

  // The answer before ↵ (point 3), a moment after the last key.
  let waiting: ReturnType<typeof setTimeout> | undefined;
  function typing(text: string, at: number, character: number): void {
    workspace.consoleDraft = text;
    clearTimeout(waiting);
    if (text.trim() === "") workspace.dropPeek();
    else waiting = setTimeout(() => void workspace.peekAt(text, at, character), 240);
  }
  $effect(() => () => {
    clearTimeout(waiting);
    workspace.dropPeek();
  });

  /** ⌘↵: into the script at the cursor; the line is recalled by ↑. */
  function write(text: string): boolean {
    void workspace.copyIntoScript(text);
    return text.trim() !== "" && !text.trim().startsWith(":");
  }

  /** The answer as text, on the clipboard. */
  async function copy(entry: Entry): Promise<void> {
    const text = [
      entry.printed,
      ...entry.slips.map((one) => `${one.sentence}\n`),
      ...entry.said.map((one) => one.raw),
      entry.made === null ? "" : `${entry.made.name} ${entry.made.holds}\n`,
      entry.told === "" ? "" : `${entry.told}\n`,
    ].join("");
    try {
      await navigator.clipboard.writeText(text);
      workspace.status = "copied the answer";
    } catch {
      workspace.status = "the browser did not let the answer be copied";
    }
  }

  function edit(entry: Entry): void {
    line?.put(entry.statement);
    line?.focus();
  }

  function right(entry: Entry, slip: Slip): void {
    ask(mended(entry.statement, slip));
    line?.focus();
  }

  const view = $derived<Line[]>([
    {
      kind: "check",
      one: true,
      name: "Under the script",
      on: !beside,
      run: () => workspace.setConsole("beside", false),
    },
    {
      kind: "check",
      one: true,
      name: "Beside the script",
      on: beside,
      run: () => workspace.setConsole("beside", true),
      unable: fits ? null : "The window is too narrow for the console beside the script",
    },
    { kind: "rule" },
    {
      kind: "check",
      name: "Names and kept answers",
      on: names,
      run: () => workspace.setConsole("names", !names),
    },
    { kind: "rule" },
    {
      kind: "item",
      name: "Clear the answers",
      hint: "⌃L",
      run: () => workspace.clearAnswers(),
      unable: workspace.entries.length === 0 ? "There is no answer to clear" : null,
    },
    {
      kind: "item",
      name: "Forget the names made here",
      title: "The statements the console has kept are dropped, and it starts afresh",
      run: () => workspace.forgetNames(),
      unable: made.length === 0 ? "No name has been made in the console" : null,
    },
  ]);

  // ⌃R: the statements run, searchable (release 0.4, step 14; open decision #302). While the
  // list is open a field stands in the place of the line, which keeps what it held.
  let listing = $state(false);
  let typed = $state("");
  let chosen = $state(0);
  const rows = $derived(listing ? narrowed(workspace.ranList, typed) : []);
  const shownRow = $derived(rows[Math.min(chosen, rows.length - 1)]);

  function openList(): void {
    if (!listing) {
      typed = "";
      listing = true;
      chosen = 0;
    } else {
      // ⌃R again goes on to the next, as in a shell.
      chosen = rows.length === 0 ? 0 : (chosen + 1) % rows.length;
    }
  }

  function closeList(): void {
    listing = false;
    requestAnimationFrame(() => line?.focus());
  }

  /** The statement chosen onto the line, to be asked with ↵ or changed first. */
  function take(statement: string): void {
    line?.put(statement);
    closeList();
  }

  function listKey(event: KeyboardEvent): void {
    if (event.key === "r" && event.ctrlKey && !event.metaKey && !event.altKey) openList();
    else if (event.key === "Escape") closeList();
    else if (event.key === "ArrowDown") chosen = Math.min(chosen + 1, Math.max(rows.length - 1, 0));
    else if (event.key === "ArrowUp") chosen = Math.max(chosen - 1, 0);
    else if (event.key === "Enter") {
      if (shownRow !== undefined) {
        if (event.metaKey || event.ctrlKey) {
          void workspace.copyIntoScript(shownRow.statement);
          closeList();
        } else take(shownRow.statement);
      }
    } else if (event.key !== "Tab") return;
    event.preventDefault();
    event.stopPropagation();
  }

  function focusField(node: HTMLInputElement): void {
    node.focus();
  }

  // The row chosen is kept in view.
  $effect(() => {
    void chosen;
    document
      .querySelector('[data-testid="ran-row"][aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  });

  /** Esc anywhere in the pane closes it; ⌃R and ⌃L are the pane's wherever the keyboard is in it. */
  function keys(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const control = event.ctrlKey && !event.metaKey && !event.altKey;
    if (event.key === "Escape") onclose();
    else if (control && event.key === "r") openList();
    else if (control && event.key === "l") workspace.clearAnswers();
    else return;
    event.preventDefault();
  }
</script>

{#snippet sentence(text: string)}
  {#each pieces(text) as piece, at (at)}{#if piece.code}<code class="mono">{piece.text}</code
      >{:else}{piece.text}{/if}{/each}
{/snippet}

{#snippet turn(one: { run: number; clock: string })}
  <!-- What was asked before the last run (open decision #435, point 8). -->
  <div class="turn" data-testid="console-turn">
    <span>Run {one.run}, {one.clock}. The answers above are from before it.</span>
    <button
      data-kind="tool"
      title="Ask each statement above again, after run {one.run}"
      disabled={workspace.running}
      onclick={() => void workspace.askAgain()}>Ask them again</button
    >
  </div>
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="console"
  class:beside
  class:nameless={!names}
  aria-label="Console"
  data-testid="console"
  bind:clientHeight={tall}
  onkeydown={keys}
>
  <header>
    <h2>Console</h2>
    <span class="after" data-testid="console-after"
      >{after.words}{#if after.edited}<span class="amber">, edited since</span>{/if}</span
    >
    <span class="gap"></span>
    {#if chosenHere.length > 0}
      <button
        data-kind="tool"
        title="Write the statements chosen into the script, with the names they need"
        onclick={() => void putIn(chosenHere)}>Put {chosenHere.length} into the script</button
      >
      <button
        data-kind="tool"
        title="Leave every statement of the console unchosen"
        onclick={() => (picked = [])}>Choose none</button
      >
    {/if}
    <button
      data-kind="tool"
      title="The statements run, here and in the script, to be found by a few letters (⌃R)"
      onclick={openList}>History</button
    >
    <BarMenu label="View" entries={view} aria-label="View: the console" />
    <button
      data-kind="tool"
      data-sign
      title="Close the console (Esc). ⌃` opens it again"
      aria-label="Close the console"
      onclick={onclose}>×</button
    >
  </header>

  <div class="answers" bind:this={answers}>
    <div bind:clientHeight={inside}>
      {#if workspace.entries.length === 0}
        <p class="none">
          A statement typed below is answered here. It runs after the script and is not written into
          it.
        </p>
      {:else}
        <div role="log" aria-label="Console output">
          {#each workspace.entries as entry, at (entry.id)}
            {@const answer = cut(entry.printed)}
            {@const all = whole[entry.id] ?? false}
            {@const plot = workspace.askedPlot(entry)}
            {@const line = workspace.lineInScript(entry)}
            {#if workspace.consoleTurn?.at === at}{@render turn(workspace.consoleTurn)}{/if}
            {#if at > 0 && workspace.entries[at - 1]?.script !== entry.script}
              <p class="turned">after {entry.script}</p>
            {/if}
            <div
              class="entry {entry.state}"
              class:last={at === workspace.entries.length - 1}
              data-testid="entry"
            >
              <span class="prompt mono"
                >{#if may(entry)}<input
                    type="checkbox"
                    class:on={chosenHere.length > 0}
                    checked={picked.includes(entry.id)}
                    onchange={(event) => pick(entry.id, event.currentTarget.checked)}
                    aria-label="Choose {entry.statement}"
                    title="Choose it, to put several into the script together"
                  />{/if}<span aria-hidden="true">›</span></span
              >
              <div class="asked">
                <Code text={entry.statement} wrong={entry.slips[0] ?? null} />
              </div>
              {#if entry.state !== "running"}
                <span class="acts">
                  {#if line !== null}
                    <span class="there">in the script, line {line}</span>
                  {:else if may(entry)}
                    <button
                      data-kind="tool"
                      title="Write it into the script at the cursor, with the names it needs"
                      onclick={() => void putIn([entry.id])}>Into the script</button
                    >
                  {/if}
                  {#if viewable(entry)}
                    {@const seen = workspace.inView.some((one) => one.text === entry.statement)}
                    <button
                      data-kind="tool"
                      disabled={seen}
                      title={seen
                        ? "It is kept in view already"
                        : "Keep the answer at the right, asked again after every run"}
                      onclick={() => workspace.keepInView(entry)}>Keep in view</button
                    >
                  {/if}
                  {#if plot !== null}
                    <button data-kind="tool" onclick={() => workspace.openAskedPlot(plot)}
                      >Open in Plots</button
                    >
                  {/if}
                  <button
                    data-kind="tool"
                    title="Back on the line, to be changed and asked again"
                    onclick={() => edit(entry)}>Edit</button
                  >
                  <button
                    data-kind="tool"
                    title="Copy the answer as text"
                    onclick={() => void copy(entry)}>Copy</button
                  >
                </span>
              {/if}
              <div class="answer">
                {#if entry.state === "running"}<p class="quiet">running…</p>{/if}
                {#each entry.slips as slip, index (index)}
                  <p class="slip" data-testid="slip">{@render sentence(slip.sentence)}</p>
                  {#each slip.help as help (help)}
                    <p class="quiet">{@render sentence(help)}</p>
                  {/each}
                  <p class="mend">
                    {#if slip.right !== null}
                      <button
                        data-kind="form"
                        title="The statement asked again with the word put right"
                        onclick={() => right(entry, slip)}
                        >Ask with <code class="mono">{slip.right}</code></button
                      >
                    {/if}
                    {#if slip.code !== null}
                      {@const code = slip.code}
                      <button
                        data-kind="link"
                        title="The page of {code} in Help"
                        onclick={() => void workspace.explainAt(code, null)}>Explain</button
                      >
                    {/if}
                  </p>
                {/each}
                {#each entry.said as one, index (index)}
                  <div class="said {one.kind}">
                    <p>
                      <span class="kind">{one.kind}</span>
                      {#if one.code !== null}<span class="code mono">{one.code}</span>{/if}
                      <span>{one.sentence}</span>
                    </p>
                    {#each one.help as help (help)}<p class="quiet">{help}</p>{/each}
                  </div>
                {/each}
                {#if entry.printed !== ""}
                  <pre class="mono" data-testid="console-printed">{all
                      ? entry.printed
                      : answer.shown}</pre>
                  {#if answer.isCut}
                    <button data-kind="link" onclick={() => open(entry)}
                      >{all ? "The first 13 lines" : `All ${answer.all} lines`}</button
                    >
                  {/if}
                {/if}
                {#if entry.made !== null}
                  <p class="quiet" data-testid="console-made">
                    <b class="mono">{entry.made.name}</b>
                    {entry.made.holds}
                  </p>
                {/if}
                {#if plot !== null}
                  <div class="plot" data-testid="console-plot">
                    <Figure {workspace} {plot} most={320} />
                  </div>
                {/if}
                {#if entry.told !== ""}
                  <!-- What a word to the console answers is said as `zeff repl` says it. -->
                  <p class="told">
                    {#if entry.statement.startsWith(":")}{entry.told}{:else}{@render sentence(
                        entry.told,
                      )}{/if}
                  </p>
                {/if}
                {#if entry.state === "done" && entry.printed === "" && entry.made === null && entry.told === "" && entry.said.length === 0 && plot === null}
                  <p class="quiet">It ran, and printed nothing.</p>
                {/if}
                {#if entry.changed !== null}
                  <p class="quiet" data-testid="console-changed">Changed by run {entry.changed}.</p>
                {/if}
              </div>
            </div>
          {/each}
          {#if workspace.consoleTurn?.at === workspace.entries.length}
            {@render turn(workspace.consoleTurn)}
          {/if}
        </div>
      {/if}
    </div>
  </div>

  {#if names}
    <aside aria-label="Names">
      {#if workspace.inView.length > 0}
        <h3>Kept in view</h3>
        <ul data-testid="console-kept">
          {#each workspace.inView as one (one.id)}
            <li class="kept" data-testid="kept-answer">
              <code class="mono" title={one.text}>{one.text}</code>
              <button
                data-kind="tool"
                data-sign
                aria-label="No longer keep {one.text} in view"
                title="Take it out of view"
                onclick={() => workspace.letFromView(one.id)}>×</button
              >
              <pre class="mono" class:bad={one.bad}>{one.now}</pre>
              {#if one.was !== null}
                <p>
                  {#if one.now.includes("\n") || one.was.includes("\n")}changed by run {one.run}{:else}was
                    {one.was}, before run {one.run}{/if}
                </p>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
      <h3>Names made here</h3>
      {#if made.length === 0}
        <p class="none">
          None yet. A statement that begins with <code class="mono">let</code> makes one.
        </p>
      {:else}
        <ul data-testid="console-names">
          {#each made as one (one.name)}
            <li>
              <button
                class="mono"
                data-kind="tool"
                title="Put {one.name} on the line"
                onclick={() => line?.insert(one.name)}>{one.name}</button
              >
              <span class="holds" title={one.holds}>{one.holds}</span>
              <button
                data-kind="tool"
                data-sign
                aria-label="Forget {one.name}"
                title="Forget {one.name}, and what was made from it"
                onclick={() => void workspace.forgetName(one.name)}>×</button
              >
              {#if one.hides}
                <p>in place of the script’s <code class="mono">{one.name}</code>, here only</p>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
      <h3>Names of the script</h3>
      {#if own.length === 0}
        <p class="none">They are listed once the script has run.</p>
      {:else}
        <div class="own" data-testid="console-own">
          {#each own as one (one.name)}
            <button
              class="mono"
              data-kind="tool"
              title="{one.holds === '' ? one.name : one.holds}. Put it on the line"
              onclick={() => line?.insert(one.name)}>{one.name}</button
            >
          {/each}
        </div>
      {/if}
    </aside>
  {/if}

  <div class="foot">
    {#if listing}
      <!-- ⌃R: the statements run in this window, the newest first, narrowed as letters are typed. -->
      <div class="ranlist" data-testid="ranlist">
        {#if rows.length === 0}
          <p class="none">
            {workspace.ranList.length === 0
              ? "Nothing has been run in this project yet."
              : "No statement run matches these letters."}
          </p>
        {:else}
          <ul
            id="ranlist"
            role="listbox"
            aria-label="The statements run, the newest first"
            style:max-height="{Math.min(8 * 26, tall - 110)}px"
          >
            {#each rows as row, at (row.statement)}
              <!-- The keys are the field's (↑↓, ↵, ⌘↵), the list's active row named to a screen
                   reader by aria-activedescendant; a click is the pointer's way to the same. -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <li
                id="ran-{at}"
                role="option"
                class="mono"
                data-testid="ran-row"
                aria-selected={at === chosen}
                onmousedown={(event) => event.preventDefault()}
                onclick={() => take(row.statement)}
              >
                {#each row.pieces as piece, index (index)}{#if piece.found}<mark>{piece.text}</mark
                    >{:else}{piece.text}{/if}{/each}{#if row.more > 0}<span class="more"
                    >+{row.more} {row.more === 1 ? "line" : "lines"}</span
                  >{/if}
              </li>
            {/each}
          </ul>
        {/if}
        <p class="keys">
          {rows.length.toLocaleString("en-GB")} of {workspace.ranList.length.toLocaleString(
            "en-GB",
          )}
          {workspace.ranList.length === 1 ? "statement" : "statements"} run, ↑↓ to choose, ↵ to the line,
          {mac ? "⌘↵" : "Ctrl ↵"} into the script, Esc to close
        </p>
      </div>
    {/if}
    <div class="line">
      <span class="prompt mono" aria-hidden="true">›</span>
      {#if listing}
        <input
          class="mono"
          data-kind="field"
          data-fit
          use:focusField
          bind:value={typed}
          oninput={() => (chosen = 0)}
          onkeydown={listKey}
          onblur={() => (listing = false)}
          aria-controls="ranlist"
          aria-activedescendant={shownRow !== undefined ? `ran-${chosen}` : undefined}
          aria-label="Console: search the statements run"
          placeholder="Search the statements run"
          autocomplete="off"
          spellcheck="false"
        />
      {/if}
      <div class="ask" class:covered={listing}>
        <AskLine
          bind:this={line}
          {workspace}
          draft={workspace.consoleDraft}
          ondraft={typing}
          onask={ask}
          onwrite={write}
          onhistory={openList}
          onclear={() => workspace.clearAnswers()}
          onescape={onclose}
        />
      </div>
    </div>
    <!-- One line under the statement: what it would give, or what was last written into the
         script. Its room is always there, so that nothing moves as it comes. -->
    <p class="peek" data-testid="console-peek" aria-live="polite">
      {#if workspace.peek !== null}
        <span class="cut" title={workspace.peek.value || workspace.peek.words.replaceAll("`", "")}
          >{#if workspace.peek.value !== ""}<code class="mono">{workspace.peek.value}</code
            >{:else}{@render sentence(workspace.peek.words)}{/if}</span
        >
      {:else if workspace.brought !== null && workspace.brought.after !== null}
        <span class="cut" title={workspace.brought.words.replaceAll("`", "")}
          >{@render sentence(workspace.brought.words)}</span
        >
        {#if workspace.mayTakeBack}
          <button
            data-kind="link"
            title="Take it back out of the script"
            onclick={() => void workspace.takeBack()}>Undo</button
          >
        {/if}
      {/if}
    </p>
  </div>
</section>

<style>
  /* A pane of the window's own ground with a hairline on its edge: its head, the answers and
     the names side by side, and the line across its foot. Beside the place it is narrow, and
     the names stand under the answers. */
  .console {
    background: var(--window);
    border-top: 1px solid var(--line-strong);
    box-sizing: border-box;
    display: grid;
    grid-template: 32px minmax(0, 1fr) auto / minmax(0, 1fr) 270px;
    height: 100%;
    min-width: 0;
  }
  .console.nameless {
    grid-template-columns: minmax(0, 1fr);
  }
  .console.beside {
    border-left: 1px solid var(--line-strong);
    border-top: 0;
    grid-template: 32px minmax(0, 1fr) auto auto / minmax(0, 1fr);
  }
  header {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 2px;
    grid-column: 1 / -1;
    min-width: 0;
    padding: 0 6px 0 14px;
    white-space: nowrap;
  }
  h2 {
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  .after {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: 10px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .amber {
    color: var(--warning);
  }
  .gap {
    flex: 1;
  }
  .answers {
    min-width: 0;
    overflow: auto;
  }
  .none {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    padding: 8px 14px;
  }
  .turned {
    border-top: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 8px 0 4px 34px;
    padding-top: 5px;
  }
  .entry {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) auto;
    padding: 3px 0 5px;
  }
  .entry:hover {
    background: var(--softer);
  }
  .prompt {
    color: var(--accent);
    font-size: calc(var(--code-size, 14px) - 1px);
    line-height: 22px;
    padding-right: 9px;
    text-align: right;
  }
  .asked {
    line-height: 22px;
    min-width: 0;
  }
  /* The box that chooses a statement stands in the place of the sign, while it may be used. */
  .prompt input {
    height: 14px;
    margin: 4px 0;
    opacity: 0;
    position: absolute;
    right: 9px;
    width: 14px;
  }
  .prompt:has(input) {
    position: relative;
  }
  .entry:hover .prompt input,
  .prompt input:focus-visible,
  .prompt input:checked,
  .prompt input.on {
    opacity: 1;
  }
  .entry:hover .prompt input + span,
  .prompt input:focus-visible + span,
  .prompt input:checked + span,
  .prompt input.on + span {
    visibility: hidden;
  }
  .turn {
    align-items: center;
    border-top: 1px solid var(--line-strong);
    color: var(--ink-2);
    display: flex;
    flex-wrap: wrap;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 0 8px;
    margin: 6px 14px 4px 34px;
    padding-top: 3px;
  }
  /* What may be done with a statement asked: seen on the last, and on one the pointer or the
     keyboard is on; to a screen reader and the Tab key always there. */
  .acts {
    align-items: center;
    display: flex;
    height: 22px;
    opacity: 0;
    padding: 0 8px 0 14px;
    white-space: nowrap;
  }
  .entry:hover .acts,
  .entry:focus-within .acts,
  .entry.last .acts {
    opacity: 1;
  }
  .there {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 0 6px;
  }
  /* Beside the place there is no room for them at the end of the statement: the last answer
     has them on a line of their own, and another shows them there over what stands next. */
  .beside .acts {
    flex-wrap: wrap;
    grid-column: 2 / -1;
    grid-row: 3;
    height: auto;
    margin-left: -6px;
    padding: 0;
  }
  .beside .asked {
    grid-column: 2 / -1;
  }
  .beside .entry {
    position: relative;
  }
  @media (hover: hover) {
    .beside .entry:not(.last) .acts {
      background: var(--softer);
      border-bottom: 1px solid var(--line);
      grid-area: auto;
      left: 0;
      margin: 0;
      padding: 0 8px 3px 28px;
      pointer-events: none;
      position: absolute;
      right: 0;
      top: 100%;
      z-index: 1;
    }
  }
  @media (hover: hover) {
    .beside .entry:hover .acts,
    .beside .entry:focus-within .acts {
      pointer-events: auto;
    }
  }
  @media (hover: none) {
    .acts,
    .prompt input {
      opacity: 1;
    }
    .prompt input + span {
      visibility: hidden;
    }
  }
  .answer {
    font-size: calc(13px * var(--ui-scale, 1));
    grid-column: 2 / -1;
    line-height: 1.5;
    min-width: 0;
    padding-right: 14px;
  }
  .answer p {
    margin: 1px 0 2px;
    max-width: 900px;
  }
  .answer code,
  aside code {
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  pre {
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) - 1.5px);
    line-height: 1.55;
    margin: 1px 0 2px;
    overflow-x: auto;
  }
  .quiet {
    color: var(--ink-2);
  }
  .quiet b {
    color: var(--ink);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin-right: 4px;
  }
  .told {
    white-space: pre-wrap;
  }
  .slip,
  .said.error .kind,
  .said.error .code {
    color: var(--error);
  }
  .said.warning .kind,
  .said.warning .code {
    color: var(--warning);
  }
  .said {
    color: var(--ink-2);
  }
  .said .kind {
    font-weight: 600;
  }
  .mend {
    align-items: center;
    display: flex;
    gap: 6px;
  }
  .plot {
    max-width: 320px;
    padding: 4px 0;
  }
  /* The names, each a press from the line. */
  aside {
    border-left: 1px solid var(--line);
    min-width: 0;
    overflow: auto;
    padding: 4px 0 10px;
  }
  .beside aside {
    border-left: 0;
    border-top: 1px solid var(--line);
    max-height: 34vh;
  }
  h3 {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 8px 14px 2px;
  }
  aside .none {
    padding: 2px 14px;
  }
  aside ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  aside li {
    align-items: center;
    display: grid;
    gap: 0 6px;
    grid-template-columns: auto minmax(0, 1fr) auto;
    padding: 1px 6px 1px 8px;
  }
  aside button.mono {
    font-weight: 400;
  }
  .holds,
  aside li p {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .holds {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  aside li p {
    grid-column: 1 / -1;
    margin: 0;
    padding-left: 6px;
  }
  aside li.kept {
    align-items: start;
    border-bottom: 1px solid var(--line);
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 2px 6px 3px 14px;
  }
  .kept code {
    color: var(--ink-2);
    line-height: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kept pre {
    grid-column: 1 / -1;
    margin: 0;
    max-height: 168px;
    overflow: auto;
  }
  .kept pre.bad {
    color: var(--error);
    white-space: pre-wrap;
  }
  aside li.kept p {
    padding: 0;
  }
  .own {
    display: flex;
    flex-wrap: wrap;
    padding: 0 8px;
  }
  /* The line: the accent at its top while the keyboard is on it. */
  .foot {
    border-top: 1px solid var(--line-strong);
    grid-column: 1 / -1;
    min-width: 0;
  }
  .line {
    align-items: start;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    padding: 5px 0;
  }
  .line:focus-within {
    box-shadow: inset 0 2px 0 var(--accent);
  }
  .peek {
    align-items: baseline;
    color: var(--ink-2);
    display: flex;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 8px;
    height: 22px;
    line-height: 20px;
    margin: 0;
    padding: 0 14px 0 34px;
  }
  .cut {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .peek code {
    color: var(--ink);
    font-size: calc(12.5px * var(--ui-scale, 1));
    white-space: pre;
  }
  .covered {
    display: none;
  }
  input {
    background: transparent;
    border: 0;
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) - 1px);
    height: 22px;
    min-width: 0;
    outline: none;
    padding: 0 14px 0 0;
  }
  /* ⌃R's list, over the line: about eight rows in view, the rest by scrolling. */
  .ranlist {
    border-bottom: 1px solid var(--line);
    font-size: calc(13px * var(--ui-scale, 1));
  }
  .ranlist ul {
    list-style: none;
    margin: 0;
    overflow-y: auto;
    padding: 4px 0;
  }
  .ranlist li {
    color: var(--ink);
    cursor: pointer;
    line-height: 26px;
    overflow: hidden;
    padding: 0 14px;
    text-overflow: ellipsis;
    white-space: pre;
  }
  .ranlist li[aria-selected="true"] {
    background: var(--accent-soft);
  }
  .ranlist mark {
    background: none;
    color: var(--accent);
    font-weight: 700;
  }
  .ranlist .more {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: 10px;
  }
  .ranlist .keys {
    border-top: 1px solid var(--line);
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 4px 14px;
  }
</style>
