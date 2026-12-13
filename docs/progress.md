# Progress

## 15 November 2026: the repository

**Done.** The repository is created with the specification copied from Zeff (commit 9f2b74b), the record
of the choice of repository in `docs/decisions.md`, the Apache 2.0 licence, and no code.

**Next.** Release 0.1, the prototype (Zemp Specification, section 15): the owner says "Start release 0.1"
in a session opened in this folder. Zeff 0.7.0 is released, which is the engine 0.1 runs on.

**For the owner to decide.** Nothing. **His to read when he wishes:** the words of two cards under the table of projects, which differ from the mockup where the mockup said more than the engine holds (the entry of step 12b in `docs/decisions.md`, choice 6); and on the front page the first fact, which does not say "works offline" because the app does not yet, and the example of three lines (the entry of step 13, choices 1 and 3).

## 15 to 20 November 2026: release 0.1, the prototype (folded)

**Done.** Planned on 15 November (`docs/releases/0.1.md`, 13 steps; the owner's three answers: the fonts under the SIL Open Font Licence, the forbidden-words setting on GitHub, the `wages` example) and built the same day under his instruction to work on through the steps: the specification copied from Zeff 2e90407; the jobs on GitHub; Zemp's own worker, the released Zeff 0.7.0 built to WebAssembly; the interface's side of it; projects in the browser's private file system with the welcome screen and both themes; the workspace in Panes; the CodeMirror editor; Run with the output under each line; the Inline layout; ⌘K and the console line; plots drawn by the engine at the size of their place; the plot viewer; the pre-release routine, with the eight sample projects of 0.7.0 identical byte for byte. The owner's trial (15 and 16 November) brought three changes: a run no longer moves the page (made sure in Safari's engine on 16 November), a script the check refuses keeps the last results, and the Run button names its keys; he ruled the data viewer and the key for one statement to the 0.2 alpha and `zeff.toml` to be written as the `zeff` command writes it. Closed on 18 November: version 0.1.0, the tag `v0.1.0`, the GitHub release marked a pre-release. Alongside, on his questions, proposals were written for the register (notebook features, the margin editor with its mockup and design document, the diagram plan, Paper, Models withdrawn, finding a fault, polynomial terms); on 18 November he adopted the margin editor as the editor of the 0.2 alpha (R1). Each is in `docs/decisions.md` under its date; the register holds them as #174 to #197 since Zeff 08a18a4.

## 21 to 22 November 2026: release 0.2, the alpha (folded)

**Done.** Planned on 21 November (`docs/releases/0.2.md`; the owner's "Go, as recommended" to its seventeen questions) and built in one long session under his instruction to work on through the steps: the worker on Zeff 0.8.0; the margin editor (a note beside each statement, outputs unfolded under their statements, ⌘↵, Run to here and Run from here, the run's facts, the loop inspector); the engine's language server in a second worker; Help; the places Script, Data and Plots, with the data viewer and the list of plots; the console line; Report a problem and the edition check; the host on Cloudflare Pages at `https://lite.zeff-lang.dev`, deployed from every green commit and checked at both addresses; the first visit, the Scratch project's three examples with the showcase of plots; the reader test made ready. Found and mended on the way: a plot bound with `let` was never drawn; each column of the Data grid is as wide as its header (the owner's report). On 21 November the owner decided the layout of three panes for a release 0.2.1 and moved the reader test and the checks by hand there (#203). Released on 22 November on his "Release 0.2": version 0.2.0, tag `v0.2.0`, a GitHub release marked a pre-release; the routine green here and on GitHub (166 unit tests, 288 browser tests, 28 native tests, the nine samples identical). The details of each step are in `docs/decisions.md` and `docs/releases/0.2-notes.md`.

## 22 November 2026: release 0.2.1, three panes on every place (folded)

Planned, built and released in the day, on Zeff 0.8.0 (#203): one layout in place of two, every place (Script, Data, Plots, Help) with a left pane, the place and a right pane, each opened by its own link; the Outline read from the comments, with **Run section**; Run unfolding every output; Data's Variables pane with one variable's properties, every number the engine's print; Help a place of its own, and by the owner's choice during the release its page set in type from the engine's print, held for every page the engine has (steps 10a and 10b). Found and mended on the way: the notes drawn outside the page since 0.2; hover and help lost when a file was being saved; the showcase's plots after one the engine refuses; a variable's statistics asked of the wrong script; rows under a condition when a run starts. The published notes of 0.2 were corrected in three things on the owner's word. Released as `v0.2.1` (7754937) with a GitHub pre-release; by the owner's answers the reader test was not run (owed at Zeff 0.9.0) and the checks by hand were not made, and the notes say so. Carried on: the occasional slow ⌘↵ on GitHub's machine, its cause not found (the first drawing of the figures ruled out). The record is `docs/releases/0.2.1.md`, its notes, and `docs/decisions.md`.

## 22 to 23 November 2026: release 0.2.2, a project saved to the computer (folded)

Decided by the owner through the coordinating session (#208), planned (`docs/releases/0.2.2.md`), built and released on Zeff 0.8.0: a project exported as a zip that the released `zeff run` runs, and opened again from one; files, folders and projects made, renamed, moved, copied and deleted on screen; the storage note and the reminder to export; **Open folder…** left to the desktop app. Released on the owner's "Release 0.2.2" (`v0.2.2`, a GitHub pre-release; `docs/releases/0.2.2-notes.md`). After the release: Paper for `.typ` files placed in Zemp 0.3 (#172, "Yes, as planned"), and a fault of the Project pane found by GitHub's check and mended on the main branch with a test. The reader test and the checks by hand were not done, and the notes say so.

## 23 to 24 November 2026: release 0.2.3, the Help place redesigned, its first stage (folded)

Decided by the owner (#211, stage 1), planned (`docs/releases/0.2.3.md`), built and released on Zeff 0.8.0: Help with **Home**, **Back**, **Forward** and a trail; the **Topics** pane (packages, errors and warnings by family, the thirteen pages of **Using Zemp Lite** in Zemp's own words with pictures made from the app); search from the second letter over names, one lines, packages, codes and R and Stata names; **On this page** at the right and the search at the right end of the bar (item 13); Home a landing page of soft panels (item 14); a page for each function of a name with two, and a chooser for the bare name (#215, the nine wordings kept by the owner). Found on GitHub and mended: a question to the language server could overtake the script's text, since 0.2.1. Released on the owner's "Release 0.2.3" (`v0.2.3`, a GitHub pre-release; `docs/releases/0.2.3-notes.md`): 377 unit tests, 529 browser tests, the worker 2,925.7 kB as it travels of 5,000. The reader test and the checks by hand were not done, and the notes say so.

**After the release, the same day.** Three drafts of mockups of Help were put to the owner, all outside the repositories: a smarter Help place (`~/dev/handbook/zemp-lite-help-smarter-mockup.html`: Home with the reader's work, search inside the pages), and a function's and a code's page reordered and set quietly (`~/dev/handbook/zemp-lite-help-pages-mockup.html`). Answered (#223): one page, not tabs; long parts always whole; the one line about the reader's own script kept; a release of its own after 0.2.4. **Open with the owner:** the order of the parts of a page, which he wishes changed and will type; the first draft's Home and search. He then added four changes of Help to 0.2.4 and approved their drawing (#220, items 6 to 9; `docs/decisions.md`).

## 24 November 2026: release 0.2.4, Zemp Lite's front door redrawn (folded)

Decided by the owner (#220), planned (`docs/releases/0.2.4.md`, 16 steps and one added) and built on Zeff 0.8.0 on his "Go, as recommended": a landing page at the root with the app at `/app/`, every number on it the build's from the engine; the loading screen with its three steps under one gliding bar, the size that travels and the four promises; the project screen in four cards with the five projects opened last; the name drawn as _Zemp_ with the raised _Lite_ badge; and in Help the hover showing the usage block alone, **On this page** part of the page, each start opening Script and the first click on Help its Home, Home in the look of these screens, and two faults of the search mended. Found on GitHub's slower machines and mended: the gliding bar's test, three times, and the card of a first visit shown for an instant to a visitor with projects. Measured at the address: the engine travelled as 4.1 MB, not the 2.9 MB reckoned until then (R4 corrected). Released on the owner's "Release 0.2.4" (`v0.2.4`, a GitHub pre-release; `docs/releases/0.2.4-notes.md`): 422 unit tests, 635 browser tests. The reader test and the checks by hand were not done, and the notes say so.

## 24 November 2026: release 0.2.5, the app back at the root and the engine sent packed tight (folded)

Decided by the owner the same day (#225, and his proposal #224), planned (`docs/releases/0.2.5.md`, six steps and one added) and built on Zeff 0.8.0: the app at the root again and the landing page removed with all that served it alone, an address with `/app/` in it going on to the same place at the root; the loading screen's button named **Start**; the engine packed once at brotli's highest setting and sent as it is by a function of the host, 2.93 MB travelling in place of 4.08 MB, tried at a trial address first, where every deployment is now checked before it reaches the address. Found at the pre-release routine: for some seconds after a deployment the host may answer a new built file's address with the app's page, to be kept for a year (risk R13); the engine is guarded, the app's other built files are not, and the remedy was left to the next release. Released on the owner's "Release 0.2.5" (`v0.2.5`, a GitHub pre-release; `docs/releases/0.2.5-notes.md`): 418 unit tests, 647 browser tests, 3 skipped by design. After the tag: a test that pressed Tab before the list of projects was drawn, mended; and one failure of an unrelated test in WebKit (**Run to here** pressed, no run begun in five seconds) that forty repeats did not show again, its cause not found, to be looked into at a second sighting. The reader test and the checks by hand were not done, and the notes say so.

## 27 November 2026: release 0.3, the engine of Zeff 0.9.0, the examples of Help run in the page, and Paper (folded)

Opened on the owner's word once Zeff 0.9.0 was released, planned (`docs/releases/0.3.md`, 23 steps, several of them split) and built on his "Go, as recommended", "Continue to next step if one step is finished. take all decisions of my behalf" and "Yes to both" (the two fonts): the worker on Zeff 0.9.0 with the ten sample projects identical, and a project that names another engine refused a run until one press moves it; the host answering for every built file (R13); each statement's facts, its print made again at another width, the sections and an error's trail taken from the engine's own record; the plots of a run kept and laid out by the engine at any size with nothing run; every example of Help run in the page, changed where it stands and copied to the script; **Paper**, a fifth place, on a Typst module of its own (Typst 0.15.1 and nine fonts, fetched on first use, 7.5 MB of 8.5), the page live beside its source, a press on the page finding the source, tables and figures a script exported set and said to be stale when their script changes, a sample paper in the Scratch project, **Export PDF…** and **Export script with output…** with no time in the file; a project's other text files opened to be read; the Variables pane for every kind of variable (#209, option A). Released on the owner's "Release 0.3" (`v0.3.0` on 8578fd2, a GitHub pre-release; `docs/releases/0.3-notes.md`): 550 unit tests, 825 browser tests, 3 skipped by design; at the address the first start 0.80 s and 1.03 s (Chromium, WebKit), the engine 3.08 MB as it travels, the first paper 1.43 s and 1.48 s. Known, and in the notes: a wait of about three seconds before a first ⌘↵ in GitHub's Chromium, seen at the addresses and never here; the files a script would write read from its text; the examples of the explained codes not run. The reader test (moved by the owner to Zeff 0.11.0, #230) and the checks by hand were not done, and the notes say so. The steps one by one, and every choice taken on his behalf, are in `docs/decisions.md` under the release's entries.

**Carried from 0.3, the owner's.** The checks by hand (a keyboard alone, VoiceOver, Safari itself); the trademarks (#37) before the address is announced; the order of the parts for #223. His to overturn: mathematics in Libertinus Math, hyphenation from the newer patterns, a project of an earlier engine moved by one press. His to read when he wishes, though release 0.3.1 rewrites the pages among them at its step 14: the page **Papers and PDFs**; the sample paper (`examples/scratch/paper/paper.typ`) and the script that writes its table and figure; the layout of a script exported with its output (`docs/releases/0.3-samples/`); in **Finding help**, the section _Running an example_ and the description of the picture of the search; the words beside an example's buttons; the sentences the Paper place shows with no paper open; _A project that names another Zeff_ in **Projects, scripts and files**.

**Carried from 0.3, the coordinating session's.** The review of the registers in the entry of step 23 of `docs/decisions.md` (#209, #228, #172, #211 item 11, R4, R13). Of #209's table: the opaque column's row waits for the engine's opaque types, and an ordered category's cumulative share and median level for an engine that prints them. Which files a script would write is read from its text here; the engine could say it without a run. The examples of the explained codes are not held to the engine in Zeff (127 of 148 print otherwise than their page says). New Computer Modern, the Article template's face at Zemp 0.4 (#124), is under the GUST licence, one file under the GPL with exceptions. The folder `paper/` for papers, and what the web edition does with a project that names another engine, are not in the specification.

**For the owner to know.** The routine here cannot run WebKit's clicks while the Mac's screen is locked; GitHub's check covers them, half an hour later.

## 28 November 2026: release 0.3.1, Zemp Lite redrawn: the revamp, cobalt, and computers only (folded)

Opened on the owner's word, planned (`docs/releases/0.3.1.md`, 15 steps, split as they were met into 20 lines) and built in one day, on Zeff 0.9.0: Zemp Lite for computers only, with a page for a window narrower than 1,000 pixels (#243); cobalt (#244); and the revamp of #245, with #33 amended: one top bar, a side menu of five place icons, one line at the foot, a row over each place, the plots as a strip, Help's index with the search at its top, **See also** and **Try in the console**, the projects as a table, and the front page with the owner's headline. Released on his word ("Release 0.3.1") as `v0.3.1` on ac32ffd, with the GitHub release and its notes (`docs/releases/0.3.1-notes.md`); the build passed all 18 checks at the trial address and at `lite.zeff-lang.dev`. The branch's check of the release's commit failed once at a hasty test of mine in WebKit and passed when run again; the test is mended in the commit after the tag.

**Carried from 0.3.1, the owner's.** The checks by hand (a keyboard alone, VoiceOver, Safari itself, ⌘1 to ⌘5 in his own browser). His to read when he wishes: where the app says other words than the mockup (the front page's first fact and its example; two cards under the table of projects; **Finding help** under Start here), in the notes of 0.3.1.

**Carried from 0.3.1, kept as habits.** The checks of the address are run here against the built app before each commit; GitHub's check of a step is read before the next is committed; a test that reads where something stands after the window or the address changes waits for what it reads. The routine here cannot run WebKit's clicks while the Mac's screen is locked; GitHub's check covers them.

**After 0.3.1, the owner's rulings of 29 November to 1 December 2026** (passed on by the coordinating session, read here in the Zeff register): the next work is divided into 0.3.2, on Zeff 0.9.0, and 0.4 (#267, revising #264); #247 is decided, A for all eight.

## 3 December 2026: release 0.3.2, the editor and the controls on the engine of 0.3 (folded)

Opened on the owner's word, planned (`docs/releases/0.3.2.md`, 16 steps) and built in one day on Zeff 0.9.0: a result's heading and a result kept with its statement; brackets and quotes closed as typed; the run key ⌘↵, the cursor moving on and the view following the result (#257, as twice amended by the owner); completion opening after two characters, with its own order, look and panel; the controls where they are used, **Export ▾** with a script as HTML, no ellipses, ⇧⌘E; the foot as a status bar; the polish of #232 (P1 to P4, P6, P8 to P10); the note's dots and the favicon; Using Zemp Lite and its pictures. Released on his word ("Release 0.3.2") as `v0.3.2` on f603efa, a GitHub pre-release with its notes (`docs/releases/0.3.2-notes.md`); 754 unit tests and 1,064 browser tests green, and the build passed all 18 checks at the trial address and at `lite.zeff-lang.dev`.

**Carried from 0.3.2, the owner's.** The checks by hand: ⇧⌘E in Edge and in Firefox off the Mac, with those carried from 0.3.1. His to read when he wishes: the notes of 0.3.2, and what the run key says it runs ("first, the statement it reads"). For him to know: two slips of method recorded in `docs/decisions.md` (the bloated progress record in the history of `b3f17c1`, not rewritten; one `git checkout --` of a single file, not repeated).

**Placed elsewhere, passed on during 0.3.2 and after.** The sample paper's figure with its band (#301) at 0.5, the release carrying Zeff 0.11.0; larger screens (#313) at 0.6 by #361; #378 to #381 and #184 to #186 (#383) after 1.0. Everything passed on for 0.4 is in its checklist.

## 12 December 2026: release 0.4 opened and planned

**Done.** On the owner's word ("Start release zemp-lite 0.4. Show the plan first"): `v0.3.2` is tagged and the tree was clean. The plan is `docs/releases/0.4.md` (6bc1da5): 28 steps, Zeff 0.10.0 (tagged 12 December) carried at step 2, then Plots, the Data place, the editor and the console, Settings and a shared computer, working offline, Paper's second stage, Help and the front page, and the pre-release routine.

**The owner's answers** ("Go", 12 December 2026): A on all four questions: the Article template set in Libertinus Serif; the sun-and-moon switch on the front page and the projects screen as well; a variable's shares in its card and in the summary column of Variables; Copy as Zeff for a diagram's dragged positions (#193) built with dragging at 0.5. **His way of working through 0.4:** each step is begun on his word, after he picks the model.

**Done, step 1 `[engine]`.** The release opened: version `0.4.0-dev` in the seven places that carry it (the tag will be `v0.4.0`); `docs/spec/` at Zeff `1d87c1c4`, each file compared byte for byte, five of the ten changed; 0.3.2 folded above. The whole routine is green here in both browsers (754 unit tests; 1,064 browser tests passed and 4 skipped by design; the ten samples identical), and the nine checks of the address pass against the built app. Four tests that hold the version to the release's series now name 0.4.

**For the coordinating session.** Section 15 of the Zemp Specification still holds row 0.4 of #267, here and at the Zeff head: rows 0.4 to 0.9 are to be written as #361 and #366 rule them, row 0.4 with #349, #376, #377 and #384, under the freeze, logged in the Zeff repository's `docs/spec_changes.md`; until then the plan follows #361. Also for the register: #193 answered A, built at 0.5; #300's open point answered (the switch everywhere); #306 read with #266 (the shares in the card and in Variables); the Article template's face, Libertinus Serif in place of New Computer Modern (#124), whose licence the rule does not allow; #377's fix link waiting for the engine to give the replacement as data, a step of a Zeff release.

**For the owner to decide.** Nothing.

## 12 December 2026: release 0.4, step 2: the engine of Zeff 0.10.0

**Done, step 2 `[engine]`** (on the owner's word, "Continue with step 2"). The worker is on the released Zeff 0.10.0 (`v0.10.0`, commit `80a8f9f7`), carried as 0.9.0 was: the pins moved, the released command line built, every kept output made again by it and read, the tests brought to it. The app now shows 282 functions in 14 packages, 154 codes and 5 datasets. Help follows the engine, which from this release gives one page a function: a name with several functions opens a chooser (`plot` has three: of a frame, of a result, of a causal graph), the references are read line by line as the engine writes them, and most pages open with *In brief*. A causal graph drawn in a script is a figure under its statement, held byte for byte to the command line's file. The app reads no scene, so none is taken (the one thing done otherwise than the plan wrote). All of it is in `docs/decisions.md`.

**Green.** The whole routine here, in both browsers: 762 unit tests; 1,068 browser tests passed and 4 skipped by design; the eleven samples identical, `causal_graph` among them; the nine address checks against the built app. Measured against R4: the engine travels as 3,384,521 bytes (3,069,812 on 0.9.0, 10 per cent more), 3,402 kB of the 5,000 allowed with its script; a cold start 61 ms of 1,000; the first start at an address on this Mac 338 ms.

**For the owner to know.** (1) The engine grew by a tenth, for its three new packages; it is well inside its limit. (2) Searching Help for `plot` lists the frame's and the result's functions before the causal graph's: a name's functions are in the engine's order of packages, which leaves every order of 0.9.0 as it was. (3) Two of the engine's wordings read oddly and are shown as the engine gives them: the quantile of a distribution is "quantile · of values", as is a function of either of two fits. (4) The routine first failed twice for a reason outside the work: the Mac was on its battery at 2 per cent and had slowed itself. It ran green at once with the charger connected.

**For the coordinating session.** The two wordings of "called on" (`Dist` looked for where the type is `Distribution`; a union of fits); the hover on `normal(0, 1).quantile(0.5)` giving the frame's page; the R name of `dag` still marked as from the catalogue. Section 15 and the register stand as recorded at step 1.

**Next.** Step 3 `[function]`, the release's methods in the app — model 2 · high. For step 27: the page "Finding help" says a few names are two functions, and `plot` is now three.

**For the owner to decide.** Nothing.

## 12 December 2026: release 0.4, step 3: the release's methods in the app

**Done, step 3 `[function]`** (on the owner's word, "Continue with step 3"). Most of the step came with the engine: a causal graph runs, a fit checked against it warns (W0510, W0511) at the check's line, its drawing stands under its statement and in Plots and saves as any plot, completion after `g.` lists a graph's methods, and Help has the new packages with their examples run in the page. Two things are added. The editor reads a graph's block across its lines: `latent` and `selected` are coloured as the block's words, `--` as its link, its names as nodes, in the editor and in Help's examples. Inside a block the completion list offers the graph's nodes and its two words, where it offered every function, none of which can stand there.

**Green.** The whole routine in both browsers: 766 unit tests; 1,080 browser tests passed and 4 skipped by design; the eleven samples identical; the nine address checks. The graph saved from Plots is, byte for byte, the file the released command line writes, in SVG, PDF and PNG.

**Next.** Step 4 `[function]`, Help's methods and language from the engine — model 2 · high.

**For the owner to decide.** Nothing.

## 12 December 2026: release 0.4, step 4: Help's methods and language from the engine

**Done, step 4 `[function]`** (on the owner's word, "Continue with step 4"). Help's Home opens its topics with **Methods** (98 methods in 17 topics) and **The language** (18 pages), each a card with its count and a sentence; Topics has the two sections, the methods folding by topic. A method's page and a page of the language are the engine's, set from the parts it gives: the call, what it is, its example on a shipped dataset run in the page, what it uses (each function a link), how R and Stata write it, and the methods it leads on to; the language's pages likewise, with their rules and their functions. The search finds both, a page of the language by its words too (`while`, `NA`), and F1 on `for` in a script opens its page.

**Green.** The whole routine in both browsers: 782 unit tests; 1,088 browser tests passed and 4 skipped by design; the eleven samples identical; the nine address checks. Every one of the engine's 98 methods and 18 pages of the language opens, and the example of each prints what its page says.

**Next.** Step 5 `[engine]`, plots drawn in `screen` — model 1 · high. For step 27: the page "Finding help" to say that Help has the methods and the language.

**For the owner to decide.** Nothing.

## 12 December 2026: release 0.4, step 5: plots drawn in `screen`

**Done, step 5 `[engine]`** (on the owner's word, "Continue with step 5 and immediately after that step 6 and then stop"). Every plot whose script names no theme is shown in the theme `screen`, light or dark as the app is: under its statement, in Plots and its strip, in Compare, in a popped window and under an example of Help. When the switch turns, each figure is laid out again by the engine from the plot it kept, in about 55 ms, with nothing run. A plot whose script names a theme is shown in it, on its own ground. Save offers `screen, as shown` first and `journal, for print` beside it, and its statement names the theme (`shape.theme(screen).export(…)`); a file is always the light form; `export` in a script is unchanged. After a statement run alone the figures are in `screen` too, by one run as before. The worker chooses the theme, since the engine knows whether a script names one (`docs/decisions.md`).

**Green.** The whole routine in both browsers, at its first run: 788 unit tests; 1,100 browser tests passed and 4 skipped by design; the eleven samples identical; the nine address checks. The figures shown and the files saved in `screen` are, byte for byte, those the released command line 0.10.0 writes (twelve digests kept).

**Shown to the owner.** Two pictures of the Plots place, light and dark, with the step's closing note.

**Next.** Step 6 `[engine]`, every script's latest run kept, in Plots — model 1 · high. For step 27: the page "The Plots place" to say the theme and Save's choice.

**For the owner to decide.** Nothing.

## 13 December 2026: release 0.4, step 6: every script's latest run kept, in Plots

**Done, step 6 `[engine]`** (on the same word of the owner's as step 5). The Plots place holds the plots of every script's latest run in the window (#298, points 1 to 5): the strip in groups, one for each script in the Project pane's order, each headed by its script and the time of its run, the head held at the strip's left edge; **Run** on a script replaces its group alone; **‹** and **›** at the strip's ends, each fading where nothing lies further; **Every script ▾**, its choice kept with the project. A script edited since its run is hatched and marked *edited*, its plot faded under a line with the time and **Run main.zeff**, and never taken away; a script renamed keeps its plots and a script deleted takes them. The pane names the script (a link to the statement), the line and the run. The plots themselves are kept by the worker within a quarter of a run's default memory budget; past it the script run longest ago is let go first, the run just made never, and what was let go is made again by a run aside when next asked for (`docs/decisions.md`, 13 December, step 6).

**Green.** The whole routine in both browsers: 805 unit tests; 1,116 browser tests passed and 4 skipped by design; 51 native tests of the worker and 29 under Node; the eleven samples identical; the nine address checks. One older test of the Data place failed once in WebKit on a press lost while the row was being drawn (the race of 3 December); its tests now wait until the place is ready.

**Shown to the owner.** Three pictures of the Plots place (two scripts' plots, the menu, a script edited since its run), with the step's closing note.

**Next.** Step 7 `[function]`, Data: the values (with #298, point 6, Data's frames by script, and the view file's version) — model 2 · high. For step 27: the page "The Plots place" to say the groups, the arrows, the menu and *edited*.

**For the owner to decide.** Nothing.

## 13 December 2026: release 0.4, step 7: Data, the values

**Done, step 7 `[function]`** (on the owner's word, "continue steps 7,8 and then stop"). Each head of Data's grid holds the variable's name, its type in words (*whole number*, *decimal*, *labelled*, *category*, *date*, *text*) and, only where some values are missing, their count in amber; the label on hover; no histogram and no summary line. A head pressed opens the variable's card at the grid's right, with **Show in Variables ›** and a ×; until then the grid has the whole width. **Columns ▾** lists the variables with their types and chooses those shown. The line under the grid counts the rows and the columns, and while rows are kept gives how many and the statement that keeps them, in the Variables tab too. The menu of frames holds every script's latest run, grouped by script with the time of its run, an edited script's heading hatched; the two `wages` of the Scratch project are two frames, and the other script's is made again by one run aside when it is chosen. The view file is at version 7, and one of 0.3.2 opens with nothing lost. The page "The Data place" says all this (`docs/decisions.md`, 13 December, step 7).

**Green.** The whole routine in both browsers: 811 unit tests; 1,126 browser tests passed and 4 skipped by design; 51 native tests of the worker; the eleven samples identical; the nine address checks.

**Next.** Step 8 `[function]`, Variables: the dictionary, and the card — model 2 · high.

**For the owner to decide.** Nothing.

## 13 December 2026: release 0.4, step 8: Variables, the dictionary, and the card

**Done, step 8 `[function]`** (on the same word of the owner's as step 7). The Variables tab is the frame's dictionary: one row a variable, with its name and its label and unit under it, its type, its value labels or levels, its missing values (count and a small bar), its measure and its part in a panel, a sketch of its distribution and a summary; **Find a variable or a label** over names and labels; chips for all, the numbers, the labelled, the categories and those with missing values. A row pressed opens the card at the right, the same card as Data's, with **Show in Data ›**. The card gains the shares of a variable with value labels or of two values (by label in the order of the codes, then the missing count: `male 51.7% · female 48.3% · no NA`), the five examples of #265, the missing values in words, and the statement that made the frame and those that read the variable, each line a link to it; its numbers are tiles. Every figure is a cell of the engine's own print (`docs/decisions.md`, 13 December, step 8). The page "The Data place" says all this.

**Green.** The whole routine in both browsers: 819 unit tests; 1,130 browser tests passed and 4 skipped by design; the eleven samples identical; the nine address checks. The check of names stopped the first run on two cut texts written so that it could not see the cut; they are written as it reads them.

**Shown to the owner.** Pictures of both tabs: Data with a card open, and Variables with the dictionary and `female`'s card.

**Next.** Step 9 `[engine]`, edits in Variables written as statements — model 1 · high.

**For the owner to decide.** Nothing.

## 13 December 2026: release 0.4, step 9: edits in Variables, written as statements

**Done, step 9 `[engine]`** (the owner: "Continue with step 9 and 10 and stop"). A variable's name, its label, its value labels, its type and a category's levels are edited in its card, the same in both tabs, begun from the card's line **Edit** or from the label, the type or the values of its row in the dictionary. Nothing is changed there: the card shows the statement the edit writes (`rename`; `label`; `label` with a mapping of every code; `add` with `to`; `category` with `levels:`), with **Add to script**, **Copy** and **Cancel**. **Add to script** writes it after the last statement of the script, as it now stands, that makes the frame, as an ordinary edit that undo takes back, and shows the script there; nothing changes until the script runs. The card says which line it follows, counts the statements above it that read the frame as it was, and for a new name lists the later lines that still say the old one. Only the types the language converts to are offered. The decisions are in `docs/decisions.md` (13 December, step 9).

**Found on the engine of 0.10.0, for the coordinating session.** `add(x = x.to(T))` and `add(x = category(x, levels:))` make the variable anew without its label, its unit or its value labels. The statement an edit writes puts the label back after it; the unit and the value labels cannot be written back, and the card says so.

**Green.** The whole routine in both browsers: 833 unit tests; 1,138 browser tests passed and 4 skipped by design; the eleven samples identical; the nine address checks.

**Shown to the owner.** Pictures of an edit: a label with its statement in the card, the script after **Add to script**, and a category's levels.

**Next.** Step 10 `[function]`, suggested kinds — model 1 · high.

**For the owner to decide.** Nothing.

## 13 December 2026: release 0.4, step 10: suggested kinds

**Done, step 10 `[function]`** (#305, points 1 to 3). For a variable that carries no label, value labels, category or measurement level, the app asks the carried engine a few counts (values present, distinct values, least and greatest, texts that read as dates, the distinct pairs of a unit and a time) and applies the entry's rules: yes / no, a category, a code, the unit and the time of a panel, dates held as text; a measurement is given none, and its card says what was seen. In Variables: the band over the dictionary, the column **Suggested** (kept at the table's right edge), the filter **Suggestions N**; in the card, the reason, the statement, **Accept** (for a yes / no after its two words, then **Write into the script**), written as step 9 writes an edit, and **Not now**, kept with the project. A code's card and summary are without its mean. A frame that carries its labels looks as before. The help page The Data place has a section on it. Decisions: six points in `docs/decisions.md`, the sixth for the coordinating session (what the engine's `suggest_kinds` must agree with).

**Found on the engine of 0.10.0.** Value labels on a Float are refused (Z0401), so a 0/1 column stored as Float is made whole numbers in the same statement before it is labelled.

**Green.** The whole routine in both browsers: 848 unit tests; 1,146 browser tests passed and 4 skipped by design; the eleven samples identical; the nine address checks.

**Shown to the owner.** Pictures: the five suggestions of the wages file read from its CSV, a yes / no after Accept, and the panel's card.

**Next.** Step 11 `[function]`, indenting as one types — model 2 · medium.

**For the owner to decide.** Nothing.

