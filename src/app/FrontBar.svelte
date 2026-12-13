<script lang="ts">
  // The top bar of the loading and project screens (the design guide, section 9; open
  // decision #220, items 3 and 4): the mark and the drawn name with the version, what a screen
  // puts at the right, and the theme's sun-and-moon switch (release 0.4, step 15); under it the
  // alpha notice, as a thin strip.
  import type { Snippet } from "svelte";
  import Logo from "../theme/Logo.svelte";
  import Name from "../theme/Name.svelte";
  import ThemeSwitch from "../theme/ThemeSwitch.svelte";
  import { ENGINE, VERSION, shown } from "./version";

  let {
    heading = false,
    children,
  }: {
    /** Whether the name is the screen's heading: so on the project screen, which has no other. */
    heading?: boolean;
    children?: Snippet;
  } = $props();
</script>

<header class="bar-top">
  <span class="brand">
    <Logo size={28} />
    {#if heading}
      <h1 class="name"><Name /></h1>
    {:else}
      <span class="name"><Name /></span>
    {/if}
    <span class="version" data-testid="version">{shown(VERSION)}</span>
  </span>
  <span class="gap"></span>
  {@render children?.()}
  <ThemeSwitch />
</header>
<p class="alphabar">
  <span class="pill" data-testid="alpha">alpha</span>
  The first public preview: much is still to come, and what is here will change. Every result is the released
  Zeff {ENGINE} engine's own.
</p>

<style>
  .bar-top {
    align-items: center;
    background: var(--window);
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    gap: 16px;
    padding: 12px 32px;
  }
  .brand {
    align-items: center;
    display: flex;
    gap: 10px;
  }
  .name {
    font:
      600 21px/1 "Newsreader",
      serif;
    margin: 0;
  }
  /* The badge in a bar is 11 pixels (the design guide, "The name drawn"). */
  .name :global(.lite) {
    font-size: calc(11px * var(--ui-scale, 1));
    top: -0.4em;
  }
  .version {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    font-weight: 500;
  }
  .gap {
    flex: 1;
  }
  .alphabar {
    background: var(--accent-soft);
    border-bottom: 1px solid var(--line);
    color: var(--ink);
    flex: none;
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 8px 32px;
  }
  .pill {
    background: var(--window);
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    border-radius: 999px;
    color: var(--accent);
    display: inline-block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin-right: 6px;
    padding: 0 9px;
  }
</style>
