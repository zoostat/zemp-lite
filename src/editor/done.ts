// What is asked of an editor once: a line to go to, the statement after one that was run, an
// error's block to open, an edit to take back. Each is asked with a count that only grows, and
// the count of the last one done is kept outside the editor, which is made anew each time its
// place is shown and would otherwise do the last of each again (release 0.5, step 38).
export interface EditorDone {
  reveal: number;
  advance: number;
  opening: number;
  takingback: number;
}

export const nothingDone = (): EditorDone => ({
  reveal: 0,
  advance: 0,
  opening: 0,
  takingback: 0,
});
