# Reading a data file

Add a file of data, see its first rows as the engine reads them, and have the statement that reads it written into your script.

## Opening the preview

**Add files**, at the foot of the window of the project's files, brings a file from this computer into the project. A file dragged from this computer onto a folder of the window comes in too. As a data file is added, the import preview opens for it. To open the preview at another time, press the file in the window, or in the list beside **Files** in **Projects ▾**.

![The import preview of a file of wages, over the script. At the top are the file's name and the button Open as text, and under them the separator, the tick for a first row of names, and the names. In the middle are the first eight rows, each column headed by its name and its type. At the foot are the name the data takes in the script, the statement that reads the file, Cancel and OK.](the-import-preview)

The preview shows the first rows as the engine reads them. Each column is headed by its name, its type and how many of its values are missing. Under the rows stands what the reader says of the file, a warning or an error among it. The file is read in this browser, and nothing of it is sent.

## The choices

Each choice changes the rows as you make it, and the statement under them too. What there is to choose depends on the file.

- Separated values, `.csv` and `.tsv`: **Separator** is the character between the values. The reader finds it, unless you name another. Untick **The first row has the names** where the file begins with its first row of data.
- A workbook, `.xlsx`, `.xlsm`, `.xls` or `.ods`: **Sheet** is the sheet to read, and **Cells** keeps to a part of it, as `A2:F500`.
- A Parquet or an Arrow file, `.parquet` or `.arrow`: press the count beside the word Columns, and tick the columns to read.
- A Stata file, `.dta`: there is little to choose, since the file says what it is. Its labels, its value labels and its codes for a missing value stand under the names.
- JSON, `.json` or `.jsonl`: where the records lie inside an object of the file, **Records** says which list of them is read.
- Text in columns of fixed width, `.fwf`: the first lines are shown as they are. Press between two characters to begin a field there, and press again to take it back. **Fields by** takes the widths of the fields, or the positions a codebook lists, and **Their names** is for what to call them.
- A packed file, `.gz` or `.zip`: it is read as the file inside it. Where a zip has several, **File** says which.

**Names** leaves the names of the columns as the file has them, or makes each a name that is easy to type, in small letters with underscores.

A text whose name ends in `.txt` or `.dat` opens as text. **Import**, in its menu, opens the preview, where **Values** says whether its values are separated by a character or stand in columns of fixed width.

## The statement

**Its name in the script** is what the data will be called, and is taken from the file's own name. Type another if you wish. The preview says when a name cannot be used, and why.

**OK** writes the statement into the script at the cursor, as one step that <kbd>⌘Z</kbd> takes back. **Cancel**, or <kbd>Esc</kbd>, writes nothing. The file stays in the project either way. Run the script, and the frame is there, in [the Data place](the-data-place) too.

**Open as text** shows the file's own text, to be read and not changed. It is greyed for a file that is not text. The engine's page of [import](help:import) has every option a statement can give.
