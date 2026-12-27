<script lang="ts">
  import type { Snippet } from "svelte";
  // The front of Help, the page it starts on (release 0.5, step 12; open decision #387, point
  // 5, after the drawing the owner chose on 13 December 2026): a search field and plain
  // lists, with nothing to learn before reading. Under the title **Help** the search field,
  // large, and a line on F1. Then three lists side by side: **Start here**; **In your
  // script**, the functions the open script calls, where a project is open; **Read lately**,
  // the pages of Help read last. Then **What Zeff does, by topic**, the topics of the methods
  // in two columns, each with how many methods it has; and **Reference**: the functions, the
  // messages, the language and the app's own pages, each with a few words on what it holds.
  // Every count and every name of a function, a topic and a code is the engine's; the words
  // are Zemp's (`home.ts`). Until this step it was a landing page of soft panels (release
  // 0.2.3, step 9f; #211, item 14).
  import Named from "../theme/Named.svelte";
  import type { CodeFamily, HelpIndex, LanguageIndex, MethodsIndex } from "../engine/messages";
  import type { Stop } from "./history";
  import {
    HOME_WORDS,
    inScript,
    readLately,
    referenceOf,
    startHere,
    topicsOf,
    type FrontLink,
  } from "./home";

  let {
    index,
    families,
    methods = null,
    language = null,
    script,
    lately,
    search,
    onopen,
  }: {
    /** The engine's index; `null` until the engine has given it, or where it cannot. */
    index: HelpIndex | null;
    families: CodeFamily[] | null;
    /** The methods and the pages of the language, where the engine gives them (release 0.4). */
    methods?: MethodsIndex | null;
    language?: LanguageIndex | null;
    /** The text of the script open in the project; `null` where no project is open. */
    script: string | null;
    /** The pages of Help read lately, the newest first. */
    lately: readonly Stop[];
    /** The search field, which the place gives so that it is the one `/` goes to. */
    search: Snippet;
    /** Open a page. */
    onopen: (to: Stop) => void;
  } = $props();

  const start = $derived(startHere(language));
  const used = $derived(inScript(script, index));
  const read = $derived(readLately(lately, index));
  const topics = $derived(topicsOf(methods));
  const reference = $derived(index === null ? [] : referenceOf(index, families, language));
</script>

{#snippet links(list: FrontLink[], label: string)}
  <ul class="plain" aria-label={label}>
    {#each list as one (one.words)}
      <li>
        <button
          class:mono={one.name}
          data-kind="link"
          title={one.title}
          onclick={() => onopen(one.to)}><Named text={one.words} /></button
        >
      </li>
    {/each}
  </ul>
{/snippet}

<article class="home" data-testid="help-page">
  <h3>{HOME_WORDS.title}</h3>
  <div class="field">{@render search()}</div>
  <p class="hint" data-testid="help-hint">{HOME_WORDS.hint}</p>

  {#if index === null}
    <!-- Before the engine has given its index, or where it cannot: the field, and how else
         a page is opened. The lists come with the index. -->
    <p class="none" data-testid="help-waiting">{HOME_WORDS.waiting}</p>
  {:else}
    <div class="three" class:two={script === null}>
      <section aria-labelledby="help-front-start" data-testid="help-start">
        <h4 id="help-front-start">{HOME_WORDS.start}</h4>
        {@render links(start, HOME_WORDS.start)}
      </section>
      {#if script !== null}
        <section aria-labelledby="help-front-script" data-testid="help-in-script">
          <h4 id="help-front-script">{HOME_WORDS.script}</h4>
          {#if used.length > 0}
            {@render links(used, HOME_WORDS.script)}
          {:else}
            <p class="none">{HOME_WORDS.noScript}</p>
          {/if}
        </section>
      {/if}
      <section aria-labelledby="help-front-lately" data-testid="help-lately">
        <h4 id="help-front-lately">{HOME_WORDS.lately}</h4>
        {#if read.length > 0}
          {@render links(read, HOME_WORDS.lately)}
        {:else}
          <p class="none">{HOME_WORDS.noLately}</p>
        {/if}
      </section>
    </div>

    {#if topics.length > 0}
      <section aria-labelledby="help-front-topics" data-testid="help-topics">
        <h4 class="ruled" id="help-front-topics">{HOME_WORDS.topics}</h4>
        <ul class="topics" aria-label={HOME_WORDS.topics}>
          {#each topics as topic (topic.name)}
            <li>
              <button
                data-kind="link"
                title="The {topic.count === 1
                  ? 'method'
                  : `${topic.count} methods`} of {topic.name}"
                onclick={() => onopen(topic.to)}>{topic.name}</button
              >
              <span class="count">{topic.count}</span>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    <section aria-labelledby="help-front-reference" data-testid="help-reference">
      <h4 class="ruled" id="help-front-reference">{HOME_WORDS.reference}</h4>
      <ul class="refs" aria-label={HOME_WORDS.reference}>
        {#each reference as one (one.key)}
          <li data-reference={one.key}>
            <button data-kind="link" onclick={() => onopen(one.to)}
              ><Named text={one.words} /></button
            >
            <span class="line">{one.line}</span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</article>

<style>
  /* One column in the middle of the place, as the drawing has it. */
  .home {
    color: var(--ink);
    font-size: calc(var(--code-size, 14px) - 0.5px);
    line-height: 1.5;
    margin: 0 auto;
    max-width: 760px;
    padding: 26px 0 0;
  }
  /* The title in the display type, as the titles of 0.2.4's screens. */
  h3 {
    font-family: "Newsreader", serif;
    font-size: calc(var(--code-size, 14px) + 20px);
    font-weight: 500;
    letter-spacing: -0.01em;
    line-height: 1.15;
    margin: 0 0 16px;
  }
  .hint {
    color: var(--ink-3);
    font-size: max(12.5px, 0.96em);
    margin: 10px 2px 0;
  }
  /* Three lists side by side, two where no project is open; one under another when narrow. */
  .three {
    display: grid;
    gap: 28px;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: 30px 0 8px;
  }
  .three.two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  h4 {
    font-size: 1em;
    font-weight: 600;
    margin: 0 0 6px;
  }
  /* A part under the lists: a hairline over its heading. */
  h4.ruled {
    border-top: 1px solid var(--line);
    font-size: calc(1em + 1.5px);
    margin: 30px 0 10px;
    padding-top: 14px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .plain li {
    padding: 3px 0;
  }
  /* A long name breaks within its column and stays a link of one piece. */
  .plain button,
  .topics button {
    overflow-wrap: anywhere;
    text-align: left;
  }
  .none {
    color: var(--ink-3);
    font-size: max(12.5px, 0.96em);
    margin: 3px 0 0;
  }
  /* The topics in two columns, each a row with its count at the right, a hairline under it. */
  .topics {
    column-gap: 36px;
    columns: 2;
  }
  .topics li {
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    break-inside: avoid;
    display: flex;
    gap: 12px;
    justify-content: space-between;
    padding: 4px 0;
  }
  .count,
  .line {
    color: var(--ink-3);
    font-size: max(12.5px, 0.93em);
  }
  .refs li {
    align-items: baseline;
    display: flex;
    gap: 14px;
    padding: 5px 0;
  }
  .refs button {
    flex: none;
    text-align: left;
    width: 150px;
  }
  @container (max-width: 560px) {
    .three,
    .three.two {
      grid-template-columns: minmax(0, 1fr);
    }
    .topics {
      columns: 1;
    }
  }
</style>
