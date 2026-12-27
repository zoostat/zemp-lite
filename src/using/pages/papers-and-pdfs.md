# Papers and PDFs

Write a paper beside its page as Typst sets it, with the tables and figures your scripts export, and save a paper, or a script with its output, as a PDF.

## A paper

A paper is a Typst file of the project. Press **Paper** to write one: its source stands in the middle, and at the right the page as Typst sets it. Each example project holds a paper. Press **Paper** in one and the place lists it, and a press of its name opens it.

![The Paper place with the paper of an example project open. Its source is in the middle, and at the right is its first page, with its title, its authors, its abstract and the first of its text.](the-paper-place)

**Paper ▾**, at the left of the bar over the source, holds what is done with the paper. **New paper** asks for a name and makes the paper in the folder `paper` of the project. **Make** makes it, and **Cancel** leaves without one. A paper is saved as you type, as a script is. **Close paper** closes the paper and leaves its file. With no paper open, the place has **New paper** at the left and the papers of the project at the right, each with its title, its file, its template, its size and when it changed. Press a paper's row, or **Open** at its end. A paper has its settings file beside it. The Typst files your scripts export have none, so they are not listed there. They are among the files, in **Projects ▾**.

## Its settings

A paper holds only its writing. Its title, its authors, its date, its abstract and its keywords are in a settings file beside it, of the paper's name with the ending `.yml`, one setting to a line. **Writing** and **Settings**, under Open in **Paper ▾**, show the one or the other beside the page, the one shown ticked, and the page follows a change in either as you type.

The page is set by the Article template, on A4 unless the settings say otherwise. [The settings of a paper](the-settings-of-a-paper) goes through them all, from the margins and the fonts to a paper with its authors hidden.

Typst is fetched quietly once Zemp Lite has started, so that a paper opens at once, and this browser keeps it afterwards. Where the browser is set to save data, or is on a mobile network, it is fetched only when a paper is first opened, and the page's pane then says how large it is and how far it has come.

## The page

The page is set again a moment after you stop typing. **Fit width** draws it to the width of its pane. **Smaller page** and **Larger page**, the two signs beside it, draw it a size smaller or larger. A page is black on white, whichever theme the window is in.

Where Typst cannot set the text, or the template refuses a setting, the words stand under the line they are about, above the page, and in a bar at the foot of the text, which [Writing a paper](writing-a-paper) describes. The page of the text as it last set stays, marked as not the present text, until the text sets again.

Press a word, a table or a figure of the page to put the cursor at its place in the source. The **Outline pane**, opened from **View ▾**, lists the headings of the paper, with its tables and figures under them by the names the page gives them, as Table 1, and goes to each, in the source and on the page. The line at the foot of the window says where its tables and figures come from, in a wide window: the scripts that write them. **The page**, in **View ▾**, closes and opens the page, and **Outline pane** the outline. The files of the project are in the window its name opens, at the top of the screen. The bar over the source is in [Writing a paper](writing-a-paper).

## Tables and figures from your scripts

A paper sets what a script writes with [export](help:export): a table as a Typst file, and a figure as SVG. **Insert ▾** places either in the paper, as [Writing a paper](writing-a-paper) says, and the paper of each example project shows how it looks. A small table can also be typed in the paper: see [Tables in a paper](tables-in-a-paper).

Paper has no Run button, since the page is set as you type. <kbd>⌘⇧↵</kbd> (<kbd>Ctrl ⇧ ↵</kbd> on Windows and Linux) runs the scripts whose files the paper uses, from Paper as from Script, and the page is set again with what they wrote. A file the paper lacks is named, with the script that writes it. When a script has changed since it wrote a table or a figure, the page says that the file is stale, until that script is run again.

## Citations and cross-references

The works a paper cites are kept in a file of references, written as BibTeX writes them: a reference manager, or a journal's page, gives each work as an entry to paste in. The paper's settings name the file: the line `bibliography: ../refs.bib` names `refs.bib` in the project, found from the folder of the settings file. Where the project holds no such file yet, **Make refs.bib**, above the page, makes it. **References**, under **Writing** and **Settings** in **Paper ▾**, shows the file beside the page, and the page is set again as you type in it.

In the writing, `@mincer1974` cites the entry of that key. The page shows it by author and year, as (Mincer 1974), and the works cited are listed at the paper's end under the heading References. The line `citation-style: apa` in the settings sets them in another style.

A table or a figure is referred to in the same way, by a label written after it: `<tbl-main>` after the table, and `@tbl-main` in the writing, which the page shows as Table 1. An equation with a number is referred to so too: see [Equations in a paper](equations-in-a-paper).

A key or a label that is not there is underlined as you type, and the words under its line give the nearest name there is. The button beside them, as **Use mincer1974**, writes that name in its place, and <kbd>⌘.</kbd> does the same with the cursor on the line. It is undone as typing is.

## A paper as a PDF

**Export PDF**, in **Paper ▾**, saves the paper as a PDF, as Typst sets it, under the paper's name. The file holds no date: the same paper gives the same file.

## A script with its output as a PDF or as a page

**Export ▾**, in the row of **Script**, saves the script with what each statement printed, said and drew under it. **Script with output, as PDF** saves it as a PDF. **Script with output, as HTML** saves it as one page that opens in any browser and asks nothing of the internet. **The script alone** saves the script as a PDF without its output. A script that has not been run has no output: you are offered **Run, then export**, or **Export the script alone**.