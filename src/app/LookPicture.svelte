<script lang="ts">
  // A look of a table's lines as Typst sets it (release 0.4.1, step 17b; open decision #437,
  // revamped, point 7): the picture the build made of a small table in that look, with the
  // app's own Typst, drawn in the colour of the words beside it as a piece of notation is
  // (`MathPicture.svelte`). A point of the picture is a pixel, so its lines are as thick as
  // the look writes them. Until the pictures have been fetched, with Typst, its room is empty.
  import { drawn } from "../paper/math/pictures";
  import { pictures } from "../paper/math/pictures.svelte";
  import type { Look } from "../paper/tables/changes";
  import { lookKey } from "../paper/tables/looks";

  let { look }: { look: Look } = $props();

  const picture = $derived(pictures.named(lookKey(look)));
  const how = $derived(
    picture === null ? null : drawn(picture, pictures.size, { letters: pictures.size }),
  );
</script>

<span class="room" aria-hidden="true" data-testid="look-picture" data-look={look}>
  {#if how !== null}
    <span
      class="set"
      style:font-size="{how.letters}px"
      style:width={how.width}
      style:height={how.height}
      style:--shape={how.shape}
    ></span>
  {/if}
</span>

<style>
  /* The room of a picture: the four are of one size, and the names beside them stand in a line. */
  .room {
    align-items: center;
    display: inline-flex;
    flex: none;
    height: 28px;
    justify-content: center;
    width: 46px;
  }
  /* Typst's picture is the shape through which the colour of the words shows. */
  .set {
    -webkit-mask: var(--shape) center / 100% 100% no-repeat;
    background-color: currentColor;
    display: block;
    flex: none;
    mask: var(--shape) center / 100% 100% no-repeat;
  }
</style>
