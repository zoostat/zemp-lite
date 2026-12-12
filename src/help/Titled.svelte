<script lang="ts">
  // A title of the engine's that sets code between backticks, as some of the language's do
  // ("`for` loops", "Functions with `fn`"): its words in the app's type, its code in the
  // code's, without the backticks (release 0.4, step 4).
  import { pieces } from "./read";

  let { text }: { text: string } = $props();
</script>

{#each pieces(text) as piece, at (at)}{#if piece.kind === "code" || piece.kind === "call"}<code
      class="mono">{piece.text}</code
    >{:else}{piece.text}{/if}{/each}
