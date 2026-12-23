<script lang="ts">
  // What a foot says of the network and of the app's own keeping (release 0.4, step 18; open
  // decision #247, K2): that there is no network, while the browser says so, and everything
  // kept keeps working; and that a newer version has arrived, which this window takes up when
  // it is loaded again. Nothing is drawn while there is a network and no newer version.
  import { offline } from "./offline.svelte";

  let {
    before = null,
  }: {
    /** What is finished before the page is loaded again: a project's last writing. */
    before?: (() => Promise<void>) | null;
  } = $props();

  async function again(): Promise<void> {
    try {
      await before?.();
    } finally {
      window.location.reload();
    }
  }
</script>

{#if !offline.network}
  <span
    class="none"
    aria-live="polite"
    data-testid="no-network"
    title="There is no network. Zemp Lite goes on working from what this browser keeps: only an example project not yet downloaded needs the network."
    >No network</span
  >
{/if}
{#if offline.newer}
  <button
    data-kind="tool"
    data-fit
    type="button"
    data-testid="newer-version"
    title="A newer version of Zemp Lite has been fetched and is kept in this browser. This window goes on with its own until the page is loaded again."
    onclick={() => void again()}>Newer version ready: load again</button
  >
{/if}

<style>
  /* The words say it: no dot before them (release 0.4.1, step 4; open decision #425, point 4). */
  .none {
    align-items: center;
    color: var(--ink-2);
    display: inline-flex;
    flex: none;
    white-space: nowrap;
  }
</style>
