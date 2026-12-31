<script lang="ts">
  // A piece of Zeff code shown outside the editor (a plot's statement in the Plots place),
  // in the editor's colours: the same small reader of the code's shapes (`zeff.ts`), the same
  // tokens of the look. It stands on the window's ground, the ground those colours are held
  // to (`tokens.ts`). `inline` sets it within a line of a block that has its own size and its
  // own breaking (an example of a help page), and not as a block of its own. Where the text is
  // one line of several shown apart, `state` is what the lines before it left open (a causal
  // graph's block), as `statesOf` gives it.
  import { start, tokens, type State } from "./zeff";

  let {
    text,
    inline = false,
    state = start(),
    wrong = null,
  }: {
    text: string;
    inline?: boolean;
    state?: State;
    wrong?: { from: number; to: number } | null;
  } = $props();

  /** The break between two lines, kept as the code has it. */
  const BREAK = "\n";

  /** Each line as its pieces, in order: what has a colour, and what lies between. */
  const lines = $derived.by(() => {
    const carried = { ...state };
    let offset = 0;
    return text.split("\n").map((line) => {
      const pieces: Piece[] = [];
      let at = 0;
      for (const token of tokens(line, carried)) {
        if (token.from > at) pieces.push({ text: line.slice(at, token.from), kind: null });
        pieces.push({ text: line.slice(token.from, token.to), kind: token.kind });
        at = token.to;
      }
      if (at < line.length) pieces.push({ text: line.slice(at), kind: null });
      const found =
        wrong === null ? pieces : marked(pieces, wrong.from - offset, wrong.to - offset);
      offset += line.length + 1;
      return found;
    });
  });

  interface Piece {
    text: string;
    kind: string | null;
    wrong?: boolean;
  }

  /** The pieces of a line cut at the ends of the stretch that is wrong, and those in it marked. */
  function marked(pieces: Piece[], from: number, to: number): Piece[] {
    let at = 0;
    return pieces.flatMap((piece) => {
      const begins = at;
      at += piece.text.length;
      const first = Math.min(Math.max(from - begins, 0), piece.text.length);
      const last = Math.min(Math.max(to - begins, first), piece.text.length);
      return [
        { ...piece, text: piece.text.slice(0, first) },
        { ...piece, text: piece.text.slice(first, last), wrong: true },
        { ...piece, text: piece.text.slice(last) },
      ].filter((one) => one.text !== "");
    });
  }
</script>

<code class="mono" class:inline data-testid="code"
  >{#each lines as pieces, at (at)}{#if at > 0}{BREAK}{/if}{#each pieces as piece, index (index)}{#if piece.wrong}<u
          class={piece.kind}
          data-testid="wrong">{piece.text}</u
        >{:else if piece.kind === null}{piece.text}{:else}<span class={piece.kind}
          >{piece.text}</span
        >{/if}{/each}{/each}</code
>

<style>
  code {
    color: var(--code-variable);
    display: block;
    font-size: calc(var(--code-size, 14px) - 1.5px);
    line-height: 1.5;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  code.inline {
    display: inline;
    font-size: inherit;
    line-height: inherit;
    overflow-wrap: inherit;
    white-space: inherit;
  }
  .keyword {
    color: var(--code-keyword);
  }
  .function {
    color: var(--code-function);
  }
  .option {
    color: var(--code-option);
  }
  .operator {
    color: var(--code-operator);
  }
  .text {
    color: var(--code-text);
  }
  .number {
    color: var(--code-number);
  }
  .comment {
    color: var(--code-comment);
    font-style: italic;
  }
  .variable {
    color: var(--code-variable);
  }
  u {
    text-decoration: underline;
    text-decoration-color: var(--error);
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
</style>
