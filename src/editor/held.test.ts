import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { heldAt } from "./held";

/** A script, and where the end of one of its lines stands after an edit. */
function after(text: string, line: number, edit: { from: number; to?: number; insert?: string }) {
  const state = EditorState.create({ doc: text });
  const at = state.doc.line(line).to;
  const made = state.update({ changes: edit });
  const now = heldAt(at, made.changes, made.state.doc);
  return now === null
    ? null
    : { line: made.state.doc.lineAt(now).number, atEnd: now === made.state.doc.lineAt(now).to };
}

const SCRIPT = "let a = 1\nprint(a)\nprint(2)\n";
/** The end of the second line, `print(a)`, where its result and its note stand. */
const END = "let a = 1\nprint(a)".length;

describe("what stands at the end of a statement's line, through an edit", () => {
  it("stays on that line when Return is pressed at its end: the new line opens after it", () => {
    // At 0.3.1 it went to the new line, which put that line between the statement and its result.
    expect(after(SCRIPT, 2, { from: END, insert: "\n" })).toEqual({ line: 2, atEnd: true });
    expect(after(SCRIPT, 2, { from: END, insert: "\n    " })).toEqual({ line: 2, atEnd: true });
  });

  it("stays at the line's end when the line is written on", () => {
    expect(after(SCRIPT, 2, { from: END, insert: " + 1" })).toEqual({ line: 2, atEnd: true });
    expect(after(SCRIPT, 2, { from: END - 1, insert: " * 2" })).toEqual({ line: 2, atEnd: true });
  });

  it("moves down with its statement when a line is added above", () => {
    expect(after(SCRIPT, 2, { from: 0, insert: "// first\n" })).toEqual({ line: 3, atEnd: true });
    expect(after(SCRIPT, 2, { from: "let a = 1".length, insert: "\nlet b = 2" })).toEqual({
      line: 3,
      atEnd: true,
    });
  });

  it("goes to the end of the statement's last part when the line is broken in two", () => {
    expect(after(SCRIPT, 2, { from: END - 2, insert: "\n" })).toEqual({ line: 3, atEnd: true });
  });

  it("is where it was when Return at the line's end is undone, and when the next line is joined to it", () => {
    const state = EditorState.create({ doc: SCRIPT });
    const pressed = state.update({ changes: { from: END, insert: "\n" } });
    const held = heldAt(END, pressed.changes, pressed.state.doc) as number;
    const undone = pressed.state.update({ changes: { from: END, to: END + 1 } });
    expect(heldAt(held, undone.changes, undone.state.doc)).toBe(END);
    // Backspace at the start of the line after: the two lines are one, and it is at its end.
    expect(after(SCRIPT, 2, { from: END, to: END + 1 })).toEqual({ line: 2, atEnd: true });
  });

  it("is gone when its line is deleted with the lines around it", () => {
    expect(after(SCRIPT, 2, { from: 2, to: SCRIPT.length - 2 })).toBeNull();
    // A deletion that ends at it, or begins at it, leaves it.
    expect(after(SCRIPT, 2, { from: END - 3, to: END })).toEqual({ line: 2, atEnd: true });
  });
});
