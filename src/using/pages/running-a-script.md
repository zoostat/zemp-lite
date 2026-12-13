# Running a script

Run the whole script, one statement, or a part of it, and see how the run went.

## The whole script

Press **Run**, at the right end of the row over the script, or <kbd>⌘⇧↵</kbd>. The statements run in order, and each one's result opens under it. While a run goes the button reads Stop: press it to end the run, and what has finished is kept.

The keys run the script from Data, Plots and Help too. Those places have no **Run** of their own: there a run is ended with `Stop the run`, in the list of commands.

**Check**, beside **Run**, looks the script over as Zeff does before it runs it, and runs nothing: a misspelt name or a wrong argument turns its line red, and the foot counts what was found.

## A line with an error

A line that Zeff cannot accept is tinted faint red, with a red dot before its number and a wavy line under the place Zeff means. The script is looked over a moment after you stop typing, and again on **Check** and on **Run**. A script with a red line does not run.

**Show error**, in the notes beside the line, opens what Zeff says under the line: the error with its code, what to do about it, and a link to the page of that code in Help. While it is open the link reads **Fold**, which closes it. Nothing opens by itself.

While you type in a red line it fades, and its dot and its link step aside, so that the list of names has a quiet place. When you pause, the line is looked over again, and is red only if it is still wrong. The key that runs a statement is not shown on a red line.

## One statement at a time

<kbd>⌘↵</kbd> runs the statement the cursor is in, with the statements it needs, and leaves the rest as it was. The cursor then moves to the next statement, so that the keys, pressed again and again, run a script one statement at a time, past blank lines and comments. After the last statement the cursor goes to a new empty line under it, ready for the next to be written.

The key itself stands in a small box at the right end of the line the cursor is on. Press it there for the same; rest the pointer on it to read which lines it runs. The window moves only as far as it must to show the result and, under it, the line the cursor went to: that line is never left out of sight. Under a result taller than the window it stands near the foot, with the end of the result over it; scroll up to read the result from its start.

`Run the statement and stay`, in the list of commands, runs the statement and leaves the cursor where it is.

## A part of it

- Rest the pointer on a statement's line number: it reads **Run to here**, and pressing it runs the statements before that line.
- The commands have the rest. Press <kbd>⌘K</kbd> and type `run`.

![The list of commands with run typed, over the script: Run the script, Run the statement at the cursor, Run the statement and stay, Run section, Run to here and Run from here, each with a few words on what it runs.](the-ways-to-run)

On Windows and Linux, <kbd>Ctrl</kbd> takes the place of <kbd>⌘</kbd>.

## How the run went

The foot of the window says how the last run went, in every place, with a light and one sentence:

- green: the run's number, the time it began, how many statements it ran and how long they took. The results on the page are those of the script as it stands.
- amber: the script has been edited since that run, and the sentence ends `results out of date`, with **Run** beside the words.
- blue, while a run goes: `Running`, and the statement it is at.
- red: an error ended the run, and the sentence says the line it stopped at.

Press the sentence for the run's facts: the engine, the seed, and where the time and the memory went. Beside it the foot counts the run's warnings, or names its error by its code: press either to go to its line in the script. At its right end the foot names the engine and says that it runs in this browser.

If a statement fails, its error is shown under it, with the line and what to do, and the statements after it are marked `not run`. A warning does not stop a run: it is shown over the result it is about, with **Explain** to open the page of its code.
