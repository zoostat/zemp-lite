<script lang="ts">
  // The import preview (the Zemp Specification, section 8, "Importing data"; release 0.5,
  // step 19; open decision #394, point 2, its data half): a data file of the project read by
  // the engine apart from the runs of the page, with the choices of its reader, its first
  // rows, each column's name and type, and what the reader says of it. The statement that
  // reads it is shown as it will be written, and is written into the script at the cursor
  // only on **OK**. **Cancel** writes nothing. Nothing is sent anywhere, and the file is read
  // into the project's results only when the script runs.
  //
  // The reader's words are the engine's, and so is every cell: the window asks for the
  // `import(…)` it shows and draws what comes back.
  import {
    AS_READ,
    SEPARATORS,
    nameFor,
    nameRefusal,
    readerSaid,
    rowsShown,
    statementOf,
    type Choices,
  } from "../data/importing";
  import type { Previewed } from "../engine/messages";
  import type { TreeNode } from "../project/projects";
  import { size } from "./format";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  const asked = $derived(workspace.importing);
  let dialog = $state<HTMLElement | null>(null);

  let choices = $state<Choices>({ ...AS_READ });
  let name = $state("");
  /** Whether the name is the reader's own: one typed is never changed for them. */
  let typed = $state(false);
  /** What the engine read with the choices now made; `null` until it first answers. */
  let read = $state<Previewed | null>(null);
  let reading = $state(false);
  /** Why the engine does not take the name; `null` where it does, or has not answered. */
  let refused = $state<string | null>(null);
  /** The name the engine was last asked about, and has answered for. */
  let judged = $state<string | null>(null);
  let problem = $state("");

  // A preview opened: the file as it stands, and the name its own gives it.
  let opened = 0;
  $effect(() => {
    if (asked === null || asked.count === opened) return;
    opened = asked.count;
    choices = { ...AS_READ };
    name = nameFor(asked.path);
    typed = false;
    read = null;
    refused = null;
    judged = null;
    problem = "";
  });

  $effect(() => {
    if (asked !== null) dialog?.focus();
  });

  // The file is read again with each choice. An answer overtaken by a later choice is dropped.
  let reads = 0;
  $effect(() => {
    if (asked === null) return;
    const { path, script } = asked;
    const now: Choices = { ...choices };
    const mine = ++reads;
    reading = true;
    void workspace.importRead(path, script, now).then((found) => {
      if (mine !== reads) return;
      read = found;
      reading = false;
    });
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
  const asText = $derived(asked !== null && workspace.readable[asked.path] === true);

  async function ok(): Promise<void> {
    if (asked === null || nameProblem !== null) return;
    problem = (await workspace.writeImport(statement)) ?? "";
  }

  function cancel(): void {
    workspace.closeImport();
  }

  function openAsText(): void {
    if (asked === null) return;
    const { path } = asked;
    workspace.closeImport();
    void workspace.open(path);
  }
</script>

{#if asked !== null}
  <div class="veil" role="presentation" onclick={cancel}></div>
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
        cancel();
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
      <label class="check"
        ><input type="checkbox" data-testid="import-header" bind:checked={choices.header} /> The first
        row has the names</label
      >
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
    </div>

    {#if read === null}
      <p class="about" role="status" data-testid="import-reading">
        The engine is reading the file{workspace.running ? ", once the run under way is done" : ""}.
      </p>
    {:else}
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
                          >, {variable.missing.toLocaleString("en-GB")} NA</span
                        >{/if}</span
                    >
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
      <button data-kind="form" data-testid="import-cancel" onclick={cancel}>Cancel</button>
      <button
        data-kind="filled"
        data-testid="import-ok"
        disabled={nameProblem !== null}
        title={nameProblem !== null ? "The name cannot be written, as said under it" : undefined}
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
    padding: 14px 18px 16px;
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
  footer .about {
    flex: 1;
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
    vertical-align: bottom;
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
