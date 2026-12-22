<script lang="ts">
  // The size of code text: A−, the size, A+ (open decision #245). From release 0.3.2, step 8
  // (open decision #263) it stands in the rows of the places that edit code, Script and
  // Paper, and no longer in the top bar; the size itself is this browser's, as before.
  import { CODE_SIZES } from "../theme/codesize";
  import { codeLarger, codeSize, codeSmaller } from "../theme/codesize.svelte";

  const smallest = CODE_SIZES[0];
  const largest = CODE_SIZES[CODE_SIZES.length - 1];
</script>

<span class="sizes" role="group" aria-label="Code text size">
  <button
    data-kind="tool"
    onclick={codeSmaller}
    disabled={codeSize.px === smallest}
    title={codeSize.px === smallest ? "This is the smallest size" : undefined}
    aria-label="Smaller code text">A−</button
  >
  <span aria-live="polite">{codeSize.px}</span>
  <button
    data-kind="tool"
    onclick={codeLarger}
    disabled={codeSize.px === largest}
    title={codeSize.px === largest ? "This is the largest size" : undefined}
    aria-label="Larger code text">A+</button
  >
</span>

<style>
  .sizes {
    align-items: center;
    display: inline-flex;
    flex: none;
    white-space: nowrap;
  }
  span span {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-numeric: tabular-nums;
    min-width: 20px;
    text-align: center;
  }
</style>
