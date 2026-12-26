// The hook for a character typed (release 0.5, step 7): a caller of the tests' own, which
// catches `?` as Zemp Desktop means to, on an empty line and inside a call, and leaves every
// other `?` to the text.
import { EditorSelection, EditorState, type Extension } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { typed, type Typed } from "./typed";

/** Type `text` at `at`, as a keyboard does. */
function type(state: EditorState, at: number, text: string): EditorState {
  return state.update({
    changes: { from: at, insert: text },
    selection: { anchor: at + text.length },
    userEvent: "input.type",
  }).state;
}

const SCRIPT = ['w = load("wages.csv")', "", "m = w.reg(lwage ~ educ, )", "# why"].join("\n");
const lineStart = (state: EditorState, line: number): number => state.doc.line(line).from;

describe("a character typed is told to the hook the editor was given", () => {
  it("tells where it was typed, with the line on either side of the cursor, before it is in the text", () => {
    const told: Typed[] = [];
    const state = EditorState.create({
      doc: SCRIPT,
      extensions: typed("?", (one) => {
        told.push(one);
        return false;
      }),
    });
    const inCall = lineStart(state, 3) + "m = w.reg(lwage ~ educ, ".length;
    const after = type(state, inCall, "?");
    expect(told).toEqual([
      {
        character: "?",
        at: inCall,
        line: 3,
        column: 24,
        before: "m = w.reg(lwage ~ educ, ",
        after: ")",
      },
    ]);
    // The hook did not take it: it is in the text, as typed.
    expect(after.doc.line(3).text).toBe("m = w.reg(lwage ~ educ, ?)");
  });

  it("serves a second caller: `?` on an empty line and inside a call are taken, any other is typed", () => {
    // What a window around the editor would do: take the `?` that asks for a box, and note
    // which; a `?` in a comment or a string's place is the reader's own.
    const asked: string[] = [];
    const boxes: Extension = typed("?", ({ before, after, line }) => {
      if (before.trim() === "" && after.trim() === "") {
        asked.push(`a box, on line ${line}`);
        return true;
      }
      const call = /([\p{L}_][\p{L}\p{N}_]*)\([^()]*$/u.exec(before);
      if (call !== null && !before.includes("#")) {
        asked.push(`the box of ${call[1]}, on line ${line}`);
        return true;
      }
      return false;
    });
    let state = EditorState.create({ doc: SCRIPT, extensions: boxes });
    state = type(state, lineStart(state, 2), "?");
    state = type(state, lineStart(state, 3) + "m = w.reg(lwage ~ educ, ".length, "?");
    state = type(state, state.doc.length, "?");
    expect(asked).toEqual(["a box, on line 2", "the box of reg, on line 3"]);
    // The two taken left the text as it was; the one in the comment is in it.
    expect(state.doc.toString()).toBe(`${SCRIPT}?`);
  });

  it("is told of nothing that was not typed: a paste, a change by the app, another character, a choice typed over, two cursors", () => {
    let told = 0;
    const state = EditorState.create({
      doc: SCRIPT,
      extensions: [
        EditorState.allowMultipleSelections.of(true),
        typed("?", () => {
          told += 1;
          return true;
        }),
      ],
    });
    const pasted = state.update({ changes: { from: 0, insert: "?" }, userEvent: "input.paste" });
    expect(pasted.state.doc.toString()).toBe(`?${SCRIPT}`);
    const written = state.update({ changes: { from: 0, insert: "?" } });
    expect(written.state.doc.toString()).toBe(`?${SCRIPT}`);
    expect(type(state, 0, "!").doc.toString()).toBe(`!${SCRIPT}`);
    expect(type(state, 0, "??").doc.toString()).toBe(`??${SCRIPT}`);
    const over = state.update({
      changes: { from: 0, to: 1, insert: "?" },
      userEvent: "input.type",
    });
    expect(over.state.doc.toString()).toBe(`?${SCRIPT.slice(1)}`);
    const two = state.update({
      changes: [
        { from: 0, insert: "?" },
        { from: 5, insert: "?" },
      ],
      selection: EditorSelection.create([EditorSelection.cursor(1), EditorSelection.cursor(7)]),
      userEvent: "input.type",
    });
    expect(two.state.doc.length).toBe(SCRIPT.length + 2);
    expect(told).toBe(0);
    // And of the one that was: taken, the text stays.
    expect(type(state, 0, "?").doc.toString()).toBe(SCRIPT);
    expect(told).toBe(1);
  });
});
