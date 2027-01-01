<script lang="ts">
  // The first page of a replication package (release 0.5, step 30; open decision #117; the
  // Zemp Specification, section 5). A package opened as a project shows the page its engine
  // wrote into it, `REPLICATION.md`: the engine it pins, how to run it, its scripts and data,
  // its external steps. The page is the package's own and is shown whole, as it is written;
  // the two lines above it are the interface's, and say what was done with the zip.
  //
  // **Verify** (step 31) is on this page: the engine runs every script of the package again
  // from nothing and compares each run with its author's record, as `zeff verify` does, and
  // the answer is shown in the engine's own words, the verdict first.
  import { codeIn, type Inline } from "../project/first-page";
  import { FIRST_PAGE } from "../project/package";
  import { readVerdict, verdictKind } from "../project/verdict";
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  const shown = $derived(workspace.packagePage);
  let dialog = $state<HTMLElement | null>(null);

  $effect(() => {
    if (shown !== null) dialog?.focus();
  });

  const verified = $derived(workspace.packageVerified);
  /** The engine's answer, read into the verdict and its lines. */
  const answer = $derived(
    verified !== null && !verified.going && verified.found.ok
      ? { ...readVerdict(verified.found.text), engine: verified.found.report.engine }
      : null,
  );
  /** Why there is no verdict, where the engine gave none. */
  const refusal = $derived(
    verified !== null && !verified.going && !verified.found.ok ? verified.found : null,
  );

  // A window shut while the package is being verified stops the verifying: nothing goes on
  // behind a window that is not there, and a run asked for next does not wait on it.
  function close(): void {
    workspace.cancelVerify();
    workspace.packagePage = null;
  }
</script>

{#snippet line(pieces: Inline[])}
  {#each pieces as piece, at (at)}{#if piece.kind === "code"}<code class="mono">{piece.text}</code
      >{:else if piece.kind === "stressed"}<em>{piece.text}</em>{:else}{piece.text}{/if}{/each}
{/snippet}

{#if shown !== null}
  <div class="veil" role="presentation" onclick={close}></div>
  <div
    class="package"
    role="dialog"
    aria-modal="true"
    aria-label="Replication package"
    tabindex="-1"
    data-testid="package"
    bind:this={dialog}
    onkeydown={(event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }}
  >
    <header>
      <h2>Replication package</h2>
      <button data-kind="tool" onclick={close}>Close</button>
    </header>
    <p class="about" data-testid="package-about">
      {#if shown.study}
        This example project came with the record of its author's runs, as a replication package has
        it. Nothing was run. Below is the first page of that package, as its author's Zeff wrote it.
        The page lists the figures, the tables and the paper as left out, and they came with the
        project all the same.
      {:else}
        {#if shown.file !== ""}<span class="mono">{shown.file}</span> was unpacked into this project,
          in this browser.{:else}A replication package was unpacked into this project, in this
          browser.{/if}
        Nothing was run. Below is the first page of the package, as its author's Zeff wrote it.
      {/if}
    </p>
    <section class="verify" aria-label="Verify">
      <div class="ask">
        {#if verified?.going === true}
          <button
            data-kind="tool"
            data-testid="verify-cancel"
            title="Stop verifying the package"
            onclick={() => workspace.cancelVerify()}>Cancel</button
          >
          <span class="about" aria-live="polite" data-testid="verify-going">
            Verifying. Each script is run again from nothing, in the order its author's records
            give, which can take as long as the author's runs took.
          </span>
        {:else}
          <button
            data-kind="filled"
            data-testid="verify"
            onclick={() => void workspace.verifyPackage()}
            >{verified === null ? "Verify" : "Verify again"}</button
          >
          <span class="about">
            Runs every script again from nothing, in this browser, and compares each run with its
            author's record. Nothing of this project is changed.
          </span>
        {/if}
      </div>
      {#if answer !== null}
        <div class="answer" aria-live="polite" data-testid="verdict">
          <p class="verdict {verdictKind(answer.verdict)}">
            <span class="label">Verdict</span>
            <b data-testid="verdict-words">{answer.verdict}</b>
          </p>
          <ul class="lines">
            {#each answer.entries as entry, at (at)}
              <li>
                {#if entry.word !== ""}<span class="word mono">{entry.word}</span>{/if}
                <span class="said">{@render line(codeIn(entry.said))}</span>
                {#if entry.under.length > 0}
                  <ul class="under">
                    {#each entry.under as sentence, n (n)}
                      <li>{@render line(codeIn(sentence))}</li>
                    {/each}
                  </ul>
                {/if}
              </li>
            {/each}
          </ul>
          <p class="about">
            Run again in this browser by Zeff {answer.engine}, with no network. This is what
            <span class="mono">zeff verify</span> prints of the project as it stands.
          </p>
        </div>
      {:else if refusal !== null}
        <div class="answer" aria-live="polite" data-testid="verdict">
          <p class="verdict partly">
            <span class="label">Verdict</span>
            <b data-testid="verdict-words">none: the package was not verified</b>
          </p>
          {#if refusal.pinned !== undefined}
            <p class="said" data-testid="verify-refusal">
              This package is pinned to Zeff {refusal.pinned}, and Zemp Lite carries Zeff {refusal.engine},
              so nothing was run. On a computer, <span class="mono">zeff verify</span> chooses the
              engine a package pins, and verifies this one with Zeff {refusal.pinned}.
            </p>
          {:else}
            {#each refusal.message.split("\n") as reason, n (n)}
              <p class="said" data-testid="verify-refusal">{@render line(codeIn(reason))}</p>
            {/each}
          {/if}
        </div>
      {/if}
    </section>
    {#if shown.page === null}
      <p class="about" data-testid="package-none">
        The project no longer has the file <span class="mono">{FIRST_PAGE}</span>, so there is no
        page to show.
      </p>
    {:else}
      <article class="page" data-testid="package-page">
        {#if shown.page.title.length > 0}<h3 class="title">
            {@render line(shown.page.title)}
          </h3>{/if}
        {#each shown.page.parts as part, at (at)}
          {#if part.kind === "heading"}
            <h4>{@render line(part.pieces)}</h4>
          {:else if part.kind === "paragraph"}
            <p>{@render line(part.pieces)}</p>
          {:else if part.kind === "code"}
            <pre class="mono">{part.lines.join("\n")}</pre>
          {:else if part.ordered}
            <ol>
              {#each part.items as item, n (n)}<li>{@render line(item)}</li>{/each}
            </ol>
          {:else}
            <ul>
              {#each part.items as item, n (n)}<li>{@render line(item)}</li>{/each}
            </ul>
          {/if}
        {/each}
        {#if shown.page.cut}
          <p class="about" data-testid="package-cut">
            The page is longer than is shown here. The whole of it is the file
            <span class="mono">{FIRST_PAGE}</span> of the project.
          </p>
        {/if}
      </article>
    {/if}
  </div>
{/if}

<style>
  .veil {
    background: rgb(0 0 0 / 0.25);
    inset: 0;
    position: fixed;
    z-index: 40;
  }
  .package {
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-shadow: var(--menu-shadow);
    display: flex;
    flex-direction: column;
    gap: 8px;
    left: 50%;
    max-height: 84vh;
    max-width: 92vw;
    outline: none;
    padding: 14px 18px 16px;
    position: fixed;
    top: 8vh;
    transform: translateX(-50%);
    width: 760px;
    z-index: 41;
  }
  header {
    align-items: center;
    display: flex;
    gap: 12px;
    justify-content: space-between;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  .about {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
  }
  .verify {
    border-top: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-top: 10px;
  }
  .ask {
    align-items: center;
    display: flex;
    gap: 12px;
  }
  .answer {
    background: var(--soft);
    border-radius: var(--corner);
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 34vh;
    overflow: auto;
    padding: 10px 12px;
  }
  .verdict {
    align-items: baseline;
    border-left: 3px solid var(--line-strong);
    display: flex;
    font-size: calc(15px * var(--ui-scale, 1));
    gap: 10px;
    margin: 0;
    padding-left: 9px;
  }
  .verdict.same {
    border-left-color: var(--ok);
  }
  .verdict.differs {
    border-left-color: var(--error);
  }
  .verdict.partly {
    border-left-color: var(--warning);
  }
  .label {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
  }
  .lines,
  .under {
    font-size: calc(13px * var(--ui-scale, 1));
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .lines > li {
    margin: 0 0 4px;
    overflow-wrap: anywhere;
  }
  .word {
    color: var(--ink-2);
    display: inline-block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    min-width: 5.5em;
  }
  .under {
    border-left: 1px solid var(--line);
    margin: 4px 0 6px 2px;
    padding-left: 12px;
  }
  .under li {
    margin: 0 0 3px;
  }
  .said {
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    overflow-wrap: anywhere;
  }
  .page {
    border-top: 1px solid var(--line);
    color: var(--ink);
    flex: 1;
    font-size: calc(13.5px * var(--ui-scale, 1));
    line-height: 1.5;
    min-height: 120px;
    overflow: auto;
    padding: 10px 2px 2px;
  }
  .title {
    font-size: calc(17px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 0 8px;
  }
  h4 {
    font-size: calc(14px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 16px 0 4px;
  }
  .page p,
  .page ol,
  .page ul {
    margin: 0 0 8px;
  }
  .page ol,
  .page ul {
    padding-left: 22px;
  }
  .page li {
    margin: 0 0 4px;
    overflow-wrap: anywhere;
  }
  pre {
    background: var(--soft);
    border-radius: var(--corner);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
    overflow-x: auto;
    padding: 8px 12px;
  }
  code {
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow-wrap: anywhere;
  }
</style>
