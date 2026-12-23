<script lang="ts">
  // **Typst and LaTeX** (release 0.4.1, step 16b; open decision #437, point 1 of the revamp):
  // a page of the words of an equation in LaTeX beside those of Typst, each row with its
  // result as Typst sets it. It is opened from Insert and from the equation's bar. Nothing
  // here converts a formula: one from a LaTeX paper is written again in Typst's words.
  import MathPicture from "./MathPicture.svelte";
  import { ROWS } from "../paper/math/pieces";

  let { onclose }: { onclose: () => void } = $props();

  let dialog = $state<HTMLElement | null>(null);
  $effect(() => {
    dialog?.focus();
  });
</script>

<div class="veil" role="presentation" onclick={onclose}></div>
<div
  class="window"
  role="dialog"
  aria-modal="true"
  aria-label="Typst and LaTeX"
  data-testid="typst-latex"
  tabindex="-1"
  bind:this={dialog}
  onkeydown={(event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onclose();
    }
  }}
>
  <header>
    <h2>Typst and LaTeX</h2>
    <button data-kind="tool" onclick={onclose}>Close</button>
  </header>
  <p class="about">
    Paper's equations are written in Typst's words. A formula from a LaTeX paper is written again in
    them: nothing here converts it.
  </p>
  <table>
    <thead>
      <tr>
        <th scope="col">LaTeX</th>
        <th scope="col">Typst</th>
        <th scope="col">As Typst sets it</th>
      </tr>
    </thead>
    <tbody>
      {#each ROWS as row, index (index)}
        <tr>
          <td><code>{row.latex}</code></td>
          <td><code>{row.typst}</code></td>
          <td class="set"
            >{#if row.sets !== null}<MathPicture text={row.sets} letters={15} scaled />{/if}</td
          >
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .veil {
    background: rgb(0 0 0 / 0.25);
    inset: 0;
    position: fixed;
    z-index: 40;
  }
  /* The window scrolls as a whole, under its heading: the arrow keys move it. */
  .window {
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-shadow: var(--menu-shadow);
    box-sizing: border-box;
    left: 50%;
    max-height: 84vh;
    max-width: 92vw;
    outline: none;
    overflow: auto;
    padding: 0 18px 16px;
    position: fixed;
    top: 8vh;
    transform: translateX(-50%);
    width: 860px;
    z-index: 41;
  }
  header {
    align-items: center;
    background: var(--window);
    display: flex;
    gap: 12px;
    justify-content: space-between;
    padding: 12px 0 8px;
    position: sticky;
    top: 0;
    z-index: 1;
  }
  h2 {
    font-size: calc(15px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  .about {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.5;
    margin: 0 0 8px;
  }
  table {
    border-collapse: collapse;
    font-size: calc(13px * var(--ui-scale, 1));
    width: 100%;
  }
  th {
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-2);
    font-weight: 500;
    padding: 6px 20px 6px 0;
    text-align: left;
    white-space: nowrap;
  }
  td {
    border-bottom: 1px solid var(--line);
    padding: 6px 20px 6px 0;
    vertical-align: middle;
  }
  /* What is to be typed is shown key by key: the face joins no two signs into one. */
  code {
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-ligatures: none;
    overflow-wrap: anywhere;
  }
  .set {
    color: var(--ink);
    line-height: 0;
  }
</style>
