# The Plots place

See the plots of every script's latest run, read what a point stands for, look closer, compare plots side by side, and save one at the size a journal or a slide asks for.

## The plots of each script

A plot is drawn under the statement that made it, in the script. Open Plots, the third of the icons down the left, to see them together: a strip of small pictures across the top, and the one you choose drawn large under it. In the script, the arrow beside a plot's note opens Plots on that plot.

The strip keeps the latest run of every script of the project, not only the last run. Each script's plots are a group of their own, headed by the script's name and the time it ran, in the order of the project's files. A run replaces its own script's group and no other, once it has ended. A statement run alone replaces its own plot in its script's group. The menu at the strip's left shows every script, or one script alone. It lists each script with its count of plots and the time of its run, or says that it has not been run. Where the scripts shown drew no plot, the place says so, and names the scripts of the project that draw one, each with a button that opens it.

![The Plots place. Across the top are the menu Every script, the group of one script headed by its name and the time it ran, its plots as small pictures, and the sizes a plot is drawn at. The chosen plot is drawn large under it, and at the right a panel has its statement, its script and run, the format, the theme and Save.](the-plots-place)

The panel at the right gives the plot's script and its line, which open the script at the statement, the run that drew it, and under them the format, **Save** and the statement that saves the figure. **The plot**, at the end of the row, hides the panel and shows it again, so that the plot can have the place's whole width.

## What a mark shows

Rest the pointer on a mark of the large plot, and a card beside it says what it shows. For a point that is its row and its values, with a ring round the point and a line from it to each axis. For a box it is the five numbers and the count of rows, for a bar its count or its value, and for a bin its range and its count. For a line it is the value of every line at that place, and for a term of a model its estimate, standard error, interval and p value.

![A plot of points in the Plots place, with the pointer on one of them. A card beside the point names its row and gives its values, and a line goes from the point to each axis. Pan and Reset stand over the plot, at the right.](the-values-of-a-point)

Press a point to open its row in Data, where the row is marked. The keyboard does the same. Move to the plot with the Tab key, go from mark to mark with the arrows, and press <kbd>↵</kbd> to open the row.

## Looking closer

- To zoom: drag over the part you want to see. A plot of points is zoomed along both axes. Bars, boxes, lines and a histogram are zoomed along one, and the other is fitted to what is in sight.
- To move the view: press **Pan**, and a drag then moves the plot under the pointer. Press it again for a drag to zoom.
- To go back: press **Reset**, or double-click the plot, or press <kbd>Esc</kbd>.
- A group of the legend: click it to hide the group, and again to show it. Double-click it, or click it with Shift down, to see it alone. Rest the pointer on it to bring the group forward.

On the keyboard, <kbd>+</kbd> and <kbd>-</kbd> zoom, and Shift with an arrow moves the view. All of this is how you look at the plot. It changes no script and no result, and the next run draws the plot as the script makes it.

## A causal graph

Rest the pointer on a variable of a causal graph to read its part, what causes it and what it causes. On an arrow the card gives the paths that run along it.

Drag a variable to a better place, and its arrows follow. It comes to rest on a grid. With Alt down (Option on a Mac) it rests where you let it go. A line under the graph then says that the places are yours and not the script's. **Copy as Zeff**, in that line, copies the statement that draws the graph with its variables where you put them. Paste it over the plot's statement to keep them. **Reset** puts the variables back.

## The theme

A plot is drawn in the theme of the window, light or dark, unless its script names a theme of its own. When the switch with a sun and a moon in the top bar is pressed, every plot is drawn again in the other theme, and nothing is run.

## A script edited since its run

When a script has been changed since its plots were drawn, its group is hatched and marked edited. Its plot, when shown, is faded under a line that says so, with a button that runs that script as it stands. The plot is never taken away until the run has ended. A script renamed or moved keeps its plots, and a script deleted takes them with it.

## Comparing

Tick **Compare** on two, three or four plots of the strip to see them side by side, each drawn to fit its share. **Unpin all** returns to one.

## The size, and saving

**Fit** draws the plot to fit the window. **One column**, **Two columns** and **Slide** show it at the size of a journal's column, a page's width and a slide, as it would be saved.

**Save** saves the plot as SVG, PDF or PNG at the size shown, and gives the statement that saves the same file from a script. A plot you have zoomed is saved as you see it, and its statement has the limits of the axes. Where you have hidden a group, the file leaves out its rows, and a line fitted to all the rows is fitted again to those that stay. The panel says when a group cannot be left out. A causal graph is saved with its variables where the script has them. Where the plot's script names no theme, the panel offers the theme the file is written in. It may be the one for the screen, as shown, or the one for print, which a file from a script has unless it asks for another. A file is always written in the light form, even when the window is dark. **Pop out** opens the plot in a window of its own, which redraws it when you change the window's size.
