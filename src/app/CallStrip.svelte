<script lang="ts">
  // The strip at the foot of the script, while a call is written (release 0.5, step 38; open
  // decision #404, point 6): the call's usage, the argument being written underlined and
  // those written ticked (step 39), and under it what the function does and the key that
  // hides the strip. It lies over the last
  // two lines in view, so that the script does not change size; the line being written is
  // kept above it by the editor (`signature.ts`).
  import type { Usage } from "../editor/signature";
  import { lineOf, signsIn } from "../editor/strip";

  let {
    usage,
    height = $bindable(0),
  }: {
    usage: Usage;
    /** How much of the script's foot it lies over, in pixels. */
    height?: number;
  } = $props();

  let wide = $state(0);
  /** The width of a hundred characters of the usage's face. */
  let hundred = $state(0);
  const room = $derived(
    wide > 0 && hundred > 0 ? Math.floor((100 * wide) / hundred) : Number.POSITIVE_INFINITY,
  );
  const line = $derived(lineOf(usage, room));
</script>

<div
  class="strip"
  role="note"
  aria-label="The usage of the call"
  data-testid="usage"
  bind:offsetHeight={height}
>
  <div class="inner">
    <div class="usage mono" bind:clientWidth={wide}>
      <span class="probe" aria-hidden="true" bind:offsetWidth={hundred}
      ></span>{#each signsIn(line.before) as piece, at (at)}{#if piece.tick === null}{piece.text}{:else}<span
            class="tick"
            data-tick={piece.tick}>{piece.text}</span
          >{/if}{/each}<span class="now" data-testid="usage-now">{line.now}</span
      >{#each signsIn(line.after) as piece, at (at)}{#if piece.tick === null}{piece.text}{:else}<span
            class="tick"
            data-tick={piece.tick}>{piece.text}</span
          >{/if}{/each}
    </div>
    <div class="says">
      <span class="summary" data-testid="usage-summary">{usage.summary}</span>
      <span class="key">Esc hides this</span>
    </div>
  </div>
</div>

<style>
  .strip {
    background: var(--window);
    border-top: 1px solid var(--line-strong);
    bottom: 0;
    left: 0;
    padding: 5px 0 6px;
    position: absolute;
    right: 0;
    /* Over the results under the code, and under the list of names. */
    z-index: 5;
  }
  /* As wide as the script, with its notes (`.sheet` of the place). */
  .inner {
    margin: 0 auto;
    max-width: calc(920px * var(--code-scale, 1) + 62px + var(--zemp-margin, 0px));
    padding: 0 18px;
  }
  .usage {
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-ligatures: none;
    line-height: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: pre;
  }
  .probe {
    display: inline-block;
    height: 0;
    position: absolute;
    visibility: hidden;
    width: 100ch;
  }
  .now {
    color: var(--accent);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .tick[data-tick="written"] {
    color: var(--ok);
  }
  .tick[data-tick="wrong"] {
    color: var(--error);
  }
  .says {
    color: var(--ink-2);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 18px;
    line-height: 20px;
  }
  .summary {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .key {
    color: var(--ink-3);
    flex: none;
  }
</style>
