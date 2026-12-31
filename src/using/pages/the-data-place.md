# The Data place

Look at the frames a run made: sort them, keep some rows, search them, and read about each variable.

## The frames

Run the script, then open Data, the second of the icons down the left. The row over the table names the frame shown and says how many frames the scripts made. **Open frame ▾** there lists the frames of each script's latest run, under their script and the time it ran, each with its size and the line that made it. Press one to show it. Two scripts may each make a frame of the same name: each is listed under its own script. A script edited since its run has its heading hatched. In the script, the note of a frame opens Data on that frame.

![The Data place. One row over the table has the frame's name, Open frame, the count of frames, the words Grid and Variables, the fields that keep and search rows, and Columns. Under it are the rows of a frame as a table, each column headed by its name. A line under the table has the frame's size, the columns shown, and the script and the line that made the frame.](the-data-place)

Each column is headed by the variable's name, and is as wide as its name and its widest value. Under the name is its kind where it is not a number: labelled, category, date or text. Where some of its values are missing, the head counts them in amber. Rest the pointer on a head for the variable's label, and for a number's type, whole number or decimal. A missing value is written `NA`, never left blank. The numbers of a column are drawn with one count of decimals, the most any of them has, so that their points stand under each other. What is copied and searched is the figure as the engine wrote it.

Press a column's head to choose it. The column is tinted, and the variable's card opens at the right of the table. It gives the variable's type, its label and unit, how its values are spread, and the engine's figures of it, for a number its mean, standard deviation, least, median and greatest value. **Show in Variables**, at the top of the card, shows the same card in **Variables**. Press the head again, or the card's ×, to close the card. Until a head is pressed the table has the whole width.

The line under the table gives the frame's size, how many of its columns are shown, and the script and the line that made it. Press those to go to that line in the script.

## Sorting, keeping and searching

- Press the arrows in a column's head to sort the rows by it, and again to turn the order.
- **Keep rows where** takes a condition, as `year == 2012`, and keeps the rows it holds for. The line under the table then says how many rows are kept, and the statement that keeps them. The rows are the run's own, and nothing is run again. A condition can name the frame's variables, another frame of the run and a function of the project, and no other name of the script. While the engine keeps the rows of a large frame, **Cancel** stops it, and every row stays.
- **Search the cells** keeps the rows with a cell that holds what you type.

Nothing here changes the frame or the script: the view is yours alone. **Copy as Zeff** puts on the clipboard the statement that gives what you see, to paste into the script if you want to keep it.

## The variables

**Columns**, in the row, lists the variables of the frame, each with its type in words. Untick one to hide it from the table. **Hide all** and **Show all** act on every one. Escape, or a press elsewhere, closes the list.

The row numbers stay at the left as the table is scrolled across, and so does the frame's first column, or a panel's unit and time. To freeze another, press its head with the right button and choose **Freeze this column**, and **Unfreeze** to set it free. Each variable's pin in **Columns** does the same. In the list of commands, `Freeze columns` opens that list and `Unfreeze all` brings back the usual ones. Frozen columns stand at the left in the frame's order, parted from the rest by a thin line. They take at most half the table's width, and a line under the table names any column past that. Which columns are frozen is kept for each frame, and never written into the script.

**Variables**, in the row, shows the frame's dictionary in the table's place, and **Grid** shows the table again. The dictionary has one row a variable. It gives the name with its label and unit under it, the type, the value labels or levels, and how many of the values are missing. Then come the measure and the part in a panel, a sketch of its distribution and a summary. For a variable with value labels or of two values, the summary gives each value's share by its label, then the count of missing values. For a number it gives the mean and standard deviation, and for a category the largest level. **Find a variable or a label** narrows the rows, and the words beside it keep the numbers, the labelled variables, the categories or those with missing values.

Press a variable's name for its card, at the right of the dictionary: the same card as beside the table, with **Show in Grid** at its top. The card gives the variable's type, measure and label, and its distribution, or its value labels or levels with their counts and shares. Then come its numbers, and five examples, the first five different values that are not missing. It says how many values are missing, and gives the statement that made the frame and those that read the variable. Each has its line, which you can press to go there.

## Editing a variable

A variable's name, its label, its value labels, its type and a category's levels are edited in its card, in **Grid** or in **Variables**. In the card, after the word Edit, press **Name**, **Label**, **Value labels**, **Type** or **Levels**. In Variables you can also press the label, the type or the values in the variable's own row. Nothing is changed there. The card shows the edit as the statement that makes it, under the words The Zeff it writes, with three buttons. **Add to script** writes the statement into the script on the line after the statement that made the frame, so that every later statement sees the change, and shows the script there. Undo takes it out again. **Copy** puts the statement on the clipboard, and **Cancel** ends the edit with nothing written.

The frame changes when the script next runs, and the change stays in the script for anyone who runs it again. Under the buttons the card says which line the statement will follow. Where a new name is still written the old way on later lines, it names those lines, for you to change the name there too. A type is changed only to one the language converts to, and a category's levels are put in a new order with the arrows beside each.

## Suggested kinds

A file of plain values, such as a CSV, says nothing of what its columns are. For a variable that carries no label, no value labels, no category and no measurement level, the engine looks at its values and may suggest what kind it is. It suggests yes or no for a number whose values are 0 and 1 and nothing else, and a category for a text of at most 50 different values. A code is suggested for whole numbers that only name something, such as a firm's number. Two variables that together pick out every row once are suggested as the unit and the time of a panel, and a text whose every value reads as a date as dates. `suggest_kinds` in a script prints the same table. A variable that reads as a measurement is given no suggestion.

In Variables, a band over the dictionary says how many suggestions there are, a last column headed Suggested names the kind beside each variable, and **Suggestions** keeps the dictionary to those variables. Press a variable's name for its card. Under the word Suggested the card says what was seen in the values and shows the statement that would make the variable so. **Accept** writes that statement into the script, as an edit is written. For a yes or no it first asks what 0 and 1 mean, with no and yes standing in for you to change, and the button then reads **Write into the script**. **Not now** puts the suggestion away, and it stays away when the project is opened again. A code has no statement to accept: the card leaves out its mean, since a number that names something has none worth reading.

A suggestion changes nothing. The frame changes only when a statement you accepted is in the script and the script runs.
