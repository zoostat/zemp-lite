# Tables in a paper

Type a small table in the paper itself, then merge its cells, add rows and columns and choose its lines from the bar over it.

## Two kinds of table

A table of results comes from a script. The script exports it, the paper sets the file, and the table follows when the script is run again: see [Papers and PDFs](papers-and-pdfs). A table of words, or of a few figures you type yourself, is written in the paper. This page is about the second kind.

## Beginning a table

Choose Table in **Insert ▾**. A grid opens beside it: point at a size, up to 8 rows by 6 columns, and the table is tried on the page. Press the size to write it. It has a row of headings over the rows you chose, and the three lines of Zeff's own tables. It has a caption too, and a label, as `<tbl-1>`. The cursor waits in the first heading. Each cell is typed between its own square brackets.

Under the grid are the tables the project's scripts export, under the words From a script.

## The table's bar

While the cursor is in a table, a bar stands over the text and says where the cursor is, as Table 1, row 1, column 2. On the page the edges of the cells are drawn, dashed. Press a cell on the page and the cursor goes to it in the source.

![The Paper place with the cursor in a cell of a typed table. Over the text is the table's bar, which says Table 1, row 1, column 2, and then has Merge, Split, Row, Column, Lines, Across pages and Landscape. At the right the page has the table, the edges of its cells dashed.](the-bar-of-a-table)

- **Merge ▾** joins cells: **Merge with the cell to the right**, **Merge with the cell below**, or **Merge the cells selected**. To select several, press one on the page, then hold Shift and press another. The words of each are kept.
- **Split** makes a merged cell the cells it was.
- **Row ▾** has **Add a row above**, **Add a row below** and **Delete this row**.
- **Column ▾** has **Add a column to the left**, **Add a column to the right** and **Delete this column**.
- **Lines ▾** has four looks: **Zeff's three lines**, **Every cell lined**, **A frame** and **No lines**. Under them, **Draw a line under this row** draws one more.
- **Across pages** lets a long table go on at the top of the next page, under its headings again. The table needs its label for this.
- **Landscape** sets the table on a page of its own, turned on its side.

Point at any of them and the page shows the table as it would be, before anything is written. <kbd>⌘Z</kbd> takes a change back in one step. What cannot be done where the cursor is stays greyed, and says why when the pointer rests on it.

## A table without the bar

The bar reads the tables Insert writes and most others. A table written in a way it does not read, one with a comment between two cells for instance, has no bar and is never changed by one. It is still set on the page.

A table is referred to by its label, as `@tbl-1`, which the page shows as Table 1. Typed tables and those from scripts are numbered together, in the order they stand.
