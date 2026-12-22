<script lang="ts">
  // The command palette: a box to type in and the commands that match, chosen with the arrow
  // keys and Enter, or with the pointer; Escape closes it.
  import { matching, type Command } from "./commands";
  import Named from "../theme/Named.svelte";

  let { commands, onclose }: { commands: Command[]; onclose: () => void } = $props();

  let typed = $state("");
  let chosen = $state(0);
  const listed = $derived(matching(commands, typed));

  function key(event: KeyboardEvent): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      chosen = listed.length === 0 ? 0 : (chosen + step + listed.length) % listed.length;
    } else if (event.key === "Enter") {
      event.preventDefault();
      const command = listed[chosen];
      if (command !== undefined) run(command);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onclose();
    }
  }

  function run(command: Command): void {
    onclose();
    command.run();
  }

  function focus(node: HTMLInputElement): void {
    node.focus();
  }
</script>

<!-- A press outside the box closes the palette; the keyboard closes it with Escape. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" onclick={(event) => event.target === event.currentTarget && onclose()}>
  <div class="box" role="dialog" aria-modal="true" aria-label="Commands">
    <input
      data-kind="field"
      data-fit
      use:focus
      bind:value={typed}
      oninput={() => (chosen = 0)}
      onkeydown={key}
      placeholder="Type a command"
      role="combobox"
      aria-label="Type a command"
      aria-expanded="true"
      aria-controls="palette-list"
      aria-activedescendant={listed.length > 0 ? `palette-${chosen}` : undefined}
      autocomplete="off"
      spellcheck="false"
    />
    <ul id="palette-list" role="listbox" aria-label="Commands">
      {#each listed as command, at (command.name)}
        <!-- The keyboard chooses from the box above; the list answers the pointer. -->
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <li
          id="palette-{at}"
          role="option"
          data-kind="item"
          aria-selected={at === chosen}
          onclick={() => run(command)}
          onpointermove={() => (chosen = at)}
        >
          <span><Named text={command.name} /></span>
          {#if command.hint}<em><Named text={command.hint} /></em>{/if}
        </li>
      {:else}
        <li class="none">No command of that name.</li>
      {/each}
    </ul>
  </div>
</div>

<style>
  .veil {
    align-items: flex-start;
    background: rgba(20, 20, 30, 0.18);
    display: flex;
    inset: 0;
    justify-content: center;
    padding-top: 90px;
    position: fixed;
    z-index: 20;
  }
  /* The box has the one corner and the shadow of a menu (release 0.4.1, step 2; open
     decision #425, point 2). */
  .box {
    background: var(--window);
    border: 1px solid var(--line-strong);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    overflow: hidden;
    width: min(560px, 92%);
  }
  /* The field is the head of the box: as wide as it, with the box's edge for its own on three
     sides and a hairline under it, and set larger than a field of a form. The sheet of the
     controls shows its focus on its edge. */
  input {
    border-radius: 0;
    border-width: 0 0 1px;
    font-size: calc(15px * var(--ui-scale, 1));
    height: auto;
    padding: 14px 16px;
    width: 100%;
  }
  ul {
    list-style: none;
    margin: 0;
    max-height: 360px;
    overflow: auto;
    padding: 6px 0;
  }
  /* A command is a choice of a menu, drawn by the sheet, which gives the one the arrow keys
     are on the ground the pointer gives; it stands under the field's words. */
  li {
    cursor: pointer;
    gap: 12px;
    justify-content: space-between;
    padding: 0 16px;
  }
  li em {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-style: normal;
  }
  li.none {
    color: var(--ink-3);
    cursor: default;
    padding: 8px 16px;
  }
</style>
