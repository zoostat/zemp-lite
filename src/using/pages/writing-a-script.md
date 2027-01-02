# Writing a script

A list of the names that fit, a card for the call you are writing, and a command that sets the script out neatly.

## The list of names

After a letter of a name, the dot that follows a name, or an option that takes one of a few values, a list opens under the cursor with the names that fit. Each has one word for its kind. The names your script made come first, and after a frame's name and a dot the functions that take a frame. Beside the list a panel says what the name marked is, in the engine's words. Where one name is left, the foot of the list says it.

<kbd>Tab</kbd> or <kbd>↵</kbd> takes the name marked, and a function taken comes with its brackets. <kbd>⌃Space</kbd> opens the list where it is not open. [Settings](settings) can have it open after three letters, or only on that key.

## The card of a call

While the cursor is inside a function's brackets, a card in the margin lists what the function takes, one argument to a row.

![A call of reg being written in the script, and its card in the margin. The card names the function and what it does. Under that is a row for each argument with a sign before it, the formula written and se being written, with its four values as buttons. Its foot counts the arguments written.](the-card-of-a-call)

The sign before an argument says how it stands:

- ✓: it is written, and its value stands beside its name.
- ▸: it is the one being written. What it takes stands under it, and its values where there is a fixed list of them.
- ○: it is not written. Beside its name is what it takes, or the value it then has.
- ◆: the call cannot do without it.
- ✕: what is written is wrong. What Zeff says of it stands under it, and where Zeff knows the word that was meant, one press writes it.

Press a row to write that argument's name into the call, and one of its values to write the value. Press a row that is written to have its value chosen, ready to be typed over. Each press is one step that <kbd>⌘Z</kbd> takes back.

A long call shows seven rows, and a press on the last line shows the rest. The foot of the card counts the arguments written, and those that are wrong. <kbd>⌃⇧Space</kbd> takes the keyboard into the card, where the arrows move and <kbd>↵</kbd> writes. <kbd>Esc</kbd> hides the card for this call, and <kbd>⌃⇧Space</kbd> brings it back.

Settings, under Editing, can show a strip at the foot of the script instead. The strip stands in the card's place too where the notes are hidden.

## Brackets and new lines

A bracket or a quote is closed as you type it, and typing its closing half steps over it. <kbd>↵</kbd> starts the next line where the line above asks: one level in after an opening bracket, a comma or an operator. [Keyboard shortcuts](keyboard-shortcuts) has the rest.

## Setting the script out

`Format the script`, in the list of commands, sets the whole script out in Zeff's own layout: its spaces, its indents, and where a long statement breaks. What the script does is not changed. With some lines selected, it sets out only the statements they touch.

It is one step that <kbd>⌘Z</kbd> takes back, and a script that has been run keeps its results beside their statements. A script with a line that Zeff cannot read is left as it is. The foot of the window then says why, and the cursor goes to the line.

A script is never set out unless you ask, not when it is saved and not when it is run.

## A line that is wrong

The script is looked over a moment after you stop typing. A line that Zeff cannot accept turns red, with what is wrong and what to do a press away: see [Running a script](running-a-script). <kbd>F1</kbd> opens Help beside the script for the name the cursor is on: see [Finding help](finding-help).
