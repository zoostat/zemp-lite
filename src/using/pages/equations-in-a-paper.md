# Equations in a paper

Write an equation with its key, find a symbol by what it means, give an equation its number, and see each change on the page before it is written.

## Beginning an equation

Press <kbd>⌃=</kbd> (<kbd>Alt =</kbd> on Windows and Linux), or choose Equation in **Insert ▾**. In a sentence it writes `$x$`, with the x chosen to type over. On an empty line the equation is set apart, on lines of its own. Round words that are chosen it puts the two $ signs.

An equation is written in Typst's words: `x_i^2` for an index and a power, `beta` for the letter. The page sets it as you type.

## The equation's bar

While the cursor is in an equation, a bar stands over the text. It goes when the cursor leaves. Rest the pointer on a button of it for its name, what it writes in Typst, and the same in LaTeX.

![The Paper place with the cursor in an equation. Over the text is the equation's bar, with a field to find a notation, small pictures of a fraction, an index, a root, a sum and others, and the words Symbols, Numbered and Typst and LaTeX. Under the text are the symbols, those of Statistics shown. At the right the page has the equation as Typst sets it.](the-bar-of-an-equation)

- **Fraction**, **Index and power**, **Square root**, **Sum**, **Integral**, **Hat** and **Bar** write one structure, its first part chosen to type over.
- **Matrix** opens a grid of up to 6 rows by 6 columns: point at a size and press it. Its brackets are chosen there too.
- **Cases** writes a brace with a line for each case, and **Lines lined up at =** writes several lines with their equals signs under each other.
- **Symbols** opens the symbols under the text.
- **Numbered** gives the equation its number.

Words chosen in the equation go inside what is written, where it has a place for them: a hat goes over the letter chosen.

## Finding a notation

A notation is found by its meaning, as `variance`, by Typst's word, as `hat`, or by LaTeX's, begun with a backslash, as `\frac`. There are three places to look:

- The field at the left of the bar: type in it, and <kbd>↵</kbd> writes the one marked.
- The equation itself: two letters, or a backslash and a letter, open a list of what they may begin. <kbd>↑</kbd> and <kbd>↓</kbd> choose, <kbd>Tab</kbd> or <kbd>↵</kbd> writes, and <kbd>Esc</kbd> closes the list. Any other key goes on typing.
- The symbols under the text, in seven groups: **Statistics**, **Structures**, **Greek**, **Relations**, **Operators**, **Arrows** and **Sets**. Point at one and the line under them names it. Press it to write it. The symbols stay open while you type, and the × closes them.

**Typst and LaTeX**, in the bar and in **Insert ▾**, is a page of the two side by side, for a reader who knows LaTeX. A formula from a LaTeX paper is written again in Typst's words: nothing converts it.

## Numbers

**Numbered**, or Numbered equation in **Insert ▾**, gives an equation on lines of its own a label, as `<eq-1>`, and the page prints its number at the right. The first time, it also writes one line near the top of the paper that has Typst number the equations, and the bar says so. In the writing, `@eq-1` refers to the equation, and Cross-reference in **Insert ▾** lists the numbered ones. **Numbered** pressed again takes the label away, unless the paper refers to it.
