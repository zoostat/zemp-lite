# The console

Ask a question of the script without adding anything to it: a mean, a frame with some rows left out, a model with one more variable.

## Open it

Closed, the console is one line at the foot of the window, after the sign ›. Press it, or <kbd>⌃`</kbd> from any place, and it opens under the script. <kbd>⌃`</kbd> pressed again goes back to where you were, and <kbd>Esc</kbd> closes it. It stays open in Data, Plots and Paper.

Drag its edge to make it taller. **View ▾**, in its bar, puts it beside the script where the window is wide enough, and hides the names at its right.

## Ask a question

Type a statement. A moment after the last key, the line under it says what it would give: a number, a frame and its size, the length of a table, or the word that was meant for one that is wrong. Inside a call it shows the call's usage. A statement that writes a file is not worked out until it is asked, nor one that draws at random where no seed is set.

<kbd>↵</kbd> asks it. It runs after the script as the script last ran, and its answer is kept under it. In an open bracket <kbd>↵</kbd> starts a new line, and <kbd>⇧↵</kbd> always does.

![The console open under the script: a statement that was typed, and under it what it printed. The names of the script are at the right.](the-console-line)

A long answer shows its first 13 lines, with a link to the rest. A plot is drawn small, and Plots lists it apart from the plots of the script. Where a word is wrong it is underlined, with a button that asks again with the word that was meant.

To ask a part of the script, select it there and press <kbd>⌥↵</kbd>. With nothing selected, the name that the statement makes is asked.

## Put it into the script

**Into the script**, beside a statement, writes it at the cursor, and never above a name it reads. The names it needs from the console go in with it. A name the script has already is written with a 2 after it, so that both stand. The line at the foot says what was written, and **Undo** takes it back.

To put several in together, tick the box at the left of each. <kbd>⌘↵</kbd> writes the statement being typed, without asking it.

## The names

A name made in the console is there for the next statement. The names stand at the right, those of the script under them. Press one to put it on the line. The × beside a name forgets it, with what was made from it.

## After a run

**Keep in view** puts an answer at the right, where it is asked again after every run of the script. When it changes, the old value stands beside the new one.

A line marks the answers that were asked before the run. **Ask them again**, on that line, brings them up to date and says which changed. A statement that no longer runs is let go, and the next answer says so. <kbd>⌃L</kbd> clears the answers, and the names stay.

## What was asked before

<kbd>↑</kbd> brings back the statement asked last. With a word typed first, it brings back only those that begin with the word.

**History**, or <kbd>⌃R</kbd>, lists the statements run in the project, the newest first. Typing narrows the list. <kbd>↵</kbd> puts the statement chosen on the line, and <kbd>⌘↵</kbd> writes it into the script. The project keeps its last 500, and a project exported leaves them out.
