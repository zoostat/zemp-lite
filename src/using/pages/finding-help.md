# Finding help

Search by a name you know, browse the functions by package, or press F1 on a name in the script.

Every page of Help but these few on the app is the engine's own, in the words `zeff help` prints. **Help**, at the top of the screen of projects, opens it with no project open.

## Search

The search field stands at the right end of the row over a page, and under the title on the first page of Help. <kbd>/</kbd> puts the cursor in it. From the second letter what was found opens in a panel under the field. You can type:

- a function's name, or its beginning: `summ` finds `summary`
- a word of what a function does: `regression`
- a name from R or Stata: `lm` and `reghdfe` both find `reg`
- the code of an error or a warning: `W0201`.

Over the list stand the kinds, All, Functions, Methods, Messages and Language, each with how many were found. Press one to see only its own. The first match is marked, and beside the list is a preview of it, with what it does, how it is called and its first example. <kbd>↓</kbd> and <kbd>↑</kbd> move through the list, <kbd>↵</kbd> opens the page of the match marked, <kbd>⌘↵</kbd> copies its example, and <kbd>Esc</kbd> closes the panel. Where you type a name that several functions have, such as `summary`, the preview sets them side by side, and <kbd>↵</kbd> opens a page of them all until you choose one with <kbd>↓</kbd>.

![The Help place with lm typed in its search field: the kinds with their counts, four functions that matched R's lm(), and a preview of the first, reg, with its example.](search-in-help)

## Browse

**Home**, first in the row over the page, opens the first page of Help. It has the search field and five lists.

- Start here names the pages to read first. One of them, Coming from R or Stata, sets every function of Zeff beside what one writes for it in R and in Stata.
- In your script lists the functions that the script you have open calls, in the order it calls them.
- Read lately lists the pages of Help you opened last in this project, the newest first.
- What Zeff does, by topic, lists the topics of the methods, each with how many methods it has.
- Reference leads to the functions by package, the messages by their codes, the pages of the language, and these pages on the app.

A package's page lists its functions, each with its one line. At the right of a page its sections are listed, under the words On this page. Press one to go to it. Under them, the words See also stand over the functions the page names as related. Press one to open its page.

## From the script

<kbd>F1</kbd> in the script opens Help in a column beside it, and <kbd>F1</kbd> again closes it. **Help**, in the row over the script, does the same. The column follows the cursor. With the cursor on a function's name, or inside its call, it gives the function's one line, how it is called, its options and its first example. Under the words Your call, each option that your call sets is marked yours, with what you gave it. On a line with an error or a warning it gives what was said of the line, what the message means and how to fix it. Where the engine is sure of the one change that puts an error right, the column offers to write it into the line, and <kbd>⌘Z</kbd> takes it back. On a blank line the column keeps what it showed last. Drag its left edge to make it wider or narrower. Whether it is open, and how wide it is, is kept for each project.

**Open the page**, at the top of the column, opens the whole page in Help, and <kbd>⇧F1</kbd> in the script does the same. The page begins with the line you came from, and **Back to the script** returns to that line. Rest the pointer on a function's name in the script, and a card says what the function does, how it is called, and what it matches in R and Stata, with **Open its page** at its foot. When a run gives a warning or an error, open what is said of it on its line, and follow the link to the page of its code. That page gives your line first, with what was said of it.

## As you type

After a letter of a name, the dot that follows a name, or an option that takes one of a few values, a list opens under the cursor with the names that fit. Each has one word for its kind. The names your script made come first, and after a frame's name and a dot the functions that take a frame. Beside the list a panel says what the name marked is, in the engine's words. Where one name is left, the foot of the list says it. <kbd>Tab</kbd> or <kbd>↵</kbd> takes it, and <kbd>⌃Space</kbd> opens the list where it is not open. A function taken comes with its brackets. While you fill them, a card in the margin lists what the function takes, each argument marked as written or not. Press one to write its name, and press one of its values to write that. <kbd>Esc</kbd> hides the card, and <kbd>⌃⇧Space</kbd> brings it back.

## The examples

An example on a function's page is a line on what it shows, its code, and what the code gives. What stands under the code is what the engine prints for it, and it is there as soon as the page opens. Every release of Zemp Lite is checked so that the engine in your browser prints the same. That engine runs a page's examples as the page opens, and draws each plot. The code of a warning or an error under an example opens its page.

The code is text, and it is not changed where it stands. Select it and copy it as you copy any text. Paste it into your script, or into the console, to try it on your own data.

An example runs in a session of its own. It sees the datasets that come with Zeff and nothing of your project, and it changes nothing there: your script, its results and your files stay as they are. An example is run together with those above it on its page, because a later one often uses what an earlier one made. On the page of an error or a warning the example is an illustration of the message. It is not run, and it may name a frame that the page does not make.

## A name with two functions

A few names are two functions: `histogram` draws a variable of a frame in one call, and it is also a layer added to a plot. Each has a page of its own, and the title says which by what the function is called on, a frame or a plot. The search and a package's page list the two apart. The name alone, typed in the field or met as a link, opens a short page with both, each with its usage and its one line, to choose from. <kbd>F1</kbd> in the script shows the one your call runs, and <kbd>⇧F1</kbd> opens its page.

## Moving about

**Back** and **Forward** go through the pages you have opened, as in a web browser. <kbd>⌘[</kbd> and <kbd>⌘]</kbd> do the same. The trail beside them says where a page stands, and each of its steps is a link.

A page to try: [t_test](help:t_test), or the warning [W0201](code:W0201). [Getting started](getting-started) is the first of these pages.
