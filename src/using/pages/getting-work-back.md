# Getting work back

Undo a delete, put a file back from Recently deleted, or restore a script as it was before you changed it.

## A file or a folder deleted

Deleting a file or a folder in the window of the project's files does not lose it. A line at the foot of the window says that it is in Recently deleted for 30 days, with **Undo** beside it. Undo puts it back where it was.

**Recently deleted**, at the foot of the same window, lists what was deleted in this project in the last 30 days. Among the commands it is `Project: recently deleted`. Each row has the file or the folder, its size, when it was deleted and the days it has left.

- **Put back** returns it to its place. Where another file has taken its name since, it is put beside that file under a name with a number, and the window says which.
- **Delete for good** removes it at once, after the window asks. It cannot be brought back.
- **Empty**, at the foot of the list, deletes for good all that is in it, after the window asks.

**Back to the files** returns to the list of files. Where this browser has no room to keep a file for the 30 days, the window says so and leaves the file where it was. It may then be deleted for good instead.

A project deleted from the screen of projects is not kept in this way. Export it first if you may want it again.

## An earlier version of a script

A script, a paper or a plain text that you change is kept as it was before the change, at most one version every five minutes while you type. Each version is kept for 30 days.

**Versions**, in the menu of the file's row, lists them, the latest first, each with its day, its time and its size.

![A script as it was at an earlier time, beside the script as it is, in the window of the project's files. The lines that differ are marked on both sides. At the foot is the button Restore this version.](the-versions-of-a-file)

- **Compare** sets the version beside the file as it is now, with the lines that differ marked.
- **Restore** puts the file back as it was then. What the file was until that moment is kept as a version first, so nothing is lost by it. **Undo**, in the line that says so, takes the restore back.

A file renamed or moved keeps its versions.

## Where they are kept

What is deleted, and every version, stays in the project in this browser and takes room there. A project's zip has neither, so they do not travel to another browser. [Settings](settings), under This browser, says how much room they take in all the projects, and can empty Recently deleted and clear the versions.

What an edit changed a moment ago is nearer at hand: <kbd>⌘Z</kbd> takes back the typing, step by step, as long as the page is not loaded again.
