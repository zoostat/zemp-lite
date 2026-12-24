# The settings of a paper

A paper's title, its page, its fonts and its references are lines of a file beside it, and the page follows each line as you type.

## The settings file

**Settings**, in **Paper ▾**, shows the file beside the page, and **Writing** goes back. The file has the paper's name with the ending `.yml`. A new paper's file lists every setting there is, under five headings. Most are written as notes, each line begun with #, which are not read. To use a setting, take away the # and the space after it, and change the value.

![The settings file of a new paper beside its page. The title is written and coloured. Under it the other settings are notes in grey, each begun with a hash: the subtitle, the authors, the date, the abstract, the keywords and the language.](the-settings-of-a-paper)

A setting left out takes the template's value. A paper with no settings file is set as it is written, by no template.

## Document

`title`, `subtitle` and `running-head`, a short title at the head of the later pages. Under `author`, each author has a `name`, and may have an `affiliation`, an `email`, an `orcid` and the mark of the `corresponding` author. Then come `date`, `abstract` and `keywords`. `lang` is the language, as `lang: en-US`. It decides where words are divided, the words Typst writes itself, and the word list Spelling uses.

## Template and page

`template` is the Article template, the one there is. `paper: us-letter` sets the paper on US Letter in the place of A4. `margin` gives the margins at the top, the bottom and the sides, and `columns: 2` sets the text in two columns. `line-spacing`, `indent` and `page-numbers` are of the text and the foot of the page. `title-page` gives the title a page of its own. For a journal's reviewers, `line-numbers` numbers the lines and `anonymous` hides the authors.

## Fonts

`font` is the face of the text, and `heading-font`, `math-font` and `code-font` those of the headings, the equations and the code. `font-size` is 10, 11 or 12 points, and the headings and the spaces follow it. To use a face of your own, add its file to the project and name it in `font-files`. Where a face is not there, its line says so.

## References

`bibliography` names the file of references, or several. `citation-style` is their style, as `citation-style: apa`. `doi-links` makes each DOI a link. [Papers and PDFs](papers-and-pdfs) says how a work is cited.

## Outputs

`pdf-standard: a-2b` saves the paper as PDF/A, the form libraries and archives ask for. Such a file has the day it was made in it. `tagged-pdf`, on unless you turn it off, lets a screen reader follow the PDF.

## A line that is wrong

A value that a setting does not take is said at its line, with the values it does take. A name that is not a setting is marked too, with the nearest name there is on a button, and <kbd>⌘.</kbd> writes that name in its place. A few names are settings of a later release, and the line says so. The page keeps the paper as it last set until the line is put right.
