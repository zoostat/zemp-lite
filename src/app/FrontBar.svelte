<script lang="ts">
  // The top bar of the loading and project screens (the design guide, section 9; open
  // decision #220, items 3 and 4): the mark and the name with the version, what a screen puts
  // at the right, and the theme's word, Dark. Alpha is said once, after the version, and the
  // strip that said it under the bar is gone (release 0.4.1, step 4; open decision #425).
  import type { Snippet } from "svelte";
  import Logo from "../theme/Logo.svelte";
  import Name from "../theme/Name.svelte";
  import ThemeSwitch from "../theme/ThemeSwitch.svelte";
  import { VERSION, staged } from "./version";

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
    <span class="version" data-testid="version">{staged(VERSION)}</span>
  </span>
  <span class="gap"></span>
  {@render children?.()}
  <ThemeSwitch />
</header>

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
  .version {
    color: var(--ink-3);
    font-size: calc(13px * var(--ui-scale, 1));
    font-weight: 500;
  }
  .gap {
    flex: 1;
  }
</style>
