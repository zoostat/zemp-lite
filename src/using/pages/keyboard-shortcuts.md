# Keyboard shortcuts

The keys the app answers to, place by place. On Windows and Linux, Ctrl takes the place of ⌘.

The sign ⌃ is the Control key itself, on every computer.

A key answers whether or not its button is in the bar. Settings, under Bars, can switch a button of the bar over a script or over a paper off: its key still works, and what it did stays in the list of commands.

## Anywhere in a project

- <kbd>⌘K</kbd>: the list of commands.
- <kbd>⌘1</kbd> to <kbd>⌘5</kbd>: the places, in the order of the icons down the left: Script, Data, Plots, Paper, Help. A browser has the same keys for its own tabs, and may keep them. Each place is in the list of commands too.
- <kbd>⌘↵</kbd>: run. Outside the script it runs the whole script, and in Paper the scripts whose files the paper uses. With the cursor in the script it runs the statement at the cursor.
- <kbd>⌘O</kbd>: open the window of all the project's files. Pressed again, it closes the window. A press on the project's name, in the bar at the top, opens it too.
- <kbd>⇧⌘F</kbd>: find in project. A window searches every script, paper and text file. Pressed again, it closes the window.
- <kbd>⇧⌘E</kbd>: export the project as a zip. Edge, and Firefox on Windows and Linux, keep these keys for a thing of their own: there the app does not take them, and `Project: export` in the list of commands does the same.
- <kbd>⌃`</kbd>: open the console and put the cursor on its line. From the console it goes back to where you were.
- <kbd>⌘,</kbd>: open Settings, as the gear at the foot of the icons down the left does. A browser may keep these keys for its own settings. The gear and the list of commands remain.
- <kbd>F8</kbd>: go to the next line of the script with an error or a warning, and open what is said of it. <kbd>⇧F8</kbd> goes to the one before. The foot counts them.

## In the window of all the files

- <kbd>↓</kbd> and <kbd>↑</kbd>: go onto a row, and from row to row. <kbd>↑</kbd> from the first row goes back to the field.
- <kbd>↵</kbd>: open the file the keyboard is on.
- <kbd>F2</kbd>: rename the row the keyboard is on.
- <kbd>Delete</kbd>: delete it, after the app asks. On a Mac, <kbd>⌘⌫</kbd> does the same. It can be put back for 30 days.
- <kbd>⌘D</kbd>: duplicate it.
- <kbd>⌘C</kbd>: copy it. <kbd>⌘V</kbd> pastes the copy into the folder of the row the keyboard is on.
- <kbd>⇧↓</kbd> and <kbd>⇧↑</kbd>: choose several rows, from the row the keyboard is on. <kbd>Delete</kbd> then asks of them all, once.

The same keys answer on a file or a folder of the list beside Files, in the menu Projects.

## In the script

- <kbd>⌘↵</kbd>: run the statement the cursor is in, with the statements it needs, and move the cursor to the next statement. After the last statement the cursor goes to a new empty line under it. Settings can have the cursor stay instead. Either way the list of commands has the other. The key stands at the right end of the cursor's line, and can be pressed there.
- <kbd>⌘⇧↵</kbd>: run the whole script.
- <kbd>⌥↵</kbd>: ask the text selected in the console. With nothing selected, ask the name that the statement makes.
- <kbd>⌥⇧↵</kbd>: unfold, or fold, the output of the statement the cursor is in.
- <kbd>F1</kbd>: open Help in a column beside the script, or close it. The column follows the cursor. It says what the function the cursor is on does, with the options your call sets marked, and on a line with an error or a warning what was said of the line.
- <kbd>⇧F1</kbd>: open the whole page in Help of what the cursor is on, a function or the error or warning of its line.
- <kbd>⌃Space</kbd>: open the list of names that fit what is typed. It opens by itself after one letter of a name, after the dot that follows a name, and after an option such as `se:` that takes one of a few values. <kbd>↑</kbd> and <kbd>↓</kbd> choose, <kbd>Tab</kbd> or <kbd>↵</kbd> takes the name marked. Settings can have it open after three letters, or only on this key.
- <kbd>⌃⇧Space</kbd>: with the cursor inside a call, go into the call's card in the margin. <kbd>↑</kbd> and <kbd>↓</kbd> go from row to row, and over the values of the argument being written. <kbd>↵</kbd> writes the one marked into the call, and <kbd>Esc</kbd> goes back to the code. Where the card was hidden the key brings it back first. Settings can show a strip at the foot of the script instead of the card, and the key then brings the strip back.
- <kbd>Esc</kbd>: close the list of names. Pressed again, it hides the card, or the strip, for this call.
- <kbd>Tab</kbd> indents, where no list is open. To leave the script by the keyboard, press <kbd>Esc</kbd> and then <kbd>Tab</kbd>.
- <kbd>↵</kbd>: a new line, indented as the line above asks. After a line that ends with an opening bracket, a comma, an operator or an equals sign, the new line starts one level in, four spaces deeper than its statement. After a statement that has ended it starts where the statements around it start: at the left edge, or four spaces in inside a function. A dot typed at the start of a line puts it one level in, as the next step of a chain, and a closing bracket typed there takes it back to the line that opened the bracket. Only the line being typed is indented: nothing else in the script is changed.

A bracket or a quote typed in the script, or in the console, is closed after the cursor. Typing its closing half steps over it. `Close brackets and quotes as typed`, in the list of commands, switches this off and on again, and the choice is kept in this browser.

## In a paper

- <kbd>⌘J</kbd>: show where the cursor's text is set on the page, marked for a moment. On the page, go back to the source, the cursor where it was.
- <kbd>⌘F</kbd>: find in the source, and replace.
- <kbd>⌘.</kbd>: with the cursor on a line where a citation's key or a label is not there, write the nearest name there is in its place, as the button under the line does.
- <kbd>⌃=</kbd>: write an equation where the cursor is. In a sentence it is `$x$`, with the x chosen to type over. On an empty line it is set apart, on lines of its own. Round words that are chosen it puts the two $ signs. On Windows and Linux the key is <kbd>Alt =</kbd>, since Ctrl with the equals sign is there the browser's own key for drawing the page larger.

Inside an equation, two letters, or a backslash and a letter, open a list of the notation they may begin. <kbd>↑</kbd> and <kbd>↓</kbd> choose, <kbd>Tab</kbd> or <kbd>↵</kbd> writes the one marked, and <kbd>Esc</kbd> closes the list. Any other key goes on typing.

## In the console

- <kbd>↵</kbd>: run the statement typed. It sees what the script made, and changes nothing in the script. In an open bracket it starts a new line.
- <kbd>⇧↵</kbd>: start a new line.
- <kbd>⌘↵</kbd>: write the statement into the script at the cursor, with the names it needs, and do not run it.
- <kbd>↑</kbd>: bring back the statement typed last in the console, and pressed again the one before it. <kbd>↓</kbd> goes forward again. With a word typed first, only the statements that begin with it come back.
- <kbd>⌃L</kbd>: clear the answers. The names made in the console stay.
- <kbd>Esc</kbd>: close the console.
- <kbd>⌃R</kbd>: open the list of the statements run in this project, the newest first: those typed in the console and those run from the script. Typing narrows the list, as it narrows the list of names. <kbd>↵</kbd> puts the statement chosen on the line, <kbd>⌘↵</kbd> copies it into the script, and <kbd>Esc</kbd> closes the list and leaves the line as it was. `History`, in the list of commands, opens the same list.
- <kbd>Tab</kbd>: complete a name.

![The list that ⌃R opens in the console: the statements run in the project, the newest first and marked, over the line on which they are searched.](the-statements-run)

## In Help

- <kbd>/</kbd>: put the cursor in the search field.
- <kbd>⌘↵</kbd>: in the search field, copy the example of the match marked. The arrows choose a match, and <kbd>↵</kbd> opens its page.
- <kbd>⌘[</kbd> and <kbd>⌘]</kbd>: back and forward through the pages opened.

## In the Data and Plots places

- <kbd>⌘C</kbd>: copy the cells chosen in the table, as the engine wrote them.
- <kbd>⌥←</kbd> and <kbd>⌥→</kbd>: move a plot of the strip one place, when the Tab key rests on it.

When the Tab key rests on the large plot:

- The arrows go from mark to mark, each with its card, and <kbd>↵</kbd> opens the row of a point in Data.
- <kbd>+</kbd> and <kbd>-</kbd>: zoom in and out. Shift with an arrow moves the view.
- <kbd>Esc</kbd>: close the card, and pressed again go back to the whole plot.
- On a causal graph the arrows go from variable to variable, and then along the arrows of the graph. Shift with an arrow moves the variable half a step.

## Everywhere

The Tab key reaches every control of the window. In a menu or a list, the arrows move and <kbd>Esc</kbd> closes it. In Safari, buttons are reached by pressing Tab with Option down, unless Safari's own setting is changed.
