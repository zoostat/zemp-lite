<script lang="ts">
  // A picture file of the project, shown in the Plots place as it is (release 0.4.1, step 7;
  // open decision #394, point 2: **Open** shows a picture in Plots). It stands where the plots
  // of the runs stand, with its path in the place's row, until **Back to the plots** is
  // pressed or the place is left. The file is shown as a picture and nothing in it is run:
  // an SVG drawn this way runs no script of its own and fetches nothing.
  import { onDestroy } from "svelte";
  import Place from "../app/Place.svelte";
  import type { Workspace } from "../app/workspace-state.svelte";

  let { workspace }: { workspace: Workspace } = $props();

  const picture = $derived(workspace.picture);
  /** The picture's own width and height in pixels, once it is drawn. */
  let natural = $state<{ width: number; height: number } | null>(null);
  /** Whether the browser could not draw the file as a picture. */
  let broken = $state(false);
  $effect(() => {
    void picture?.url;
    natural = null;
    broken = false;
  });

  // Plots, pressed again after another place, shows the plots of the runs.
  onDestroy(() => workspace.closePicture());
</script>

{#snippet row()}
  <span class="path mono" data-testid="picture-path">{picture?.path}</span>
  <span class="about">
    a file of the project{#if natural !== null}, {natural.width} × {natural.height} pixels{/if}
  </span>
  <span class="gap"></span>
  <button data-kind="tool" onclick={() => workspace.closePicture()}>Back to the plots</button>
{/snippet}

<div class="viewer" data-testid="picture">
  <Place {workspace} name="Plots" bar={row}>
    <div class="stage">
      {#if picture !== null}
        {#if broken}
          <p class="none" role="alert">
            <span class="mono">{picture.path}</span> could not be drawn as a picture.
          </p>
        {:else}
          <img
            src={picture.url}
            alt="The picture {picture.path}"
            onload={(event) => {
              const drawn = event.currentTarget as HTMLImageElement;
              natural = { width: drawn.naturalWidth, height: drawn.naturalHeight };
            }}
            onerror={() => (broken = true)}
          />
        {/if}
      {/if}
    </div>
  </Place>
</div>

<style>
  .viewer {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  .path {
    color: var(--ink);
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .about {
    color: var(--ink-3);
    flex: none;
  }
  .gap {
    flex: 1;
  }
  /* The picture in the middle of the place, at its own size where it fits and smaller where
     it does not. A file drawn for a light page keeps its light ground in the dark theme. */
  .stage {
    align-items: center;
    display: flex;
    flex: 1;
    justify-content: center;
    min-height: 0;
    overflow: auto;
    padding: 18px;
  }
  img {
    background: #fff;
    border: 1px solid var(--line);
    max-height: 100%;
    max-width: 100%;
    object-fit: contain;
  }
  .none {
    color: var(--ink-2);
    margin: 0;
  }
</style>
