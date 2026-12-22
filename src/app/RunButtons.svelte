<script lang="ts">
  // Check and Run (open decision #245): outlined, and Run the one filled control of the
  // window, which reads Stop while the engine runs. From release 0.3.2, step 8 (open decision
  // #263) they stand at the right end of Script's row, and Run alone at the end of Paper's,
  // and no longer in the top bar. Run names the keys that run the whole script, ⌘⇧↵: in
  // Script ⌘↵ runs the statement at the cursor. From release 0.4.1, step 2 (open decision
  // #425, point 1) Check is a toolbar button, and Run is filled only while there is something
  // to run: once the script and its results agree it is a quiet button in a hairline box.
  import { footedOf, footRun, toRun } from "./foot";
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
  const needed = $derived(toRun(footRun(footedOf(workspace)).state));
</script>

{#if check}
  <button
    data-kind="tool"
    onclick={() => void workspace.check()}
    title="Check the script as Zeff does before it runs it; nothing is run"
    disabled={workspace.running || !workspace.ready}>Check</button
  >
{/if}
{#if workspace.running && workspace.status !== "checking"}
  <!-- While the engine runs, Run reads Stop: what has finished is kept (the design, 7.8). -->
  <button
    data-kind="filled"
    onclick={() => workspace.cancel()}
    title="Stop the run; what has finished is kept">Stop</button
  >
{:else}
  <button
    data-kind={needed ? "filled" : "form"}
    data-testid="run"
    onclick={() => void workspace.run()}
    aria-label="Run"
    title="Run the script · ⌘⇧↵ (Ctrl in place of ⌘ on Windows and Linux)"
    aria-keyshortcuts="Meta+Shift+Enter Control+Shift+Enter"
    disabled={workspace.running || !workspace.ready}
    >Run <kbd class="mono" aria-hidden="true">{mac ? "⌘⇧↵" : "Ctrl ⇧ ↵"}</kbd></button
  >
{/if}

<style>
  kbd {
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 400;
    opacity: 0.85;
  }
</style>
