<script lang="ts">
  // The theme as a switch without words (release 0.4, step 15; open decision #300, point 8, and
  // the owner's answer to question 2 of the release): a pill with a sun at its left and a moon
  // at its right, its knob sliding over the one not in use, so that the icon left showing is
  // the theme in use, the sun in light and the moon in dark; the track darkens with the dark
  // theme, being drawn in its tokens. The same in the top bar of a project, on the front page and on the projects screen.
  // A screen reader hears "Dark theme, switch, on" or "off".
  import { switchTheme, theme } from "./theme.svelte";

  const dark = $derived(theme.name === "dark");
</script>

<button
  class="pill"
  class:dark
  data-kind="switch"
  role="switch"
  aria-checked={dark}
  aria-label="Dark theme"
  title={dark
    ? "The dark theme is on. Click for the light theme"
    : "The light theme is on. Click for the dark theme"}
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
    border-radius: var(--corner);
    box-sizing: border-box;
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
    top: 5px;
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
  /* The knob over the one not in use: over the moon in light, over the sun in dark. It has
     the one corner of the controls and a hairline where it had a shadow (release 0.4.1,
     step 2; open decision #425). */
  .knob {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-sizing: border-box;
    height: 20px;
    left: 26px;
    position: absolute;
    top: 2px;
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
