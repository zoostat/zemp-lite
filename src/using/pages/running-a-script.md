# Running a script

Run the whole script, one statement, or a part of it, and see how the run went.

## The whole script

Press **Run**, at the right end of the row over the script, or <kbd>⌘⇧↵</kbd>. The statements run in order, and each one's result opens under it. While a run goes the button reads Stop: press it to end the run, and what has finished is kept. The keys run the script from Data, Plots and Help too. Those places have no **Run** of their own: there a run is ended with `Stop the run`, in the list of commands.

**Check**, beside **Run**, looks the script over as Zeff does before it runs it, and runs nothing: a misspelt name or a wrong argument turns its line red, and the foot counts what was found.

## A line with an error

A line that Zeff cannot accept is tinted faint red, with a red dot before its number and a wavy line under the place Zeff means. The script is looked over a moment after you stop typing, and again on **Check** and on **Run**. A script with a red line does not run.

**Show error**, in the notes beside the line, opens what Zeff says under the line: the error with its code, what to do about it, and a link to the page of that code in Help. While it is open the link reads **Fold**, which closes it. Nothing opens by itself.

While you type in a red line it fades, and its dot and its link step aside, so that the list of names has a quiet place. When you pause, the line is looked over again, and is red only if it is still wrong. The key that runs a statement is not shown on a red line.

## A line with a warning

A warning that a run gives is shown the same way, in amber. The line is tinted faint amber, with an amber dot before its number. **Show warning** stands in the notes, in the place of the statement's note, to open what Zeff says. The statement ran: its result is under it as before, and the key that runs it is still shown on the line. If a statement fails as the script runs, its line turns red as above, with **Show error**, and the statements after it are marked `not run`. What it printed before it failed stays under it. A line you have not edited since the run keeps its amber or its red. A line you edit is the run's no longer once you pause, since only a new run can say whether it still warns or fails.

Press <kbd>F8</kbd>, from any place, to go to the next red or amber line of the script and open what is said of it, and again for the one after. <kbd>⇧F8</kbd> goes back.

## One statement at a time

<kbd>⌘↵</kbd> runs the statement the cursor is in, with the statements it needs, and leaves the rest as it was. The cursor then moves to the next statement, so that the keys, pressed again and again, run a script one statement at a time, past blank lines and comments. After the last statement the cursor goes to a new empty line under it, ready for the next to be written. The key itself stands in a small box at the right end of the line the cursor is on. Press it there for the same, or rest the pointer on it to read which lines it runs. The window moves only as far as it must to show the result and, under it, the line the cursor went to: that line is never left out of sight. Under a result taller than the window it stands near the foot, with the end of the result over it. Scroll up to read the result from its start. `Run the statement and stay`, in the list of commands, runs the statement and leaves the cursor where it is.

## A part of it

- Rest the pointer on a statement's line number: it reads **Run to here**, and pressing it runs the statements before that line.
- The commands have the rest. Press <kbd>⌘K</kbd> and type `run`.

![The list of commands with run typed, over the script. It lists Run the script, Run the statement at the cursor, Run the statement and stay, Run section, Run to here, Run from here and Run from a fresh session, each with a few words on what it runs.](the-ways-to-run)

On Windows and Linux, <kbd>Ctrl</kbd> takes the place of <kbd>⌘</kbd>.

## The console line

The line at the foot of the window, after the sign ›, runs a statement without adding it to the script: type it and press <kbd>↵</kbd>. It sees what the script made, and changes nothing in the script. <kbd>⌃`</kbd> puts the cursor there from any place. What it prints opens over the script, in a drawer. The statements run in a project are remembered, the newest first: those typed in the console line, and those run from the script. Press <kbd>⌃R</kbd> on the console line, or choose `History` in the list of commands, to open the list of them. Typing narrows it, as it narrows the list of names. <kbd>↵</kbd> puts the statement chosen on the line, ready to change or to run, and <kbd>⌘↵</kbd> copies it into the script. The project keeps its last 500, and a project exported leaves them out.

## How the run went

The foot of the window says how the last run went, in every place, in one sentence:

- After a run: the run's number, the time it began, how many statements it ran and how long they took. The results on the page are those of the script as it stands.
- After an edit: that the script has been edited since that run, ending `results out of date`, with **Run** beside the words. The sentence says `Out of date` too where a data file the script read has changed since.
- While a run goes: `Running`, and the statement it is at.
- After an error: the run's number and the line it stopped at.

A run does not compute again what it can read. A statement that binds a name, prints nothing and took Zeff more than a moment is kept in a cache. The next run reads it from there where the statement, and all it rests on, are as they were. A statement that prints or draws always runs again. The cache lasts until the window is closed or loaded again. `Run from a fresh session`, in the list of commands, reads nothing from it: it clears the console's drawer and computes every statement again.

Press the sentence for the run's facts: the engine, the seed, which lines were read from the cache, and where the time and the memory went. Beside it the foot counts the errors and warnings on the script's lines: press the count, as <kbd>F8</kbd> does, to open the next of them in turn. A Run that the check refuses runs nothing, and the sentence says so: `Not run`, with the number of errors found. At its right end the foot names the engine and says that it runs in this browser.

A warning does not stop a run, but an error does. An error that Zeff raises in another file of the project has no line in this script. It is shown under the statement that called it, with the line and what to do, and the way to the page of its code. Each run of the whole script leaves a record in the project. [Past runs](past-runs) lists them.
