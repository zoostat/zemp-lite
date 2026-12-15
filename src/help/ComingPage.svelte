<script lang="ts">
  // The page "Coming from R or Stata" under Help's Start here (release 0.4, step 24; open
  // decision #247, K1): every function of the engine beside what it is in R and in Stata, one
  // table for each package, each row as the function's own page gives it under _Coming from R
  // or Stata_ (`coming.ts`). The build made it from the pages of the engine this release
  // carries; every word of a row is that engine's. The call in Zeff opens the function's page.
  import type { Snippet } from "svelte";
  import type { ComingShown } from "../app/workspace-state.svelte";
  import { COMING_TITLE, calledOf, factsOf, stopOf } from "./coming";
  import type { Stop } from "./history";

  let {
    coming,
    under,
    onopen,
  }: {
    coming: ComingShown;
    /** What stands under the title: the list of its sections, in a narrow window. */
    under?: Snippet;
    /** Open the page a row's call names. */
    onopen: (to: Stop) => void;
  } = $props();

  const page = $derived(coming.page);
</script>

<article class="formatted" data-testid="help-page">
  <header>
    <h3>{COMING_TITLE}</h3>
    {#if page !== null}
      <p class="lead">
        Every function of Zeff beside what one writes for it in R and in Stata, as its own page
        gives it under Coming from R or Stata. Press a call in Zeff to open the function's page.
      </p>
      <ul class="facts" aria-label="Facts of {COMING_TITLE}">
        {#each factsOf(page) as fact (fact)}<li>{fact}</li>{/each}
      </ul>
    {/if}
  </header>
  {@render under?.()}
  {#if page === null}
    <p class="quiet">
      {coming.fetched
        ? "This page is made when Zemp Lite is built from the engine it carries, and this copy was made without it."
        : "This page could not be fetched. It is asked for again when it is opened."}
    </p>
  {:else}
    {#each page.packages as pkg, line (pkg.name)}
      <section data-line={line} aria-labelledby="help-coming-{line}" data-package={pkg.name}>
        <h4 id="help-coming-{line}"><span class="mono">{pkg.name}</span></h4>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="scroll" role="group" aria-label="The functions of {pkg.name}" tabindex="0">
          <table>
            <thead>
              <tr>
                <th scope="col">Zeff</th>
                <th scope="col">R</th>
                <th scope="col">Stata</th>
              </tr>
            </thead>
            <tbody>
              {#each pkg.functions as one (calledOf(one))}
                {@const called = calledOf(one)}
                {#each one.rows as [zeff, r, stata], at (at)}
                  <tr data-function={called}>
                    <td>
                      <button
                        class="link"
                        title="Open the page of {called}"
                        aria-label="{zeff}: open the page of {called}"
                        onclick={() => onopen(stopOf(pkg.name, one))}
                        ><code class="mono">{zeff}</code></button
                      >
                    </td>
                    <td><code class="mono">{r}</code></td>
                    <td><code class="mono">{stata}</code></td>
                  </tr>
                {/each}
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    {/each}
  {/if}
</article>

<style>
  .formatted {
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) + 1px);
    line-height: 1.65;
    max-width: 1000px;
  }
  header {
    border-bottom: 1px solid var(--line-strong);
    margin-bottom: 14px;
    padding-bottom: 14px;
  }
  h3 {
    font-size: calc(var(--code-size, 14px) + 13px);
    font-weight: 600;
    line-height: 1.2;
    margin: 0 0 10px;
  }
  .lead {
    color: var(--ink-2);
    margin: 0 0 10px;
  }
  .quiet {
    color: var(--ink-2);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .facts li {
    background: var(--soft);
    border: 1px solid var(--line);
    border-radius: 20px;
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    line-height: 1.5;
    padding: 1px 10px;
  }
  h4 {
    font-size: 1.05em;
    font-weight: 700;
    letter-spacing: 0.1px;
    margin: 26px 0 6px;
  }
  .scroll {
    overflow-x: auto;
  }
  .scroll:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  table {
    border-collapse: collapse;
    width: 100%;
  }
  th {
    color: var(--ink-3);
    font-size: max(12.5px, 0.9em);
    font-weight: 600;
    padding: 4px 18px 4px 0;
    text-align: left;
  }
  td {
    border-top: 1px solid var(--line);
    padding: 5px 18px 5px 0;
    vertical-align: top;
  }
  td:last-child,
  th:last-child {
    padding-right: 0;
  }
  code {
    font-size: max(12.5px, 0.86em);
  }
  button.link {
    background: none;
    border: 0;
    color: var(--accent);
    cursor: pointer;
    font: inherit;
    padding: 0;
    text-align: left;
  }
  button.link:hover code {
    text-decoration: underline;
  }
  button.link:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
</style>
