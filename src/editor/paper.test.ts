import { history, redoDepth, undo, undoDepth } from "@codemirror/commands";
import { EditorSelection, EditorState, type Transaction } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { footnote, heading, reference, tableOf, written, type Piece } from "../paper/bar";
import { triedPiece } from "./paper";

const TEXT =
  "= Returns\n\nA paragraph of the paper, with a note.\nIts second line.\n\nThe last words.\n";

/** An editor's state with a history, an edit made in it, and the cursor at `at`. */
function typedIn(at: number): EditorState {
  const typo = TEXT.replace("paper", "papr");
  const first = EditorState.create({ doc: typo, extensions: [history()] });
  const typed = first.update({
    changes: { from: typo.indexOf("papr") + 3, insert: "e" },
    userEvent: "input.type",
  }).state;
  return typed.update({ selection: EditorSelection.cursor(at) }).state;
}

/** What the click writes: the change `writePiece` dispatches. */
function clicked(state: EditorState, one: Piece): Transaction {
  const { from, to } = state.selection.main;
  const change = written(state.doc.toString(), from, to, one);
  return state.update({
    changes: { from: change.from, to: change.to, insert: change.insert },
    selection: { anchor: change.anchor, head: change.head },
    userEvent: "input.insert",
  });
}

describe("a change tried on the page (release 0.4.1, step 16a)", () => {
  const pieces: [string, Piece, number][] = [
    ["a heading", heading(), TEXT.indexOf("Its second")],
    ["a table from a script", tableOf("paper/paper.typ", "output/tables/fit.typ", []), 3],
    ["a footnote", footnote(), TEXT.indexOf(", with a note")],
    ["a citation", reference("card2001"), TEXT.indexOf(" of the paper")],
  ];

  for (const [name, piece, at] of pieces) {
    it(`the text tried with ${name} is never the editor's: its text, its cursor and its undo are as they were`, () => {
      const state = typedIn(at);
      const before = {
        text: state.doc.toString(),
        selection: state.selection,
        undo: undoDepth(state),
        redo: redoDepth(state),
      };
      expect(before.text).toBe(TEXT);
      expect(before.undo).toBeGreaterThan(0);
      const tried = triedPiece(state, piece);
      // Another text, with the piece in it where it says.
      expect(tried.text).not.toBe(before.text);
      expect(tried.text.slice(tried.from, tried.to)).toBe(piece.text);
      expect(tried.text.length).toBeGreaterThanOrEqual(before.text.length + piece.text.length);
      // The editor's state is the state it was: the undo history is as long before and after.
      expect(state.doc.toString()).toBe(before.text);
      expect(state.selection.eq(before.selection)).toBe(true);
      expect(undoDepth(state)).toBe(before.undo);
      expect(redoDepth(state)).toBe(before.redo);
      // Tried twice, it is the same text: trying leaves nothing behind.
      expect(triedPiece(state, piece)).toEqual(tried);
    });

    it(`the text tried with ${name} is the very text the click writes, which one undo takes back`, () => {
      const state = typedIn(at);
      const tried = triedPiece(state, piece);
      const after = clicked(state, piece).state;
      expect(after.doc.toString()).toBe(tried.text);
      expect(undoDepth(after)).toBe(undoDepth(state) + 1);
      let back = after;
      undo({ state: after, dispatch: (transaction) => (back = transaction.state) });
      expect(back.doc.toString()).toBe(TEXT);
      expect(undoDepth(back)).toBe(undoDepth(state));
    });
  }

  it("a block is tried after the cursor's paragraph, a blank line apart, and a piece of a line at the cursor", () => {
    const block = triedPiece(typedIn(TEXT.indexOf("Its second")), heading());
    expect(block.text).toBe(
      "= Returns\n\nA paragraph of the paper, with a note.\nIts second line.\n\n= Heading\n\nThe last words.\n",
    );
    expect([block.from, block.to]).toEqual([
      block.text.indexOf("= Heading"),
      block.text.indexOf("= Heading") + 9,
    ]);
    const inLine = triedPiece(typedIn(TEXT.indexOf(", with a note")), footnote());
    expect(inLine.text).toContain("of the paper#footnote[], with a note.");
    expect(inLine.text.slice(inLine.from, inLine.to)).toBe("#footnote[]");
  });
});
