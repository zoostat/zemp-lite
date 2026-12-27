<script lang="ts">
  // The theme as a switch with a sun and a moon, the switch of 0.4 again (release 0.5, step 8;
  // open decision #457, which amends #425, point 4, for this switch alone): a pill with a sun
  // at its left and a moon at its right, its knob over the one not in use, so that the picture
  // left showing is the theme in use; the track is drawn in the theme's own colours. The same
  // in the top bar of a project, on the front page and on the projects screen. It is the one
  // pill of Zemp Lite. Its focus is its own edge turned into a 2 px line, which the sheet of
  // the controls draws (#425, point 3). A screen reader hears "Dark theme, switch, on" or
  // "off"; Space and Return turn it.
  import { switchTheme, theme } from "./theme.svelte";

  const dark = $derived(theme.name === "dark");
</script>

<button
  class="pill"
  data-kind="switch"
  class:dark
  role="switch"
  aria-checked={dark}
  aria-label="Dark theme"
  title={dark
    ? "The dark theme is on. Press for the light theme"
    : "The light theme is on. Press for the dark theme"}
  onclick={switchTheme}
>
  <svg class="sun" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="4.2" />
    <path
      d="M12 2.8v2.2M12 19v2.2M2.8 12h2.2M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6"
    />
  </svg>
  <svg class="moon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z" />
  </svg>
  <span class="knob" aria-hidden="true"></span>
</button>

<style>
  .pill {
    background: var(--soft);
    border: 1px solid var(--line-strong);
    border-radius: 999px;
    box-sizing: border-box;
    cursor: pointer;
    flex: none;
    height: 26px;
    margin: 0;
    padding: 0;
    position: relative;
    transition: background-color 0.15s;
    width: 50px;
  }
  svg {
    fill: none;
    height: 14px;
    position: absolute;
    stroke-linecap: round;
    stroke-width: 1.8;
    top: calc(50% - 7px);
    width: 14px;
  }
  .sun {
    color: var(--warning);
    left: 5px;
    stroke: currentColor;
  }
  .sun circle {
    fill: currentColor;
  }
  .moon {
    color: var(--ink-2);
    right: 5px;
  }
  .moon path {
    fill: currentColor;
  }
  /* The knob over the one not in use: over the moon in light, over the sun in dark. */
  .knob {
    background: var(--window);
    border-radius: 50%;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.25);
    height: 20px;
    left: 26px;
    position: absolute;
    top: calc(50% - 10px);
    transition: left 0.15s;
    width: 20px;
  }
  .pill.dark .knob {
    background: var(--ink-3);
    left: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .pill,
    .knob {
      transition: none;
    }
  }
</style>
