<script lang="ts">
  // The versions at the foot of a screen (release 0.5, step 6; open decision #456, point 1):
  // Zemp Lite's beside the engine's, as the Start screen's foot has them, and where the
  // engine runs.
  //
  // Inside a project the bar has much else to say, and it fits 1,024 pixels (#243). There the
  // part gives way (`gives`): under 1,100 pixels the two versions and no more; and where the
  // bar is short of room even for those, Zemp Lite's version leaves whole and the engine's
  // stays, as before this step. The top bar has Zemp Lite's version beside the name in every
  // width (#220).
  import { VERSION, staged } from "./version";

  let {
    engine,
    gives = false,
  }: {
    /** The engine's version; `null` while the engine has not said. */
    engine: string | null;
    /** Whether the part gives way where the bar is short of room. */
    gives?: boolean;
  } = $props();
</script>

<!-- Where the part gives way it is two columns. The engine's version has the second, which
     is never narrower than its words. Zemp Lite's has the first, which takes what room is
     left, down to none; its words are one piece on a row that wraps, so with less room than
     they need they go whole to a second row, which is out of sight. -->
<span class="versions" class:gives
  ><span class="app"
    ><span class="words" data-testid="foot-app"
      ><span>Zemp Lite {staged(VERSION)}</span><span>&#32;·&#32;</span><span class="word"
        >engine&#32;</span
      ></span
    ></span
  ><span class="of-engine"
    ><span>Zeff {engine ?? "…"}</span><span class="where">&#32;· in this browser</span></span
  ></span
>

<style>
  .versions {
    white-space: pre;
  }
  .gives {
    display: inline-grid;
    grid-template-columns: minmax(0, auto) auto;
    line-height: 1.5em;
  }
  .gives .app {
    align-content: flex-start;
    display: flex;
    flex-wrap: wrap;
    height: 1.5em;
    min-width: 0;
    overflow: hidden;
  }
  /* The first row always holds this, of no width: the words follow it there, or wrap. */
  .gives .app::before {
    content: "";
    flex: none;
    height: 1.5em;
    width: 0;
  }
  .gives .words {
    flex: none;
  }
  @media (max-width: 1099px) {
    .gives .word,
    .gives .where {
      display: none;
    }
  }
</style>
