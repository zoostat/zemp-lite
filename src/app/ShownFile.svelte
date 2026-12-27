<script lang="ts">
  // The file a place shows, first in the place's own bar, with whether it is saved (release
  // 0.5, step 9; open decision #476, point 2): the script in Script, the paper's writing, its
  // settings or its references in Paper. Until 0.5 the top bar named it, in every place.
  // Resting over it gives its folder too.
  import type { Workspace } from "./workspace-state.svelte";

  let { workspace, path }: { workspace: Workspace; path: string } = $props();

  const buffer = $derived(workspace.buffers[path]);
  const state = $derived(
    buffer?.readOnly ? "read only" : buffer === undefined || buffer.saved ? "saved" : "saving",
  );
</script>

<span class="shown" data-testid="shown-file" title={path}
  ><span class="name mono">{path.split("/").at(-1)}</span>
  <span class="state">{state}</span></span
>

<style>
  /* The name gives way first where the bar has no room: its end is cut. */
  .shown {
    align-items: baseline;
    display: flex;
    flex: 0 1 auto;
    gap: 8px;
    min-width: 0;
    padding: 0 8px 0 4px;
    white-space: nowrap;
  }
  .name {
    color: var(--ink);
    font-size: calc(13px * var(--ui-scale, 1));
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .state {
    color: var(--ink-3);
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
</style>
