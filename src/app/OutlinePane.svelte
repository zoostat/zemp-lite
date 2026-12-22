<script lang="ts">
  // The Outline of a script (open decisions #178 and #203): its sections and subsections, each
  // with its line. A click on one brings its heading to the top of the script; the section the
  // cursor is in is marked; and each can be run, its statements with what they need.
  import type { Section } from "../editor/sections";

  let {
    sections,
    current,
    running,
    ongo,
    onrun,
  }: {
    sections: Section[];
    /** The line of the heading of the section the cursor is in, or `null`. */
    current: number | null;
    /** Whether a run is going: a section is not run meanwhile. */
    running: boolean;
    ongo: (section: Section) => void;
    onrun: (section: Section) => void;
  } = $props();
</script>

{#if sections.length === 0}
  <p class="none">
    This script has no sections. A comment written <span class="mono">// # Title</span> begins one,
    and <span class="mono">// ## Title</span> a subsection of it.
  </p>
{:else}
  <ul>
    {#each sections as section (section.line)}
      <li class:sub={section.level === 2} class:on={section.line === current}>
        <button
          class="go"
          data-kind="row"
          aria-current={section.line === current ? "location" : undefined}
          title="Go to line {section.line}"
          onclick={() => ongo(section)}
        >
          <span class="title">{section.title}</span>
          <span class="line mono">{section.line}</span>
        </button>
        <button
          class="run"
          data-kind="tool"
          data-sign
          aria-label="Run section {section.title}"
          title={running
            ? "A run is under way"
            : "Run this section: its statements, with what they need"}
          disabled={running}
          onclick={() => onrun(section)}>▶</button
        >
      </li>
    {/each}
  </ul>
{/if}

<style>
  .none {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    margin: 0;
    padding: 4px 14px 14px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 2px 8px 10px;
  }
  li {
    align-items: center;
    display: flex;
  }
  /* A section is a row of the list and its run a toolbar sign: the sheet of the controls
     draws both, the section the cursor is in by a line at its left (release 0.4.1, step 2;
     open decision #425). What is here lays the row out. */
  .go {
    align-items: baseline;
    display: flex;
    flex: 1;
    gap: 8px;
    min-width: 0;
    padding: 5px 8px;
  }
  li.sub .go {
    color: var(--ink-2);
    padding-left: 24px;
  }
  .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .line {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
  }
  /* The run of a section is shown while the pointer is on its row or the keys are on it. */
  .run {
    font-size: calc(12.5px * var(--ui-scale, 1));
    opacity: 0;
  }
  li:hover .run,
  .run:focus-visible {
    opacity: 1;
  }
</style>
