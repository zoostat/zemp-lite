<script lang="ts">
  // The landing page (release 0.4.1, step 5; open decision #425, point 7, which revises #220,
  // #225 and #245): the one centred screen of the app. The mark, the name, the owner's two
  // lines, a thin bar with one line under it saying what is happening, and **Start**, quiet
  // until the engine is ready and filled when it is. A failure is said where the line stands,
  // with **Try again**. The foot gives the versions, the licence and what is counted.
  //
  // What the page does is as it was built: the engine is fetched, checked against the digest
  // this release was built with (its SHA-256; signed releases come later, Zemp Specification,
  // section 13) and started in a worker; the bar glides however fast the steps finish, and the
  // button opens when the bar is full (open decision #220, item 10); the first step says how
  // the engine came, over the network with the bytes that travelled or from the browser's own
  // keeping; an engine the host has not got yet is asked for again (release 0.4, step 24a).
  // The next visit opens straight on the screen of projects, the engine being kept by the
  // browser.
  import engineUrl from "../../worker/pkg/web/zemp_worker_bg.wasm?url";
  import type { Engine } from "../engine/engine";
  import Logo from "../theme/Logo.svelte";
  import Name from "../theme/Name.svelte";
  import Named from "../theme/Named.svelte";
  import ThemeSwitch from "../theme/ThemeSwitch.svelte";
  import { FACTS, megabytes } from "./facts";
  import NetworkNote from "./NetworkNote.svelte";
  import { arrived as arrivedFile, FetchError } from "../paper/fetching";
  import { askAgain } from "./again";
  import { askingOfApp } from "./offline.svelte";
  import {
    ASKING_AGAIN,
    came,
    glided,
    marked,
    problemOf,
    reached,
    type Came,
    type Problem,
    type State,
  } from "./start";
  import { ENGINE, ENGINE_BYTES, ENGINE_SHA256, VERSION, staged } from "./version";

  let {
    engine,
    onopen,
    note = null,
  }: {
    engine: Engine;
    onopen: () => void;
    /** A line the screen says once, under the button; `null` where there is none. */
    note?: string | null;
  } = $props();

  let fetching = $state<State>("waiting");
  let checking = $state<State>("waiting");
  let starting = $state<State>("waiting");
  let received = $state(0);
  let problem = $state<Problem | null>(null);
  /** The host said that the engine is not there yet, and it is being asked for again (step 24a). */
  let again = $state(false);

  /** How much of the engine has come, of a hundred; none known before the worker is built. */
  const share = $derived(
    ENGINE_BYTES === null || ENGINE_BYTES === 0
      ? null
      : Math.min(100, Math.round((received / ENGINE_BYTES) * 100)),
  );
  // One bar over the three steps. Where the steps have got to is one thing, and what the bar
  // shows another: the bar glides towards it, never faster than the whole bar in a second, so
  // that a start that is done at once (the engine already kept) is still seen to be made.
  const target = $derived(reached({ fetching, checking, starting }, share));
  let glide = $state(0);
  const quiet =
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  $effect(() => {
    let frame = 0;
    let before = performance.now();
    const move = (now: number) => {
      // A reader who has asked for less motion is shown where the steps are, at once.
      glide = quiet ? target : glided(glide, target, now - before);
      before = now;
      frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  });
  // The number the bar gives, never ahead of the bar: it says 100 only when the bar is full,
  // which is when the button opens.
  const whole = $derived(Math.floor(glide + 0.001));
  // The steps as the screen marks them: each done once the bar has passed it.
  const shown = $derived(marked({ fetching, checking, starting }, glide));
  const ready = $derived(shown.starting === "done");
  /**
   * The one step the line says: the one that failed, else the one under way, else the last
   * once all are done, else the first.
   */
  const now = $derived.by(() => {
    const steps = ["fetching", "checking", "starting"] as const;
    return (
      steps.find((step) => shown[step] === "failed") ??
      steps.find((step) => shown[step] === "going") ??
      (ready ? "starting" : "fetching")
    );
  });
  /**
   * The size the engine travels at from the host, as the build reckons it (`facts.ts`). The
   * step says it until the engine has come and keeps it beside what it then says, so that the
   * check after a deployment can hold the reckoning to the bytes the address sent.
   */
  const travels = FACTS === null ? null : megabytes(FACTS.travels);
  /** How the engine came this time, once it has: fetched, with its bytes, or already kept. */
  let arrived = $state<Came>(null);
  const first = $derived(
    arrived?.how === "kept"
      ? "already in this browser"
      : arrived?.how === "fetched"
        ? `${megabytes(arrived.bytes)}, once`
        : travels === null
          ? "once"
          : `${travels}, once`,
  );

  /** The engine's file, fetched as it comes, so that its progress can be shown. */
  async function fetched(): Promise<Uint8Array<ArrayBuffer>> {
    // An engine the host says is not there yet is asked for again, for a bounded time, unless
    // the browser keeps a newer release than this page's (release 0.4, step 24a).
    const app = askingOfApp();
    const answer = await arrivedFile(
      "the engine",
      askAgain(() => fetch(engineUrl), {
        ...app,
        waiting: (is) => {
          again = is;
          app.waiting?.(is);
        },
      }),
    );
    const reader = answer.body.getReader();
    const chunks: Uint8Array[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
    }
    const whole = new Uint8Array(new ArrayBuffer(received));
    let at = 0;
    for (const chunk of chunks) {
      whole.set(chunk, at);
      at += chunk.length;
    }
    // The browser's own record of the fetch says how the file came.
    const address = new URL(engineUrl, window.location.href).href;
    arrived = came(
      performance.getEntriesByName(address, "resource").at(-1) as
        PerformanceResourceTiming | undefined,
    );
    return whole;
  }

  async function begin(): Promise<void> {
    problem = null;
    again = false;
    received = 0;
    arrived = null;
    checking = "waiting";
    starting = "waiting";
    try {
      fetching = "going";
      const bytes = await fetched();
      fetching = "done";
      checking = "going";
      if (ENGINE_SHA256 !== null) {
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const hex = [...new Uint8Array(digest)]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        if (hex !== ENGINE_SHA256) {
          throw new FetchError(
            "the engine fetched is not the one this release was built with: its digest differs",
            "wrong",
          );
        }
      }
      checking = "done";
      starting = "going";
      await engine.start();
      starting = "done";
    } catch (error) {
      problem = problemOf(error);
      for (const step of ["fetching", "checking", "starting"] as const) {
        const now = { fetching, checking, starting }[step];
        if (now === "going") {
          if (step === "fetching") fetching = "failed";
          if (step === "checking") checking = "failed";
          if (step === "starting") starting = "failed";
        }
      }
    }
  }
  void begin();

  // Once the engine runs the cursor is on **Start**, so that Return presses it too.
  let open = $state<HTMLButtonElement | null>(null);
  $effect(() => {
    if (ready) open?.focus();
  });
</script>

<div class="screen">
  <!-- The bar holds the theme's word alone: the mark and the name are the page itself. -->
  <header class="top"><ThemeSwitch /></header>
  <main class="start-main" data-testid="start">
    <Logo size={46} />
    <h1><Name /></h1>
    <p class="lede">
      <span>Reproducible Statistical Analysis</span>
      <span>On your Browser</span>
    </p>

    <section class="engine" aria-label="Starting the engine" data-engine={starting}>
      <div
        class="bar"
        role="progressbar"
        aria-label="Starting the engine"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={whole}
      >
        <i style:width="{whole}%"></i>
      </div>
      <!-- The three steps, said one at a time. A failure, or that the engine is being asked
           for again, is said in the same place. -->
      <ol class="steps" class:silent={problem !== null || again} data-testid="start-steps">
        <li class={shown.fetching} class:now={now === "fetching"} data-testid="step-fetch">
          <span
            >Fetching the engine, <span data-testid="step-fetch-how" data-reckoned={travels}
              >{first}</span
            ></span
          >
          {#if shown.fetching === "going" && fetching === "going" && share !== null}
            <em>{share} %</em>
          {/if}
        </li>
        <li class={shown.checking} class:now={now === "checking"} data-testid="step-check">
          <span
            >{ENGINE_SHA256 === null
              ? "This build has no digest to check the engine against"
              : "Checking that it is the engine of this release"}</span
          >
        </li>
        <li class={shown.starting} class:now={now === "starting"} data-testid="step-start">
          <span
            >{ready
              ? `Zeff ${engine.version ?? ENGINE} is ready`
              : "Starting the engine in this browser"}</span
          >
        </li>
      </ol>
      {#if again}
        <p class="asking" role="status" data-testid="start-asking-again">{ASKING_AGAIN}</p>
      {/if}
      {#if problem !== null}
        <p class="problem" role="alert">
          {problem.words}.
          {#if problem.mend === "load-again"}
            <button data-kind="form" onclick={() => window.location.reload()}>Load again</button>
          {:else}
            <button data-kind="form" onclick={() => void begin()}>Try again</button>
          {/if}
        </p>
        {#if problem.particulars !== null}
          <!-- What the server answered, for whoever is asked to report it: out of the
               sentence, and closed until it is opened. -->
          <details class="particulars" data-testid="start-fetch-details">
            <summary data-kind="link">Details</summary>
            <p>{problem.particulars}</p>
          </details>
        {/if}
      {/if}
    </section>

    <button
      class="open"
      data-kind="filled"
      bind:this={open}
      disabled={!ready}
      title={ready
        ? "Return starts too"
        : problem !== null
          ? "The engine has not started"
          : "The engine is still starting"}
      onclick={onopen}>Start</button
    >
    <!-- What the first start of this release did with an earlier release's Scratch project
         (open decision #456, point 3): said once, under the button, which it does not move. -->
    {#if note !== null}
      <p class="note" role="status" data-testid="start-note">{note}</p>
    {/if}
  </main>

  <footer class="bottom">
    <span data-testid="start-versions"
      ><Named text={`Zemp Lite ${staged(VERSION)} · engine Zeff ${ENGINE}`} /></span
    >
    <span>Apache 2.0 licence</span>
    <a class="counted" data-kind="link" href="/counted.html">What is counted</a>
    <NetworkNote />
  </footer>
</div>

<style>
  .screen {
    background: var(--window);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
  }
  .top {
    display: flex;
    flex: none;
    justify-content: flex-end;
    padding: 12px 32px;
  }
  /* The only centred screen of the app (open decision #425, point 7). */
  .start-main {
    align-items: center;
    box-sizing: border-box;
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    margin: 0 auto;
    max-width: 560px;
    padding: 11vh 24px 24px;
    text-align: center;
    width: 100%;
  }
  h1 {
    color: var(--ink);
    font:
      500 46px/1.1 "Newsreader",
      serif;
    margin: 18px 0 14px;
  }
  .lede {
    color: var(--ink-2);
    font-size: 19px;
    line-height: 1.45;
    margin: 0 0 40px;
  }
  .lede span {
    display: block;
  }
  /* The engine's start: a thin bar, and one line under it. */
  .engine {
    margin: 0 0 22px;
    width: min(340px, 100%);
  }
  .bar {
    background: var(--line);
    height: 2px;
    margin: 0 0 8px;
    overflow: hidden;
  }
  .bar i {
    background: var(--accent);
    display: block;
    height: 100%;
  }
  .steps,
  .asking,
  .problem,
  .particulars {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    line-height: 1.45;
  }
  .steps {
    list-style: none;
    margin: 0;
    /* One line is kept for the words, so that nothing under them moves as they change. */
    min-height: 1.45em;
    padding: 0;
  }
  .steps li {
    display: none;
  }
  .steps li.now {
    display: flex;
    gap: 6px;
    justify-content: center;
  }
  .steps.silent li.now {
    display: none;
  }
  .steps.silent {
    min-height: 0;
  }
  .steps em {
    font-style: normal;
    font-variant-numeric: tabular-nums;
  }
  .steps li.done.now {
    color: var(--ink);
  }
  .asking,
  .problem {
    margin: 0;
  }
  .problem {
    color: var(--error);
  }
  .problem button {
    margin-left: 6px;
    vertical-align: baseline;
  }
  .particulars {
    color: var(--ink-3);
    margin-top: 6px;
  }
  .particulars summary {
    margin: 0 auto;
    width: fit-content;
  }
  .particulars p {
    margin: 4px 0 0;
    overflow-wrap: anywhere;
  }
  /* Start is the filled button of the sheet of the controls, which draws it quiet while it is
     greyed: no ground, a hairline, grey words. */
  .open {
    font-size: calc(14px * var(--ui-scale, 1));
    font-weight: 600;
    height: 30px;
    padding: 0 20px;
  }
  .note {
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
    line-height: 1.45;
    margin: 18px 0 0;
  }
  .bottom {
    align-items: center;
    color: var(--ink-3);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    font-size: calc(13px * var(--ui-scale, 1));
    gap: 6px 18px;
    justify-content: center;
    padding: 11px 28px 14px;
  }
</style>
