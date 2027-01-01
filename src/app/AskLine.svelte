<script lang="ts">
  // The line of the console that one types on (release 0.5, step 32; open decision #435, point
  // 2). It is a small editor of its own, so that the word list, the brackets closed as they
  // are typed and the colours are the script's, and it grows by lines: ↵ asks a statement whose
  // brackets are all closed and starts a new line inside one still open, ⇧↵ always starts a
  // new line. ↑ on the first line and ↓ on the last recall what was asked before.
  import {
    closeBrackets,
    closeBracketsKeymap,
    acceptCompletion,
    closeCompletion,
    completionStatus,
    selectedCompletion,
  } from "@codemirror/autocomplete";
  import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
  import { bracketMatching, indentUnit } from "@codemirror/language";
  import { Compartment, EditorState, Prec, type Extension } from "@codemirror/state";
  import { EditorView, drawSelection, keymap, placeholder } from "@codemirror/view";
  import { onMount } from "svelte";
  import { completionOf } from "../editor/completion";
  import { zeffLanguage } from "../editor/language";
  import { listLook } from "../editor/list-look";
  import { closing } from "../theme/brackets.svelte";
  import { editing } from "../theme/editing.svelte";
  import { asks, newLine } from "./console";
  import type { Workspace } from "./workspace-state.svelte";

  let {
    workspace,
    draft = "",
    onask,
    onwrite,
    onhistory,
    onclear,
    onescape,
    ondraft,
  }: {
    workspace: Workspace;
    /** What the line begins with: what was on it when the console was closed. */
    draft?: string;
    /** ↵ on a whole statement, or on a word to the console. */
    onask: (text: string) => void;
    /** ⌘↵: the statement goes into the script. Whether the line is then emptied. */
    onwrite: (text: string) => boolean;
    /** ⌃R. */
    onhistory: () => void;
    /** ⌃L. */
    onclear: () => void;
    /** Esc, with no list open. */
    onescape: () => void;
    /** What the line holds, each time it changes, and the line and the place of its cursor. */
    ondraft: (text: string, line: number, character: number) => void;
  } = $props();

  let host: HTMLDivElement;
  let view: EditorView | null = null;

  /** Put the keyboard on the line. */
  export function focus(): void {
    view?.focus();
  }

  /** Put a text on the line in place of what it holds, the cursor at its end, or at `at`. */
  export function put(text: string, at = text.length): void {
    if (view === null) return;
    closeCompletion(view);
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: text },
      selection: { anchor: at },
      scrollIntoView: true,
      userEvent: "input.recall",
    });
  }

  /** Write a text at the cursor, over what is selected, and put the keyboard there. */
  export function insert(text: string): void {
    if (view === null) return;
    view.dispatch(view.state.replaceSelection(text), {
      scrollIntoView: true,
      userEvent: "input.name",
    });
    view.focus();
  }

  /** ↵: the word of the list that is marked is taken, else the statement is asked. */
  function enter(target: EditorView): boolean {
    if (completionStatus(target.state) === "active") {
      const { head } = target.state.selection.main;
      const typed = /[\p{L}\p{N}_]*$/u.exec(target.state.sliceDoc(0, head))?.[0] ?? "";
      // A word typed whole is no word to take: ↵ then asks.
      if (selectedCompletion(target.state)?.label !== typed && acceptCompletion(target)) {
        return true;
      }
    }
    const text = target.state.doc.toString();
    if (text.trim() === "") return true;
    if (!text.trimStart().startsWith(":") && !asks(...split(target))) return line(target);
    put("");
    onask(text);
    return true;
  }

  /** What stands before the cursor, and after it. */
  function split(target: EditorView): [string, string] {
    const { head } = target.state.selection.main;
    return [target.state.sliceDoc(0, head), target.state.sliceDoc(head)];
  }

  /** ⇧↵, and ↵ inside an open bracket: a new line, indented as the script's are. */
  function line(target: EditorView): boolean {
    const { from, to } = target.state.selection.main;
    const doc = target.state.doc;
    const made = newLine(doc.sliceString(0, from), doc.sliceString(to));
    target.dispatch({
      changes: { from, to, insert: made.insert },
      selection: { anchor: from + made.cursor },
      scrollIntoView: true,
      userEvent: "input",
    });
    return true;
  }

  function write(target: EditorView): boolean {
    if (onwrite(target.state.doc.toString())) put("");
    return true;
  }

  function up(target: EditorView): boolean {
    const { main } = target.state.selection;
    if (!main.empty || target.state.doc.lineAt(main.head).number !== 1) return false;
    const now = target.state.doc.toString();
    const text = workspace.history.up(now);
    // The cursor at the end of the first line, so that ↑ again goes further back.
    if (text !== now) put(text, (text.split("\n")[0] ?? "").length);
    return true;
  }

  function down(target: EditorView): boolean {
    const { main } = target.state.selection;
    if (!main.empty || target.state.doc.lineAt(main.head).number !== target.state.doc.lines) {
      return false;
    }
    const now = target.state.doc.toString();
    const text = workspace.history.down(now);
    if (text !== now) put(text);
    return true;
  }

  /** Tab with no list open: what is typed completed; on an empty line, on to the next control. */
  function tab(target: EditorView): boolean {
    const asked = target.state.doc.toString();
    const { head } = target.state.selection.main;
    if (asked.trim() === "") return false;
    const before = asked.slice(0, head);
    void workspace.completeConsole(before).then((done) => {
      if (view === null || view.state.doc.toString() !== asked || done === before) return;
      put(done + asked.slice(head), done.length);
    });
    return true;
  }

  const pairs = new Compartment();
  const closes = (on: boolean): Extension =>
    on ? [closeBrackets(), keymap.of(closeBracketsKeymap)] : [];
  $effect(() => {
    const on = closing.on;
    view?.dispatch({ effects: pairs.reconfigure(closes(on)) });
  });

  // While the engine starts there is nobody to ask: the line is shown and cannot be typed in.
  const able = new Compartment();
  const ability = (ready: boolean): Extension => [
    EditorState.readOnly.of(!ready),
    EditorView.editable.of(ready),
    EditorView.contentAttributes.of({
      "aria-disabled": String(!ready),
      title: ready
        ? "Type a statement and press Return. It runs without being added to the script. ⌃` puts the cursor here"
        : "The engine is still starting",
    }),
  ];
  $effect(() => {
    const ready = workspace.ready;
    view?.dispatch({ effects: able.reconfigure(ability(ready)) });
  });

  const look = EditorView.theme({
    "&": {
      backgroundColor: "transparent",
      color: "var(--code-variable)",
      fontSize: "calc(var(--code-size, 14px) - 1px)",
    },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": {
      fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
      lineHeight: "22px",
      maxHeight: "178px",
      overflow: "auto",
    },
    ".cm-content": { caretColor: "var(--ink)", padding: "0" },
    ".cm-line": { padding: "0 14px 0 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--ink)" },
    ".cm-placeholder": { color: "var(--ink-3)" },
  });

  onMount(() => {
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: draft,
        selection: { anchor: draft.length },
        extensions: [
          // ↵ before the list's own: a word typed whole is asked, not taken again.
          Prec.highest(
            keymap.of([
              { key: "Enter", run: enter, shift: line },
              { key: "Mod-Enter", run: write },
              { key: "Ctrl-Enter", run: write },
            ]),
          ),
          history(),
          drawSelection(),
          bracketMatching(),
          indentUnit.of("    "),
          EditorView.lineWrapping,
          pairs.of(closes(closing.on)),
          able.of(ability(workspace.ready)),
          zeffLanguage(),
          look,
          listLook,
          placeholder("Type a statement"),
          completionOf(() => ({
            at: async (line, character) => {
              const text = view?.state.doc.toString() ?? "";
              // A word to the console itself is not Zeff.
              if (text.trimStart().startsWith(":")) return [];
              return workspace.completeAsked(text, line, character);
            },
            note: (name) =>
              [...workspace.scriptNames, ...workspace.consoleNames]
                .filter((one) => one.name === name && one.holds.startsWith("Frame"))
                .at(-1)?.holds ?? null,
            closing: () => closing.on,
            suggest: () => editing.suggest,
          })),
          // The keys of the console, after the list's: with a list open they are the list's.
          Prec.highest(
            keymap.of([
              { key: "ArrowUp", run: up },
              { key: "ArrowDown", run: down },
              { key: "Tab", run: tab },
              {
                key: "Escape",
                run: () => {
                  onescape();
                  return true;
                },
              },
              {
                key: "Ctrl-r",
                run: () => {
                  onhistory();
                  return true;
                },
              },
              {
                key: "Ctrl-l",
                run: () => {
                  onclear();
                  return true;
                },
              },
            ]),
          ),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.contentAttributes.of({
            "aria-label": "Console: a statement to run without adding it to the script",
            spellcheck: "false",
            autocapitalize: "off",
          }),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return;
            const { head } = update.state.selection.main;
            const at = update.state.doc.lineAt(head);
            ondraft(update.state.doc.toString(), at.number - 1, head - at.from);
            // What the reader types is a new beginning for ↑.
            if (!update.transactions.some((one) => one.isUserEvent("input.recall"))) {
              workspace.history.typed();
            }
          }),
        ],
      }),
    });
    return () => {
      view?.destroy();
      view = null;
    };
  });
</script>

<div class="ask" bind:this={host}></div>

<style>
  .ask {
    min-width: 0;
  }
</style>
