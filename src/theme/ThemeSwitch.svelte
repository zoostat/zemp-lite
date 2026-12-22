<script lang="ts">
  // The theme as a word (release 0.4.1, step 4; open decision #425, point 4, which revises
  // #146, #220 and #300 on the round switch with a sun and a moon): **Dark**, a view that is on
  // when the dark theme is, with the line of a chosen view under it. The same in the top bar
  // of a project, on the front page and on the projects screen. It is still a switch to a
  // screen reader, which hears "Dark theme, switch, on" or "off"; Space and Return turn it.
  import { switchTheme, theme } from "./theme.svelte";

  const dark = $derived(theme.name === "dark");
</script>

<button
  data-kind="view"
  role="switch"
  aria-checked={dark}
  aria-label="Dark theme"
  title={dark
    ? "The dark theme is on. Press for the light theme"
    : "The light theme is on. Press for the dark theme"}
  onclick={switchTheme}>Dark</button
>
