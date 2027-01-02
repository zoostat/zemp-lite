# Exporting and opening a project

A project leaves the browser as one zip, and comes back from one: to keep it safe, to move it, or to run it with Zeff on a computer.

## Exporting

**Export project** saves the project as a zip on this computer. On the screen of projects, **Export** at the end of a project's row saves it without opening it, and the menu beside it has the same. With the project open, it is in **Projects ▾**, at the top left, and in the list of commands, as `Project: export`. It is also at the foot of the window, beside the reminder to export, when there is one, and on the keys <kbd>⇧⌘E</kbd> (<kbd>Ctrl ⇧ E</kbd> on Windows and Linux), from any place. Edge, and Firefox on Windows and Linux, keep those keys for themselves: there the menu and the command show none.

**Export all projects**, at the foot of the column on the left of the screen of projects, saves every project of this browser, each as a zip of its own. A browser may ask, once, whether this site may save several files.

![The screen of projects with the menu of a project's row open: Rename, Duplicate, Export project and Delete.](the-menu-of-a-project)

The zip holds the project as a folder: its scripts, its data, and what its runs wrote. It leaves out what is the app's own, such as which panes were open. Unpacked, it is a Zeff project like any other: `zeff run` runs it, and prints what the app showed.

## Opening a zip

**Open project**, on the screen of projects, opens a zip that **Export project** wrote, or a project's folder zipped by any other tool. The project that opens is a new one, under a name of its own: nothing already in the browser is replaced.

A zip that is not a project is refused in a sentence, and nothing is made.

## A replication package

**Open project** also opens a replication package: the zip that `zeff export replication` writes, for a reader who wants to run an analysis again. A zip dropped anywhere on the screen of projects is opened in the same way. With a project open, the list of commands has `Open a replication package`.

The package becomes a new project, with its scripts, its data and the record of its author's latest run of each script. Nothing is run. Its first page then opens in a window, once: the engine the package pins, how to run it, its scripts and data, and its external steps.

The page is the file `REPLICATION.md` of the project. In the list of commands, `Replication package: its first page` shows it again.

A package with a file that would be written outside the project is refused in a sentence, and so is one that unpacks to more than this computer's memory allows. Nothing is made.

## Verifying a package

**Verify**, on the first page, runs every script of the package again from nothing, in this browser, and compares each run with its author's record. Nothing of the project is changed. The answer is the verdict `zeff verify` gives, one of four:

- identical, where every result, every file written and every message is as in the author's runs.
- identical, external steps not verified, where the author also made steps outside Zeff, which no rerun checks.
- partly verified, data not available, where a script reads data the package leaves out and was not run.
- differs, with each difference said in a sentence under its script.

![The first page of a replication package, over the script, after Verify. The verdict is identical, and under it is each script with what its rerun gave. Below is the page the author's Zeff wrote, with the engine the package pins and how to run it.](a-package-verified)

A package pinned to another Zeff than the one Zemp Lite carries is not run. The answer names that engine, and on a computer `zeff verify` chooses it.

## From one browser to another

Each browser keeps its own projects. To move a project to another browser, or another computer, export it there and open the zip here.
