<script lang="ts">
  // The import preview (the Zemp Specification, section 8, "Importing data"; release 0.5,
  // step 19; open decision #394, point 2, its data half): a data file of the project read by
  // the engine apart from the runs of the page, with the choices of its reader, its first
  // rows, each column's name and type, and what the reader says of it. The statement that
  // reads it is shown as it will be written, and is written into the script at the cursor
  // only on **OK**. **Cancel** writes nothing. Nothing is sent anywhere, and the file is read
  // into the project's results only when the script runs.
  //
  // A workbook (step 20) has its sheets, by the engine's own list, and the cells to read in
  // place of a separator. The engine a browser is sent is without the reader of workbooks,
  // which is fetched the first time one is read, and the window says so. The columns of a
  // Parquet or an Arrow file can be chosen, and what a Stata file carries for a variable
  // stands under its name (step 21). Of a zip archive one file is chosen, of a JSON file the
  // array its records lie in, and the fields of a fixed-width text are marked on its first
  // lines (step 22).
  //
  // The reader's words are the engine's, and so is every cell: the window asks for the
  // `import(…)` it shows and draws what comes back.
  import { tick, untrack } from "svelte";
  import {
    AS_READ,
    SEPARATORS,
    isFixed,
    markedAt,
    nameFor,
    nameRefusal,
    readerOf,
    readerSaid,
    rowsShown,
    statementOf,
    stretches,
    turned,
    unready,
    widthsOf,
    type Choices,
    type Fields,
  } from "../data/importing";
  import type { Previewed } from "../engine/messages";
  import type { TreeNode } from "../project/projects";
  import { count, size } from "./format";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  /** How long the typing of a range or of fields pauses before the file is read, in milliseconds. */
  const RANGE_PAUSE = 300;

  const asked = $derived(workspace.importing);
  let dialog = $state<HTMLElement | null>(null);

  let choices = $state<Choices>({ ...AS_READ });
  let name = $state("");
  /** Whether the name is the reader's own: one typed is never changed for them. */
  let typed = $state(false);
  /** What the engine read with the choices now made; `null` until it first answers. */
  let read = $state<Previewed | null>(null);
  let reading = $state(false);
  /** The names of a workbook's sheets, once the engine has said them (step 20). */
  let sheets = $state<string[]>([]);
  /** The columns a Parquet or an Arrow file has, once it was read whole, and their list open. */
  let fields = $state<string[]>([]);
  let choosing = $state(false);
  /** The files of a zip archive, the arrays of records of a JSON file, and the first lines of a
      text with the characters of its longest: what there is to choose from (step 22). */
  let members = $state<string[]>([]);
  let arrays = $state<string[]>([]);
  let lines = $state<string[]>([]);
  let longest = $state(0);
  /** The file these are of: the one chosen of an archive, or empty; `null` before any. */
  let seen: string | null = null;
  /** The engine stopped on the file, and was started again: it is not asked for it again. */
  let stopped = $state(false);
  /** The readers of workbooks did not come: **Try again** asks for them again. */
  let unfetched = $state(false);
  let again = $state(0);
  /** Why the engine does not take the name; `null` where it does, or has not answered. */
  let refused = $state<string | null>(null);
  /** The name the engine was last asked about, and has answered for. */
  let judged = $state<string | null>(null);
  let problem = $state("");

  /** Nothing known yet of the file to be read. */
  function afresh(): void {
    read = null;
    sheets = [];
    fields = [];
    arrays = [];
    lines = [];
    longest = 0;
    seen = null;
    choosing = false;
    stopped = false;
    unfetched = false;
    typedRead = typedIn(AS_READ);
  }

  /** Another file of the archive: its own choices, and its own name for the frame. */
  function choose(member: string): void {
    choices = { ...AS_READ, member, several: members.length > 1 };
    if (!typed) name = nameFor(member);
    afresh();
  }

  // A preview opened: the file as it stands, and the name its own gives it.
  let opened = 0;
  $effect(() => {
    if (asked === null || asked.count === opened) return;
    opened = asked.count;
    choices = { ...AS_READ };
    name = nameFor(asked.path);
    typed = false;
    members = [];
    afresh();
    refused = null;
    judged = null;
    problem = "";
  });

  $effect(() => {
    if (asked === null || dialog === null) return;
    from = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.focus();
  });

  // The file is read again with each choice. An answer overtaken by a later choice is dropped.
  // What is typed is read once the typing has paused, so that half of it is not said to be none.
  let reads = 0;
  const typedIn = (of: Choices) => JSON.stringify([of.range, of.fields, of.fieldNames]);
  let typedRead = typedIn(AS_READ);
  $effect(() => {
    if (asked === null) return;
    const { path, script } = asked;
    const now: Choices = { ...choices };
    void again;
    const mine = ++reads;
    // A file the engine stopped on would stop it again, and with no column chosen or no
    // field given there is nothing to read; but what there is to choose from is asked once.
    const member = now.member ?? "";
    const known = seen === member;
    if (untrack(() => stopped) || (known && unready(path, now) !== null)) {
      reading = false;
      return;
    }
    reading = true;
    const ask = async () => {
      if (mine !== reads) return;
      typedRead = typedIn(now);
      const book = readerOf(path, now.member) === "book";
      const wanted = !known || (book && untrack(() => sheets.length === 0));
      const found = await workspace.importRead(path, script, now, wanted);
      if (mine !== reads) return;
      if (wanted) {
        seen = member;
        arrays = found.arrays ?? arrays;
        lines = found.lines ?? lines;
        longest = found.longest ?? longest;
        // An archive is read by one of its files, and an object by one of its arrays: the
        // first the preview knows how to read is chosen, and shown as chosen.
        if (now.member === null && found.members !== undefined) {
          members = found.members;
          const first = members.find((one) => readerOf(path, one) !== null) ?? members[0];
          if (first !== undefined) {
            choose(first);
            return;
          }
        }
        if (now.records === null && arrays.length > 0) {
          choices.records = arrays[0] ?? null;
          return;
        }
      }
      read = found;
      unfetched = found.unfetched;
      stopped = found.stopped;
      if (found.ok && now.columns === null && now.names === "keep") {
        fields = found.variables.map((one) => one.name);
      }
      if (found.sheets.length > 0) sheets = found.sheets;
      reading = false;
    };
    if (typedIn(now) === typedRead) {
      void ask();
      return;
    }
    const pause = setTimeout(() => void ask(), RANGE_PAUSE);
    return () => clearTimeout(pause);
  });

  // The name is the engine's to judge once its form is a name's: a word the language keeps
  // is said in the engine's sentence. A name the file's own gave is changed once, so that the
  // window does not open on a name that cannot be written.
  const form = $derived(nameRefusal(name));
  let checks = 0;
  $effect(() => {
    if (asked === null) return;
    const given = name.trim();
    const mine = ++checks;
    if (form !== null) {
      refused = null;
      judged = given;
      return;
    }
    void workspace.importNameRefused(asked.script, given).then((why) => {
      if (mine !== checks) return;
      if (why !== null && !typed && !given.endsWith("_data")) {
        name = `${given}_data`;
        return;
      }
      refused = why;
      judged = given;
    });
  });

  const nameProblem = $derived(form ?? (judged === name.trim() ? refused : null));
  const statement = $derived(asked === null ? "" : statementOf(name, asked.path, choices));
  const messages = $derived(read === null ? [] : readerSaid(read.said));

  /** The file's size in the project, where the project's list has it. */
  function sizeOf(nodes: TreeNode[], path: string): number | null {
    for (const node of nodes) {
      if (node.kind === "file" && node.path === path) return node.size;
      const within = sizeOf(node.children, path);
      if (within !== null) return within;
    }
    return null;
  }
  const bytes = $derived(asked === null ? null : sizeOf(workspace.tree, asked.path));
  const file = $derived(asked === null ? "" : asked.path.slice(asked.path.lastIndexOf("/") + 1));
  const reader = $derived(asked === null ? null : readerOf(asked.path, choices.member));
  /** Whether the file is read as fixed-width text, and whether it is still to be said where. */
  const fixed = $derived(asked !== null && isFixed(asked.path, choices));
  const separated = $derived(reader === "text" || (reader === "plain" && !fixed));
  /** Why the statement is not written, whatever its name; `null` where it can be. */
  const unread = $derived(
    stopped
      ? "The engine stopped on this file, so no statement can read it"
      : asked === null
        ? null
        : unready(asked.path, choices),
  );

  /** The characters of the lines that are shown, and the count of them over the lines. */
  const across = $derived(Math.max(10, ...lines.map((line) => [...line].length)));
  const ruler = $derived(
    Array.from({ length: Math.floor(across / 10) }, (_, at) =>
      String((at + 1) * 10).padStart(10, "----+-----"),
    ).join("") + "----+----".slice(0, across % 10),
  );
  let ruled = $state<HTMLElement | null>(null);
  /** A press in the lines: a field begins at the nearest place between two characters. */
  function mark(event: MouseEvent): void {
    if (ruled === null || choices.fieldsBy !== "widths") return;
    const box = ruled.getBoundingClientRect();
    const at = Math.round((event.clientX - box.left) / (box.width / across));
    const now = widthsOf(choices.fields);
    if (now === null || at < 1 || at >= Math.max(longest, across)) return;
    choices.fields = markedAt(now, longest, at).join(", ");
  }
  function giveBy(by: Fields): void {
    choices.fields = turned(choices.fields, by);
    choices.fieldsBy = by;
  }
  /** A column ticked or unticked: all of them ticked is the file as it stands. */
  function pick(column: string, ticked: boolean): void {
    const now = choices.columns ?? fields;
    const kept = fields.filter((one) => (one === column ? ticked : now.includes(one)));
    choices.columns = kept.length === fields.length ? null : kept;
  }
  const asText = $derived(asked !== null && workspace.readable[asked.path] === true);

  async function ok(): Promise<void> {
    if (asked === null || nameProblem !== null || unread !== null) return;
    problem = (await workspace.writeImport(statement)) ?? "";
  }

  /** Where the reader was when the window opened, which Cancel gives the keys back to. */
  let from: HTMLElement | null = null;
  async function cancel(): Promise<void> {
    workspace.closeImport();
    await tick();
    if (from?.isConnected === true && from !== document.body) from.focus();
    // A file added or dropped was no control: the window of the files, where it is open.
    if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>('[role="dialog"]')?.focus();
    }
  }

  function openAsText(): void {
    if (asked === null) return;
    const { path } = asked;
    workspace.closeImport();
    void workspace.open(path);
  }
</script>

{#if asked !== null}
  <div class="veil" role="presentation" onclick={() => void cancel()}></div>
  <div
    class="import"
    role="dialog"
    aria-modal="true"
    aria-label="Import {file}"
    tabindex="-1"
    data-testid="import-preview"
    bind:this={dialog}
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        void cancel();
      }
    }}
  >
    <header>
      <h2 class="mono">{file}</h2>
      <button
        data-kind="tool"
        disabled={!asText}
        title={asText
          ? "Show the file's own text in Script, to be read"
          : "Not a text the app shows, so it is read here alone"}
        onclick={openAsText}>Open as text</button
      >
    </header>
    <p class="about" data-testid="import-facts">
      <span class="mono">{asked.path}</span>{bytes === null ? "" : `, ${size(bytes)}`}. Read in this
      browser, and nothing is sent.
      {#if read?.ok}Shown are {rowsShown(read.rows.length, read.total)}.{/if}
    </p>

    <div class="choices">
      {#if members.length > 1}
        <label for="import-member">File</label>
        <select
          id="import-member"
          class="wide"
          data-kind="field"
          data-testid="import-member"
          value={choices.member}
          onchange={(event) => choose(event.currentTarget.value)}
        >
          {#each members as member, at (at)}
            <option value={member}>{member}</option>
          {/each}
        </select>
      {/if}
      {#if reader === "plain"}
        <label for="import-layout">Values</label>
        <select
          id="import-layout"
          data-kind="field"
          data-testid="import-layout"
          value={choices.fixed ? "fixed" : "separated"}
          onchange={(event) => (choices.fixed = event.currentTarget.value === "fixed")}
        >
          <option value="separated">Separated by a character</option>
          <option value="fixed">In columns of fixed width</option>
        </select>
      {/if}
      {#if arrays.length > 0}
        <label for="import-records">Records</label>
        <select
          id="import-records"
          class="wide"
          data-kind="field"
          data-testid="import-records"
          bind:value={choices.records}
        >
          {#each arrays as array, at (at)}
            <option value={array}>{array}</option>
          {/each}
        </select>
      {/if}
      {#if fixed}
        <label for="import-fields-by">Fields by</label>
        <select
          id="import-fields-by"
          data-kind="field"
          data-testid="import-fields-by"
          value={choices.fieldsBy}
          onchange={(event) => giveBy(event.currentTarget.value as Fields)}
        >
          <option value="widths">Widths</option>
          <option value="positions">Positions</option>
        </select>
        <input
          class="mono places"
          data-kind="field"
          data-testid="import-fields-at"
          aria-label={choices.fieldsBy === "widths"
            ? "The width of each field"
            : "The first and the last character of each field"}
          placeholder={choices.fieldsBy === "widths" ? "5, 2, -3, 8" : "1-5, 6-7, 11-18"}
          spellcheck="false"
          autocomplete="off"
          bind:value={choices.fields}
        />
        <span class="pair">
          <label for="import-field-names">Their names</label>
          <input
            id="import-field-names"
            class="mono places"
            data-kind="field"
            data-testid="import-field-names"
            placeholder="v1, v2, v3"
            spellcheck="false"
            autocomplete="off"
            bind:value={choices.fieldNames}
          />
        </span>
      {/if}
      {#if reader === "book"}
        <label for="import-sheet">Sheet</label>
        <select
          id="import-sheet"
          data-kind="field"
          data-testid="import-sheet"
          disabled={sheets.length === 0}
          title={sheets.length === 0
            ? "The sheets are listed once the workbook is read"
            : undefined}
          value={choices.sheet ?? sheets[0] ?? ""}
          onchange={(event) => {
            const chosen = event.currentTarget.value;
            choices.sheet = chosen === sheets[0] ? null : chosen;
          }}
        >
          {#each sheets as sheet (sheet)}
            <option value={sheet}>{sheet}</option>
          {/each}
        </select>
        <label for="import-range">Cells</label>
        <input
          id="import-range"
          class="mono range"
          data-kind="field"
          data-testid="import-range"
          placeholder="all, or A2:F500"
          spellcheck="false"
          autocomplete="off"
          bind:value={choices.range}
        />
      {:else if reader === "columns"}
        <span>Columns</span>
        <button
          data-kind="form"
          data-testid="import-columns"
          aria-expanded={choosing}
          disabled={fields.length === 0}
          title={fields.length === 0
            ? "The columns are listed once the file is read"
            : "Choose the columns the statement reads"}
          onclick={() => (choosing = !choosing)}
          >{choices.columns === null
            ? fields.length === 0
              ? "All"
              : `All ${count(fields.length)}`
            : `${count(choices.columns.length)} of ${count(fields.length)}`}</button
        >
      {:else if separated}
        <label for="import-separator">Separator</label>
        <select
          id="import-separator"
          data-kind="field"
          data-testid="import-separator"
          bind:value={choices.separator}
        >
          {#each SEPARATORS as one (one.is)}
            <option value={one.is}>{one.name}</option>
          {/each}
        </select>
        {#if choices.separator === "other"}
          <input
            class="mono other"
            data-kind="field"
            data-testid="import-other"
            aria-label="The character between the values"
            maxlength="4"
            spellcheck="false"
            autocomplete="off"
            bind:value={choices.other}
          />
        {/if}
      {/if}
      {#if separated || reader === "book"}
        <label class="check"
          ><input type="checkbox" data-testid="import-header" bind:checked={choices.header} /> The first
          row has the names</label
        >
      {/if}
      {#if !fixed}
        <label for="import-names">Names</label>
        <select
          id="import-names"
          data-kind="field"
          data-testid="import-names"
          bind:value={choices.names}
        >
          <option value="keep">As the file has them</option>
          <option value="snake">Made snake_case</option>
        </select>
      {/if}
    </div>

    {#if choosing}
      <div class="fields" role="group" aria-label="The columns to read" data-testid="import-fields">
        <p>
          <button data-kind="tool" onclick={() => (choices.columns = null)}>All</button>
          <button data-kind="tool" onclick={() => (choices.columns = [])}>None</button>
        </p>
        <div class="ticks">
          {#each fields as column (column)}
            <label class="mono"
              ><input
                type="checkbox"
                checked={choices.columns === null || choices.columns.includes(column)}
                onchange={(event) => pick(column, event.currentTarget.checked)}
              />
              {column}</label
            >
          {/each}
        </div>
      </div>
    {/if}

    {#if fixed && lines.length > 0}
      <!-- A press marks a field; the widths can be typed as well, so nothing is by the mouse alone. -->
      <div
        class="lines mono"
        class:marks={choices.fieldsBy === "widths"}
        role="presentation"
        data-testid="import-lines"
        onclick={mark}
      >
        <pre class="ruler" aria-hidden="true"><span bind:this={ruled}>{ruler}</span></pre>
        {#each lines as line, at (at)}
          {@const letters = [...line]}
          <pre>{#each stretches(choices, letters.length) as part (part.from)}<span
                class:field={part.field !== null}
                class:odd={part.field !== null && part.field % 2 === 1}
                class:begins={part.from > 0}>{letters.slice(part.from, part.to).join("")}</span
              >{/each}</pre>
        {/each}
      </div>
      <p class="about" data-testid="import-fields-hint">
        {choices.fieldsBy === "widths"
          ? "Press between two characters to begin a field there, and again to take it back. A negative width passes over that many characters."
          : "The first and the last character of each field, counted from 1, as a codebook lists them."}
      </p>
    {/if}

    {#if workspace.importFetching !== ""}
      <p class="about" role="status" data-testid="import-fetching">
        {workspace.importFetching.charAt(0).toUpperCase() + workspace.importFetching.slice(1)}.
      </p>
    {:else if read === null}
      <p class="about" role="status" data-testid="import-reading">
        The engine is reading the file{workspace.running ? ", once the run under way is done" : ""}.
      </p>
    {/if}
    {#if fixed && unread !== null && !stopped}
      <p class="about" role="status" data-testid="import-waits">{unread}.</p>
    {:else if read !== null}
      {#if read.ok}
        <div class="rows" class:stale={reading} data-testid="import-rows">
          <table aria-label="The first rows of {file}">
            <thead>
              <tr>
                {#each read.variables as variable (variable.name)}
                  <th scope="col" class:right={variable.right}>
                    <span class="mono name">{variable.name}</span>
                    <span class="type"
                      >{variable.type}{#if variable.missing > 0}<span class="missing"
                          >, {variable.missing.toLocaleString("en-GB")} NA{variable.missingCodes ===
                          undefined
                            ? ""
                            : ` from ${variable.missingCodes.join(", ")}`}</span
                        >{/if}</span
                    >
                    {#if variable.label !== undefined}
                      <span class="carried label" title={variable.label}>{variable.label}</span>
                    {/if}
                    {#if variable.labels !== undefined}
                      {@const all = variable.labels.map((one) => one.join(" ")).join(", ")}
                      <span class="carried labels" title={all}>{all}</span>
                    {/if}
                  </th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each read.rows as row, at (at)}
                <tr>
                  {#each row as cell, column (column)}
                    <td
                      class="mono"
                      class:right={read.variables[column]?.right === true}
                      class:na={cell === null}>{cell ?? "NA"}</td
                    >
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
      <div class="said-all" data-testid="import-said" aria-live="polite">
        {#each messages as one, index (index)}
          <div class="said {one.kind}">
            <p>
              {#if one.kind !== "note"}<span class="kind">{one.kind}</span>{/if}
              {#if one.code !== null}<span class="code mono">{one.code}</span>{/if}
              <span class="sentence">{one.sentence}</span>
            </p>
            {#each one.help as help (help)}
              <p class="help">{help}</p>
            {/each}
          </div>
        {/each}
        {#if unfetched}
          <button
            data-kind="form"
            class="again"
            data-testid="import-again"
            disabled={reading}
            title={reading ? "The readers are being fetched now" : undefined}
            onclick={() => (again += 1)}>Try again</button
          >
        {/if}
      </div>
    {/if}

    <div class="naming">
      <label for="import-name">Its name in the script</label>
      <input
        id="import-name"
        class="mono"
        data-kind="field"
        data-testid="import-name"
        data-judged={judged === name.trim() ? "yes" : "no"}
        spellcheck="false"
        autocomplete="off"
        aria-invalid={nameProblem !== null}
        value={name}
        oninput={(event) => {
          typed = true;
          name = event.currentTarget.value;
        }}
        onkeydown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            void ok();
          }
        }}
      />
      {#if nameProblem !== null}
        <span class="refusal" role="alert" data-testid="import-name-problem">{nameProblem}</span>
      {/if}
    </div>

    <p class="about">
      The statement written into <span class="mono">{asked.script}</span> at the cursor:
    </p>
    <pre class="mono statement" data-testid="import-statement">{statement}</pre>
    {#if problem}<p class="refusal" role="alert">{problem}</p>{/if}

    <footer>
      <span class="about">Nothing is read into the project until the script runs.</span>
      <button data-kind="form" data-testid="import-cancel" onclick={() => void cancel()}
        >Cancel</button
      >
      <button
        data-kind="filled"
        data-testid="import-ok"
        disabled={nameProblem !== null || unread !== null}
        title={unread ??
          (nameProblem !== null ? "The name cannot be written, as said under it" : undefined)}
        onclick={() => void ok()}>OK</button
      >
    </footer>
  </div>
{/if}

<style>
  /* Above the window of all the files, which a preview may be opened from and is back in on
     Cancel. */
  .veil {
    background: rgb(0 0 0 / 0.25);
    inset: 0;
    position: fixed;
    z-index: 44;
  }
  .import {
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-shadow: var(--menu-shadow);
    display: flex;
    flex-direction: column;
    gap: 10px;
    left: 50%;
    max-height: 90vh;
    max-width: 94vw;
    outline: none;
    overflow-y: auto;
    padding: 14px 18px 0;
    position: fixed;
    top: 5vh;
    transform: translateX(-50%);
    width: 860px;
    z-index: 45;
  }
  header,
  footer {
    align-items: center;
    display: flex;
    gap: 12px;
    justify-content: space-between;
  }
  /* OK and Cancel stay in sight where a small window scrolls what is above them. */
  footer {
    background: var(--window);
    bottom: 0;
    padding: 6px 0 16px;
    position: sticky;
    z-index: 1;
  }
  footer .about {
    flex: 1;
  }
  .again {
    align-self: flex-start;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .about {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 0;
  }
  .choices,
  .naming {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 8px 10px;
  }
  .choices .check {
    align-items: center;
    display: flex;
    gap: 6px;
    margin: 0 8px;
  }
  .other {
    width: 4em;
  }
  .range {
    width: 11em;
  }
  /* A field with its label, which no end of a line parts. */
  .pair {
    align-items: center;
    display: inline-flex;
    gap: 10px;
  }
  .places {
    width: 14em;
  }
  .wide {
    max-width: 18em;
  }
  /* The first lines of a fixed-width text, its fields shaded in turn. What marks a field takes
     no room, so that the characters stay under their count. */
  .lines {
    border: 1px solid var(--line);
    border-radius: var(--corner);
    flex: none;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.5;
    overflow-x: auto;
    padding: 4px 0 6px;
  }
  .lines.marks {
    cursor: col-resize;
  }
  .lines pre {
    font: inherit;
    margin: 0;
    padding: 0 10px;
    tab-size: 1;
    width: max-content;
  }
  .lines .ruler,
  .lines span {
    color: var(--ink-2);
  }
  .lines .field {
    background: var(--soft);
    color: var(--ink);
  }
  .lines .odd {
    background: var(--accent-soft);
  }
  .lines .begins {
    box-shadow: inset 1px 0 0 var(--line-strong);
  }
  .fields {
    border: 1px solid var(--line);
    border-radius: var(--corner);
    font-size: calc(13px * var(--ui-scale, 1));
    padding: 6px 10px 8px;
  }
  .fields p {
    display: flex;
    gap: 6px;
    margin: 0 0 4px;
  }
  .ticks {
    display: grid;
    gap: 4px 14px;
    grid-template-columns: repeat(auto-fill, minmax(11em, 1fr));
    max-height: 7.5em;
    overflow: auto;
  }
  .ticks label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* What a file of labelled data carries for a variable, whole in the title. */
  th .carried {
    color: var(--ink-2);
    display: block;
    max-width: 20em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .naming input {
    width: 16em;
  }
  .rows {
    border: 1px solid var(--line);
    border-radius: var(--corner);
    flex: none;
    max-height: 38vh;
    overflow: auto;
  }
  /* The rows of the choices before, while the engine reads with the new ones. */
  .rows.stale {
    opacity: 0.6;
  }
  table {
    border-collapse: collapse;
    font-size: calc(13px * var(--ui-scale, 1));
    min-width: 100%;
  }
  th,
  td {
    border-bottom: 1px solid var(--line);
    padding: 4px 12px;
    text-align: left;
    white-space: nowrap;
  }
  tbody tr:last-child td {
    border-bottom: none;
  }
  th {
    background: var(--soft);
    font-weight: 400;
    position: sticky;
    top: 0;
    vertical-align: top;
  }
  th .name {
    display: block;
    font-weight: 600;
  }
  th .type {
    color: var(--ink-2);
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  th .missing {
    color: var(--warning);
  }
  .right {
    text-align: right;
  }
  td.na {
    color: var(--ink-2);
  }
  .said-all {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .said {
    border-radius: var(--corner);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
  }
  .said p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .said.warning {
    background: var(--warning-soft);
    padding: 6px 10px;
  }
  .said.error {
    background: var(--error-soft);
    padding: 6px 10px;
  }
  .kind {
    font-weight: 600;
  }
  .warning .kind,
  .warning .code {
    color: var(--warning);
  }
  .error .kind,
  .error .code {
    color: var(--error);
  }
  .help {
    color: var(--ink-2);
  }
  .refusal {
    color: var(--error);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
  }
  .statement {
    background: var(--soft);
    border-radius: var(--corner);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    overflow-x: auto;
    padding: 8px 12px;
    white-space: pre;
  }
</style>
