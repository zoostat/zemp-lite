<script lang="ts">
  // Check and Run (open decision #245): outlined, and Run the one filled control of the
  // window, which reads Stop while the engine runs. From release 0.3.2, step 8 (open decision
  // #263) they stand at the right end of Script's row, and Run alone at the end of Paper's,
  // and no longer in the top bar. Run names the keys that run the whole script, ⌘⇧↵: in
  // Script ⌘↵ runs the statement at the cursor.
  import { isMac } from "./mac";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    check = true,
  }: {
    workspace: Workspace;
    /** Whether **Check** stands before **Run**: in Script, where the script is written. */
    check?: boolean;
  } = $props();

  const mac = isMac();
</script>

{#if check}
  <button
    class="outlined"
    onclick={() => void workspace.check()}
    title="Check the script as Zeff does before it runs it; nothing is run"
    disabled={workspace.running || !workspace.ready}>Check</button
  >
{/if}
{#if workspace.running && workspace.status !== "checking"}
  <!-- While the engine runs, Run reads Stop: what has finished is kept (the design, 7.8). -->
  <button
    class="outlined filled"
    onclick={() => workspace.cancel()}
    title="Stop the run; what has finished is kept">Stop</button
  >
{:else}
  <button
    class="outlined filled"
    onclick={() => void workspace.run()}
    aria-label="Run"
    title="Run the script · ⌘⇧↵ (Ctrl in place of ⌘ on Windows and Linux)"
    aria-keyshortcuts="Meta+Shift+Enter Control+Shift+Enter"
    disabled={workspace.running || !workspace.ready}
    >Run <kbd class="mono" aria-hidden="true">{mac ? "⌘⇧↵" : "Ctrl ⇧ ↵"}</kbd></button
  >
{/if}

<style>
  .outlined {
    align-items: center;
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: 8px;
    color: var(--ink);
    cursor: pointer;
    display: inline-flex;
    flex: none;
    font: inherit;
    font-weight: 700;
    gap: 7px;
    height: 28px;
    padding: 0 12px;
    white-space: nowrap;
  }
  .outlined:hover:not(:disabled) {
    border-color: var(--accent);
  }
  .outlined:disabled {
    color: var(--ink-3);
    cursor: default;
  }
  .outlined:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .filled {
    background: var(--button);
    border-color: var(--button);
    color: var(--button-ink);
  }
  .filled kbd {
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    opacity: 0.85;
  }
  .filled:hover:not(:disabled) {
    background: var(--accent-hover);
    border-color: var(--accent-hover);
  }
  .filled:disabled {
    color: var(--button-ink);
    opacity: 0.55;
  }
  @media (pointer: coarse) {
    .outlined {
      height: 32px;
    }
  }
</style>
