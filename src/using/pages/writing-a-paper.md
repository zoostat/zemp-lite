# Writing a paper

Insert a heading, a table, a figure, a citation or a cross-reference from the bar over a paper's source. See its length and what Typst says of it, find a line on the page, find and replace in the source, and have its spelling checked.

## Insert

The bar over the source holds two menus, **Paper ▾** for the paper and its files and **View ▾** for how the source and the page are shown, then **Insert ▾**, **Find** and **Show in page**. Settings, under Bars, has a switch for each of these buttons, and for an **Outline** button that is off as Zemp Lite starts. **Insert ▾** writes where the cursor is. It writes a heading, or a table or a figure that a script of the project exports, each listed with the script and the line that writes it. It also writes an equation, a footnote, a citation of a work in the file of references, or a cross-reference to a table or a figure by its label.

![The bar over the sample paper's source, with Insert open: its seven items, and beside them the table a script exports, named with the script and the line that writes it.](the-bar-over-a-paper)

A table or a figure is put in a figure of its own, with a label made from its file's name, as `<tbl-returns>`, and the cursor waits in its caption. What is written is shaded for a moment, and <kbd>⌘Z</kbd> takes it back. Insert is the one control of Zemp Lite that writes for you, and it writes only a paper's text.

## The length and the problems

The line at the foot of the window gives the length of the writing in words, with its tables and figures as the page numbers them, and after it Typst's version and how long the page took to set. The words counted are those of the headings, the paragraphs, the captions and the footnotes, not those of the code, the equations or a table's cells.

While all is well the bar says nothing of problems. Where Typst cannot set the paper, or warns of something in it, a bar rises at the foot of the text. It names the file and the line, in the paper, its settings or its references, and gives Typst's words. **Go to line** puts the cursor there, and where the line is in another of the paper's files the bar opens that file at it. Where a name is not there and another is near, the bar offers it, as **Use mincer1974**. With several problems the bar counts them, as 1 of 3, and the count goes to the next. The bar goes by itself once the problem is put right. Meanwhile the page shows the paper as it last set.

## The page, Find and View

**Show in page**, or <kbd>⌘J</kbd>, brings the page to where the cursor's text is set and marks it for a moment. <kbd>⌘J</kbd> on the page goes back to the source, the cursor where it was.

**Find**, or <kbd>⌘F</kbd>, finds in the source and replaces.

**View ▾** holds the size of the text, with A− and A+ to change it, and four things that are ticked when on: **Wrap long lines**, **Spelling**, **Outline pane** and **The page**. **Wrap long lines** puts a long line under itself. Off, each line stays on one line and the source scrolls sideways. The choice is kept, and is also among the settings, under Editing.

## Spelling

**Spelling**, in **View ▾**, underlines the misspelt words of the text in red, and stops when chosen again. Only the text is read: never code, a label, a reference, a file's name or an equation. A word in capitals, as OLS, and a name with its capital, as Hausman, are let be, and a word is not marked while you are still typing it.

The language is the one the paper names, as `#set text(lang: "en", region: "us")` for American English, and British English where it names none. In British English both organise and organize are right. Zemp Lite carries word lists for British and American English, with the words of statistics added to each. In a paper that names another language nothing is underlined, and resting on **Spelling** says so. The word list is fetched the first time Spelling wants it. The choice is kept, and is also among the settings, under Editing.
