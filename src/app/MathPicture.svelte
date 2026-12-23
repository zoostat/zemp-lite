<script lang="ts">
  // A piece of notation as Typst sets it (release 0.4.1, step 16b; open decision #437, point 9
  // of the revamp): the picture the build made of it with the app's own Typst, drawn in the
  // colour of the words around it, so that one picture serves both themes. Until the pictures
  // have been fetched, with Typst, the piece is shown by the Typst it writes.
  import { drawn } from "../paper/math/pictures";
  import { pictures } from "../paper/math/pictures.svelte";
  import { onOneLine } from "../paper/math/pieces";

  let {
    text,
    apart = false,
    letters = 14,
    high,
    wide,
    inLine = false,
    scaled = false,
  }: {
    /** The Typst that is set. */
    text: string;
    /** Whether it is set apart, on lines of its own, and not in the line of a sentence. */
    apart?: boolean;
    /** The size of its letters in pixels, where there is room for that. */
    letters?: number;
    /** The most it may be high and wide, in pixels: it is drawn smaller where it would be more. */
    high?: number;
    wide?: number;
    /** Whether it stands among words, its line running with theirs. */
    inLine?: boolean;
    /** Whether it grows with the size of the interface's text. */
    scaled?: boolean;
  } = $props();

  const picture = $derived(pictures.of(apart, text));
  const how = $derived(
    picture === null ? null : drawn(picture, pictures.size, { letters, high, wide }),
  );
</script>

{#if how !== null}
  <span
    class="set"
    aria-hidden="true"
    style:font-size={scaled ? `calc(${how.letters}px * var(--ui-scale, 1))` : `${how.letters}px`}
    style:width={how.width}
    style:height={how.height}
    style:vertical-align={inLine ? how.lowered : null}
    style:--shape={how.shape}
  ></span>
{:else}
  <code class="words" aria-hidden="true">{onOneLine(text)}</code>
{/if}

<style>
  /* Typst's picture is the shape through which the colour of the words shows. */
  .set {
    -webkit-mask: var(--shape) center / 100% 100% no-repeat;
    background-color: currentColor;
    display: inline-block;
    flex: none;
    mask: var(--shape) center / 100% 100% no-repeat;
  }
  .words {
    font-family: "JetBrains Mono", ui-monospace, Menlo, monospace;
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
