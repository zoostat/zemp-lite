# The notes beside each statement

Beside each statement a note says what it made. Press one to see what the statement printed.

## What a note says

A note names what its statement made, in the engine's words: the name it bound, the type, and its size. The size of a frame is its rows and variables, as `wages Frame · 15,571 × 13`, and that of a fit or a test the observations it used, as `m3 RegFit · N 15,366`. A statement that only prints has the head of what it printed.

A dot before the note has the colour of what was made: plum for a frame, olive for a table, pink for a fit and orange for a plot. The dot repeats what the note's words say, so nothing rests on the colour alone. A number, a text or a list has no dot. A note too long for its place is cut short: rest the pointer on it, or reach it with the Tab key, to read it whole.

![The Script place after a run with every output folded: beside each statement a note with a dot of its kind's colour, a name, a type and a size, and nothing between the lines of the script.](the-notes)

## Folding and unfolding

A note with something to show is a button. Press it to unfold what the statement printed, under the statement, and again to fold it. <kbd>⌥↵</kbd> does the same for the statement the cursor is in.

**Fold all** and **Unfold all**, in the row over the script, act on every statement at once. An error shown under its statement, raised in another file the script uses, stays unfolded. **Notes**, at the left of that row beside **Project** and **Outline**, hides the notes and shows them again.

A line with an error or a warning has no note: a link to what Zeff says of it stands in the note's place, as [Running a script](running-a-script) says. So has the statement where a run stopped.

An unfolded output has a line of its own at its head: the name of what the statement made, its line, how long it took, **Copy as text**, which copies what was printed, and **Fold**.

## From a note to Data and to Plots

A note with an arrow at its end leads to the place that shows what its statement made at length. Press the note of a frame, and Data opens on that frame. A plot's note folds and unfolds its figure as any other, and the arrow beside it opens Plots on that plot.

## When the script changes

A note also says how its result stands to the script as it is now:

- `edited · not run`: you changed this statement since it ran.
- `stale`: a statement above it changed, so this result may no longer hold.
- `not run`: the run ended before it, or it was never run.
- `running…` and `waiting`, while a run goes.

Run again and every note is fresh. The script itself is never changed by a run.
