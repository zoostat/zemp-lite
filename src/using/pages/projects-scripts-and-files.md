# Projects, scripts and files

A project is a folder of scripts and data kept in this browser: make one, fill it, and take it out as a zip.

## Projects

The screen of projects lists the projects this browser keeps, as a table, the one opened last first. Each row has the project's scripts, how its last run went here (clean, with warnings, stopped by an error, or not run), its size, and when it was opened and exported. Press a row to open its project. **Find a project**, over the table, keeps the rows whose name, or a script's name, holds what you type. In the column on the left, **New project** asks for a name and makes a project with a first script. Under the table stand five example projects, each downloaded from its row: see [The example projects](the-example-projects). From inside a project, **All projects**, at the foot of the icons down the left, goes back to the list. **Projects ▾**, at the top left, opens a list for the project. It has the project's files, what is made in it, and the project as a whole: back to all projects, export it, rename it, report a problem.

Each project in the table has **Open** and **Export** at the end of its row, and beside them a menu: **Rename**, **Duplicate**, **Export project** and **Delete**. A Scratch project that this browser keeps from an earlier version of Zemp Lite stays where it has anything of yours in it. It is a project like any other, renamed, exported and deleted as they are, and its row says where it comes from. One with nothing of yours in it was removed when this version first started.

## The files of a project

Press the project's name, in the bar at the top, to open the window of all its files. <kbd>⌘O</kbd> opens it too, from any place. Press a file to open it.

![The window of all the files of an example project, over the script. The files stand in their folders, each with its size, when it changed and a menu button at the right. At the foot are New script, New paper, New text file, New folder and Add files.](the-files-window)

The window lists the files in two ways. **Tree** shows them in their folders. **Latest first** shows every file in one list, the one changed last at the top, with its folder beside it. Each file has its size and when it last changed.

**Find a file** finds a file by any part of its name, in any folder. Type the part: the files that have it are listed, with the part marked. <kbd>↑</kbd> and <kbd>↓</kbd> move over the rows, <kbd>↵</kbd> opens the one they are on, and <kbd>Esc</kbd> closes the window.

**Projects ▾** begins with **Files**, which lists the same files beside the menu. Press one to open it. **All files**, at the foot of that list, opens the window. **Projects ▾** has **New script**, **New folder** and **Add files** too.

At the foot of the window, five things add to the project:

- **New script**, **New paper**, **New text file** and **New folder**: type the name in the row where it will stand. A paper is made in the folder `paper`, with its settings file beside it, and opens in Paper. A text file holds plain notes, a README for instance. Its name ends in `.txt`, or in `.md` if you type that.
- **Add files**: data files from this computer, which a script can then read. A data file the import preview opens for is shown there as it is added.

A script, a paper and a plain note open to be written. A picture opens in Plots, as it is: an SVG, a PNG, a JPEG, a GIF or a WebP file. **Back to the plots**, over the picture, shows the plots of the runs again. A data file of separated values, whose name ends in `.csv` or `.tsv`, opens in the import preview. So does a workbook: `.xlsx`, `.xlsm`, `.xls` or `.ods`, where the sheet and the cells to read are chosen too. So does a Parquet or an Arrow file, `.parquet` or `.arrow`, where the columns to read can be chosen, and a Stata file, `.dta`, whose labels and missing codes stand under the names of its variables. A JSON file, `.json` or `.jsonl`, opens there too, a fixed-width text, `.fwf`, whose fields are marked on its first lines, and a packed file, `.gz` or `.zip`, of which one file is chosen where it holds several. A text of another name, such as `.txt` or `.dat`, opens as text, and **Import** in its menu opens the preview. The preview shows the first rows as the engine reads them, each column's name and type, and the statement that reads the file, which **OK** writes into the script at the cursor. **Cancel** writes nothing, and **Open as text** shows the own text of a file of separated values. Any other file that is text, such as a table a script exported, opens to be read. The line at the top of the window says beside its name that it is read only, and nothing typed changes it. A file that is none of these does not open. **Save a copy**, in its menu, saves it to this computer.

Each file and folder has a menu at the right of its row in the window. A right-click on the row opens the same menu where the pointer is. A file's menu has **Open**, **Rename**, **Move to**, **Duplicate**, **Copy**, **Delete** and **Save a copy**, which saves the file to this computer. A folder's menu has what is made in it, and **Paste** once a file or a folder is copied. A right-click on the empty part of the list has what is made in the project. In the list beside **Files**, a right-click on a file or a folder opens its menu too.

The keys do the same for the row the keyboard is on. Press <kbd>↓</kbd> to go onto a row. Then <kbd>F2</kbd> renames it, <kbd>⌘D</kbd> duplicates it, and <kbd>Delete</kbd> deletes it, after the app asks. On a Mac, <kbd>⌘⌫</kbd> deletes too. <kbd>⌘C</kbd> copies the row, and <kbd>⌘V</kbd> pastes the copy into the folder of the row the keyboard is on then. A letter typed on a row goes into **Find a file**.

The files Zeff opens by name, the main script and `zeff.toml` among them, keep their names and places: their menus have no rename, move or delete, and the keys say why.

Several rows can be chosen at once. Hold Shift and press a row to choose every row from the one pressed last. Hold ⌘ and press a row to add it, or to take it out. From the keyboard, <kbd>⇧↓</kbd> and <kbd>⇧↑</kbd> choose. The window then counts the rows chosen, with **Move to**, **Delete** and **Clear**. They are moved together, all of them or none, and deleted together after one question that counts them. Drag a file or a folder onto a folder to move it there. Drag one of several chosen rows, and the others go with it. Drag files from this computer onto a folder to add them there.

## Find in project

Press <kbd>⇧⌘F</kbd> to find a word in every script, paper and text file of the project at once. The list of commands has **Find in project** too. Type what to find: the matches are listed under the name of each file, each with the number of its line and the line itself. Data files are not searched. Three buttons say how it is matched. **Whole words** leaves out a longer word that holds the one typed. **Match case** tells capitals from small letters. **Regular expression** reads what is typed as a pattern. A pattern that cannot be read is said so, and nothing is listed. Press a match to open its file at that line, with the cursor where the match begins. <kbd>↓</kbd> and <kbd>↑</kbd> move through the matches and <kbd>↵</kbd> opens the one marked. Open the window again and it shows the same matches, ready for the next one. <kbd>Esc</kbd> closes it. Nothing is replaced.

## When a script names a file

If you rename, move or delete a file that a script names, the app says which script names it, and on which line. It never rewrites a script for you.

## Taking a project out

**Export project**, or <kbd>⇧⌘E</kbd> from any place, writes the whole project as one zip: its scripts, its data and what its runs wrote. **Open project**, on the screen of projects, opens such a zip again, here or in another browser.

## A project that names another Zeff

A project names the Zeff engine it runs on, in its `zeff.toml`, and runs on that engine and no other, so that its results cannot change under it. This app carries one engine. A project may name another, as one made here before the app's engine changed. Then a line under the top bar says so and offers to move the project to this app's engine. That rewrites the one line of `zeff.toml` and nothing else. Until it is moved, the engine refuses to run it, and says why. After the move, run its scripts again. Where a result differs from before, the notes of that Zeff release say what changed.
