<script lang="ts">
  // Check and Run (open decision #245): outlined, and Run the one filled control of the
  // window, which reads Stop while the engine runs. From release 0.3.2, step 8 (open decision
  // #263) they stand at the right end of Script's row, and Run alone at the end of Paper's,
  // and no longer in the top bar. Run's tooltip names the keys that run the whole script,
  // ⌘⇧↵ (release 0.4.1, step 4: no key sign inside a button); in Script ⌘↵ runs the statement
  // at the cursor. A greyed button says why in its tooltip. From release 0.4.1, step 2 (open decision
  // #425, point 1) Check is a toolbar button, and Run is filled only while there is something
  // to run: once the script and its results agree it is a quiet button in a hairline box.
  import { footedOf, footRun, toRun } from "./foot";
  import { isMac } from "./mac";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    check = true,
    run = true,
  }: {
    workspace: Workspace;
    /**
     * Whether **Check** stands before **Run**, and whether **Run** stands at all: each is a
     * switch of Settings → Bars (release 0.4.1, step 15; open decision #403, point 9). With
     * Run off a run is still asked by ⌘⇧↵ and stopped from ⌘K, as in the places with no Run.
     */
    check?: boolean;
    run?: boolean;
  } = $props();

  const mac = isMac();
  const needed = $derived(toRun(footRun(footedOf(workspace)).state));
</script>

{#if check}
  <button
    data-kind="tool"
    onclick={() => void workspace.check()}
    title={workspace.running
      ? workspace.status === "checking"
        ? "A check is under way"
        : "A run is under way"
      : !workspace.ready
        ? "The engine is still starting"
        : "Check the script as Zeff does before it runs it. Nothing is run"}
    disabled={workspace.running || !workspace.ready}>Check</button
  >
{/if}
{#if !run}
  <!-- Run is switched off in Settings → Bars: its keys and its line in ⌘K remain. -->
{:else if workspace.running && workspace.status !== "checking"}
  <!-- While the engine runs, Run reads Stop: what has finished is kept (the design, 7.8). -->
  <button
    data-kind="filled"
    onclick={() => workspace.cancel()}
    title="Stop the run. What has finished is kept">Stop</button
  >
{:else}
  <button
    data-kind={needed ? "filled" : "form"}
    data-testid="run"
    onclick={() => void workspace.run()}
    aria-label="Run"
    title={workspace.running
      ? "A check is under way"
      : !workspace.ready
        ? "The engine is still starting"
        : `Run the script · ${mac ? "⌘⇧↵" : "Ctrl ⇧ ↵"}`}
    aria-keyshortcuts="Meta+Shift+Enter Control+Shift+Enter"
    disabled={workspace.running || !workspace.ready}>Run</button
  >
{/if}
