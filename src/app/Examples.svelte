<script lang="ts">
  // The list of example projects (release 0.4.1, step 19; open decision #433, as amended,
  // points 1 to 3; after the mockup of Zemp Lite 0.5). Each study in a row: its title over its
  // question, the study, the data, the licence and the size of what is downloaded. At the
  // row's end, what can be done: **Download** while the study is not in this browser; how far
  // it has come while it is on its way; **Open** and **Fresh copy** once it is here. The
  // projects screen shows five of the studies and the page Example projects all of them, in
  // this one list.
  import { tick } from "svelte";
  import { askingOfApp, offline } from "./offline.svelte";
  import { sizeOf } from "./projects-list";
  import Named from "../theme/Named.svelte";
  import { download, examples, look } from "../studies/examples.svelte";
  import type { Study } from "../studies/list";
  import type { Mine } from "../studies/mine";
  import { NO_NETWORK, copied, downloaded, notMade, shownOf } from "../studies/shown";
  import type { Studies } from "../studies/studies";

  let {
    list,
    studies,
    mine,
    lasting,
    onopen,
    onmade,
  }: {
    /** The studies listed, in their order. */
    list: readonly Study[];
    studies: Studies;
    mine: Mine;
    /** Whether this browser keeps projects after the page is loaded again. */
    lasting: boolean;
    /** Open a project of this browser, by its folder. */
    onopen: (folder: string) => void;
    /** A project was made here: the screen's own list is read again. */
    onmade: () => void;
  } = $props();

  // Which studies this browser keeps is asked as the list is first shown.
  $effect(() => {
    void look(studies);
  });

  /** What the list last did, said where a reader of the screen hears it. */
  let said = $state("");
  let table = $state<HTMLTableElement | null>(null);

  /**
   * **Download**: the study is fetched, checked and kept, and the reader's project made of it.
   * The button pressed leaves the row while the study comes, so the keyboard is given the
   * row's first control once it has come (**Open**), or **Download** again where it has not.
   */
  async function get(study: Study): Promise<void> {
    said = "";
    const made = await download(study, studies, mine, askingOfApp(), lasting);
    await tick();
    if (document.activeElement === null || document.activeElement === document.body) {
      table
        ?.querySelector<HTMLButtonElement>(
          `tr[data-study="${study.name}"] .acts button:not(:disabled)`,
        )
        ?.focus();
    }
    if (made === null) return;
    onmade();
    said = downloaded(study, made.name);
  }

  /** **Open**: the reader's own project of the study, made first where they have none. */
  async function open(study: Study): Promise<void> {
    said = "";
    examples.wrong[study.name] = undefined;
    try {
      const had = await mine.of(study);
      const project = had ?? (await mine.open(study));
      if (had === null) onmade();
      onopen(project.folder);
    } catch (error) {
      examples.wrong[study.name] = notMade(study, error);
      await look(studies);
    }
  }

  /** **Fresh copy**: another project, as the study was published, beside the reader's. */
  async function fresh(study: Study): Promise<void> {
    said = "";
    examples.wrong[study.name] = undefined;
    try {
      const made = await mine.fresh(study);
      onmade();
      said = copied(study, made.name);
    } catch (error) {
      examples.wrong[study.name] = notMade(study, error);
      await look(studies);
    }
  }
</script>

<table bind:this={table}>
  <thead>
    <tr>
      <th scope="col" class="project">Project</th>
      <th scope="col" class="work">Study</th>
      <th scope="col" class="data">Data</th>
      <th scope="col" class="licence">Licence</th>
      <th scope="col" class="num size">Size</th>
      <th scope="col" class="deeds"><span class="hid">What can be done</span></th>
    </tr>
  </thead>
  <tbody>
    {#each list as study (study.name)}
      {@const shown = shownOf(study, examples.here, examples.coming, offline.network)}
      {@const wrong = examples.wrong[study.name]}
      <tr class="study" data-study={study.name}>
        <th scope="row">
          <b>{study.title}</b>
          <small>{study.question}</small>
        </th>
        <td>{study.study}</td>
        <td>{study.data}</td>
        <td class="one">{study.licence}</td>
        <td class="num one">{sizeOf(study.bytes)}</td>
        <td class="acts">
          {#if !examples.read}
            <!-- The browser is being asked what it keeps: nothing is offered yet. -->
          {:else if shown.kind === "coming"}
            <span class="coming" aria-live="polite" aria-atomic="true" data-testid="coming">
              <i style:width="{Math.round(shown.share * 100)}%"></i>{shown.words}
              <span class="hid">{study.title}</span>
            </span>
          {:else if shown.kind === "here"}
            <button data-kind="tool" onclick={() => void open(study)}
              >Open <span class="hid">{study.title}</span></button
            >
            <button
              data-kind="tool"
              title="Another copy as it was published, beside yours"
              onclick={() => void fresh(study)}
              >Fresh copy <span class="hid">of {study.title}</span></button
            >
          {:else}
            <button
              data-kind="form"
              disabled={!shown.network}
              title={shown.network ? undefined : NO_NETWORK}
              onclick={() => void get(study)}
              >Download <span class="hid">{study.title}</span></button
            >
            {#if !shown.network}<span class="why" data-testid="why-not">No network</span>{/if}
          {/if}
        </td>
      </tr>
      {#if wrong !== undefined}
        <tr class="wrong">
          <td colspan="6"><p role="alert"><Named text={wrong} /></p></td>
        </tr>
      {/if}
    {/each}
  </tbody>
</table>
<!-- Said to a reader of the screen as a status is. It is not given the role, so that the
     screen keeps one status, the line under the reader's projects, as every other screen has one. -->
<p class="said" aria-live="polite" aria-atomic="true" data-testid="examples-said">{said}</p>

<style>
  table {
    border-collapse: collapse;
    font-size: calc(14px * var(--ui-scale, 1));
    width: 100%;
  }
  thead th {
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    padding: 8px 12px;
    text-align: left;
    white-space: nowrap;
  }
  tbody th,
  tbody td {
    border-bottom: 1px solid var(--line);
    font-weight: 400;
    line-height: 1.4;
    padding: 9px 12px;
    text-align: left;
    vertical-align: top;
  }
  thead th.num,
  tbody td.num {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  /* The share of the width each column asks for, so that the five of the projects screen and
     the seven of the page stand in the same columns whichever studies they are. A column
     still gives way where its words need more than its share. */
  .project {
    width: 31%;
  }
  .work {
    width: 24%;
  }
  .data {
    width: 14%;
  }
  .licence {
    width: 10%;
  }
  .size {
    width: 6%;
  }
  .deeds {
    width: 15%;
  }
  .one {
    white-space: nowrap;
  }
  tbody th b,
  tbody th small {
    display: block;
  }
  tbody th b {
    font-size: calc(15.5px * var(--ui-scale, 1));
    font-weight: 600;
  }
  tbody th small {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  tbody td {
    color: var(--ink-2);
  }
  /* What can be done stands on one line, as wide as Open and Fresh copy are together. */
  td.acts {
    min-width: calc(172px * var(--ui-scale, 1));
    padding: 5px 4px 5px 12px;
    text-align: right;
    vertical-align: middle;
    white-space: nowrap;
  }
  .acts button {
    margin-left: 2px;
  }
  .why {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin-left: 8px;
  }
  /* A study on its way: the word, over a line that fills as it comes. */
  .coming {
    border-bottom: 2px solid var(--line-strong);
    color: var(--ink-2);
    display: inline-block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    padding: 0 0 5px;
    position: relative;
    text-align: left;
    width: calc(150px * var(--ui-scale, 1));
  }
  .coming i {
    background: var(--accent);
    bottom: -2px;
    height: 2px;
    left: 0;
    position: absolute;
  }
  tr.wrong td {
    padding: 8px 12px 10px;
  }
  tr.wrong p {
    color: var(--warning);
    margin: 0;
    max-width: 820px;
  }
  .said {
    color: var(--ink-2);
    font-size: calc(14px * var(--ui-scale, 1));
    margin: 8px 12px 0;
    min-height: 1.45em;
  }
  .hid {
    clip-path: inset(50%);
    height: 1px;
    overflow: hidden;
    position: absolute;
    white-space: nowrap;
    width: 1px;
  }
  @media (max-width: 1180px) {
    tbody th,
    tbody td,
    thead th {
      padding-left: 8px;
      padding-right: 8px;
    }
  }
</style>
