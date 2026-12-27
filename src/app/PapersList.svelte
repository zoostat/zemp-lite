<script lang="ts">
  // Paper with no paper open, laid out as the projects screen (release 0.5, step 10; open
  // decision #476, point 4): **New paper** at the left, and at the right the papers a person
  // wrote, each with its title, its file, its template, its size and when it changed. What a
  // paper is, is said by Help and by the tooltip of **New paper**.
  import type { Snippet } from "svelte";
  import { PAPERS } from "../paper/place";
  import { changedAt } from "./all-files";
  import { size } from "./format";
  import {
    papersCount,
    papersWritten,
    saidOf,
    withoutSettings,
    type PaperFile,
    type Said,
  } from "./papers-list";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    naming,
    onnew,
  }: {
    workspace: Workspace;
    /** The line that asks the new paper's name, while it is asked; `null` while it is not. */
    naming: Snippet | null;
    onnew: () => void;
  } = $props();

  const papers = $derived(papersWritten(workspace.tree));
  const others = $derived(
    withoutSettings(
      workspace.tree,
      new Set(workspace.paperWriters.flatMap((writer) => writer.files)),
    ),
  );
  const now = Date.now();

  // What the settings of each paper say. The list is drawn once they are read, so that no
  // title comes in after its row; a later reading replaces an earlier one, never the reverse.
  let rows = $state<{ paper: PaperFile; said: Said }[] | null>(null);
  let begun = 0;
  $effect(() => {
    const listed = papers;
    const reading = ++begun;
    void Promise.all(
      listed.map(async (paper) => ({
        paper,
        said: saidOf(paper.path, await textOf(paper.settings)),
      })),
    ).then((read) => {
      if (reading === begun) rows = read;
    });
  });
  /** A settings file's text: as it is typed, where the window has it open, or as it is kept. */
  async function textOf(path: string): Promise<string> {
    const buffer = workspace.buffers[path];
    if (buffer?.loaded) return buffer.text;
    try {
      return (await workspace.project.readText(path)) ?? "";
    } catch {
      return "";
    }
  }

  const open = (path: string) => void workspace.open(path);
  /** A press on a row, away from its buttons, opens its paper. */
  function rowPressed(event: MouseEvent, path: string): void {
    if ((event.target as Element).closest("button") === null) open(path);
  }
</script>

<section class="none" aria-label="No paper is open">
  <section class="side" aria-label="Start">
    <h2 class="over">Start</h2>
    {#if naming !== null}
      {@render naming()}
    {:else}
      <button
        class="act"
        data-kind="row"
        title="A paper is a Typst file, written beside its page. It sets the tables and figures the scripts of the project export."
        onclick={onnew}
      >
        <span class="what">New paper</span>
        <span class="about"
          >An empty paper on the Article template, in the folder <span class="mono">{PAPERS}</span
          ></span
        >
      </button>
    {/if}
  </section>
  <section class="main" aria-labelledby="papers-heading">
    <h2 id="papers-heading">Imported from the project</h2>
    <p class="sub" data-testid="papers-count">
      {#if rows === null}&nbsp;{:else}{papersCount(rows.length)}{/if}
    </p>
    {#if rows !== null && rows.length > 0}
      <table>
        <thead>
          <tr>
            <th scope="col">Paper</th>
            <th scope="col">Template</th>
            <th scope="col" class="num">Size</th>
            <th scope="col">Changed</th>
            <th scope="col"><span class="hid">What can be done</span></th>
          </tr>
        </thead>
        <tbody>
          {#each rows as { paper, said } (paper.path)}
            <!-- The keyboard opens a paper by its name or by Open; the row answers the pointer. -->
            <tr
              data-testid="paper-row"
              data-path={paper.path}
              onclick={(event) => rowPressed(event, paper.path)}
            >
              <th scope="row">
                <button
                  class="name"
                  data-kind="row"
                  title={said.title}
                  onclick={() => open(paper.path)}
                >
                  <b>{said.title}</b>
                  <small class="mono">{paper.path}</small>
                </button>
              </th>
              <td>{said.template}</td>
              <td class="num">{size(paper.size)}</td>
              <td>{changedAt(paper.changed, now)}</td>
              <td class="acts"
                ><button data-kind="tool" onclick={() => open(paper.path)}
                  >Open <span class="hid">{said.title}</span></button
                ></td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
    {#if rows !== null && others.length > 0}
      <p class="others" data-testid="papers-others">
        {others.length === 1 ? "Not listed, since it has" : "Not listed, since they have"} no settings
        file: <span class="mono">{others.join(", ")}</span>. Open {others.length === 1
          ? "it"
          : "them"} from Files, in <b>Projects ▾</b>.
      </p>
    {/if}
  </section>
</section>

<style>
  /* The two columns of the projects screen (`Welcome.svelte`): each moves by itself where it
     is long. */
  .none {
    display: grid;
    flex: 1;
    grid-template-columns: 260px minmax(0, 1fr);
    min-height: 0;
  }
  .side {
    background: color-mix(in srgb, var(--softer) 88%, transparent);
    border-right: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    overflow: auto;
    padding: 22px 18px 16px;
  }
  .side > :global(*) {
    flex: none;
  }
  .over {
    color: var(--ink-2);
    font: inherit;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0 0 6px;
  }
  .act {
    display: block;
    padding: 9px 12px;
    text-align: left;
    width: 100%;
  }
  .what {
    display: block;
    font-size: calc(14.5px * var(--ui-scale, 1));
    font-weight: 700;
  }
  .about {
    color: var(--ink-2);
    display: block;
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.4;
    text-wrap: balance;
  }
  .main {
    box-sizing: border-box;
    min-height: 0;
    min-width: 0;
    overflow: auto;
    padding: 24px 32px 20px;
  }
  #papers-heading {
    font:
      500 30px/1.1 "Newsreader",
      serif;
    margin: 0 0 4px;
  }
  .sub {
    color: var(--ink-2);
    font-size: calc(14px * var(--ui-scale, 1));
    margin: 0 0 14px;
  }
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
    padding: 10px 12px;
    text-align: left;
    white-space: nowrap;
  }
  thead th.num,
  tbody td.num {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover > * {
    background: var(--soft);
  }
  /* The title takes the room the other columns leave, and is cut where it has too little. */
  tbody th {
    max-width: 0;
    padding: 4px 6px;
    width: 100%;
  }
  .name {
    display: block;
    min-height: 0;
    padding: 6px;
    text-align: left;
    width: 100%;
  }
  .name b,
  .name small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name b {
    font-size: calc(15.5px * var(--ui-scale, 1));
    font-weight: 600;
  }
  .name small {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  td.acts {
    padding-right: 4px;
    text-align: right;
  }
  .others {
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
    line-height: 1.5;
    margin: 14px 12px 0;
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
    .none {
      grid-template-columns: 236px minmax(0, 1fr);
    }
    .main {
      padding: 20px 20px 16px;
    }
    tbody td,
    thead th {
      padding-left: 8px;
      padding-right: 8px;
    }
  }
</style>
