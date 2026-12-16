# Decisions

Each entry: the date, the choice and the reason.

## 15 November 2026: the repository

**Choice.** Zemp Lite is developed in its own public repository, `zoostat/zemp-lite`, in the folder
`~/dev/zemp-lite`. Zemp Studio, when its work starts, is developed in a separate private repository and
builds on this one; nothing in this repository depends on Studio's modules.

**The specification.** `docs/spec/` is a copy of the Zeff repository's `docs/spec/` at commit 9f2b74b
(release 0.8.0 in progress there). The copy is brought up to date at the start of each Zemp release; the
Zeff repository's copy is the one that is amended.

**Licence.** The Apache License, Version 2.0, as Zeff's (the owner's choice of 15 November 2026), with
the same copyright notice in `NOTICE`. Zemp Studio's own modules are not covered: they live in Studio's
private repository.

**Reason.** The owner's ruling of 15 November 2026: Zemp Lite public, Zemp Studio private in a repository
of its own. It replaces the private repository of open decision #125.

## 15 November 2026: release 0.1 opened, and the owner's answers (release 0.1, step 1)

**The owner's word.** "Go, as recommended", to the checklist of `docs/releases/0.1.md` (13 steps) and its three questions. (1) The fonts: Atkinson Hyperlegible Next, JetBrains Mono and Newsreader are allowed under the SIL Open Font Licence 1.1, as IBM Plex was for Zeff 0.7.0; they are fetched once from their publishers' own releases and shipped inside the app with their licence files, at step 6, so that no outside server is asked for a font. (2) The forbidden-words check: the repository variable the Zeff repository's job reads is set on `zoostat/zemp-lite` too, at step 2, and nothing else of the repository's settings is changed. (3) The example the prototype opens with: the shipped `wages` dataset of Zeff 0.7.0 with a short script of that release (a summary, a regression, a scatter with its fit, a histogram); the instrumental-variables example of the mockup comes with the alpha.

**The specification.** `docs/spec/` is brought to the Zeff repository's commit 2e90407 (15 November 2026), its latest: the plan of 29 releases after 1.0 in the catalogue and the three volumes (#113, #123), and the owner's ruling on Zemp's repositories recorded as #148, with the opening paragraph and sections 2, 3, 15, 16 and 17 of the Zemp Specification amended for it. Each file was taken from the commit, not from the working folder, and compared with it byte for byte. The rows of Zemp 0.1 and 0.2 and sections 5, 7 and 10 are unchanged, so the checklist stands.

**The two tags.** Zemp has no catalogued functions. `[engine]` marks a hard or foundational piece (the engine's build and its worker, the hand-over of plots, the structure every later screen stands on); `[function]` marks interface work on machinery that already exists. Reason: the owner chooses the model for a session from the tag, which is the tags' purpose in the Zeff repository too.

**The look.** The prototype follows the owner's rulings of #146 and his design guide (the three families above, the logo's violet, one type scale), not the paragraph "The look" of section 5 of the Zemp Specification, which still carries #115 (IBM Plex, a blue accent). Reason: #146 is the later ruling; its entry says no normative text fixes these items, which is mistaken, and the amendment it places at the first step of the 0.2 alpha is asked to cover that paragraph (a note was left for the Zeff sessions, whose copy is the one amended).

**The route to a plot at 0.7.0.** The released browser build keeps no plot of a run and draws none at a size, and the engine's public crates hand none out. The prototype therefore draws a plot by running Zeff: the interface adds an `export` to an SVG file at the size of the pane, in millimetres, to the text it sends, and reads the file the engine wrote; the script the user sees is never changed. A redraw to fit is a new run. Reason: it is the one way a figure leaves the released engine, and it keeps principle 2 (the interface writes Zeff and never calls the engine directly). The target of section 14 (a redraw within 16 ms) waits for Zeff 0.8.0 to hand plots over, which the note to the Zeff sessions asks for.

**The worker.** Zemp builds a small worker of its own in Rust, to WebAssembly, on the engine's public crates at the commit of the tag v0.7.0 (9a3cabd), at step 3: the messages of `zeff-web`'s `host.mjs` and one more, which gives back a file of the project. Reason: `zeff-web` keeps its project in memory to itself, so a file the engine wrote cannot be read through it; a dependency on the released tag by its commit uses the engine through its released version and changes nothing in the Zeff repository. The tag carries no built files, so the build is made here from source.

## 15 November 2026: the project and its tools (release 0.1, step 1)

**Choice.** The interface is a Svelte 5 project in TypeScript, bundled by Vite (open decision #24), at the root of the repository, with every version exact in `package.json`, the lock file committed and `.npmrc` making any later addition exact too. The version is `0.1.0-dev` until the release sets `0.1.0`. Node 24 (`.nvmrc`), the version the Zeff repository's jobs use for the browser build.

**The routine.** `npm run routine` runs, in order and stopping at the first failure: the format check (Prettier), the lint (ESLint with the strict rules of `typescript-eslint` and the recommended rules of `eslint-plugin-svelte`), the type check (`svelte-check`, warnings refused, and the TypeScript compiler on the configuration files and the browser tests), the unit tests (Vitest, beside the code they test as `*.test.ts`) and the browser tests (Playwright, in `tests/browser/`, against the built interface, in Chromium and WebKit). The worker's Rust joins it at step 3. `npm run browsers` fetches the two test browsers into the project's own `node_modules/`, so that nothing is put outside `~/dev`; a fresh clone runs `npm ci`, `npm run browsers`, `npm run routine`. The documents and the copied specification are not laid out by Prettier.

**The folders.** `src/` is the shared interface, which is all of Zemp Lite (#148): `src/app/` holds the window, and the later steps add `src/engine/` (the worker's side in the interface), `src/project/`, `src/theme/`, `src/editor/`, `src/output/` and `src/plots/`. Nothing in `src/` imports from outside it, so nothing of Zemp Studio's could be needed; Studio's modules, in their own repository, import these. The check that enforces it starts at Zemp 0.2 (testing handbook, section 1).

**Dependencies, each a tool of the build or of the tests except Svelte, whose runtime is the one thing shipped in the app.**

| Package | Version | Licence | What it is for |
| --- | --- | --- | --- |
| `svelte` | 5.57.3 | MIT | The interface framework (#24) |
| `vite` | 8.3.8 | MIT | The bundler and the development server (#24) |
| `@sveltejs/vite-plugin-svelte` | 7.3.1 | MIT | Svelte under Vite |
| `typescript` | 6.0.3 | Apache-2.0 | The language and its compiler |
| `svelte-check` | 4.7.8 | MIT | The type check of Svelte files |
| `@types/node` | 24.19.2 | MIT | The types of Node, for the configuration files |
| `vitest` | 5.1.0 | MIT | The unit tests |
| `@playwright/test` | 1.65.1 | Apache-2.0 | The browser tests, in Chromium and WebKit |
| `eslint`, `@eslint/js` | 10.15.0, 10.0.1 | MIT | The lint |
| `typescript-eslint` | 8.72.2 | MIT | The lint's rules for TypeScript |
| `eslint-plugin-svelte` | 3.24.1 | MIT | The lint's rules for Svelte |
| `globals` | 17.14.0 | MIT | The names a browser and Node define, for the lint |
| `prettier`, `prettier-plugin-svelte` | 3.10.1, 4.1.1 | MIT | The format |

TypeScript is 6.0.3, not the 7.0.2 that is its latest: `svelte-check` and `typescript-eslint` accept no version above 6. It moves to 7 when both do, as one upgrade with the whole routine. CodeMirror 6 (MIT) is added at step 7, where the editor is built.

**The licences of what these tools bring with them.** All 176 installed packages were read: MIT, Apache 2.0, BSD, ISC, and two licences outside the standing list, both on tools of the build alone. Blue Oak 1.0.0, a permissive licence, on `minimatch` and its helper, which ESLint uses to match file names; and MPL 2.0 on `lightningcss`, which Vite uses to shrink style sheets. Neither is linked into the app, which the built files confirm, so the rule on what is linked holds, as it does for the GPL packages of R that Zeff uses as reference tooling. No GPL, LGPL or AGPL package is installed.

**Known.** `npm audit` reports two advisories, both in tools and neither in the app: `deepmerge` (in the Svelte plugin of Vite, no fix published) and `minimatch` (in `typescript-eslint`, whose only offered fix is an older version). They read the project's own files, never a user's; each is looked at again when its tool is next upgraded.

**Held by.** One unit test of the version the page shows; one browser test, in both browsers, that the page opens, names the release and its engine, and raises no error; the lint tried once on a deliberately bad TypeScript file and a bad Svelte file, both refused.

**Reason.** The checklist's step 1; the standing rules on dependencies (exact versions, permissive licences, each recorded).

## 15 November 2026: the jobs on GitHub (release 0.1, step 2)

**Choice.** One workflow, `.github/workflows/ci.yml`, on every push and pull request, with two jobs. `words` is the Zeff repository's job, line for line: it refuses a forbidden word in a tracked name, in a tracked file or anywhere in the history, and fails when the list is missing. `routine` installs the pinned Node and the tools from the lock file, then runs the steps of `npm run routine` one by one, so that the page of a failed run names the step: format, lint, type check, unit tests, and the browser tests in headless Chromium and WebKit, whose browsers go into `node_modules/` as on the owner's machine.

**The repository setting.** With the owner's word of this day (question 2 of the release), the repository variable the `words` job reads was set on `zoostat/zemp-lite` to the value the Zeff repository holds, copied from one to the other without being written anywhere; no other setting was touched.

**Held by.** The first run (commit 0fa6c20), green in both jobs. That a break is refused was shown on this machine, since nothing is pushed broken to the main branch and no branch is made to be deleted: `npm run routine` ends in failure for a line out of format, for a lint error and for a failing test, and the job runs the same commands.

**Known.** GitHub notes that the two actions used (`actions/checkout@v4`, `actions/setup-node@v4`) were written for Node 20 and now run on Node 24; they are moved to their next major version when the worker's job is added at step 3, as one change.

**Reason.** The checklist's step 2; the standing rule that the CI job checks the forbidden words again.

## 15 November 2026: the worker (release 0.1, step 3)

**Choice.** `worker/` is a Rust package of this repository, `zemp-worker`, built to WebAssembly: a project in memory, a file put into it, a run that tells its steps, a frame of the last run, and a file of the project given back. It depends on four crates of the Zeff repository at the commit of the tag v0.7.0 (9a3cabd), and on nothing else of Zeff: `zeff-engine`, `zeff-columns`, `zeff-diagnostics`, and `zeff-web` for the two things of the engine's own browser build that an interface must not word for itself, the events of a run as JSON and the default memory budget.

**Built as the released engine is.** The compiler is the one the Zeff repository pins for 0.7.0 (Rust 1.99.1, `worker/rust-toolchain.toml`); the release profile is its profile (`opt-level = 3`, one code-generation unit, fat link-time optimisation, overflow checked); the flags are its flags (SIMD128 and a stack of 8 MB, `worker/.cargo/config.toml`); and `worker/Cargo.lock` began as the lock file of v0.7.0, so every crate the engine links is at the version it was released with (the lock file a dependency carries is not otherwise read, and a fresh resolution had moved five crates). `wasm-bindgen` is 0.2.129, the version the engine pins, and `worker/build.mjs` refuses any other.

**The messages.** Those of the Zeff repository's `host.mjs`, with two additions. `read` gives back a file of the project, its bytes passed and not copied, or `null` where there is none. A message that carries an `id` is answered with the same `id`, so that the interface can tell its answers apart; the events of a run carry none. A file put into the project is now answered (`filed`), and a path that would leave the project (`..`) is refused when written and gives nothing when read.

**Not chosen.** Using `zeff-web`'s own `Engine` as it is: its project in memory is private to it, so a figure a run wrote could not be read. Copying the engine's event wording here: it would drift from the engine's.

**Measured.** The build for the browser is 13,453 kB, 2,550 kB compressed with Brotli (3,684 kB with gzip), against the 5 MB of risk R4; Zeff 0.7.0's own worker measured 2,535 kB. Step 4 puts the measure, with the cold start, into the routine.

**Held by.** Seven native tests (`cargo test`): the engine's version, a run's events and outcome, a file put in and read back, a figure exported and read back with the same bytes on a second run, a missing file and six paths that leave the project, a frame as an Arrow stream, and the example. Eight tests of the messages on the WebAssembly build under a worker thread of Node, as the Zeff repository tests its own. The example of the prototype (`examples/scratch/`, on the shipped `wages`) prints through the host natively and through the worker in WebAssembly what `zeff run` of the released 0.7.0 printed, byte for byte; the expected output was written by the released command line, built from the same commit into `worker/target/`, which is not committed.

**Noticed.** A figure `export` writes as SVG gives its size in points (120 mm by 80 mm is 340.157 pt by 226.772 pt), which step 11 uses. A test of the messages that fails must still end its worker, or the run of the tests never ends: each test now ends its own.

**The routine.** `npm run routine` gains the worker's format and lint (`cargo fmt --check`, `cargo clippy` with warnings denied), its native tests, its build and the tests of its messages; the job on GitHub runs them too, keeping the engine's build between runs, and its actions are moved to their current major versions.

**Reason.** The checklist's step 3 and the decision of this day on the route to a plot.

## 15 November 2026: the interface's side of the worker (release 0.1, step 4)

**Choice.** `src/engine/` holds the one module through which the interface reaches the engine. `Engine` starts the worker, opens the window's project in it, puts the project's files there (their bytes passed, not copied), runs a script and hears each step, each pass of a loop and each piece of output as it comes, and reads back a frame or a file. Every message carries an `id` and its answer is matched by it. The types of the messages are written once (`messages.ts`).

**Two ways to end a run.** `cancel` writes the flag the two sides share, and the engine ends before its next step with its own message (Z0705), the project left as it was. `stop` ends the worker at once: the way out of one long step, and the only way where a page has no shared memory; the run then ends as stopped, with what it had printed, the project in the worker is gone, and the next project starts a new worker. Closing a project is `stop` too, which returns the worker's memory to the browser (Engine Specification, section 8.3, point 7). The interface writes no message of the engine's in either case.

**The page is cross-origin isolated.** The development server and the preview send `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, as the host of the alpha will (section 10), since a browser shares memory only with such a page. The worker is a module worker, bundled by Vite with the engine beside it.

**The measure.** `npm run measure:worker`, in the routine and in the job on GitHub, is the Zeff repository's own measure: the worker's files compressed with Brotli, and a cold start under Node (the engine loaded, a project opened and a one-line script run, the median of five fresh processes), failing above 5 MB or 1,000 ms (risk R4). Measured: 2,549.7 kB and 52.8 ms; Zeff 0.7.0's own worker gave 2,535 kB and 52 ms. The time from asking for the page to the engine ready in a browser is written into the report of the browser tests, for the notes; it is not a limit, since it varies with the machine.

**A fault of a test browser, worked round in the tests alone.** On this Mac the headless WebKit that Playwright ships delivers the mouse to the wrong place (seen on an empty page with none of this project's code: a click aimed at 120, 110 arrives outside the window). So each worker of the browser tests first tries the mouse on an empty page; where it lands, a test uses it, and where it does not, a button is pressed by sending it its click event, and a test that needs a real drag will be skipped. On GitHub the fallback is refused: there the mouse must work, so the tests of record use the real mouse in both browsers. Chromium is not affected.

**Held by.** Eleven unit tests of `Engine` against a stand-in worker (the start, the flag, the ids, a file's bytes passed, a run's events and outcome, one run at a time, cancel, stop with what was printed, close, the worker's own words as an error, a worker that fails). Four browser tests in Chromium and WebKit: the page is isolated and the engine reads 0.7.0; a script runs and its output is shown; the example prints on the page what `zeff run` 0.7.0 prints, byte for byte; a long loop is cancelled while the page still answers, and the next run goes to its end.

**The page.** A box of Zeff, Run, Cancel and what was printed: the bench this step's "done when" asks for, which the workspace of step 6 replaces.

**Reason.** The checklist's step 4.

## 15 November 2026: projects in the browser, the welcome screen and the theme (release 0.1, step 5)

**Projects.** A project is a folder under `projects/` in the browser's private file system, holding `zeff.toml` (its name, the engine it is pinned to, the edition), `scripts/main.zeff` and `data/`, as section 4 of the Zemp Specification lays one out. Its folder is named from its name (letters and digits, in lower case), and a name whose folder is taken is refused in words. The Scratch project is always there: made with the example the first time it is asked for, and left as the user leaves it. When each project was last opened is remembered in the browser's own settings, not in the project, since it is the user's and not the project's. One window holds one project, named in the window's address after `#/p/`, so that a reload comes back to it and a second tab can hold another. Closing a project ends the engine's worker.

**Where the browser keeps nothing.** A page asks for the private file system and then writes and removes a file to find out whether it was really given one: a private window of Safari has the calls and refuses them. There the projects are kept in memory for the life of the tab, and the welcome screen says "Not kept" in the place of "Kept on this computer".

**Not built here.** **Open folder…** is shown and not active: reading a folder of the computer is a browser feature only some browsers have, and belongs with the alpha. The Start screen of the design guide (the engine fetched and checked on a first visit) belongs with the hosted alpha too. The shortcuts the mockup shows beside the three actions are left out on the web, where a browser keeps ⌘N and ⌘O for itself. The note on the welcome screen does not promise that the browser has agreed to keep the storage, nor an Export command, since neither exists before 0.11.0 (#117).

**The engine in step with the project.** `Session` gives the engine every file of the project before the first run and only the files changed since before the next, and fills it afresh after a file is removed or the worker was ended. The interface's own folder, `.zemp/`, is never given to the engine.

**The theme, brought forward from step 6.** The welcome screen is the first screen, so the colours, the fonts and the kept theme were built with it; the checklist is amended to say so. One file (`src/theme/tokens.ts`) names every colour with its value in the light and in the dark theme, and a test computes the contrast of every text colour against each ground it is written on: all reach 4.5 to 1 in both themes. The values are those of the owner's mockup of Zemp Lite and of his design guide. One departs from the guide: the guide's colour for a comment in code (`#80838d` on white, `#7d808b` on the dark ground) reaches only 3.8 to 1 on white, under the guide's own rule, so the mockup's `#6b6b73` and `#8f919c` are used, which reach it. The theme is the system's until the user chooses, and the choice is kept under `zeff-theme`, the key the website uses.

**The fonts.** With the owner's word (question 1): Atkinson Hyperlegible Next (two variable files), JetBrains Mono (regular, medium, italic) and Newsreader (one variable file), 598 kB in all, each fetched from its publisher's own repository at a commit named in `src/theme/fonts/SOURCE.md`, unchanged, with its licence file, the SIL Open Font License 1.1. A test holds each file to its SHA-256. Newsreader's italic is not shipped until a screen uses it. The built app carries the six files and asks no outside server for a font, which a browser test confirms by asking the page whether the families are loaded.

**The tests and WebKit's storage.** WebKit's test browser gives a page no private file system in the short-lived profile a test normally has, and keeps the private file system of every profile on disk in one place on the machine (`~/Library/WebKit/org.webkit.Playwright/`), shared by all tests and all runs. So most browser tests run in WebKit as in a private window, which is itself a case to test; the tests of kept projects are one file, run one after another with a profile on disk, and they empty that storage before and after each test, so nothing of a test is left on the machine. Chromium keeps each test's storage apart by itself.

**Held by.** 49 unit tests in all, of which this step adds: the folder and its paths, projects created, listed, opened, removed, a name taken, the Scratch project, a project's tree, rename, a data file added, the wording of "today, 10:42", the session in step with the engine, the tokens and their contrast, the theme chosen and kept, the fonts' bytes, the watermark's geometry. Ten browser tests in each of Chromium and WebKit (one of them WebKit's alone): the welcome screen, the theme switched and remembered, the system's theme, the example in the Scratch project byte for byte, a data file added and read by a run, a run cancelled, a private window; and, with storage kept, a project made, reloaded, listed as opened today, its name refused a second time, and the Scratch project keeping what was written in it.

**Reason.** The checklist's step 5; the design guide, sections 2 to 6 and 9; open decision #146.

## 15 November 2026: the shell of the workspace, in Panes (release 0.1, step 6)

**The structure.** One object holds the state of a window with a project open (`src/app/workspace-state.svelte.ts`): the project, its engine and the session between them; what is shown; the files open in the editor, each saved as it is typed; and the last run. Every screen reads it and changes it through its methods, so the screens of the later steps (the editor, the output, Inline, the plots) are added without a second place where the state lives.

**View state.** What is shown is kept with the project in `.zemp/views.json`, as section 5 has it, a moment after each change: the layout, the left panel's tab, width and whether it is shown, the share of the script's pane the output takes and whether it is shown, the open tabs and the one shown, the folders folded in the tree. A part of the file that cannot be read is replaced by the usual one and the rest kept, so a file from a later version, or a damaged one, never keeps a project from opening. The engine is never given this folder.

**The Panes layout of #146.** The top bar, from the left: the logo and **Projects ▾** (back to the projects of this browser), the project and its file with "saved", ⌘K, **A− 14 A+**, **Inline | Panes**, the **Dark** switch, **Check**, and **Run**, the one filled control, in the logo's violet; **Cancel** stands beside Run while a run goes. One left panel with the tabs Project (the tree, folders folding, each file with its size, a + that adds a data file) and Objects (the frames of the last run with their rows and variables, and the engine with its memory budget); no right panel. The editor tabs, a strip saying what is open, and under the script the Output panel, resized by dragging its upper edge, folding away, with Clear.

**Shown and not yet active**, each saying when it comes: ⌘K (step 10), Inline (step 9), Check (the alpha, with the language server). A project opens in Panes until step 9 builds Inline, which is then the layout a new project opens in, as section 5 says. Past runs, which the mockup lists under the tree, are not shown: nothing in the browser keeps a run record at 0.7.0. The Objects tab shows the memory budget and not the memory used, which the engine does not tell an interface at 0.7.0.

**The edges.** An edge between two panels is dragged with the pointer or moved with the arrow keys, and says to a screen reader what it separates and where it stands. The left panel goes from 180 to 520 pixels; the output from 12 to 85 per cent of the script's pane. Rearranging panels, which section 5 also names, is left for the alpha.

**The narrow window.** Below 1,200 pixels of width a line says that no smaller layout exists yet (#33), and the workspace is shown as it is.

**The code size.** The control and its setting are built here, since the top bar carries them: eight sizes from 12 to 22 pixels, 14 the usual, kept for the user under `zemp-code-size`, written into the page as one value that the editor and the output read (the output one pixel smaller). Step 7 gives it the editor's line numbers.

**A fault found and mended.** When a project was closed and another opened, WebKit refused the second project its engine. A worker's script must arrive with the page's isolation headers, and the local preview server leaves them off a "not modified" answer, which is what a second request for the same script gets. Each worker is now asked for under an address of its own, so the script is always fetched afresh (7 kB). A test closes and opens a project three times in both browsers. **For the alpha:** the host must send the two isolation headers on every answer, the "not modified" ones included; this mend holds whichever way the host behaves.

**Held by.** Unit tests: the view state written and read back, each unreadable part replaced, the limits of the two sizes, tabs opened once and closed to their neighbour; the code sizes; sizes and counts as they are written. Browser tests, in both browsers: the top bar's controls in order with Run alone filled and Check not active; the two tabs of the left panel, a folder folding, the frames after a run, and no right panel; the left panel resized with the keyboard inside its limits and folded; both edges dragged with the mouse (where the test browser's mouse works); the output under the script, resized, folded and cleared; a file in a tab of its own and a tab closed to its neighbour; the Dark switch; the code size changing the code and its output and remembered; the narrow window's line; no text on an app screen below 12.5 pixels; a project closed and opened three times; and, with storage kept, the whole layout coming back after a reload.

**Reason.** The checklist's step 6; Zemp Specification, section 5; open decisions #146 and #33.

## 15 November 2026: the editor (release 0.1, step 7)

**Choice.** The script's tab holds a CodeMirror 6 editor (`src/editor/`), as open decision #24 names it: line numbers, the current line marked (a faint ground, its number in the accent, a bar at the left edge, as the mockup draws it), matching brackets, undo and redo, Tab to indent by four spaces. The script runs from the keyboard with ⌘↵ and with ⌘⇧↵ (Ctrl on Windows and Linux); both run the whole script until the statement ranges of Zeff 0.8.0. For those who use the keyboard alone, Escape and then Tab leaves the editor, and the editor says so to a screen reader.

**The colours of code.** A small reader of Zeff's words, written here (`zeff.ts`), puts each word of a line into one of the design guide's categories: keyword, function, option, operator, text in quotes, number, comment, and variable, which keeps the main ink of code. It goes by shape alone: a name before `(` is a function; a name before `:` at the start of an argument or of a record's field is an option, a reserved word included, as section 3.1 of the Language Reference has it, so that the interaction `firm:year` in a formula is not taken for one; `true`, `false`, `NA` and `Inf` are coloured as numbers are; a name in backticks is a variable whatever it holds. A line is read on its own, which is enough, since neither a comment nor a text spans lines in Zeff. It is the prototype's stand-in: from the alpha the colours are the language server's semantic tokens, which know what a name is. The colours themselves are the theme's tokens, so they follow the theme without the editor being told.

**Dependencies, all MIT, linked into the app.** `@codemirror/state` 6.7.6, `@codemirror/view` 6.43.15, `@codemirror/language` 6.13.1, `@codemirror/commands` 6.11.1 and `@lezer/highlight` 1.2.5, with the six small packages they bring (`@codemirror/streamparser`, `@lezer/common`, `@lezer/lr`, `style-mod`, `crelt`, `w3c-keyname`, `@marijn/find-cluster-break`), each MIT. The umbrella package `codemirror` is not used: it would bring the editor's own completion, search and lint, which the language server replaces in the alpha. The app's script grows to 383 kB (128 kB compressed).

**Known.** The undo history of a file is kept while its tab is the one shown; switching to another tab and back starts it afresh. The file itself is always as it was typed.

**Held by.** Eight unit tests of the reader, two of them over whole scripts: every word of the specification's sample script (`docs/spec/zeff_samples.zeff`) and of the Scratch example falls in a category, no reserved word is left uncoloured, every comment begins with `//` and runs to the end of its line, every text is a closed text, every option stands before a colon, and all eight categories occur in the sample. Five browser tests in each browser: each category drawn in its colour in the light theme and the keyword, function and comment in the dark; the lines numbered, a pixel and a half smaller than the code, and the current line marked; typing saved, undone, and indented by Tab, and the file the same after another tab was shown; the script run by both keys without a character written into it.

**Reason.** The checklist's step 7; the design guide, sections 2 and 9; open decision #24.

## 15 November 2026: Run, and the Output panel (release 0.1, step 8)

**Choice.** A run is shown as blocks, one for each line of the script that has something to show: what the statement printed, in the engine's own layout; what the engine said while it ran; the line number, and the time the statement took. A statement that printed nothing and said nothing has no block. The blocks are made from the engine's events (a statement started, a piece of output, a statement finished) by one small module (`src/output/run.ts`) that writes no message of its own: taken together, the blocks' printed text is what `zeff run` prints, to the byte, and the cards hold every word of what it says.

**What the engine says.** A warning is a card with its code and its one sentence, on the warning ground, with the engine's advice under it where it gives any. A note is a line of small print. An error is a card under the line it names, with the engine's excerpt of the script and its advice, and its block is outlined. What the engine's check refuses before a run starts (an unknown function, a variable a frame does not have) is shown the same way, each finding under the line it names, and nothing is run, as on the command line. The design guide names no colour for an error; one red is added to the theme (`#b3261e` on light, `#f2a39b` on dark, with a soft ground), held to the contrast of every other text colour by the same test.

**While a run goes.** The statement that is running is marked, with the pass of a loop it is at; the line beside the panel's title says "statement 2 of 9"; **Cancel** stands in the panel's head and nowhere else, so the top bar keeps the controls the design guide gives it; Run and Clear wait. When the run ends the same line says how: the number of statements and the time, or "ended with an error", "cancelled" or "stopped".

**The time of a statement** is taken by the interface's clock between the engine's two events, since the engine does not report one at 0.7.0; it includes the passing of the two messages, a fraction of a millisecond.

**Edited, not run.** When the script the panel's run was made from has been edited since, the whole output is marked "edited · not run", dashed and faded, until the script is run again or typed back to what ran. This is all of section 5's "stale output" that the prototype has: the finer rule, by which only the outputs that depend on the edited statement go stale, needs the dependencies the engine does not yet tell an interface, and comes with the alpha. A stale result can never be taken for a current one, which is the point of the rule.

**Run from the keyboard** answers ⌘↵ and ⌘⇧↵ wherever the focus is, not in the editor alone.

**The Objects tab** lists the frames the last run left, as step 6 built it; a file's size in the tree follows each save.

**Held by.** Eleven unit tests of the module: the messages read (a warning, a note, an error with its place, excerpt and advice) and written back to the byte; output under the line that made it; the printed text kept whole; a failed statement; the check's findings under their lines; the running statement and its pass; a run cancelled and a run stopped; times and the time of day as they are written. Eleven browser tests in each browser: the example's seven blocks under their lines with their times, its warning as a card, and its printed text equal to `zeff run`'s; the panel's text held to a kept text (`tests/browser/snapshots/example-output.txt`); four short scripts (`tests/scripts/`: plain, with warnings, stopping at an error, refused by the check), each shown as the released `zeff run` 0.7.0 printed and said it, to the byte; an error under its line with excerpt and advice; a refused script running nothing; the running mark with Cancel, Run and Clear waiting; the edited mark, removed by a run or by typing the script back; Run from the keyboard with the focus outside the editor.

**Reason.** The checklist's step 8; Zemp Specification, section 5 (the Log's and the Inline layout's wording of warnings, errors and stale output); open decision #146, item 7.

## 15 November 2026: the Inline layout (release 0.1, step 9)

**Choice.** Inline is one centred column holding the script, at most 760 pixels wide at the usual code size and wider in step with the code (977 at 18 pixels), with each statement's output directly under it in a soft box and its time or state in a margin of 120 pixels at the right, as section 5 of the Zemp Specification sets it out. A project of Zemp Lite opens in Inline, as that section says; **Inline | Panes** switches with one click, the run is not made again, and the choice is kept with the project. There is no panel beside the column: the files and the objects are in Panes, and from step 10 a file is opened from ⌘K.

**Output inside the editor, never in the script.** The blocks of a run are drawn by the editor between its lines, as things of its own: the script stays a plain `.zeff` file, a browser test holds the editor's text to the file after a run, and what is saved has no output in it. The same block is drawn in both layouts (`OutputBlock`), so a warning, a note and an error read the same in each. In the one column a long line of code wraps.

**Where a block stands.** At 0.7.0 the engine tells an interface the line a statement begins on and not the line it ends on; the ranges of statements arrive with Zeff 0.8.0. Until then the end is found here (`src/output/place.ts`). A statement reaches to the last line before the next statement began that is neither blank nor a comment. For a statement after which none began and which did not end well (it is running, or it failed and nothing ran after it), the end is read from its shape: the first line where every bracket is closed, the line does not end with an operator or a comma, and the next line of code does not carry it on with a dot or a closing bracket. From the alpha both are replaced by the engine's own ranges.

**While the script is edited.** The blocks keep their places beside their statements as lines are typed above or between them, and each is marked "edited · not run" in its margin, dashed and faded, until the script is run again. They are placed afresh only when a run gives them new places.

**While a run goes** the running statement is marked in its margin, with the pass of a loop and **Cancel** beside it; a failed statement's margin says "failed".

**Known.** The editor draws the part of a script near the window and the rest as it is scrolled to, as editors do; the tests of Inline are given a tall window so that they read all of it. A printed table wider than the column's box scrolls sideways inside its box.

**Held by.** Eight unit tests of the placing (after blank lines and comments; the example; a statement of several lines; the check's findings; the end by shape with brackets in texts and comments, a chain of methods, an unclosed call; a failed statement; a running one; never past the end). Nine browser tests in each browser: a project opening in Inline, one centred column of at most 760 pixels with no panel; the seven results of the example each under its statement, printed and said as `zeff run` 0.7.0 has them, the script unchanged; the time in a margin of 120 pixels to the right of the output; the same run in both layouts with one click each way; the Inline text of the example held to a kept text (`example-inline.txt`); an error and a refused script under their lines; the running mark and Cancel in the margin; the edited mark in each margin, the blocks moving with their statements; the column widening with the code. With storage kept: the layout chosen coming back after a reload, and another project opening in Inline.

**Reason.** The checklist's step 9; Zemp Specification, section 5 ("The Inline layout", "Stale output", "The look").

## 15 November 2026: ⌘K and the console line (release 0.1, step 10)

**The command palette.** ⌘K (Ctrl K on Windows and Linux), or a press on the top bar's ⌘K, opens a box to type in over a list of commands; typing keeps the commands whose names hold every word typed, the arrow keys choose, Enter runs, Escape or a press outside closes. The commands are those that exist: run the script; the layout; the theme; the three of the code size; the console; clear the output; in Panes, show or hide the output and the left panel; open each file of the project the editor opens, which is how Inline reaches a second file; new project; back to the projects. "Open the plot viewer" joins them at step 12. A command names what it will do ("Layout: Panes" while the layout is Inline), with what stands now beside it.

**The console line** is the foot of the window in both layouts: a one-line box that runs a statement after the script without adding it to the script, with the status at its right. Entering a line opens a drawer above it with what was typed and what came of it; Escape shrinks it to one line; ↑ and ↓ recall what was typed, keeping the line being typed; ⌃` puts the keyboard in the console from anywhere.

**How a console statement runs at 0.7.0.** The engine keeps nothing between two runs in a browser, so the console does what `zeff repl` does: it runs the script as the editor holds it, then the statements the console has kept, then the new one, and shows what the new one printed and said. A statement that ran is kept, so that the next one sees what it made; one that failed is not. Where the script itself stops before the statement is reached, the console shows the engine's reason. A statement entered while something runs waits its turn. The script is never changed, which a test holds. This is slow for a long script, and is replaced when the engine keeps a session for an interface.

**Waiting for the alpha:** `:help`, `:vars` and `:save`, Tab to complete, and ⌘↵ copying a console line into the script; a line that begins with a colon other than `:clear`, which empties the console, says so.

**The last line** says how the output stands to the script ("not run yet", "running", "in sync", "edited · not run"), the warnings of the last run, how the last run ended, and the engine with its version.

**Held by.** Unit tests: the palette's matching; the text a console statement is run in and the line it begins on; what it printed and said read apart from the script's; the reason shown where the script stopped first; the history. Seven browser tests in each browser: the palette opened, narrowed, chosen from and closed, by keys and by the pointer; each command doing what it says; New project and Projects from the palette; a console statement seeing the script's bindings, a second seeing the first's, a failed one not kept, the script unchanged; the history, the drawer, Escape, ⌃`, `:clear` and a word that waits for the alpha; the last line; and every control of the window reached by the Tab key with a name a screen reader can say, with a command in ⌘K for each thing the top bar does.

**Reason.** The checklist's step 10; Zemp Specification, section 5 ("The Inline layout": the console and ⌘K).

## 15 November 2026: a plot from the engine, at the size of its pane (release 0.1, step 11)

**Which statements end in a plot.** The engine tells an interface no types at 0.7.0. It does print a plot's summary for a statement whose value is a plot, headed "plot · …", as it prints a table's for a table; so the statements of a run that ended in a plot are those that printed such a summary. A plot that is bound to a name and never written as a statement of its own is not drawn, exactly as it prints nothing: a plot shows when a statement ends in it.

**How a figure is drawn.** After a run, for each place a plot is shown in, the interface runs the text of that run once more with one `export` added per figure: the plot's own statement written again inside brackets, with `.export("zemp-figure-N.svg", size: [width, height])` after it on a line of its own, so that a comment at the end of the statement cannot swallow what is added; the size is the place's, in millimetres to a hundredth, a pixel being 1/96 of an inch. The engine writes the files into `output/` in the worker's memory, the interface reads them back through the worker (step 3) and shows each as an image. The script is never changed, the files are never copied into the project, and nothing the engine prints or says of the added lines is shown: the output, the warnings and the count of statements are the script's own, which the tests hold.

**It is the engine's figure.** The interface draws nothing: a figure is the SVG `export` writes, with the engine's fonts as outlines, shown at its own size. A unit test runs the engine's worker build on the text the interface composes for the example at 567 by 352 pixels and holds the two files to those the released `zeff run` 0.7.0 wrote for the same text, byte for byte (`tests/scripts/figures/`).

**Redraw to fit.** A figure watches the size of its place. When the place is resized the figure is asked for again at the new size, a quarter of a second after the last change, so a pane being dragged is drawn once, when the dragging has stopped; the engine lays the plot out afresh for the new page, with its text at the same sizes in points, and until the new figure arrives the one before it stays at its own size: a figure is never stretched. A figure asked for at a size it was already drawn at is not drawn twice. A new run draws its own figures.

**Measured.** One drawing of the example's two figures, which is one run of the script with its two exports, takes about 47 ms in Chromium on this Mac; the Plots tab says the time under the figures, and the browser test writes it into its report for the notes. The target of section 14, a redraw within one frame (16 ms), needs the engine to hand a plot over without a run, which is asked of Zeff 0.8.0. A long script makes a redraw as slow as the script.

**Where a plot is shown.** Under its statement, in both layouts; and in the **Plots** tab of Panes, which joins the script's tab the first time a run draws a plot, without taking the script's place. Step 12 makes that tab the plot viewer.

**The light ground.** A figure is drawn in the engine's light print theme, which is what `export` writes, and is shown on white in both themes of the interface. A dark ground on screen needs a scene and a theme the interface can ask for (Zeff 0.8.0).

**Order of the routine.** The unit tests now run after the worker is built, here and on GitHub, since one of them runs the engine.

**Held by.** Ten unit tests of the composing (the plots of a run; a statement of several lines taken whole with its comment; no plot, and a failed one; pixels to millimetres and back; the size read from a figure; the text sent, held to the kept file; one plot at two sizes; a trailing comment), the test against the released engine's bytes, and six browser tests in each browser: each plot of the example under its statement, an SVG of the engine's, its own size the size it is shown at to a pixel; the script, its output, its warnings and its nine statements unchanged by what was added; in Panes a plot in the Output panel and, larger and laid out afresh, in the Plots tab; a pane made narrower giving a new figure of new proportions with every text at the same size in points; a plot without a name, drawn, on white in the dark theme; a new run drawing its own figures and a script without a plot drawing none.

**Reason.** The checklist's step 11; Zemp Specification, section 7 ("Redraw to fit") and section 1, principle 2; the decision of this day on the route to a plot.

## 15 November 2026: the plot viewer (release 0.1, step 12)

**Choice.** The Plots tab is the plot viewer of section 7 of the Zemp Specification, with the features the released engine allows. In Inline it is opened from ⌘K ("Open the plot viewer") in the script's place, with **‹ Script** to go back; the layout is not changed.

**The plot shown** is drawn by the engine to fit the viewer's pane, as step 11 has it, or at a page: **Fit | One column | Two columns | Slide**, the three pages of `export` (89 by 66, 183 by 110 and 254 by 143 mm), each asked of the engine by its own word (`size: one_column`), so that the preview is the figure a paper would carry, shown at its true size on a sheet.

**The gallery strip** holds every plot of the last run as a thumbnail, which is a small picture of the figure the engine drew at a readable size; a click shows the plot; a thumbnail is dragged to another's place, or moved with Alt and an arrow key, and keeps the keyboard where it lands. The prototype's session is the last run: plots of earlier runs, which section 7 keeps under "History", need run records, which a browser does not keep at 0.7.0.

**Compare.** A thumbnail's **Compare** box pins its plot; from two pinned on, up to four, the plots stand side by side (three and four in two rows), each drawn afresh for its share of the pane. They are not yet on shared axes, which needs the scenes (Zeff 0.8.0).

**Pop out** opens the plot in a window of its own, which belongs to this one: it carries this window's fonts, colours and theme, the plot in it is drawn by this window's engine at the popped window's size, and it is drawn afresh when that window is resized. It closes when the project closes.

**Save.** A figure is saved as SVG, PDF or PNG at the page chosen, or at the size it is shown at: the interface runs the script with one `export` of that format and size, reads the file the engine wrote, and hands it to the browser to save under the plot's name. Beside it stands the Zeff statement that does the same (`schooling.export("output/schooling.pdf", size: one_column)`), with **Copy as Zeff**, which puts it on the clipboard and never into the script (#114). A PNG is at the engine's 300 dots to the inch; "any DPI" of section 7 waits for the engine to take one.

**View state.** The order of the strip, the plots pinned, the plot shown and the page chosen are kept with the project in `.zemp/views.json`; a plot is named there by the text of its statement, which is what stays the same from one run to the next.

**Left for the engine's scenes (Zeff 0.8.0 and later), as the checklist said:** Focus on a panel of a faceted plot, Inspect (the values under the pointer, a point's row), Compare on shared axes, History, the dark ground on screen, and causal graphs (Zeff 0.10.0).

**Held by.** Nine unit tests of the viewer's logic (the strip's order kept from run to run, a plot moved, pins put on and off with four at most, the comparison from two on; a figure asked for by a page's word; the text run to save a figure; the statement offered, named after the plot or wrapped where it has no name) and the view state read back. Eleven browser tests in each browser: the plot drawn to fit and the strip's thumbnails, a click showing a plot; thumbnails reordered by the keyboard, and by dragging in Chromium; two plots pinned side by side, each drawn for its half; the three pages at their sizes in pixels and in points; a figure saved as SVG, as PDF and as PNG at one-column size, each the file the released `zeff run` 0.7.0 writes for the same `export`, byte for byte, under the plot's name, with the statement offered; saving to fit; a plot popped out, drawn to fit its window and afresh when the window is resized, in this window's look, and closed with the project; the viewer opened from ⌘K in Inline and left with Script; and what it says where no plot was drawn. With storage kept: the strip's order, the pins and the page coming back after a reload.

**Reason.** The checklist's step 12; Zemp Specification, section 7; open decision #114.

## 15 November 2026: the pre-release routine (release 0.1, step 13)

**What stands in for the sample script.** The checklist asked for the statements of `docs/spec/zeff_samples.zeff` that are valid at 0.7.0 to be run through the prototype. That script is written for Zeff 1.0 and opens with a `use` of a module of a project of its own, so the engine of 0.7.0 refuses the whole of it before a statement runs, and no part of it can be run as it stands. In its place: the eight sample projects the Zeff repository keeps for release 0.7.0, each with the output `zeff run` is expected to print, which are the script tests the testing handbook names. `tools/check-samples.mjs` runs all eight through this repository's worker and holds what each prints and says to Zeff's expected files, byte for byte; it reads them from the engine's source that cargo fetched at the pinned commit, so nothing of Zeff's is copied here. It is in the routine and in the job on GitHub. Three of the eight are also run through the interface in both browsers, and the specification's sample script is shown refused as the command line refuses it.

**Result.** All eight identical; the three through the interface identical in what is printed and in what is said. With the example, the four short scripts and the figures, every output the prototype shows of the engine has been held to the released `zeff run` 0.7.0.

**The notes** are drafted in `docs/releases/0.1-notes.md`: what the prototype is, what it leaves out and why, the four things it does in a way of its own until the engine tells an interface more, the measures, the validation, the versions and nine known issues.

**What is not done.** Step 13 is left unticked: its "done when" is the owner's trial of the prototype and his "Release 0.1". Setting the version, the tag and the GitHub release belong to that word, and are not made before it.

**Reason.** The checklist's step 13; testing handbook, section 2.4.

## 15 November 2026: a run leaves the reader where they were (after the owner's trial of the prototype)

**What the owner found.** In Inline, each time a statement was written and the script run, the page went to its top.

**Why.** When a run starts, the results of the run before are taken away and the new ones arrive statement by statement. For a moment the script with its output is much shorter than it was, so the browser can no longer be as far down it as the reader was, and puts them at the top; when the new results arrive it leaves them there. The Output panel of Panes did the same.

**Choice.** The content is held at its height for the length of the run, and what stood at the top of the reader's view is noted: in Inline the line of the script, by its number; in the Output panel the block, by its line. When the run has ended the reader is brought back to that mark, over the few frames in which the new results reach their sizes (a figure's place is measured after it is drawn), and then the content is let take its own height again (`src/app/steady.ts`).

**Held by.** Two browser tests in each browser: in Inline, the reader scrolled down a long script with its output, the script run from the keyboard and then from the button, the same line at the top of the view after each; in Panes, the Output panel where it was after a run.

**The owner's second question, how a dataset is looked at.** The data and variables viewers belong to the 0.2 alpha (open decisions #75 and #146, item 8), and 0.1 has none. In 0.1 a frame is listed in the Objects tab of Panes with its rows and variables, and is looked at with Zeff: `wages.head(10)` prints its first rows and `wages.describe()` its variables, in the script or in the console line. Whether the viewer is brought forward is the owner's to say; it is put to him.

**Reason.** The owner's trial of 15 November 2026.

## 15 November 2026: the data viewer stays with the 0.2 alpha

**The owner's word.** "Keep it for 0.2", to the question whether the data and variables viewers should be brought forward into 0.1.

**Choice.** Release 0.1 has no data viewer. It is built at the 0.2 alpha, with Zeff 0.8.0, to the owner's mockup (open decisions #75 and #146, item 8), as section 15 of the Zemp Specification places it. In 0.1 a frame is listed in the Objects tab and looked at with `head` and `describe`.

**Reason.** The release plan, and the standing rule that work is not pulled forward from a later release.

## 15 November 2026: `zeff.toml` as the `zeff` command writes it

**The owner's question and word.** Since the engine's version in `zeff.toml` is not to be changed lightly, should the file say so in comments? Shown two wordings, he chose "Version A": the comments the `zeff` command already writes.

**Choice.** A project made in Zemp Lite now has the `zeff.toml` that `zeff new` of the same engine writes, to the character: each of its three settings set in 26 columns with its short comment ("the project's name"; "the engine this project runs on, exactly"; "\"2027\" from Zeff 1.0.0"). Until now Zemp Lite wrote the three settings bare, which was an oversight: a project should look the same whichever tool made it (Zemp Specification, section 2, "Same projects"). A name with a quote in it is written with its escapes, which the command, taking a folder's name, never meets.

**Not chosen.** A longer caveat of Zemp Lite's own at the top of the file: the two tools would differ again. If a stronger caveat is wanted, it belongs in `zeff new`, in the Zeff repository, and is then taken from there.

**Existing projects** keep the file they have; the change is for projects made from now on.

**Held by.** A unit test holding the file for `demo` to what the released command line of 0.7.0 writes for `zeff new demo`, and reading the name back from it, from a name too long for the 26 columns and from one with quotes; the released engine was run on a file with such a long name.

**Reason.** The owner's ruling of 15 November 2026.

## 16 November 2026: notebook features, sorted and passed to the register

**The owner's question and word.** He gave a list of 26 features of notebook applications (cells run one at a time, a kernel whose variables persist, output under each cell, rich output, a semicolon that hides output) and asked which Zemp Lite must, should or may adopt. Shown the answer in groups, he said: "Yes, record them."

**Choice.** Nothing is built or changed in this repository. The answer was: the statement is the cell, and the script stays one plain text file run from top to bottom. What the specification already promises (running the statement at the cursor, stale output, **Run to here**, the **Outputs** switch, folding) needs no new entry. Eight proposals go to the open-decisions register, each still the owner's to decide: that Zemp Lite is not a notebook, with the reasons for the features not adopted; sections in a script, from a comment written as a heading; the last run's output shown when a project is opened; **Run from a fresh session**; **Run from here**; copying a result and saving a figure from its place in the Inline layout; from an entry of the Objects panel to the line that made it; and a group of five small conveniences for after 1.0.

**Where they are.** The register is edited in the Zeff repository, never from here, so the eight entries were left, written in the register's form, as a note for a session opened there; this repository's copy of the register gains them when `docs/spec/` is next refreshed.

**Reason.** The specification freeze (open decision #40): a design question is recorded in the register with a deadline, never settled by building it. None of the eight belongs to release 0.1.

## 16 November 2026: the reader's place is asked of the editor, not of what is drawn

**What was found.** Two of the five runs on GitHub since the fix of 15 November failed in WebKit, the engine of Safari, on the test of that fix: after a run the page stood some 330 pixels from where the reader had been. On this computer the same test failed about one time in five when six were run at once.

**Why.** The reader's place was noted by a mark on the page, the line number at the top of their view. The editor draws only the lines and results near the window. When the top of the view was inside a block of results, there was no line number there to note, and the reader was put back against another mark; and where a result above the view had not been drawn again after the run, the page was a different length. Which of these happened depended on the order in which the browser did its work, hence a failure some of the time.

**Choice.** Four changes, in `src/app/steady.ts`, `src/editor/Editor.svelte` and `src/editor/inline.ts`.

1. The reader's place in Inline is asked of the editor, which knows where every statement and its output stand whether or not they are drawn: the statement that holds the top of the view, by its line, and how far its top is above it. After the run the reader is put back so that the same statement stands as far above the view as before. The Output panel of Panes, where every block is on the page, keeps its marks.
2. The page is held, and the place noted, the instant before a run takes anything off the page (the window tells the panes), no longer when the panes notice that a run has begun: by then the figures of the run before could already be gone, and the height held was too small.
3. Each block of results is reckoned, while it is not drawn, at the height a block of the same results was last seen at. A run that gives the same results therefore leaves the page exactly as long as it was, and nothing shifts when the reader scrolls back up, in a browser that does not steady a page by itself (Safari).
4. A reader who scrolls during a run, or in the moment its results settle, is left where they went. They are known by what they do (the wheel, a touch, a key, a press), never by the page having moved, since the editor moves its page too.

**Held by.** In each browser: the test of 15 November, now comparing every line of the script in the window and how far down it stands, before and after, to within 3 pixels, and the page's position to within 3 pixels (it allowed 30); a new test that a reader who scrolls as a run ends, or while it goes, is left where they went; the Output panel's test as before. The three were run thirty times each in each browser, six at a time, with no failure, where the old test failed one time in five.

**Also seen, once, and not explained.** In one run on GitHub, WebKit did not load the page at the start of one test within its thirty seconds. It was not seen again in several hundred runs on this computer. It is noted in the release notes and watched; no test was changed for it.

**Reason.** A fix the owner asked for has to hold in every browser the prototype is tested in, and a test that fails some of the time hides the next real failure.

## 16 November 2026: a script the check refuses leaves the last results on the page

**What the owner found.** "A single error in the scripts halts outputs of previous lines": with a misspelt function on one line, Run showed the error and nothing else.

**Why.** Zeff checks a whole script before it runs any of it (Language Reference, section 1, "Typing", and section 11, "Checking before running"), so that a mistake late in a long script stops the run at once. That is the engine's behaviour and is right. What was the interface's own doing: on every press of Run it cleared the page first, so the results of the run before were lost to a typing slip, although nothing had been run in their place.

**The owner's choice,** from three put to him: keep the last results (taken, as recommended); run the lines above the mistake, as R and Stata do (not taken: it departs from checking first, and would have needed an entry in the register); leave it as it was.

**How it is built.** The results on the page are left there until the first statement of the new run starts. If the check refuses the script, no statement starts: the results of the run before stay, with their figures and the Objects of that run, marked "edited · not run" as any results of an edited script are, and what the check found is shown as the engine writes it, under the line it names in Inline and at the head of the Output panel in Panes, with a sentence saying that the run did not start and which run the results are of. The status line reads "not run · 1 error found by the check". Editing the script again marks the finding too; the next run that starts replaces everything. In a project with no results yet, a refused script shows what it showed before. A script that stops at one of its statements is unchanged: the statements before it ran, and their results are shown.

**Held by.** Unit tests of what a refused script is; a browser test in each layout, in each browser: the example run, a mistaken line added, Run, and every result, both figures and the frames of the run before still there, the finding under its line and not faded, the status line; then, in Inline, a further edit, and the slip mended and run.

**Reason.** The owner's ruling of 16 November 2026.

## 16 November 2026: the key for one statement stays with the 0.2 alpha

**The owner's request.** Keys to run a line and to run the whole script.

**As it stands.** ⌘↵ and ⌘⇧↵ (Ctrl on Windows and Linux) both run the script in 0.1, from the editor or from anywhere in the window. The specification gives ⌘↵ to the statement at the cursor (Zemp Specification, section 5); that waits for Zeff 0.8.0, which tells the interface where each statement ends and keeps results between two runs, and is in the plan of the 0.2 alpha.

**The owner's choice,** from two put to him: wait for 0.2 (taken, as recommended); a provisional key in 0.1 that would run the lines above again each time and be rebuilt at 0.2 (not taken: work pulled forward and thrown away).

**Done in 0.1.** The Run button names its keys when the pointer rests on it, and carries them for a screen reader.

**Reason.** The owner's ruling of 16 November 2026, and the rule that no work is pulled forward from a later release.


## 17 November 2026: the margin editor, reviewed and passed to the register

**The owner's question and word.** He gave a plan of his own, "Zemp Lite: the Margin IDE" (a proposal of 17 November 2026, kept outside the repository), which would replace the Inline layout by a column of one-line notes beside the code, with six places, seven viewers and writing; and asked for its advantages and disadvantages against the present editor, a rating of both, a choice, the changes wanted, and a mockup. Given them, he said: "Yes, record it."

**The assessment, in brief.** The plan's central idea is right and worth taking: running never moves the code, every statement (a `let` too) has a result beside it, and what an edit puts out of date is marked in place. Taken whole, the plan loses what Inline gives (a full result readable where it is, in the engine's own print, several at once), cannot hold a printed regression table in its 424-pixel card, asks the engine for a headline for every function, multiplies the work before 1.0, and meets decisions already taken on the look (#146) and on reports (#73, #124, #141). Rated out of ten, as a judgement and not a measurement: the present editor 6.5, the plan as written 6, the plan revised 8.5.

**What is proposed.** One editor: a note beside every statement, the full result opened under its statement when the reader asks, a switch **Notes · As written · All open** in place of two layouts, three places (Script, Data, Plots), no lens, shelf or thread rail, the look of the design guide, and keys a browser allows. It is one proposal for the open-decisions register, with three options (this, the plan as written, the Inline layout as planned), what it asks of the engine, where the plan meets earlier decisions, and five statistical cautions on the plan's viewers.

**Where it is.** The register is edited in the Zeff repository, never from here, so the entry was left, in the register's form, as a note for a session opened there, beside the note of 16 November. The mockup is `~/dev/handbook/zemp-lite-margin-editor/zemp-lite-margin-editor-mockup.html`, outside the repository as the other mockups are.

**Not done, on purpose.** Nothing of it is built, and the specification is unchanged: it is a question for the plan of the 0.2 alpha, and release 0.1 is the Inline prototype as it stands.

**Reason.** A change of layout is the owner's to decide and belongs in the register with a deadline, not in the code of a release that is waiting to be closed.

## 18 November 2026: the owner's four rulings on the proposed margin editor

**What he saw.** The mockup of the proposed editor, in its quieter look.

**His rulings.** (1) The strip of rows shown when an output is unfolded ("18,412 rows in dataset(wages), −2,841 where …") is not wanted. (2) A script opens whole, with no output unfolded. (3) The controls *Notes · As written · All open* are replaced by *Notes · Fold all · Unfold all*. (4) The notes pane is to be narrower and to say less: no distribution, no R² and the like; dimensions and type are right.

**How they were taken.** An unfolded output holds what the engine said and printed for its statement and nothing the interface adds; the rows stay in the Models place. Every output is folded when a project is first opened. **Notes** shows or hides the margin; **Fold all** and **Unfold all** act on every output. The margin is 300 pixels, from 500, and a note holds a name, a type and dimensions, with a warning's code. Two readings were taken and are put to him: "Notes" as showing or hiding the margin, and "the left pane (note)" as the notes margin, which stands at the right of the code. He confirmed both the same day ("Yes, both"): **Notes** shows or hides the notes column, and the column stays at the right of the code.

**Where.** Both looks of the mockup, their screenshots, version 0.3 of `zemp_lite_margin_editor_specification.md` (Appendix D; 0.2 kept beside it) and the review page, all in `~/dev/handbook/zemp-lite-margin-editor/`. The note for the register carries them.

**What they make simpler.** The engine need not write a one-line headline for every function, and no term has to head a fit: a result's type and dimensions are enough, and it has them.

**Still open.** Whether the margin editor replaces the Inline layout at all. These are rulings on a proposal, and nothing in this repository's code or specification was changed.

**Reason.** The owner's rulings of 18 November 2026.

## 18 November 2026: the quiet look adopted for the proposed editor; variables shown and hidden in Data; a list of plots in Plots

**The owner's rulings.** "Adopt the quiet look for the margin editor. Add hide/show capabilities of frames variables in data page. Plot page should contain something like list of plots at the left pane which can be hide."

**How they were taken.** The quiet look is the look of the proposed margin editor (decision R11 of its document). The mockup is now drawn in it alone, as `zemp-lite-margin-editor-mockup.html`; the earlier look is kept unchanged as `zemp-lite-margin-editor-mockup-earlier-look.html`, and the screenshots of each are in `screenshots/` and `screenshots-earlier-look/`. In Data, each variable of a frame has a box in the left pane that shows it in the grid or hides it, with Show all, Hide all and a field to find a variable; a column's header and the inspector can hide it too; hiding is view state, kept for each frame, and a hidden variable stays in every result and export. In Plots, the plots of the run are listed at the left with a small picture, a name, a line and a kind, the console line's plots apart as not in the script; choosing one shows it alone with what the engine drew. In both places the list folds away with "‹ Hide". One reading was taken: "frames variables" as the variables of a frame; the Data list can also be hidden in case the list of frames was meant.

**Checked.** In the test browser: a variable hidden and shown by its box, by the keyboard (the focus staying on the box), from its header and with Show all and Hide all; hiding kept apart for each frame; both lists hidden and brought back; no page wider than its window. Every pair of a text colour and its ground in the quiet look reaches 4.5 to 1 in both themes; the one pair that did not (the operator colour on an edited line, 4.40) was mended by giving edited lines the design guide's lighter tint (now 4.64).

**Where.** `~/dev/handbook/zemp-lite-margin-editor/`: the mockup, 27 screenshots, version 0.4 of `zemp_lite_margin_editor_specification.md` (sections 8.2, 10 and 14; Appendix D; 0.3 kept beside it) and the review page. The note for the register carries them.

**Still open.** Whether the margin editor replaces the Inline layout (R1). If it does, the design guide's section 9 on Zemp Lite is brought into line with the quiet look, by the owner's word since the guide is his. Nothing in this repository's code or specification was changed.

**Reason.** The owner's rulings of 18 November 2026.

## 18 November 2026: five refinements of Zeff's diagram plan, passed to the register

**The owner's question and word.** What plan would be best for Zeff for SEM path diagrams, causal diagrams and flowcharts. He was told the plan he decided on 11 November is the right one (#121, with #118, #119 and #122, from his proposal `docs/proposals/zeff_diagrams.md` in the Zeff repository): one deterministic layout engine of Zeff's own for causal graphs (`g.plot()`, 0.10.0), the script's pipeline (`zeff graph`, 1.1), flowcharts and sample flows (`diagram { }`, `sample_flow`, 1.2) and SEM path diagrams (`m.plot()`, `fit.path_plot()`, 1.12), with positions in the script for export. Five refinements were suggested; he said: "Yes, write them up."

**The five.** (A) The layout engine built in stages, each with the release that first needs it: layered layout and curved edges at 0.10.0, cycles, orthogonal routing and groups at 1.2, the SEM templates at 1.12. (B) One graph form (nodes, edges, groups, ports, with stable names) under every diagram, kept in the plot's scene, so the viewer, the table view, the text forms and the Mermaid and DOT exports are written once. (C) Layouts tested against known figures (dagitty's examples, the Holzinger–Swineford CFA, Bollen's Political Democracy model, a CONSORT trial, a sample flow of `wages`) for crossings, overlaps and the smallest text, with Graphviz run in the tests only as a yardstick, or fixed targets if the owner wants nothing EPL even in tooling. (D) Zemp Lite's Copy as Zeff (#114) extended to dragged positions, as a `layout:` grid on the clipboard, since Lite has no Add to script. (E) Statistical guard rails written into the diagram rules: no edge ever drawn because the data suggest it; stars only beside an estimate in `path_plot`; with #158, `mi:` off by default and non-significant paths shown kept where they are.

**Where.** The register is edited in the Zeff repository, never from here, so the five were left, in the register's form, as `zeff-diagrams-refinements-for-the-register.md` in the shared notes folder, for a session opened there.

**Reason.** The owner's word of 18 November 2026. None changes a decision taken; each is his to decide when it stands in the register.

## 18 November 2026: the diagrams shown in a mockup

**The owner's request.** "How can we visualise them in Zeff? Show in mockup", of the causal graphs, SEM path diagrams and flowcharts of Zeff's diagram plan.

**What was made.** A mockup in the quiet look, `zemp-lite-diagrams-mockup.html` in `~/dev/handbook/zemp-lite-margin-editor/`, with 15 screenshots and its sources. A script makes a sample flow (`m.sample_flow()`), a causal graph (`dag { }`, its adjustment sets, its implied independencies tested on the 2019 rows, the check of a fit against it, `g.plot()`), a research model (`diagram { }` with a moderation arrow onto an arrow) and Bollen's Political Democracy SEM (`model { }`, `m.plot()`, `fit.path_plot()`). Each diagram unfolds under its statement; in Plots each has its own panel: the paths between exposure and outcome traced one at a time, the identification in a sentence, the tests with their intervals, the warnings W0510 and W0511 as the Language Reference words them; for the SEM, standardised and raw estimates, the indirect effect traced and decomposed, R², and the fit.

**What is real, and what is not.** The sample flow's counts are the released engine's; the tests were computed with R on the shipped data; the SEM is lavaan 0.6.21's fit, the reference Zeff's `sem` is held to. Every diagram is drawn by the mockup in the layout decision #121 plans, since the engine draws none before 0.10.0 (causal graphs), 1.2 (flowcharts) and 1.12 (SEM); each note in the script carries its release.

**Two findings,** passed with the mockup to the note for the register: the graph is contradicted by two tests on `wages`, and the mockup draws no arrow for it; and three implications cannot be tested on `wages`, since `exper` is `max(0, age − educ − 6)` in every row, which #158's print should say rather than print a number.

**Reason.** The owner's request of 18 November 2026. Nothing in this repository's code or specification was changed.

## 18 November 2026: the diagrams joined into the margin editor mockup

**The owner's request.** "Add the diagrams to the margin editor mockup."

**How.** The project in the mockup now has two scripts: `main.zeff`, as before, and `diagrams.zeff`, the script of the diagrams mockup (a sample flow, a causal graph, a research model, an SEM). The script's name in the top bar is a menu of the project's scripts, and the mockup's strip has a switch for them. Each diagram unfolds under its statement like any output, and Plots lists the plots of both scripts, each under its script's name, with each diagram opening its own panel: paths traced, tests, the check, the effect decomposition, the view-state switches and the edge list. The numbers stay real: the engine's counts, R's tests, lavaan's SEM. A second script was chosen over adding the diagrams to `main.zeff` because the check of a fit against the graph needs a fit whose terms are all in the graph, and the fits of `main.zeff` hold `exper2`, which a causal graph does not name.

**Where.** `~/dev/handbook/zemp-lite-margin-editor/`: the mockup and its 37 screenshots, version 0.5 of the document (section 10.1 and Appendix B; 0.4 kept beside it) and the review page. The diagrams mockup on its own is kept.

**Reason.** The owner's request of 18 November 2026. Nothing in this repository's code or specification was changed.

## 18 November 2026: Paper, the place for writing, in the proposed editor

**The owner's question and word.** How a Typst editor and live viewer could be added, named "Paper". He was reminded of his ruling of 13 November (decision #141: papers are written in Markdown, `.zmd`, with Typst underneath for the PDF) and offered two readings: (A) Paper edits `.zmd` by default and also opens and edits `.typ` files (templates, raw Typst blocks, or a paper written in Typst by hand), the page always set by Typst; (B) Typst as the writing format, which would reverse #141. He chose: "Yes, as recommended", option A, and that Paper be added to the mockup.

**What Paper is, as proposed.** A fifth place in the top bar (Script · Data · Models · Plots · Paper): an outline and the paper's files at the left, which can be hidden; the source in the middle; the page at the right, as Typst sets it, redrawn as it is typed; clicking the page finds the source, and the cursor's place is lit on the page; checks as you type (a name not in the run, a citation not in the `.bib`, a broken cross-reference, a stale value, a number typed by hand that matches a result). Numbers come from the engine's chunks and their cache, never from Paper. Lite has all of it; Studio adds the Document settings dialog of #124.

**When.** The live preview of `.typ` files once the Typst library passes the measurement of Zeff 0.8.0, step 21b (licences, identical PDF bytes, size against the browser bundle's limit); the `.zmd` paper with its chunks after 1.0, as #141 places it.

**Reason.** The owner's ruling of 18 November 2026. Nothing in this repository's code or specification was changed.

## 18 November 2026: Models withdrawn from the proposed editor

**The owner's question and word.** Whether the proposed margin editor needs its Models place (decision R5 of the proposal, which had recommended keeping it in two steps). He was advised to drop it: it repeats what `report()` already prints, unfolded in the script and in a paper's Table 1; what a viewer shows never reaches an export; it needed engine work for one screen; and it invites causal readings of coefficients that change across columns. He answered: "Yes, as recommended".

**What follows, as proposed.** The places are Script, Data, Plots and Paper. What Models offered goes where it reaches the script, the exports and the paper: fits side by side stay with `report([...])`; whether columns can be compared (a different outcome, estimator or sample) becomes a note printed by `report()` itself, in its table's footer; one coefficient across fits on one scale becomes a coefficient plot of several fits, `coef_plot([m1, m2, m3])`, beside the existing `fit.coef_plot()`; the rows from the data to the estimation sample stay with `fit.sample_flow()` (#121, at 1.2). The two new pieces are written up as proposals for a Zeff session to enter in the register, each the owner's to decide, with 0.10.0 recommended, the release at which #141 moves `report()` into `publish`.

**Reason.** The owner's ruling of 18 November 2026. Nothing in this repository's code or specification was changed.

## 18 November 2026: the margin editor adopted as the editor of Zemp Lite, from the 0.2 alpha

**The owner's question and word.** Whether the margin editor could be built before release 0.1 is closed. He was advised not: 0.1 is built and frozen, waiting only on his trial; the editor is not yet in the specification, which is frozen (#40), and no work is pulled forward into a release whose row does not hold it; and its first step rests on what Zeff 0.8.0 brings (the statement ranges, built there at step 8b; each result's type and dimensions; the run record). He was offered instead to adopt it now as the editor of the 0.2 alpha, and answered: "Yes, adopt it". This settles R1 of the proposal, option (a).

**What it means.** The margin editor of `~/dev/handbook/zemp-lite-margin-editor/zemp_lite_margin_editor_specification.md` (version 0.8) is the design of Zemp Lite's editor, in place of the Inline layout of the Zemp Specification, section 5. Its steps 1 and 2 (section 22 of the document: the margin, notes of type and dimensions, outputs unfolded under their statements, Notes · Fold all · Unfold all, a refused script, the run record, the list of what the run said, Plots with its list; then ⌘↵ and Run to here) are the editor of the 0.2 alpha, on Zeff 0.8.0. Every later piece comes at the release it rests on, as the register places it: nothing is pulled forward, and release 0.1 is closed as it stands. The decisions the document leaves open (R2, R4, R8, R9, R10, R12, R13) stay open, and the engine items it asks of the Zeff side (section 12) stay proposals until that side agrees them.

**How it becomes normative.** A session in the Zeff repository enters the ruling in the register (`docs/spec/zeff_open_decisions.md`) as decided, from the note left for it; the Zemp Specification's sections 2, 5, 7, 8 and 15 are amended when the 0.2 alpha is planned, each change logged in `docs/spec_changes.md` then; and `docs/spec/` here is refreshed from the Zeff repository at the start of the 0.2 alpha, as step 1 of a release does.

**Reason.** The owner's ruling of 18 November 2026. Nothing in this repository's code or specification was changed.

## 18 November 2026: closing release 0.1

**The test of a plot in a narrowed pane waits for the last redraw.** Twice on GitHub, in WebKit, on 17 November and with no change to the code between, `tests/browser/figure.spec.ts` ("when its pane is made narrower a plot is laid out afresh…") found the figure shown at a size other than its place's. The test narrows the pane by twelve key presses, each of which asks for a figure, and it measured as soon as the figure was narrower by 100 pixels, which an earlier figure can be for a moment before the last one arrives. **Choice:** it now waits until the figure is both narrower and at the size of its place, then makes the same checks as before. Nothing is weakened: the checks are unchanged, and a figure that never reached its place would still fail. Run five times over in both browsers here (60 of 60), then in the whole routine.

**The version and the tag.** The version is 0.1.0 in `package.json`, `package-lock.json`, `worker/Cargo.toml` and `worker/Cargo.lock`, and the tag is `v0.1.0`, in the form of Zeff's tags (`v0.7.0`), since npm and cargo both need three numbers; the release is named "Zemp Lite 0.1 — The prototype", as the Zemp Specification's row names it. **The GitHub release is marked a pre-release:** the prototype is not meant for others, as its notes say, and the alpha is the first release that is.

**The reviews of the release.** No open decision was due at Zemp 0.1. Of the risk register, R4 (the limits of the browser build) was measured: 2,549.7 kB compressed of 5 MB, a cold start of 54.4 ms of 1,000 ms; its early warning was not seen. The intermittent page loads of WebKit on GitHub's machines are noted for the Zeff sessions, who keep the register, in the shared notes folder.

**Reason.** The testing handbook, section 2.4, and the closing of a release in the standing instructions.

## 18 November 2026: finding a fault, compared and written up for the register

**The owner's question and word.** How Zemp Lite's debugger compares with RStudio, Jupyter and VS Code, and what the margin editor should add. Given the comparison and six proposals, he said: "Yes, write them up."

**The comparison, in brief.** Zemp Lite 0.1 has no debugger. #76 (decided 6 November 2026) gives the traceback through functions (in Zeff 0.7.0), and Run to here and the loop inspector (at the 0.2 alpha); it rejects breakpoints and stepping. Because a binding never changes and every result is kept, the margin editor shows after a run what a debugger shows by stopping at a line, for every line at once. It is ahead of the three on staleness, on the rows lost at each step, on comparison with an earlier run and on determinism. It is behind on looking inside a function call, stopping a loop at the pass that goes wrong, and evaluating an expression where a failure happened. Rated out of ten, as a judgement and not a measurement: RStudio 7, VS Code 7.5 (for Python; less for R), Jupyter 5, Zemp Lite 0.1 3, as planned 7.5, with the proposals 9.

**The six proposals.** (A) The error's trail, shown in the margin of every file it passes through. (B) Run to here in the gutter as well as in ⌘K, as #76 decided. (C) The passes of a block searched (the first pass that failed, warned or kept no rows), and a field of `iterate`'s state drawn across them. (D) A pass or a call opened by replay, with a note on every line: possible because a Zeff function is pure, does not recurse and draws random numbers by its place. (E) The console line inside an opened pass or call. (F) Where the time and memory went, in the run record. Not taken: breakpoints, stepping, changing a value while stopped, and watch expressions.

**Where they are.** Section 7.16 of the margin editor document, now version 0.9, with the engine items C22 to C27 and the decisions R14 to R19, in `~/dev/handbook/zemp-lite-margin-editor/`. The mockup has a third script, `by_year.zeff` with two functions, shown on the released engine's output in screens 48 to 57; nine of them are on the review page. The register is edited in the Zeff repository, never from here, so the six entries were left, in the register's form, as `zemp-lite-finding-faults-for-the-register.md` in the shared notes folder.

**A correction found on the way.** Section 22 of the document, version 0.8, had left the loop inspector out of the 0.2 alpha's step 2, although #76 places it at the 0.2 alpha; version 0.9 puts it back.

**Reason.** The owner's word of 18 November 2026. Nothing in this repository's code or specification was changed; none of the six belongs to release 0.1, and each is the owner's to decide when it stands in the register.

## 20 November 2026: polynomial terms, an addendum to open decision #164 written for the register

**The owner's question and word.** Whether Zeff has R's `I(x^2)`, `poly(x, 2)` and orthogonal polynomials, and how it fits a polynomial regression; then: "Write up poly(x, k) for the register."

**What was found.** The register already holds the entry, #164 (17 November 2026): `poly(x, degree:, raw:)` in `regress` at 1.2, recommended, deadline 1.1. So it was not proposed again; the note `zeff-poly-addendum-to-164-for-the-register.md` in the shared notes folder adds what #164 leaves open: (1) the names of a `poly` term's columns, which #164 gives as R's although the owner's ruling of 23 October 2026 names the `poly` contrast's columns `var=linear`, `var=quadratic` (recommended `poly(exper)=quadratic`, the degree left out so that fits of different degrees line up in `report`); (2) the rows and weights the basis is orthogonal on (the estimation rows, unweighted; R differs when rows are dropped); (3) for `margins` at 0.9.0, the slope taken through `exper` and `exper^2` together, as Stata's `margins` and R's `marginaleffects` do; (4) two messages an R user meets today, `I(exper^2)` answered "did you mean `PI`?" and `poly(exper, 2)` given no route, with Z0103's help to show the Zeff form at 0.9.0.

**Reason.** The owner's word of 20 November 2026. The register is edited in the Zeff repository, never from here; nothing in this repository's code or specification was changed.

## 21 November 2026: release 0.2 opened, and the owner's answers (release 0.2, step 1)

**The owner's word.** "Go, as recommended", to the checklist of `docs/releases/0.2.md` (19 steps) and its seventeen questions. So, each as recommended there:

1. **#27, a Zemp server.** None before 1.0. The alpha sends nothing to any server but the host's cookie-free count of visits (#116); section 13 of the Zemp Specification stands as written; the question returns with the paid tiers (#35, #36).
2. **#37, the trademarks.** The alpha is built and hosted now; its address is announced (the website, colleagues, the article) only once the applications for "Zeff" and "Zemp" are filed in the owner's home jurisdiction, which is his to do.
3. **The reader test.** One test serves Zemp 0.2 and Zeff 0.9.0: five to eight readers the owner chooses, about ten short scripts each in the hosted alpha, asked what each model does; the scripts and the form are prepared at step 19, the owner runs it, and what is misread is fixed or recorded before "Release 0.2".
4. **#74, the Help pane.** Yes: a Help panel at the side of the Script place, hidden until asked for (F1, ⌘K, **Explain**), following the function under the cursor unless switched off, showing a code's explained page; the engine's pages, shipped with it (step 11).
5. **#75, the data viewer.** Option A in the Data place: a grid drawn as scrolled, the first column frozen, a statistics header per column asked of the engine, search with matches marked, a live row count under a filter, copying a range, variables shown and hidden; read-only, with **Copy as Zeff** (#114). Option A's Objects tree is replaced by Data's list of frames, each by its statement (steps 13 and 14).
6. **#177.** Zemp Lite is not a notebook: no cells; the statement is what is run, shown, folded and marked stale.
7. **The example.** The Scratch project holds the margin editor's script on `wages` (Appendix A of its document) and a second script, `instruments.zeff`, from Zeff 0.8.0's sample `instruments` on `staff` (step 18).
8. **R2.** Panes is kept for this release beside the margin editor, as 0.1 built it, and reviewed at 0.3.
9. **R8.** The keys of the editor's document, section 15: ⌘↵ the statement, ⌘⇧↵ the script, ⌘K everything, ⌥↵ open or fold a result, F1 help, ⌃` the console; every action also in ⌘K.
10. **R9.** ⌘↵ runs the statement with every statement it reads; at 0.8.0 those run again from the top, since a browser keeps nothing between runs. The Engine Specification's paragraph "Running code interactively" (section 12) is to be amended to match (below).
11. **R4 (#178).** A section begins with a comment written `// # Title`, `// ## Title` a level below. Only the form is decided here; the outline comes with #178.
12. **R14 (#183).** The error's trail at this alpha (step 8).
13. **R15 (#76).** *Run to here* shown on resting over a statement's line number, beside the command in ⌘K (step 7).
14. **#181.** **Run from here**, in ⌘K, at this alpha (step 7).
15. **R19 (#187).** Each statement's time and each frame's memory in the run's facts at this alpha (step 8); the times measured by the interface between the engine's messages until the engine reports them.
16. **R16 to R18 (#184 to #186).** Yes to each, before 1.0, at the Zeff release that gives the engine pieces; not built here.
17. **The `poly` addendum (#164, #195, #196).** The columns named `poly(exper)=quadratic`; the basis orthogonal on the fit's rows, unweighted; `margins` taking the slope through `exper^2`; Z0103 showing the Zeff form for `I(...)` and `poly(...)`. Zeff's to build, at 0.9.0 and 1.1.

**Where the answers go.** The register is edited in the Zeff repository only. Answers 1, 2, 4 to 6 and 8 to 17 settle entries of it (#27, #37, #74, #75, #164, #176 to #178, #181, #183 to #187, #195, #196), and answer 10 asks for an amendment of the Engine Specification; all are passed, with the amendments of the Zemp Specification, in the note `zemp-lite-0.2-amendments-and-answers-for-zeff.md` in the shared notes folder, for a Zeff session to enter and log in `docs/spec_changes.md`. This copy is refreshed again when they stand there. The build follows the answers meanwhile, as 0.1 followed #146 before section 5 carried it.

**The specification.** `docs/spec/` is brought to the Zeff repository's commit 08a18a4 (20 November 2026): the release 0.8.0 (the tag `v0.8.0`, commit 6bfa6c5), the closing of #18 and the moving of #151 and #31 to 0.11.0 (1614f7c), and the notes of Zemp Lite entered as #174 to #197 (08a18a4). Each file was taken from the commit, not from the working folder, and compared with it byte for byte. Of the Zemp Specification only the counts of section 11 and the 1.1 row of section 15 changed; the 0.2 row and sections 5, 7, 8 and 10 are as the checklist read them, so no step moves.

**The two tags** keep the meaning of 0.1 (15 November 2026): **[engine]** a hard or foundational piece, **[function]** interface work on machinery that exists.

**The version** is `0.2.0-dev` in `package.json`, `package-lock.json`, `worker/Cargo.toml` and `worker/Cargo.lock` until the release sets `0.2.0`; the welcome screen says "Zemp Lite 0.2-dev", and its browser test now looks for "Zemp Lite 0.2". The engine stays 0.7.0 until step 2 moves the worker.

**Reason.** The standing instructions for starting a release; the owner's "go" of 21 November 2026.

## 21 November 2026: what Zeff 0.8.0 gives Zemp's worker (release 0.2, step 1)

**How it was read.** At the tag `v0.8.0` (6bfa6c5) of the Zeff repository, through Git alone (`git show`, `git grep`), so that nothing in `~/dev/zeff`, where another session works, was touched.

**The same as at 0.7.0.** The events of a run (`zeff_engine::control::Event`: a statement started with its first line and its number of *n*; finished, or failed; a pass of a loop by its number, about a hundred passes reported for a long loop, the first and last among them; printed text). The compiler (1.99.1), `wasm-bindgen` (0.2.129) and the release profile. `zeff-web` gains only `explain`, `explained_codes`, `report_bug` and `Host::holds`; it still keeps its project to itself, so Zemp keeps its own host in its worker.

**What the worker will take from `zeff-engine`, by step.**

| Need | At 0.8.0 | Step |
| --- | --- | --- |
| Where each statement begins and ends (C1) | `language::outline::statement_at`, `statements_in` (`StatementRange`, a chain one statement); `folding_ranges` for blocks. Not in the run's events, which give the first line: the worker matches the two | 3 |
| Each statement's print at a width (C6) | `Outcome.output.statements` (line, printed text, what it said) at `RunOptions.width` for the whole run; another width is another run | 3 |
| What a statement made (C5) | The name and type of each binding from the checked program; a frame's rows, variables and memory (`output.frames`, `output.memory`). No size for a value that is not a frame: the note gives the type and the first line the engine printed | 3 |
| The check (the **Check** button) | `run::check_in_project`, findings as records with `Diagnostic::to_json` | 4 |
| What a statement reads and makes (C4) | `dependencies::graph`, `needed_by`; no dependency through a file | 4 |
| Results kept between runs (C14), identity and reuse (C2, C3), run records (C12) | Absent until 0.11.0. A run of one statement runs what it needs from the top; staleness follows the graph, a statement that reads a file or draws random numbers counted stale whenever anything above it is edited | 7 |
| The chain of an error inside a function (C22) | In the printed text only (`= in: …, called at …`), which the trail reads | 8 |
| Each pass of a loop (C23) | Its number and line only | 9 |
| Language services | `zeff_engine::language`: completion, signature help, hover, diagnostics, formatting, folding, snippets; the protocol server `zeff-lsp` (`Server::handle`), not yet built for WebAssembly in Zeff's jobs. No semantic tokens before 1.1 | 10 |
| Help pages and explained codes | `help::help_text`; `zeff_web::explain`, `explained_codes` | 6, 11 |
| A frame's rows in pages, and its variables' metadata | `Column::slice` or `Table::take_rows` and `write_ipc`; labels, value labels, missing codes, measure, unit, question, source, contrast in the Arrow's field metadata | 13 |
| Report a problem | `bug_report::build`, as `zeff-web`'s `report_bug` calls it | 16 |
| A plot handed over (C16, #197) | Absent: the `export` route of 0.1 stays, and no dark theme for a plot on screen | — |

**Also found.** Zeff 0.8.0's own worker is 2,782 kB compressed with a cold start of 143 ms (R4). `wage2` is not shipped; the shipped datasets are `wages`, `firms`, `sleep` and `staff`, with nine sample projects. Six functions are renamed at 0.8.0 (`days_between` and `months_between` to `time_between`, `add_days` and `add_months` to `add_time`, `quantile_group` to `bin`, `fill_forward` to `fill_missing`, `running_sum` to `running`, `row_mean` to `row`), and `x == NA` is refused; step 2 holds the examples to them.

**Passed on.** A note for the Zeff 0.9.0 session, which places the items of #175 and #197: `zemp-lite-0.2-what-zeff-0.8.0-gives-an-interface.md` in the shared notes folder.

**Reason.** The checklist's step 1 records the crates, functions and messages each later step rests on, so that no step is planned on an engine feature that is not there.

## 21 November 2026: the browser tests serve the build on a port of their own (release 0.2, step 1)

**What was found.** The routine of step 1 could not start its browser tests: Vite's usual preview port, 4173, was held by the preview of Zemp Lite 0.1 started on 19 November for the owner's own trial, and the tests' server refuses a port in use.

**Choice.** The tests serve the build on 4174 (`playwright.config.ts`); `npm run preview` keeps 4173 for the owner. The owner's preview was left running. Nothing else of the tests changed, and GitHub's runs are unaffected.

**Reason.** A window the owner keeps open must never stop the routine, nor be closed by it.

## 21 November 2026: the worker on Zeff 0.8.0 (release 0.2, step 2)

**Choice.** `worker/Cargo.toml` depends on the same four crates at the commit of the tag `v0.8.0` (6bfa6c55a5584e4e038fc828fef900a30f0856c3). `worker/Cargo.lock` was begun afresh from the lock file of `v0.8.0`, so that every crate the engine links is at the version it was released with: cargo kept all of them and changed only the Zeff crates' source and version. The compiler (1.99.1), the profile, the flags and `wasm-bindgen` 0.2.129 are those 0.8.0 pins, unchanged from 0.7.0. The interface, the worker's tests and the browser tests name the engine 0.8.0, and a new project is pinned to it.

**The released command line,** built from the same commit into `worker/target/zeff-0.8.0/` (not committed), made every expected output of this repository again: the example, the four short scripts, the specification's sample, and the five figure files. All were byte for byte those of 0.7.0, so no kept file changed; `tests/scripts/README.md` says so. `zeff new` of 0.8.0 writes the same `zeff.toml` as Zemp Lite's, to the character.

**Measured.** The worker is 2,785.2 kB compressed with Brotli (2,552.1 kB on 0.7.0; Zeff 0.8.0's own worker 2,782 kB) and its cold start 55.1 ms under Node, against the 5 MB and the second of risk R4. `check:samples` now runs the nine sample projects of 0.8.0, `instruments` among them, all identical.

**A project pinned to 0.7.0.** The engine of 0.8.0 refuses to run it, with its own message (Z0710, "this project needs Zeff 0.7.0, but this is Zeff 0.8.0", advising to change the pin in `zeff.toml`); the interface shows it as the engine words it and rewrites nothing, since moving a project to another engine is "Update engine" (Zemp Specification, section 9.1), which is not in this release. Only the projects of the owner's own trial of 0.1, in the browser on this computer, are pinned to 0.7.0; the hosted alpha starts with none. A known issue of the notes.

**Reason.** The checklist's step 2; the standing rule that Zemp uses the engine through its released versions.

## 21 November 2026: what a run tells the interface (release 0.2, step 3)

**Choice.** The worker passes on what Zeff 0.8.0 knows of each statement, in the engine's own words, through two additions to its messages (`worker/js/host.mjs`):

- **The statements of a text** (`statements`, and as the first event of every run, `ranges`): each statement's first and last line and its kind (`statement`, `function`, `use`), from the engine's outline (`language::outline::statements_in`). A chain written over several lines is one statement. It needs no project and runs nothing.
- **Each statement of a run**, in the outcome (`done.statements`): its range; the name a `let` binds and the type the engine names for what the statement makes (`Frame`, `RegFit`, `Plot`, `Table`, `Nothing`), read from the engine's check of the same text (`run::check_in_project`, the checked program's bindings and expressions); whether it ran; what it printed and said (`Outcome.output.statements`); for a frame bound by `let`, its rows and variables (the kept frames, matched to the `let`s in the order they were bound) and the bytes the engine counts for it (`MemoryNote::Bound`).
- **A run at a width** (`run`'s `width`, characters; 0 for the engine's 118), as `zeff run --width` prints.

**The interface** keeps the ranges in the run as they arrive (`Run.ranges`), from the outcome where none were told, and a result stands under the last line the engine gives its statement (`src/output/place.ts`). The interface's own reading of where a statement ends, by blank lines, comments and the shape of brackets (0.1, 15 November 2026, step 9), is retired with its tests, as the checklist says. A finding of the check on a line no statement holds stands on that line.

**Dependencies.** `zeff-ir`, a crate of the released engine, at the same commit as the other four, for the checked program's types; and, for the native tests alone, `serde_json` at `=1.0.154` (MIT or Apache-2.0), the version Zeff 0.8.0's language server pins, with `itoa` held to 1.0.18 as in Zeff's lock file. Neither adds to what the engine links beyond `zeff-ir`, which it already linked: the worker is 2,789.3 kB compressed (2,785.2 kB at step 2), the 4 kB being the new code, and its cold start 59.5 ms.

**Not chosen.** Asking the interface to fetch the ranges before each run, as a second message: the worker tells them as the run's first event, so no caller can forget them. Matching a frame to its statement by the hash of the statement's text (`Output.frames`): the hash is the engine's internal one, which no public function computes.

**Held by.** Five native tests (the statements of a text, a chain and a function among them; each statement of the example with its name, type, frame and memory, and what each printed put together equal to `zeff run`'s; the example at widths 40 and 80 equal to `zeff run --width`; a failed run and a refused script, with the statements not reached listed as not run). Three message tests (a run's first event and its outcome's statements; the width; the statements of a text without a project). The released command line's output of the example at widths 40 and 80 is kept in `tests/scripts/widths/`. Unit tests of placing by the engine's ranges, of the engine module's width and `statements`, and of the plots of a run.

**Reason.** The checklist's step 3; finding 3 of `docs/releases/0.2.md`; the margin editor's principle that every character is the engine's (P4, P10).

## 21 November 2026: Check, what a statement needs, and a run of chosen statements (release 0.2, step 4)

**Check.** The worker checks a text as `zeff check` does (`run::check_in_project` on the project as the engine holds it) and answers with all the command says, to the byte (held to `tests/scripts/check/`, written by the released 0.8.0 command line), that text in its two parts (what it found; its last line), each finding as the engine's JSON record, and the statements of the text. The project is brought in step with the browser's files first, since the check reads the variables of the data files. In the window, **Check** (top bar and ⌘K) runs nothing: what it finds stands under the lines it names, as a refused run's findings do (16 November 2026), with the results on the page kept; the line above them says "The check of 9:42 found 1 error; nothing was run."; and the status line gives the engine's last line ("checked scripts/main.zeff: no problems") while the script is as it was checked. Where nothing is on the page yet, an error it finds is shown as a refused run is. Warnings and notes of the check alone are not shown under lines: a run shows them, with what the engine said at run time.

**What a statement needs.** The engine's dependency graph (`zeff_engine::dependencies`, built for its bug reports at 0.8.0, step 20a), for each top-level statement: the name it makes, the lines of the statements it reads from, whether it sets the seed, and the lines of everything it needs, itself included (`needed_by`): what it reads, theirs in turn, and every earlier statement that sets the seed. Tested on shadowing (a statement reads the `let` above it), on a seed, and on a chain over several lines. The graph does not see one statement depending on another through a file; step 7 counts such statements on the safe side.

**A run of chosen statements.** A run may name the lines of the statements to run (`only`). The worker blanks every other statement's characters, line breaks kept, so that every line and column of what runs is where it was and the engine's messages name the script's own lines; functions, `use`s and comments stay. Each statement that runs prints and says exactly what it does in the whole run (tested on the example).

**Not chosen.** Writing a text of the chosen statements alone: the engine would then name the wrong lines. Rendering the check in the interface from the engine's JSON records: the records are kept for later screens, and the text shown is the engine's.

**Reason.** The checklist's step 4; Zemp Specification, section 5 ("**Check** and **Run**"); the margin editor's rule that the interface keeps no dependency rule of its own (section 7.9).

## 21 November 2026: the margin (release 0.2, step 5a)

**Split.** Step 5 of the checklist was split, as too large for one session: 5a, the margin and its notes, what the window shows of the results and its view state, which every later screen stands on (`[engine]`); 5b, the quiet look, the top bar, the results bar and the one-line foot (`[function]`).

**Choice.** The margin editor (#174) replaces the Inline layout. The pane (`src/app/MarginPane.svelte`) is the editor of 0.1's Inline, which already drew each result under its statement, with three things added:

- **Notes** (`src/margin/notes.ts`, drawn by `src/editor/margin.ts`): one on the first row of each statement, in a column of 300 pixels at the right of the code, a widget of the editor and never text of the script. A note's words are the engine's: the name a `let` binds; the type the engine names; for a frame, its rows and variables, written as the engine writes a count, thousands set apart by commas (`18,412`); for a statement that is not a `let`, the head of what it printed (`summary`, and after the type, `by female`); a loop's passes; the codes of what it said. The interface adds the state in words (`running…`, `waiting`, `failed`, `not run`, `edited · not run`) and nothing else. A note with something to unfold is a button whose name is its whole text and whether it unfolds or folds; one with nothing is text. A function and a `use` have none, since the engine does not yet name a function's type to an interface.
- **Folding.** A script opens with every output folded. A note unfolds its statement's output under the statement's last line, or folds it; **Notes · Fold all · Unfold all** stand over the script, words with a dashed underline, as view state is marked. What failed, and what the check refused, is always shown; so, until step 5b puts **Stop** in the top bar, is the output of the statement that is running, which carries Cancel.
- **View state.** `.zemp/views.json` gains `version: 2`, whether the notes are shown, and for each script the lines of the statements unfolded; a file of version 1, whose layout is `inline`, is read as the margin editor; and the parts of the file this build does not know are kept as they were and written back. The layout switch reads **Margin | Panes**; Panes stays as built (R2).

**What is unfolded follows the script.** Outputs are unfolded by the line their statement begins on. Before each run, the lines unfolded in the text that ran last are carried to the text that runs now (`src/margin/follow.ts`: the lines the two texts share, in order, by their common start and end and the longest common run of lines between), so that typing a line above a statement keeps its output unfolded. A browser test found this: without it the wrong statement stayed unfolded.

**The tests of Inline** are kept as tests of the margin editor (`tests/browser/margin.spec.ts`): with every output unfolded the page reads as Inline did, so their checks hold after **Unfold all**, the kept text included (`example-unfolded.txt`, the same bytes as 0.1's `example-inline.txt`). The browser tests now name **Run**, **Fold all** and **Unfold all** exactly, since a note's spoken name may hold "not run".

**Reason.** The checklist's step 5a; the margin editor's design, sections 5 to 7.5, 7.10, 11, 16 (a note is a real control, colour never alone) and 18; the owner's rulings of 18 November 2026 (R3).

## 21 November 2026: the quiet look (release 0.2, step 5b)

**Choice.** The window takes the quiet look the owner adopted for the margin editor (18 November 2026; its design, section 14):

- **Colours.** `src/theme/tokens.ts` takes the design's tokens: the window `#ffffff` and `#111216`, `soft`, and two new grounds, `softer` (an unfolded output) and `tint` (an edited line); the hairlines; the ink; the violet's soft ground. Every accent, state and code colour is unchanged. The contrast test now also holds every text colour on the new grounds it may be written on: all reach 4.5 to 1 in both themes.
- **The top bar.** Every control is a word, with a soft ground when pointed at; the layout shown (Margin or Panes) is underlined in violet; ⌘K is a search field, *Search or run a command*, with its key at its end. **Run** is the one filled control, and reads **Stop** while the engine runs (a script, a drawing of figures, the console), which cancels the run as Cancel does; a Check, which cannot be cancelled, leaves Run as it is. With Stop in the top bar, the output of the statement running is no longer shown unasked (5a): its note says `running…` with its passes.
- **The results bar** over the script: at the left the run's facts in words, `run 2 · 9:42 · 9 statements in 32 ms` (runs numbered in the window), or `statement 4 of 9` while it goes, or how it ended; at the right **Notes · Fold all · Unfold all**.
- **The foot**, one line: the state of the page after a coloured dot (green in step, amber edited, red refused), its words always beside it; the console; the keys; the status; the engine.

**Not done here.** The places (**Script · Data · Plots**) in the top bar are step 12's; the run record behind the run's facts is step 8's.

**Held by.** The contrast test; browser tests of Stop (the top bar's Run gone and Stop ending the run, in the margin editor and in Panes), of the results bar's facts and numbering, and of the foot on one line in the design's order with its dot; the earlier tests of the top bar's order, Run the one filled, and no text under 12.5 pixels; the dark ground held to the new token.

**Reason.** The checklist's step 5b; open decisions #146 and #174 (R11).

**A test mended with it.** The run on GitHub of step 5a (6e1f266) failed in WebKit on one test, "in a private window, where the browser keeps nothing…": it read the example's results in the margin editor in a window of ordinary height, where the editor draws only what is near the window, so the outputs far down the script were not on the page. The test is of a private window, not of the editor, so it now reads the results in Panes, where every output is on the page; its checks are unchanged. The margin tests' helper that runs and unfolds now waits until every output is drawn before the page is read.

## 21 November 2026: opening a result (release 0.2, step 6)

**The print at the width of its place.** The engine prints its tables at a width in characters (`--width`, never under 40). The margin editor measures how many characters of the print's own font fit across an unfolded output (a hidden run of a hundred characters in JetBrains Mono at the print's size, against the width of the code's column and the notes' less the output's edge and padding), and runs the script at that width. When the width changes (the window resized, the code size changed, the notes shown or hidden), the last run's prints are laid out afresh a quarter of a second after the last change, as a figure is redrawn: the text that ran is run again at the new width, and only what each statement printed is replaced, the run keeping its number, its time and what it said; by the engine's determinism the results are the same. A print still wider than its place scrolls sideways inside it. Panes prints at the engine's own 118, as before. Every character shown is the engine's: the browser tests hold every printed line within the width asked, and the worker's tests hold the prints at 40 and 80 to the released `zeff run --width`, byte for byte.

**The header of an output.** In the margin editor an unfolded output stands across the code's column and the notes', on the `softer` ground with a hairline, and has a header: its lines (`line 8`, `lines 12–13`), its time or state, and its actions in words, **Copy as text**, **Open in Plots ↗** for a plot, and **Fold**. What the engine said comes first, then the print or the figure (the design, 7.4); Panes keeps its order.

**Copy as text** puts on the clipboard what `zeff run` prints for the statement, at the engine's own width of 118, whatever the window: where the run was printed at another width, the text that ran is run again at 118 for it. The results bar says what was copied. LaTeX and Word, which the design offers "only where the result has them", wait for the engine's exports of a single result.

**Explain** on each warning and error opens the engine's explained page of its code in place, as `zeff explain` prints it (`zeff_web::explain`, which needs no project; held byte for byte to the released command's page of W0201), and closes it again.

**⌥↵** (Alt ↵ on Windows and Linux) unfolds or folds the output of the statement at the cursor, as the design's keys have it (R8).

**Not done here.** An opened result keeping its height while its statement runs again rests on the reckoned heights of 0.1 and the page held during a run; the print's tables as cells for a screen reader wait for the engine (C7, R10).

**Reason.** The checklist's step 6; the margin editor's design, sections 7.4, 7.13 and 15; open decision #175 (C6), worked round at 0.8.0 by a run at the width.

## 21 November 2026: running less than the script, and what is stale (release 0.2, step 7a)

**Split.** Step 7 was split, as too large for one session: 7a, the machinery of a run of less than the script and the marking of results (`[engine]`); 7b, Run to here and Run from here on it (`[function]`).

**⌘↵ (R9).** In the margin editor, ⌘↵ (Ctrl ↵) runs the statement at the cursor with every statement it needs, as the engine's dependency graph gives them (`needed_by`: what it reads, theirs in turn, and every earlier statement that sets the seed); ⌘⇧↵ runs the script. The whole script is checked first, as Zeff checks before it runs; a refused script runs nothing and shows what the check found. The engine of 0.8.0 keeps nothing between two runs in a browser, so what is needed runs again from the top, the other statements blanked (step 4). In Panes ⌘↵ still runs the script.

**The page after it** (`src/margin/stale.ts`, `merged`): the results the run made, and every other result of the page before, moved to the line its statement now begins on; a result whose statement is gone is gone. Runs are numbered as any run.

**What is marked.** At 0.8.0 the engine can say neither whether it would reuse a result (C3) nor which statements read a file or draw random numbers, which its dependency graph does not see. So the rule is the safe one, as the design asks until the engine answers ("too many marked is safe, too few is not"): a statement whose own text changed is `edited · not run`; every result at or below the line after the first change (a statement changed or added, or where one was taken out) is `stale`, keeping its last value; every result above it is fresh. A comment, a blank line and a statement added at the end mark nothing. The marks are worked out as the script is edited, against the engine's own reading of its statements a moment after the last keystroke, and an output says `edited · not run` or `stale` accordingly. A change of spacing inside a statement is marked as an edit, where the engine would see none: safe, and mended when C3 comes.

**What is unfolded follows the script** through edits, a line changed in place included: it is placed by the nearest unchanged line above it (`placeOf` in `src/margin/follow.ts`), which the marking uses too. A browser test found that without it an edited statement's output folded itself on the next run.

**Asked of the Zeff side.** For exact marks before the cache of 0.11.0: the dependency graph's nodes to say whether a statement reads a file, writes one, or draws random numbers. Added to the note for the Zeff 0.9.0 session in the shared notes folder.

**Reason.** The checklist's step 7a; the margin editor's design, sections 7.8 and 7.9; open decisions #76 and #176 (R9).

## 21 November 2026: Run to here and Run from here (release 0.2, step 7b)

**Choice.** On the machinery of step 7a:

- **Run to here** (#76; R15) runs the statements before the statement the cursor is on, or whose line number is pressed, as the design's table has it ("the statements before the cursor"), so that a reader stops just before a statement to look at what it is given. It is in ⌘K, and on resting over a statement's line number the words *Run to here* appear beside it: a gutter of no width of its own lays a button over each statement's first line number, and the words show while the pointer rests on it. The first statement has none, having nothing before it. The buttons are not stops of the Tab key, one for every statement; the keyboard has the command in ⌘K.
- **Run from here** (#181) runs the statement at the cursor and every statement after it, with what they need; in ⌘K.
- **Run the statement at the cursor** is in ⌘K too, beside ⌘↵.
- Where what a statement asked for needs fails, the run stops there, and the statement's note says `not run · line n failed`, whether or not it had a result before.

**A fault found and mended.** A window is ready before its engine's worker has started, so the first reading of a script's statements (which places the words on the line numbers) could be asked of no worker and fail without a word. The reading now waits for the worker.

**Reason.** The checklist's step 7b; the margin editor's design, sections 7.8 and 15; open decisions #76 and #181.

**A test mended with it.** The run on GitHub of step 7a (ab0746d) failed in Chromium on the margin tests' helper that runs and unfolds: since step 5b it waited for every output of the example to be drawn, but in a window of ordinary height the editor draws only the outputs near the window (three of seven there). The helper now waits until no note on the page is folded, an output is drawn, and their number holds steady; the tests' checks are unchanged.

## 21 November 2026: the run's facts, what the run said, and the error's trail (release 0.2, step 8)

**The run's facts** (R19, #187): a press on the facts of the results bar opens them over the window: the engine, the run's number, time of day and time, whether it was of part of the script; where the seed is set (the statements the engine's dependency graph marks as setting it, each a link to its line); **where the time went**, every statement of the run by the time it took with its share of the run, each a link; **where the memory went**, every frame bound by the bytes the engine counts for it, and those of a parent it keeps alive. The times are the interface's, measured between the engine's messages as in 0.1, until the engine reports them (C26), and the panel says so; the bytes are the engine's (`MemoryNote::Bound`), written as counts with their thousands set apart. A line says that full run records come with Zeff 0.11.0.

**What the run said:** a press on the state at the foot opens every warning, note and error of the run, with its code, its sentence and its line, each a link that takes the cursor there; statistical warnings (W1…) are listed apart under their own heading. The same code is the tag of the statement's note.

**The error's trail** (R14, #183): an error raised inside a function carries, under what the engine said in the failing statement's output, the trail: each link of the chain the engine named (`= in: …, called at file:line:col`), from the script's line to the line that raised it (` --> file:line:col`), each a link to its line, with what the call was given in the engine's words (`src/margin/trail.ts`). The lines the trail names carry notes of their own, what the call there was given or the error raised there, in whatever file of the project they stand in; following a link opens that file and puts the cursor on its line. Nothing is run again. The pass of a loop, which the engine does not yet name, waits for C22. Held to a script of two functions (`tests/scripts/trail.zeff`) and what the released `zeff run` 0.8.0 says of it.

**Reason.** The checklist's step 8; the margin editor's design, sections 7.12, 7.16.1 and 7.16.5; open decisions #183 and #187.

## 21 November 2026: the loop inspector (release 0.2, step 9)

**Choice.** A loop's unfolded output carries its **Passes** (#76; the margin editor's design, 7.16.2): every pass the engine reported, by its number of how many, with its time; a list of up to 20 is shown whole, a longer one by its first three and last three passes with **Show all**. The note of a loop says how many passes it made (`20,000 passes`), and has something to unfold even when the loop printed nothing. In a loop that failed, the last row is the pass the engine stopped at, marked failed, and the output is unfolded without asking as any failure is.

**What 0.8.0 tells, and what it does not.** The engine reports a loop's passes by their number alone, about a hundred of a long loop, the first and the last among them (the head of the list says how many were reported); the time of each is the interface's, between the engine's messages. It tells what a statement printed and said once, at the statement's end, so nothing is shown pass by pass; the loop variable, the rows after each step, the result's type and dimensions and what each pass said wait for the engine (C23), and a sentence under the list says so. *Find the first pass that* and a field drawn across the passes (#184) are not built: they are before 1.0, at the Zeff release that gives C23 and C27.

**Reason.** The checklist's step 9; open decision #76 (the loop inspector at the 0.2 alpha).

## 21 November 2026: the language server in the browser (release 0.2, step 10a)

**Split.** Step 10 was split, as too large for one session: 10a, the engine's language server hosted in the browser with its diagnostics and hover (`[engine]`); 10b, completion, signature help and formatting on it (`[function]`).

**Choice.** The worker hosts the engine's own protocol server, `zeff-lsp` at the commit of `v0.8.0` (its `Server::handle`, which takes one message of the Language Server Protocol and gives the messages to send, as `zeff lsp` serves an editor), over the project the worker holds: a document is named `file:///project/…`. Of the two ways the planning left open, this one keeps the protocol's wording the engine's own, and the engine's language functions are not called one by one here.

**A second worker.** The window has two engines of the same build: the one that runs, and a language engine whose project is a second copy kept in step with the browser's files as the first is (`src/engine/language.ts`), so that completion, diagnostics and hover never wait on a run; a browser test types a mistake during a run of 200,000 passes and sees it underlined at once. Both are ended when the project closes. The price is a second copy of the project's data in memory, which the alpha accepts.

**In the editor.** Each script is opened as a document when it is read and sent whole a moment (150 ms) after the last keystroke; the server's diagnostics, which it publishes after each, are underlined where it places them, with their code, in the margin editor and in Panes (`@codemirror/lint`); resting on a word shows what the server knows of it, as plain text (a function's page, a binding's type and size).

**Dependencies.** `zeff-lsp`, a crate of the released engine; `serde_json` 1.0.154, which it brings, now linked (MIT or Apache-2.0). In the app, `@codemirror/lint` 6.9.8 and `@codemirror/autocomplete` 6.20.4 (for step 10b), both MIT, everything they need already installed. The worker is 2,901.9 kB compressed (2,792.2 kB before), its cold start 53.9 ms (risk R4: 5 MB and a second).

**Reason.** The checklist's step 10a; Zemp Specification, section 5 ("Completion, signature help, hover, live diagnostics and formatting from the Zeff language server"); Engine Specification, section 12.

## 21 November 2026: the specification brought to Zeff c6d55e7, where the owner's answers stand

**Done.** The Zeff 0.9.0 session entered the note of step 1 (`zemp-lite-0.2-amendments-and-answers-for-zeff.md`) in Zeff's commit c6d55e7: the owner's seventeen answers in the register, the Zemp Specification's sections 2, 5, 7, 8, 15 and 17 as written there (the margin editor, the look, Help and the data viewer, the plot list, Paper, the 0.2 row, hosting and no server), and the Engine Specification's paragraph "Running code interactively" (R9). It also places C5, C6, C16 (#197) and C22 at Zeff 0.9.0 and C23 to C27 at 0.11.0, adds to its step 26 the dependency graph's flags asked for at step 7a (whether a statement reads a file, writes one, or draws random numbers), and makes the reader test one test for both releases (its step 45). `docs/spec/` is brought to that commit, each file taken from the commit and compared with it byte for byte; seven files changed.

**What else the copy now carries.** The commit stands on the first steps of Zeff 0.9.0 (among them `glm` and `curve` in the place of `logistic`, `probit` and `roc` in the catalogue and the sample script). They are plans of the engine's next release; this alpha runs the released 0.8.0, which still refuses the specification's sample script with the same words (`tests/scripts/specification-sample.stderr`, re-made by the released command line and unchanged), and the colouring test of that script holds.

**Reason.** Step 1 of the checklist: the copy is refreshed again once the amendments stand in Zeff's copy, which is the normative one.

## 21 November 2026: completion, the usage of a call, formatting (release 0.2, step 10b)

**Choice.** On the language server of step 10a, every offer and every word the server's:

- **Completion** (`@codemirror/autocomplete`) asks the server at the cursor as a word is typed or after a dot: the methods of a value, the options of a call, the names of the script, the variables of a frame, the shipped datasets and the server's templates; each offer makes exactly the edit the server names (its range and new text), shows what the server says it is, and is found by the word the server gives.
- **The usage of a call** is shown over the cursor when a call is opened or an argument begun, from the server's signature help, the parameter at the cursor in bold; it goes when the call is closed, the cursor leaves its line, or Escape is pressed. The server is asked once the edit has been passed on to it, which a browser test found missing at first.
- **Format the script**, in ⌘K, lays the script out by the server's edits, as `zeff fmt` does, as one edit that undo takes back.
- **Tab in the console line** asks the server at the end of the statement being typed, read as if it followed the script; one offer is taken, of several the text they all begin with.
- The server is told the script as it stands before each question, so that it never answers about an older text.

**Not done here.** The colours of code stay those of 0.1's reader until the server gives semantic tokens (Zeff 1.1); quick fixes, going to a definition and renaming are 1.1's (Zemp Specification, section 5). Folding of code, which the server offers, is left for when a script's sections come (#178).

**A fault found and mended.** In WebKit the editor's own Escape takes the key before a handler inside the editor sees it, so the usage did not close; Escape is now heard on the editor's element as it comes in, and goes on to do what it does in the editor.

**Reason.** The checklist's step 10b; Zemp Specification, section 5.

## 21 November 2026: Help (release 0.2, step 11)

**Choice** (#74, as the owner answered it): a **Help panel** at the side of the script, hidden until asked for, with **‹ Hide**. It shows a function's page as `zeff help <name>` prints it inside the project (the project's own module functions first, then the engine's; `help::project_help` and `help::help_text`, held byte for byte to the released command), or a code's explained page as `zeff explain` prints it. It opens by **F1** on a name in the script, by ⌘K (*Help: show*), and by **Explain** on a code in the list of what the run said; Explain under a warning in an unfolded output keeps opening the page in place (step 6). While shown it **follows the function under the cursor**, a moment after the cursor stops, unless *Follows the cursor* is switched off; a name with no page leaves the page as it is. Which name the cursor is on is read from the line's shape (a name followed by an opening bracket, `src/editor/at.ts`); the page is always the engine's. The pages are asked of the language worker, so that a run never holds them up.

**`:help name`** in the console line prints the function's page into the console's drawer, as `zeff repl` does, or the engine's sentence where it has none. `:vars` and `:save` are step 15's.

**Reason.** The checklist's step 11; open decision #74; Zemp Specification, section 5 (the Help row of the table of panels).

## 21 November 2026: the places, and Plots with its list (release 0.2, step 12)

**The places.** The top bar carries the places of the margin editor (its design, section 6), **Script** and **Plots**, the current one underlined in violet and marked as the current page; each is in ⌘K too (*Place: Script*, *Place: Plots*). **Data** joins them at step 13, with its viewer, so that no place is shown before it exists; **Paper** comes with the documents of #141.

**Plots with its list.** The plot viewer of 0.1 is kept (fit or a page's size, compare two to four, pop out, save as SVG, PDF or PNG with the statement that does the same), with the gallery strip replaced by a list at the left: each plot of the run with its small picture, its name, its line and its kind, which is the marks of its layers as the engine's table of what it drew names them (`fit band, points, fit line`; `histogram`); reordering by dragging or with Alt and an arrow, and Compare, as before. **‹ Hide** folds the list away, giving its width to the plot, and *Show the list of plots ›* brings it back; whether it is shown is view state (`plots.list`). Two browser tests of sizes now hide the list before they measure.

**Not built here.** Plots typed in the console line are not yet collected into the list, which the design lists apart; the console's statements are run with the script and their plots are not kept. Resting on a mark to read its row, and hiding a layer, wait for the engine's scene (C16, Zeff 0.9.0).

**Reason.** The checklist's step 12; the margin editor's design, sections 6 and 10; the owner's ruling of 18 November 2026 on a hideable list of plots.

**A test mended with it.** The run on GitHub of step 10b (fae1247) failed on the completion test: Enter was pressed in the moment between one list of offers and the next, as a later answer of the server replaced the list on GitHub's slower machines, and typed a new line. The list was watched here for a second and a quarter and never closed. The test now takes the offer by pressing it, which waits for the offer itself; its checks are unchanged.

## 21 November 2026: Data, the grid (release 0.2, step 13)

**Choice** (#75, option A as the owner answered it; the margin editor's design, section 8): the **Data** place, beside Script and Plots in the top bar, in both layouts, and in ⌘K. At its left, the frames of the last run, each with its rows and variables and the line of the statement that made it (**‹ Hide** folds the list away; view state). At its right, the frame chosen: the engine's own header line of it (`wages · 18,412 rows × 11 variables · panel worker × year`) and a grid with a row number, numbers to the right, the header row and the row numbers with the first variable held in place as it scrolls.

**Every cell the engine's.** The worker gives the rows of a frame of the last run a page at a time (`rows`, 200 rows), each cell written by the engine's own `zeff_core::display::labelled_cell`, as it prints a frame: a labelled value by its label, a date in ISO form, a missing value `NA`, never blank; each variable with its type, its label, its count of missing values and the alignment the engine gives it. The interface formats no value; a test holds a page to what the engine prints for the same frame, cell by cell. `zeff-core`, a crate of the released engine, is added at the same commit for it.

**Drawn as it is scrolled.** The grid draws only the rows near its window and asks the worker for the pages they fall in; a frame of 18,412 rows keeps fewer than 120 rows on the page, and its last row is reached by scrolling. The pages come from the run engine, which holds the run's frames; while a run goes they wait for it.

**Not here.** The statistics header of each column, the variables shown and hidden, the inspector, sorting, searching, copying a range and **Copy as Zeff** are step 14's. The rate of 60 frames a second while scrolling is measured with the others at step 19.

**Reason.** The checklist's step 13; open decision #75; the margin editor's design, sections 8 and 8.1 (what is always shown).

**A test given more time.** The run on GitHub of step 11 (6e89886) failed in WebKit on "the layout chosen is kept with the project": the test reloaded the page half a second after choosing Panes, and the view state, written a fifth of a second after a change and behind any file still being saved, had not yet reached the browser's storage on that slower runner. The tests that reload the page after a change now wait a second and a half; their checks are unchanged. A reload within half a second of a change can lose that change: a known issue of the notes.

## 21 November 2026: Data, the variables shown and hidden, and the inspector (release 0.2, step 14a)

**Split.** Step 14 was split: 14a, the variables shown and hidden and the inspector; 14b, sorting, search, a row count, copying a range, Copy as Zeff and each column's small distribution.

**Choice** (the owner's ruling of 18 November 2026; the margin editor's design, 8.2): under the frames, the list of the frame's variables, each with a box that shows it in the grid or hides it, with **Show all**, **Hide all**, *Find a variable*, and how many are shown (`10 of 11 shown`); a column's header hides its variable with ×; the facts line says how many are hidden, with *show all*. Hiding is view state, kept for each frame (`data.hidden`); a hidden variable is still listed, still chosen for the inspector, and in every result and export, and nothing is written into the script.

**Each column's header** gives its name, its type and its count of missing values (amber where above nought), as the engine reports them.

**The inspector:** choosing a variable (its header or its name in the list) shows its type, label and missing count, and the engine's own summary of it, as the engine prints `frame.summary([variable])` run after the script, the way the console line runs a statement, so that every number is the engine's; with **Hide from the grid** or **Show in the grid**.

**Not here.** A small distribution in each header, which the engine would draw, comes with 14b, beside sorting and search.

**Reason.** The checklist's step 14a; open decision #75; the owner's ruling of 18 November 2026.

## 21 November 2026: Data, sorting, a condition, search, copying and Copy as Zeff (release 0.2, step 14b)

**Choice** (#75, option A; #114; the margin editor's design, 8.2): each column's header has a sort button (↕, then ↑, then ↓, then none again); above the grid, **Keep rows where** takes a Zeff condition, given to the engine on Enter (Escape empties it); **Search the cells** keeps the rows with a cell that holds the text, whatever its case, and marks those cells; the bar says how many rows the view keeps (`2,179 of 18,412 rows`) whenever it keeps fewer or a condition or search is set; **Clear** empties all three. Sort, condition and search are view state, kept for each frame in `.zemp/views.json` (`data.shown`); the script never holds them.

**Done by the engine.** A sort is made by `zeff_columns::sort_rows`, the kernel function `data.sort` itself calls (stable, `NA` last, text by code point). A condition is made by running the statement `wages.where(condition)` after the text of the last run, with only the statements it needs by the engine's dependency graph, as a run of chosen statements is made (step 6): so what the view keeps is exactly what that statement keeps, the engine's note of rows dropped where the condition was `NA` and its error for a condition it cannot run come in its own words (each diagnostic by its first line), and the frame of the run is not changed. The worker holds the filtered frame until the next run; the interface runs the filter again after any run. A search compares the cells as the engine prints them (a labelled value by its label). The alternative, reading the frame back into a second engine, was not open: at Zeff 0.8.0 `import` reads CSV alone, which would lose the frame's types, labels and categories.

**Each header's small distribution, from the engine.** For a number, a date or a time, the counts in the bins of the histogram the engine draws where a script asks for none (`histogram()`, the rule of Freedman and Diaconis, `zeff_plot::bins::Bins`); for a category, a truth value, a text of at most 12 values or a whole number of at most 12 values, a bar for each value by the cell the engine prints for it, as the layer `bar()` counts them (a 0/1 variable with labels reads *male · female*, not a histogram with a gap). The interface draws the bars from those counts and adds no number of its own. `zeff-plot`, a crate of the released engine (Apache-2.0, as the engine is), is added at the same commit; the engine links it already, so the worker grows by nothing.

**Copying a range.** A range of cells is chosen by pressing a cell and letting go over another, or pressing one with Shift; ⌘C (or **Copy 3 × 3 cells**) puts the cells on the clipboard as the engine wrote them, a tab between columns and a line for each row.

**Copy as Zeff** (#114): the statement equivalent to the view, put on the clipboard and never written into the script: a condition and a sort as one expression, `wages.where(year >= 2010).sort(wage, desc: true)`, which prints the frame as the view shows it. In the inspector, a change of type (`let wages = wages.add(educ = to(educ, Float))`, and `category(x)` for a category, as the sample writes it), of a category's contrast (`category(x, contrast: sum)`, as the sample's line 232) and of the labels of a whole-number variable of at most 12 values (`wages.label(union, [0 => "no", 1 => "yes"])`, its codes given with the labels they have). A search and a range of rows are never copied as a statement. Each statement is held, in a unit test, to the cases in `tests/scripts/copy-as-zeff.json`, and the worker's native test runs each case through the engine and holds it to what the view showed.

**Not here.** Sorting by several variables; a condition built by pointing at a cell; the rate of 60 frames a second while scrolling, measured with the others at step 19.

**Reason.** The checklist's step 14b; open decisions #75 and #114; the Zemp Specification, section 2 (the table of what Lite has).

## 21 November 2026: The console line's commands, ⌘↵ into the script, and Panes (release 0.2, step 15)

**Choice** (the Zemp Specification, section 5, the margin editor's paragraph): `:help`, `:vars` and `:save` work as the released `zeff repl` has them, in its words, with the console line's statements (those that ran, which the next statement sees) standing for its session. `:vars` lists the bindings of the script and the console's statements as the engine's checker types them, each name once, lined up, a later `let` last (the worker's `vars`, the engine's own check); only the top level is listed, never a function's parameters or its own `let`s. `:save <path>` writes the console's statements as a script of the project: only a new file, or one it wrote in this window; in a folder that is there; never outside the project (`Z0707`) nor into `.zemp/`. `:help` lists the commands in the form `zeff repl` lists its own; `:help name` gives the engine's page. An unknown command is named in `zeff repl`'s words. Each command takes its place in the console as it is typed and waits its turn behind what runs, so that its answer follows what came before it. A console statement's value is marked *not in the script*.

**`:clear`** is the console line's own: it empties the console and forgets its statements. The specification says it works "as in `zeff repl`", but `zeff repl` of 0.8.0 has no `:clear` and says it does not know it; the correction of that sentence is passed to the Zeff session in the shared notes (it alone edits the specification), with a proposed wording.

**⌘↵ on the console line** copies the statement into the script at the cursor, on the cursor's line where that is blank and on a line of its own after it otherwise, as one edit that undo takes back; the script is shown where another place was, the console line is emptied and ↑ recalls it. A command is never copied. The editor carries out each request once (it is counted, and cleared when made), so a request is never made twice when the editor is drawn again.

**Panes** (R2) keeps the engine's language services as the margin editor has them: the Check findings in its Output panel, hover, completion, the usage of a call and the diagnostics, and now F1 and the Help panel beside the script.

**Held by.** A native test holding `:vars` to what the released `zeff repl` printed for the same statements (`tests/scripts/repl/`); browser tests holding `:vars`, `:save` (four answers, a folder not there and a path outside the project) and the file `:save` writes to `zeff repl`'s, line for line; `:help`, an unknown command and `:clear`; ⌘↵ and undo; F1 in Panes.

**Reason.** The checklist's step 15; the Zemp Specification, section 5; R2 of #176.

## 21 November 2026: Report a problem, and the edition check (release 0.2, step 16)

**Choice** (the Zemp Specification, section 5, the Log's row; section 15's row of 0.2): **Report a problem** builds the bug report of the last run's failure with the engine's own `bug_report::build`, as `zeff report-bug` builds it: the engine runs the script, keeps the failing statement and only the statements it needs, runs them alone to see that they fail in the same way, and writes what went wrong, its version, edition and platform, those statements, the seed, and the schema of the data, never a row. It is built in the worker from the text that ran, and shown whole in a window; **Save the report…** saves it as a file of the user's own computer under the engine's name for it (`main-Z0715-2c0bfa05.md`). Nothing is sent, and nothing is written into the project (the command line writes `.zeff/reports/`; the browser's project is the user's, so the report goes where the user saves it). Where nothing failed, the engine's own sentence says there is nothing to report (its first line: the rest names the command line's flags).

**Where it is offered.** At an internal error (a `Z9…` code, a bug in Zeff), beside **Explain**, in the run's output and in the panel of what the run said, as the specification has it; and always in ⌘K, where it reports a script's error too, as `zeff report-bug` does. The platform is named `wasm32 browser` (the command line names its machine as `aarch64 macos`; the browser's build knows no more of the machine than that). The window is called `ReportWindow`, not a dialog, so that the edition check can go by name.

**Not here.** `--include-data`, `--synthetic` and a result believed wrong (`--line`, `--reference`) are the command line's; a report with the data shrunk waits for a reader's need. An internal error cannot be caused from a script on purpose, so the offer at a `Z9…` code is held by the native test of the report (the engine's own test hook plants one) and not by a browser test.

**The edition check** (the testing handbook, section 1, "Edition builds"; the Zemp Specification, section 3): `tools/check-edition.mjs` follows every import the build reaches from `src/main.ts` and refuses an import of a module of Zemp Studio (`studio` as a part of a package's or a path's name) or from outside the repository, a module whose file or folder name makes it a dialog, a guide or a builder, and a package of Studio's among the dependencies; it names the chain of imports that reached each breach. It runs in the routine after the type check and as its own step on GitHub (`npm run check:edition`), with `tools/check-edition.test.mjs`, which makes each kind of breach on purpose in a temporary project and holds the check to failing it. It was also tried once on this repository: a `src/app/MethodDialog.ts` imported by `App.svelte` failed it, and was taken out again.

**Held by.** Two native tests (the reports of two scripts byte for byte those of the released `zeff report-bug`, kept in `tests/scripts/report/`; an internal error planted by the engine's test hook, reported as a bug in Zeff; nothing to report said); a message test; two browser tests (the report built, shown whole and saved, in both browsers; nothing to report); the edition check's four tests.

**Reason.** The checklist's step 16; the Zemp Specification, sections 3 and 5; the testing handbook, section 1.

## 21 November 2026: The host, made ready (release 0.2, step 17a)

**Split.** Step 17 was split: 17a, everything that needs no account, done now; 17b, the first deployment and its check at the address, which waits for the owner's account, token, address and switch (below).

**The headers** (the Zemp Specification, section 10; #27): `public/_headers`, the file Cloudflare Pages reads, gives every answer `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (the page is then given the shared memory through which a run is cancelled), with `Cross-Origin-Resource-Policy: same-origin`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`; the built files, named by what they hold, are kept a year as never changing. The preview server reads its headers from the same file, so that every browser test runs under the host's own headers; one source, not two. No content security policy at this alpha: the engine's WebAssembly, its worker and the styles Svelte writes would each need an exception, and the isolation already keeps out what is not served with leave to be embedded.

**The deployment** (`.github/workflows/deploy.yml`): after a green run of CI on a push to the main branch, the build that run tested (kept by it as an artifact) is sent to the Pages project `zemp-lite` with Wrangler, Cloudflare's own tool (MIT or Apache-2.0, at the pinned 4.158.0, the newest at least two weeks old; used by the job alone, never part of the app), which makes the project on the first deployment. The token and the account's ID come from the repository's secrets, which the owner fills himself; without them nothing is deployed and the run says so in a notice. `actions/upload-artifact@v7` and `actions/download-artifact@v8` carry the build from one workflow to the other.

**The checks after each deployment.** `tools/check-host.mjs <address>` fetches the page, every file it names, the worker and the engine's WebAssembly, and the page again as a browser that has it asks (`If-None-Match`): every answer must carry the isolation headers, the "not modified" answer too, and the built files must be kept as never changing; it says what it finds in plain words and fails on any lack. `playwright.host.config.ts` runs `tests/host/` at the address in Chromium and WebKit: the page is isolated, the engine starts and runs the example, and the first start, from the first request to the engine ready, is measured and reported against section 14's 2 seconds; it is reported, not failed on, since a runner's network is not the typical laptop and broadband the target names: the owner's trial at step 19 is the measure of record. Both were tried on the local build: the browser check passed in both browsers (first start 352 and 422 ms here); the header check failed there as it should, for the preview server keeps no built file a year and gives its "not modified" answers no headers, which is what a host can get wrong and the check is for.

**The count of visits** (#116, layer 1; section 13): the host's own Web Analytics of Cloudflare, which keeps nothing in the browser and sets no cookie, switched on by the owner in the Pages project, which then adds its small script to the page; nothing in this repository changes for it. Its script is served with `Cross-Origin-Resource-Policy: cross-origin`, so the isolated page may load it. It counts visits, countries, browsers and kinds of device; section 13's "screen sizes" are counted as the kinds of device it tells apart. `public/counted.html` says what is counted and what is never collected, in the words of section 13, and the welcome screen links it (**What is counted**).

**Reason.** The checklist's step 17; open decisions #27 and #116; the Zemp Specification, sections 10, 13 and 14.

## 21 November 2026: The first visit, the Scratch project's examples (release 0.2, step 18a)

**Split.** Step 18 was split: 18a, the Scratch project's two examples; 18b, the Start screen of a first visit, "alpha", the line below 1,200 pixels and the places of the count and of Report a problem.

**Choice** (the owner's answer to question 7 of this release, "as recommended"): the Scratch project, made the first time it is asked for, holds two scripts. `scripts/main.zeff`, which opens: the returns to schooling on `wages`, the script the margin editor's design is drawn on (its appendix), with its sections begun `// # Sample`, `// # Describe`, `// # Models`, `// # Figure`, the form the owner chose (R4, #178), and a second line saying to press Run and click a note. And `scripts/instruments.zeff`: the engine's own sample project of 0.8.0 on `staff` (an encouragement design, `ivreg`, a weak instrument and the Anderson–Rubin set), as the engine ships it, its first paragraph, which spoke of its own expected files and of the conformance suite, replaced by four lines for a visitor; its last section exports `output/table_iv.tex` into the project, as the sample does. What the released `zeff run` 0.8.0 prints and says for each is kept in `examples/scratch/expected/` (`main.stdout`, `main.stderr`, `instruments.stdout`, `instruments.stderr`); both run without an error (a warning `W1007` of the weak instrument, and notes).

**The tests' example.** The example of 0.1, on which most browser tests are written (their lines, names and figures), moved to `tests/scripts/example/` with its expected outputs, and every test that opens the Scratch project writes it in first (`useExample` in `tests/browser/support.ts`, which puts the cursor back at the start and leaves the editor, as a script just opened is). Re-holding some two hundred checks to a new script would have tested nothing more. The unit and native tests read the example from there; new native and browser tests hold the two scripts a visitor opens to the released command line's outputs, and the design's script to its notes.

**Found on the way.** In WebKit, a run started from the keyboard after typing in the script brings the cursor's line into view, where Chromium leaves the page where the reader is; the test of the reader's place now runs on an editor never typed into (the project closed and opened again), as it did before. A known issue of the notes.

**Reason.** The checklist's step 18; question 7 of this release; R4 of #176.

## 21 November 2026: The first visit, the Start screen (release 0.2, step 18b)

**Choice** (the design guide, section 9, "Start (first visit)"): a browser that has never opened this build opens on the **Start** screen: the mark and "Zemp Lite 0.2-dev" with **alpha** beside it and what it means (the first public preview; much to come and to change; every result the released engine's own); three steps, each with its state: *Fetching the engine* (with how far it has come, `64 % of 15.1 MB`, counted against the file's size as the build knows it, so that a host's compression does not mislead the count: 15.1 MB as the browser holds it, about 2.9 MB as it travels, compressed by brotli), *Checking that it is the engine of this release*, *Starting it in this browser* (`Zeff 0.8.0 ready`); the four promises (it runs here; your data stays on this computer; no account; the next visit opens at once); and **Open Zemp Lite**, which waits for the engine. A step that fails says why, with **Try again**. Once it is opened the browser keeps a note of it (`zemp-started`, the build's version and the engine's digest, in local storage), and the next visit opens straight on the welcome screen; a new engine opens the Start screen afresh. A browser that keeps nothing opens on it each time.

**The check is of a digest, not a signature.** The page fetches the engine's file itself (which also puts it in the browser's cache, so the worker's own load that follows is at once), and holds its SHA-256 to the one the build was made with (`vite.config.ts` reads the worker's file at build time); the worker then starts. Signed releases checked against a key built into the app are section 13's, later; this alpha checks that the file is the one its release was built with, and says no more.

**Alpha, and where things are.** The welcome screen carries **alpha** and the same sentence, with where **Report a problem** is (⌘K in a project; a report built here, read and saved, never sent), and **What is counted** in its foot; the Start screen has the same link. The line below 1,200 pixels (#33) is one component, drawn on the Start screen, the welcome screen and in a project alike.

**Tests.** Every browser test arrives as a returning visitor (`tests/browser/support.ts` puts the note into each test's browser before its pages load, unless the test asks for `firstVisit`); the first-visit tests open in a fresh browser: the Start screen with its three steps done and its promises, **Open Zemp Lite**, the welcome screen, the next visit straight to it, and the example run and read from there; the narrow line on both screens. The check made after each deployment goes through the Start screen and measures the first start up to **Open Zemp Lite** being ready (200 and 336 ms on the local build).

**Reason.** The checklist's step 18; the design guide, section 9; #33; the Zemp Specification, sections 13 and 14.

## 21 November 2026: The close, prepared (release 0.2, step 19a)

**Split.** Step 19 was split: 19a, what needs neither the host nor the owner, done now; 19b, the pre-release routine on the hosted alpha, the reader test and the owner's trial, after step 17b.

**The reader test** (the testing handbook, section 2.4, item 4; question 3 of this release, "as recommended": one test serving Zemp Lite 0.2 and Zeff 0.9.0): ten scripts of two to eight lines on the shipped data (`wages`, `staff`, `sleep`), without comments, since the test is whether the code alone is read as meant. Each is there to catch a misreading a reader could make: a quadratic term, a band of ages, clustered errors, two-way fixed effects, an interaction written `*`, a sum contrast, analytic weights, the side an instrument stands on, a range that includes its end, a test's default, the order of `case` and of `levels:`. All ten run on the released 0.8.0 (each checked by its command line, and held by a native test); the key states for each what it does as the engine's output confirms it (the defaults among them: classical errors where `se:` is not given; Welch's test). `docs/releases/0.2-reader-test/` holds `README.md` (how the owner runs it: five to eight readers, answers written before running, misreadings copied word for word), `sheet.md` (for the readers) and `key.md` (for the owner alone).

**The acceptance tests** of the design's section 21 were gone through one by one in the draft notes. Going through them found two faults, mended in this step: a console mark set at 12 px (the floor is 12.5), and a rule of the console's styles split by step 15, which had taken the indent from what a console statement said. It also named one more writer of the script than the console line's copy: **Format the script**, which writes the engine's formatted text when it is asked for.

**The notes** (`docs/releases/0.2-notes.md`) drafted: what shipped, breaking changes (none), reference versions (the released command line alone), what is left out and why, known issues, the acceptance tests as they stand, the measures, the validation suite; the parts that need the hosted alpha are marked "at the close".

**Reason.** The checklist's step 19; the testing handbook, section 2.4; the design's section 21.

## 21 November 2026: The first deployment (release 0.2, step 17b, first half)

**What happened.** The owner put the two secrets in (a token with *Cloudflare Pages · Edit* alone, made by him; the account's ID). The deployment job, run again on the last green commit, made the Pages project `zemp-lite` and sent the tested build to `https://zemp-lite.pages.dev`. Its check then failed, for two faults of the check, not of the host, both mended in this step.

**The check looks at the project's own address until the alpha's is linked.** The job checked `lite.zeff-lang.dev` alone, which does not exist until the owner links it to the project. It now checks `zemp-lite.pages.dev` on every deployment, and also `lite.zeff-lang.dev` once that name is found, running the browser checks at the alpha's address when there is one and at the project's otherwise, with a notice saying which.

**"Not modified" is asked of every answer that carries a tag.** Cloudflare Pages gives the page itself neither `etag` nor `last-modified`, so a browser fetches the page whole each time (391 bytes), with its headers; the built files carry an `etag`. The check demanded a tag on the page. What it is for (the decision of release 0.1 on WebKit and the worker's script) is that a "not modified" answer, where the host gives one, still carries the isolation headers. It now asks again for every answer that carries a tag and requires each to be answered "not modified" with the isolation headers; an answer without a tag needs none.

**The measures at the project's address** (from this machine, on its own network, through Cloudflare's Mumbai edge): every answer with the isolation headers; the engine sent compressed with brotli, 4.07 MB as it travels (Cloudflare compresses less tightly than the build's own measure of 2.92 MB; risk R4's limit is 5 MB), fetched in 1.1 s; the first start, from the first request to the engine ready, 2.3 s in Chromium and 2.9 s in WebKit against section 14's 2 seconds. It is reported, not failed on, as decided at step 17a: the owner's trial at the address is the measure of record. A next visit fetches only the 391-byte page, the rest being kept as never changing.

**Reason.** The checklist's step 17b; decision #27; the Zemp Specification, section 14.

## 21 November 2026: The showcase of plots (release 0.2, step 18c)

**The owner's answer.** Asked whether a showcase of plots should join the Scratch project in 0.2, before the freeze of step 19b, the owner answered: "yes in 0.2 but it should showcase more complex plots as well." Step 18c was added to the checklist for it.

**The script** (`examples/scratch/scripts/plots.zeff`, 151 lines, 21 plots) uses only the plot functions released by Zeff 0.8.0, each option read from its help page in the released command line: four sections, *Data*, *Basic* (nine quick plots and a line of yearly means: histogram, density by sex, boxes by industry, bars, a scatter with its fitted line, a normal quantile plot, a heat map of correlations, lines by sex, the coefficients of a regression), *Layered* (means with error bars over the years; the rows jittered, the mean by schooling and its 95% band, from a frame of the layer's own; densities with a rug) and *Complex* (facets by industry with free scales on a log axis and the Okabe–Ito colours; tiles on viridis; industries placed by schooling and wage, sized by workers, named by a text layer of their own, with reference lines at the averages and an annotation; a direct legend; boxes without outliers and jittered rows faceted by region; flipped bars; bars in polar coordinates; a step over its area), and *Publication* (a ribbon, lines and points, set breaks, the colours, a title, subtitle, caption and every label, the legend below and the journal theme). A seed is set at the top, since jitter draws at random. The text is the engine's own formatting (`zeff fmt`), so **Format the script** leaves it as it is.

**Each plot stands as a statement of its own**, not bound with `let`: the interface draws the plots a run prints, and a binding prints nothing. The frames the plots are drawn from are bound.

**Three of the industries are left unnamed** in the plot of industries: they sit on the average wage, one over another, and their names cannot be read there; the names are a layer with a frame of its own, which is itself one of the things shown.

**The figures held byte for byte by their digests.** The 21 figures, at the size the interface asks for (567 by 352 pixels), are what the released command line writes for the same text, checked by a unit test that runs the engine's worker build; since the files come to 2.2 MB, their SHA-256 digests are kept (`tests/scripts/figures/plots-figures.sha256`) in place of the files, which holds them as strictly.

**What the browser test holds.** The Output panel prints at its own width, and two of the plots' tables are wider than the 80 columns at which `expected/plots.stdout` was written, so they are laid out otherwise there. The native test holds the whole text at 80 columns and the width tests hold printing at a place's width; the browser test holds what does not depend on the width: the head of each of the 21 plots in order, and every message as the engine words it.

**A Scratch project made before an example came is given it, once** (a mend of the same day, found when the owner's own browser, which had opened the alpha before, showed two scripts). Opening the Scratch project adds each example it has not yet been given, never writing over a file of that name; the examples given are remembered in the browser, so one the user deletes or renames is not given again. Where the browser kept no record (a project made before this mend), the files there stand for what was given. So every visitor of the alpha before this day finds `plots.zeff` beside what was there, and a later release's example reaches them the same way.

**Reason.** The owner's answer of 21 November 2026; the checklist's step 18c; the Zemp Specification, section 15 (the release's examples).

## 21 November 2026: A plot bound with `let` is drawn (release 0.2, a mend found at step 19b)

**What was found.** Timing the alpha at its address found that the first script a visitor opens, the returns to schooling, showed none of its two plots: both are bound with `let` (`let shape = …`, `let schooling = …`), and the interface drew only the plots a run prints. Their notes said "Plot" and opened to nothing, and the Plots place had nothing to show. The same held of any plot a user binds, which is the usual way of writing one.

**Choice.** A statement whose value the engine names `Plot`, which binds a name and printed nothing, is a plot of the run like a printed one: it is drawn by adding `(name).export(…)` after the script, as a printed plot is drawn by its own text; its note opens to its figure and offers **Open in Plots**; it is listed in Plots by its name. Where a later statement binds the same name again, the name at the end of the script holds another value, so that plot is not drawn (a known limit, until the engine hands plots over, C16). Where a later statement that is the name alone prints the plot (`let schooling = …`, then `schooling`), it is drawn there, as it was printed, and not twice. The rule is one function of the run (`boundPlots` in `src/output/run.ts`), read by the list of plots, the notes and the output's blocks alike. Tests: unit (the whole suite), browser (the returns to schooling draws its two plots under their statements, and lists them in Plots).

**Reason.** The design's principle that a plot is shown under the statement that made it (its section 7); the checklist's step 19b, which found it.

## 21 November 2026: Each column of the Data grid is as wide as its header (release 0.2, a mend found at step 19b)

**What was found.** The owner, trying the alpha, saw only the first letter of each variable's name in the Data grid, then an ellipsis. A column was made as wide as its name or its widest cell in characters, but the header also holds the type with the count of NA and the sort and hide buttons, so a column of short values (`year`, `educ`, `union`) left the name about 21 pixels, two or three letters.

**Choice.** A column is the widest of three: its header (the name in the code face at 8 pixels a character, or the type with the count of NA in the text face at 7 pixels a character, whichever is longer, plus 52 pixels for the buttons and the padding), its widest cell of the first page, and 64 pixels; never wider than 280. A name longer than the widest column still ends in an ellipsis, and the whole name shows when the pointer rests on it. Tests: browser (every header of the returns to schooling shows its whole name and its facts, in Chromium and WebKit).

**Reason.** The design's rule that the grid writes what the engine names, in full (the Zemp Specification, the Data place); the owner's report of 21 November 2026.

## 21 November 2026: Three panes on every page, for release 0.2.1; the reader test and the checks by hand move there

**What the owner decided.** Trying the hosted alpha, the owner proposed one layout for every place in place of the margin and Panes; a mockup was drawn twice to his corrections (kept in the shared notes, `zemp-lite-three-panes-mockup.html`), and he answered "looks fine", then "Yes, record it as 0.2.1 and reader test, your checks by hand etc will move to 0.2.1".

**The layout.** Every place has a left pane, the place in the middle and a right pane, each pane opened and closed by its own link in a bar above it (and by its own ×); **Panes** and the **Margin** link go, and each place remembers its panes.
- Script: left, **Project** and **Outline** (sections `// # Title`, subsections `// ## Title`, each going to its line, with **Run section**), each with its own link, both closed at first, open together one above the other; right, **Notes**, open at first, which take over from the Objects panel (removed). **Run** unfolds every output; a script opened stays folded.
- Data: left, **Frames of the run**, open at first; right, **Variables**, closed at first, showing the list (with each variable's box) or, once a column's header or a name is clicked, that one variable's properties in place of the list: label, type, missing count and share, histogram, and for a number N, mean, sd, min, the quartiles and median, max and the distinct values, for a category each level's count and share; "‹ All variables" goes back. Read-only: the change of type, contrast and labels and their Copy as Zeff leave the pane.
- Plots: left, the plots of the run; right, the plot's statement, line, kind and export size; both open at first.
- Help: left, the outline of the help page; right, the related functions (the page's See also, each with its title); both open at first.

**When, and on what.** Release 0.2.1, after 0.2 is released, on Zeff 0.8.0: a Zemp fix needs no engine release (the Zemp Specification, section 15). The statistics are the engine's (`quantile` and `median` are in 0.8.0); until the language server reports sections (#178, Zeff 0.9.0), the interface reads the comments `// # Title` and `// ## Title` itself.

**What moves to 0.2.1.** The reader test, the acceptance tests left for the hand (the keyboard alone, VoiceOver, the print at every size and in the dark theme) and the check by hand of ⌘↵'s timing in Safari; step 19b of 0.2 keeps the rest. 0.2 is then released on the owner's "Release 0.2".

**The register and the specification.** They are edited in the Zeff repository, so the entry, its revision of #174 and #176 R2, the moved reader test (Zeff 0.9.0, step 45) and the amendments of the Zemp Specification's section 15 (a 0.2.1 row) are left as a note for a session opened there: `zemp-lite-0.2.1-three-panes-for-the-register.md` in the shared notes. The checklist `docs/releases/0.2.1.md` is written at "Start release 0.2.1". **Entered on 22 November 2026** as register entry **#203** (Zeff commit `1beefc7`, on the owner's word there), with dated paragraphs in #174, #176 and #178; the Zemp Specification gains the 0.2.1 row of section 15 (the reader test moved to it) and a sentence each in sections 5, 7 and 8; Zeff 0.9.0's step 45 names the hosted 0.2.1. This repository's copy of `docs/spec/` gains them at the next refresh.

**Reason.** The owner's ruling of 21 November 2026.

## 22 November 2026: Release 0.2.1 opened (step 1)

**The owner's answers.** "Go, as recommended", to the plan of `docs/releases/0.2.1.md` and its questions:
1. Help is a place only: F1, `:help`, ⌘K and **Explain** open the Help place at their page; the panel beside the script goes, with the switch that follows the cursor.
2. A run of part of the script (⌘↵, **Run to here**, **Run from here**, **Run section**) unfolds the outputs of the statements it ran and leaves the others as they were; **Run** unfolds every output (#203).
3. A variable's statistics are the engine's own, by its type: for a number N, missing with its share, mean, sd, min, first quartile, median, third quartile, max and the count of distinct values, the quartiles by the engine's default (type 7); for a category, a truth value, or a text or whole number of few values, each value's count and share; for a date or a time N, missing, min, max and distinct values; for a text of many values N, missing and distinct values.
4. The example's opening comment becomes "Press Run: each statement's result opens under it, and a note beside it says what it made."; the reader test's sheet follows the new layout, its scripts unchanged.

**The specification.** `docs/spec/` is a copy of the Zeff repository's at commit 1beefc7 (made when the release was planned, each file from the commit and compared byte for byte), where #203 and the 0.2.1 row of the Zemp Specification's section 15 stand.

**The version** is `0.2.1-dev` in `package.json` and the worker's `Cargo.toml`. The engine stays the released Zeff 0.8.0; none of its crates moves.

**Engineering choices of the plan**, each for the step that builds it: the view state goes to version 3 and reads versions 1 and 2 (step 2); the sections of a script are read by the interface from the comments until the engine reports them at Zeff 0.9.0 (step 3, #178); a test of the Panes layout is rewritten to hold the same behaviour in the one layout or removed with the thing it held, each named here when it is done, none weakened (step 4); the Variables pane's numbers are cells of the engine's print of `summary`, `quantile`, `n_distinct` and `tabulate`, run after the script as the inspector's summary is in 0.2 (step 7b).

**Reason.** The checklist's step 1; the owner's word of 22 November 2026.

## 22 November 2026: The view state at version 3 and the frame of a place (release 0.2.1, step 2)

**The view state.** `.zemp/views.json` is at version 3. It gains `panes`, which says for each place which of its panes are open (`script`: `project`, `outline`, `notes`; `data`: `frames`, `variables`; `plots`: `list`, `about`; `help`: `outline`, `related`), a project opened for the first time having them as #203 rules, and `right.width`, the width of a place's right pane (240 to 560 pixels, 310 at first); the left pane keeps `left.width` (180 to 520, 268). The two widths are the same in every place: the ruling asks that a place remember which panes are open, and one width for each side keeps the code from jumping as the reader goes from place to place. A file of version 1 or 2 is read as before, and the three panes it said where the viewers then kept them (`script.notes`, `data.list`, `plots.list`) are taken from there; a pane a file does not name, or names with anything but a truth value, stands as in a new project. The table of the panes and their defaults is `PANES` in `src/app/views.ts`.

**The frame.** One component, `src/app/Place.svelte`, which every place stands on from this release: a bar (a toolbar named for its place) with the links of the left panes at its left, those of the right panes at its right and the place's own controls between them; under it the left pane, the middle and the right pane. A link is a button that says whether its pane is open (`aria-pressed`) and, on resting over it, what the pane holds; an open pane is a region with its name as a heading and a × that closes it; the edge between a pane and the middle is the separator of 0.1, dragged or moved by the arrow keys. The words of every pane are in one table (`src/app/panes.ts`), from which the link, the heading and the command of ⌘K ("Script: show Project") are all written.

**The Script place on the frame.** Its bar holds **Project** at the left; the run's facts, **Fold all** and **Unfold all** in the middle, which were the results bar over the script; and **Notes** at the right, which was the first of the three controls. The notes stay the editor's own margin, row for row with the code, so the Notes pane is drawn by the place and has its link alone. **Project** is the tree of the project's files that the Panes layout's left panel had, now a component of its own (`ProjectTree.svelte`) which that panel also shows until step 4 removes it.

**Found: in 0.2 the notes stood outside the page.** The margin gives the code a right padding of 300 pixels and stands each note in it. A rule of the editor's look set the code's whole padding by a shorthand and so set that right padding to nothing; the notes were drawn 300 pixels further right, beyond the sheet, where a reader saw none (seen at the address in both browsers: the owner's "there is no notes pane" of 21 November). It has been so since the margin editor was built (step 5a of 0.2); every test asked that a note was there and what it said, never where it stood. Mended here: the look sets the space above and below the code only. A browser test now holds every note of the example inside the sheet and the window, 300 pixels wide, on its statement's row and beginning where the line of code ends, at three widths of window.

**The code's column is 920 pixels, for 100 characters.** With the notes really beside it, the design's 760 pixels of code left 80 characters to a line, and the longest line Zeff's formatter leaves is 100 (Language Reference, section 3): most long lines of the engine's own `instruments` sample would have wrapped. The column is therefore 920 pixels at the usual code size (the line numbers and 100 characters), widening with the code size as before, where the window gives the room; in a narrower window a long line wraps, as it must. A browser test holds a line of 100 characters on one row beside the notes from 1,440 pixels.

**An unfolded table no longer keeps the column from narrowing.** With the right padding in force, the widest printed line set a least width for the code's area, so in a narrowed window the area stopped at the width of the print it held and the engine was never asked to print again narrower. The code's area may now be narrower than what it holds (`min-width: 0`), and the test of the print's width waits for a width the old print does not fit.

**The samples are compared at 118 characters.** The test that holds three sample projects to what `zeff run` prints passed in 0.2 because the place happened to be 123 characters wide, which lays those tables out as 118 does; in the wider column it was 144 and one table of the plots sample was laid out otherwise. The test now gives the window the width at which the place is 118 characters, `zeff run`'s own, and holds that width before it compares anything.

**A test's cursor.** Three tests went to a line by pressing the down arrow, which moves by the rows drawn and so went astray once a long line wrapped. They now set the cursor on the line itself (`cursorTo` in `tests/browser/support.ts`), and wait until the editor marks that line.

**Tests.** Unit: the defaults of #203; a file of version 3 read, a pane wrongly said passed over; the three panes of a version 2 file; the right width within its limits. Browser (`panes.spec`, and `kept.spec` for the reload): the links in order with the controls between them; a link and a × each open and close a pane; a script opened from Project; the edge moved by the keyboard within its limits; each link as a command of ⌘K; the panes and the width kept after a reload; where a note stands.

**Reason.** The checklist's step 2; open decision #203; the Zemp Specification, section 5 ("From Zemp Lite 0.2.1").

## 22 November 2026: The Outline, read from the comments (release 0.2.1, step 3)

**What is a section.** A comment alone on its line, begun at the line's first column, of one or two `#` and then a title: `// # Title` a section, `// ## Title` a subsection (the form the owner chose for #178). Spaces round the marks are passed over (`//# Data` is read), the title is kept as written. Not a section: a comment further in (inside a block), three or more `#`, a heading with no title, a comment after code on the same line, and a heading-like line inside a statement the engine reads over several lines (a call whose arguments are written over lines with a comment between them), which the engine's own reading of the statements (`language::outline`, step 3 of 0.2) tells apart. A text cannot hold one: in Zeff a text ends on the line it begins on (Z0311). A section runs to the line before the next heading of its own level or above, so a section holds its subsections, and a subsection ends at the next heading of any level.

**Where it lives.** One small reader, `src/editor/sections.ts`, with unit tests; it is the only place that knows the comment's form, to be replaced by the language server's sections when Zemp moves to Zeff 0.9.0 (#178, step 28 there). The workspace gives the sections of the script shown (`Workspace.sections`), read again as the script is typed.

**The pane.** **Outline** is the second left pane of the Script place, under Project, closed at first (#203). Each entry is a button with the section's title and line; a click puts the cursor on the heading and brings it to the top of the script's view (the editor's reveal, which the error's trail brings to the middle); the section the cursor is in is marked (`aria-current`), a subsection before the section that holds it. A script without sections says how one is written.

**Run section.** On each entry (a ▶ that shows on resting over the entry or on reaching it by the keyboard) and in ⌘K as "Run section", which names the section the cursor is in and its lines. It runs the statements from the heading to the section's last line with every statement they need, from the top, as ⌘↵ does for one statement (R9; the machinery of 0.2's step 7a, `runPart` with the kind `section`); the other results stay as they were, marked `not run` where they had not run.

**Tests.** Unit: the reader (headings, levels, ends, what is not a heading, a line inside a statement, the section a line is in). Browser (`outline.spec`): the sections of the returns to schooling and of the showcase of plots with their lines, and the engine's `instruments` sample, written in numbered paragraphs, with none; a heading gone to and marked; Run section on a section and on a subsection, each running exactly its statements and what they read; the command of ⌘K; the outline following the script as it is typed.

**Reason.** The checklist's step 3; open decisions #178 and #203.

## 22 November 2026: Run unfolds every output (release 0.2.1, step 5, done before step 4)

**The order.** Step 5 is done before step 4. The tests of the Panes layout hold, nearly all of them, that everything a run printed and said is on the page after **Run**; the one layout shows that only once Run unfolds every output. Done first, step 5 lets those tests move in step 4 by losing the press of **Panes** alone, each still holding what it held.

**Run.** When a run's first statement starts, every line of the script is unfolded, so each output opens under its statement as that statement ends, the running statement's among them (with its passes and **Cancel**, as an unfolded block always showed them); when the run ends, what is kept is the lines of the statements that have an output to open. A script the check refuses changes nothing, as before. A script opened shows no output until it is run: a reload keeps what was unfolded, and a run of part of the script then leaves it as it was.

**A run of part** (⌘↵, **Run to here**, **Run from here**, **Run section**; the owner's answer to question 2) unfolds the outputs of the statements asked for and leaves every other as it was: not those of the statements run only because the ones asked for read them, which at Zeff 0.8.0 run again from the top (a later engine keeps their results and will not run them at all).

**The tests moved, none weakened.** Ten browser tests began from a run that left every output folded. Six now press **Fold all** after the run, or read the notes folded, and hold what they held (a note unfolds and folds; ⌥↵; each statement's note; where a note stands; the showcase's first visit; the loop's passes, which are open already). Three hold more than before: a script opens with no output and **Run** puts a note beside each statement and opens all seven outputs in order; an error stays open through **Fold all**; the statement that has ended has its output open while the loop still runs. One is rewritten: what is unfolded is kept with the project, shown after a reload by a run of one statement, which leaves the kept output open and opens its own. The helper that pressed **Unfold all** after every run no longer presses it, so the tests that hold the page to `zeff run`'s text (statement by statement, at each width) now hold it for Run alone. New: a run of part unfolds what was asked for and no other (⌘↵, Run to here, then Run again); Run section opens its section's outputs.

**Reason.** The checklist's step 5; open decision #203; the owner's answer of 22 November 2026.

## 22 November 2026: A file gone while the project is read no longer leaves the window without its language services

**What was found.** On GitHub a test of **Explain** showed, where the engine's page should be, the browser's own sentence "A requested file or directory could not be found at the time an operation was processed"; a test of resting on a function's name had failed there once before (the close of 0.2). Both ask the language worker, which on its first use is given every file of the project. Listing a folder asked each file for its size, and a file listed can be gone before it is asked: while a file is written, Chromium keeps a swap file beside it for a moment (`name.crswap`). The reading then failed, the language worker's start failed with it, and the failed start was kept: hover, completion, help and explained pages were gone for as long as the window stayed open.

**Choice.** Listing a folder passes over a swap file and any file gone since it was listed (`OpfsFolder.list`). A start of the language worker that fails is tried again by the next thing asked of it, not kept (`Language.start`). Tests: unit (the language worker starts again after a failed start, once).

**Reason.** A fault of the app seen in a test of record; mended where it lies, not by a second try of the test.

## 22 November 2026: One layout (release 0.2.1, step 4)

**What is removed.** The Panes layout and what only it held: `MainPane` (the editor's tabs and the Output panel under the script), `LeftPanel` (the tabs Project and Objects; the tree of files lives on as the Project pane, `ProjectTree`), `OutputPanel`; the **Margin** and **Panes** links of the top bar; the commands "Layout: …", "Output: hide/show" and "Left panel: hide/show"; from the view state, `layout`, the left panel's tab and whether it was shown, and the output's share (a file of version 1 or 2 that says them is read, and they are passed over, not kept). A block of output has one form, the output unfolded under its statement; the option that drew it as a card of the panel is gone. What was opened is still kept as `tabs` with the one shown as `active`, which is what makes a place the place shown; nothing draws tabs.

**The Objects panel** is gone with the left panel (#203): what a statement made is in its note. Its line on the engine and the memory budget is not shown elsewhere; the foot keeps "engine Zeff 0.8.0 · in this browser".

**The tests, each named.** Removed with the thing it held:
- `margin.spec`, "the same run reads the same unfolded in the margin editor and in Panes, and one click switches": there is one layout.
- `workspace.spec`, "the Output panel sits under the script, folds away, is resized and is cleared": the panel is gone; its clearing is kept as a new test, "Output: clear, from ⌘K, takes the run's outputs and its notes off the page".
- `workspace.spec`, "the left panel has two tabs, Project with the files and Objects with what a run left": the tree's half is a new test of the Project pane ("the Project pane lists the files with their sizes, and a folder folds away and comes back"); the Objects half is gone with the tab.

Removed because another test holds the same:
- `output.spec`, "in Panes a run leaves the Output panel where the reader was in it": `margin.spec`, "a run leaves the reader where they were in the script, not at the top of the page".
- `workspace.spec`, "the left panel is resized with the keyboard, inside its limits, and folds away": `panes.spec`, "the edge of the left pane is moved with the keyboard, inside its limits" and "a link opens and closes its pane, and so does the pane's own ×".
- `console.spec`, "Panes keeps the engine's help, F1 opening the Help panel beside the script": `help.spec`, "F1 on a function's name opens its page beside the script, as zeff help prints it".

Rewritten to hold the same behaviour in the one layout: the tests of `output.spec` (each result under its line with its time; the kept text of the example; the four short scripts as `zeff run` prints them; an error with its excerpt and advice; a refused script leaving the results before; the running statement with Cancel; edited output marked; ⌘↵ wherever the focus is), of `check.spec`, `page.spec`, `first.spec`, `samples.spec`, `figure.spec` and `viewer.spec` (Plots reached as a place, not a tab), of `kept.spec` (the file shown and a folded folder come back after a reload; a new project opens with Project closed and Notes open), of `palette.spec` (the commands of the panes in place of those of the layout; every control a Tab stop with the left pane open) and of `workspace.spec` (the top bar without the two links; the left pane's edge dragged; a file opened from Project or ⌘K shown in the Script place). Each now reads the outputs Run unfolds, in a window tall enough for the editor to draw them all (`wholeScript` for the long scripts), and at 118 characters where it is compared with `zeff run`'s text (`placeOf`). Three things the panel alone said are not said elsewhere and left their tests with it: the sentences "found 1 error; nothing was run" and "did not start", which the foot's "not run · 1 error found by the check" stands for, and the fading of results kept under a refusal.

**Two things noted on the way, left as they are.** The words *Run to here* over a line number are not Tab stops, by the decision of 0.2 (the keyboard has the command in ⌘K); the test of the keyboard now meets them, excepts them by name and holds that ⌘K has the command. A plot drawn to fit is at most 1,100 pixels wide, so in a window wider than about 1,330 it no longer fills the Plots place, which lost the left panel beside it; the test of the fit runs at 1,280.

**Reason.** The checklist's step 4; open decision #203 (which settles #176, R2).

## 22 November 2026: Plots on the frame (release 0.2.1, step 6)

**The place.** The Plots place stands on the frame of step 2. Its bar holds the link **Plots of the run** at the left, the viewer's own controls in the middle (the size, **Pop out**, **Save as**), and the link **The plot** at the right; both panes are open at first (#203). The list of plots is the left pane as it was (each plot's small picture, name, line and kind, clicked to show, dragged or moved by the keyboard to reorder, ticked to compare); its own **‹ Hide** and "Show the list of plots ›" are gone with the links in their place. **‹ Script** is gone too: the place is left by the top bar's places, as every place is.

**The plot.** The right pane says of the plot shown: its statement, coloured as the editor colours code (`src/editor/Code.svelte`, on the window's ground, the ground the code's colours are held to); its line, a link to the statement in the script; its kind, as the engine's table of what it drew names it (not said for a plot bound with `let` and never printed, of which the engine printed no table); and the size it is saved at, a page's or, drawn to fit, the size it is shown at. Where the plot's statement is a name alone (`schooling`, printing a plot bound before it), the statement that bound the name stands over it, since that is where the plot is written. While plots are compared the pane says so; with no plot it says that none is shown.

**Tests.** Browser (`viewer.spec`): both panes open at first, each closed and opened by its link and by its ×; the right pane names the statement, line, kind and size of the plot shown, follows the plot chosen and the page chosen, and its line goes to the statement in the script. The tests that hid the list by **‹ Hide** to give a plot the whole place now close both panes by their links; the tests of the plot's own heading read it in the stage, the panes having headings too.

**Reason.** The checklist's step 6; open decision #203; the Zemp Specification, section 7 (the list of plots, from 0.2.1).

## 22 November 2026: Data on the frame, with the list of variables in its right pane (release 0.2.1, step 7a)

**The place.** The Data place stands on the frame. Its bar holds the link **Frames of the run** at the left; the frame's heading, the count of rows kept and of variables hidden in the middle; and the link **Variables** at the right. The frames are the left pane, open at first, as they were listed in 0.2; **Variables** is the right pane, closed at first (#203). The row of the view's own controls (**Keep rows where**, the search, **Copy as Zeff** for the view, **Clear**) stays over the grid. The list's **‹ Hide**, "Show frames and variables ›" and **‹ Script** are gone with the links and the places in their stead.

**The Variables pane shows one of two things.** The list of the frame's variables, as 0.2 had it under the frames (each with its box, *Find a variable*, **Show all**, **Hide all**, how many are shown); or, once a variable is chosen, that one variable in the list's place, with **‹ All variables** back to the list. A variable is chosen by its column's header or by its name in the list, and choosing one opens the pane where it was closed (`Workspace.chooseVariable`). Closed and opened again, the pane is on what it showed. At this step the one variable is what 0.2's inspector said of it (its type, label and count of missing, the engine's `summary`, and the button that hides it from the grid); step 7b gives it its properties.

**Nothing in the pane changes a variable.** The inspector's **Copy as Zeff** for a change of type, of contrast and of labels is removed (#203; the Zemp Specification, section 7, "Variable view", from 0.2.1), with what made the statements (`typeAsZeff`, `contrastAsZeff`, `labelsAsZeff` in `src/data/zeff.ts`), their four cases of `tests/scripts/copy-as-zeff.json` and the branch of the worker's native test that ran them. **Copy as Zeff** for the view (a sort, a condition) stays, with its three cases (#114).

**Tests.** Removed with the thing it held: `data.spec`, "the inspector copies a change of type, of contrast and of labels as Zeff"; in its place, "the Variables pane is for looking: nothing in it changes a variable or offers the statement that would", which holds for a category, a whole number and a variable with labelled codes that the pane has no field, no choice and no copy button, and that the script is as it was. Rewritten: the frames in the left pane, its link closing and opening it, the right pane closed at first; hiding by the box, by the keyboard and from the header, and Hide all and Show all, with the pane opened first; and "the Variables pane shows the list, or one variable in its place once a variable is chosen" (a header opens the pane on its variable, the list comes back by **‹ All variables**, a name in the list opens it again, × closes the pane and its link opens it on what it showed).

**Reason.** The checklist's step 7a; open decision #203.

## 22 November 2026: One variable's properties, each number the engine's (release 0.2.1, step 7b)

**What is asked.** For the variable chosen the interface asks the engine a few statements, run after the script as the console line runs one, in one run (`Workspace.askAfter`), on the frame as the view shows it: its name, or the name kept to the rows of the view's condition, so a condition's statistics are the condition's. Which statements, by the variable's type (`src/data/properties.ts`; the owner's answer to question 3):
- a number (`Int`, `Float`): `data.summary([v])` for N, mean, sd, min and max, and `data.quantile(v, p: [0.25, 0.5, 0.75])` for the quartiles and the median, by the engine's default (type 7);
- a date or a time of many values: `data.min(v)` and `data.max(v)`;
- a variable the engine counts value by value in its column's header (a category, a truth value, a text or a whole number of few values): `data.tabulate(v)`, each value's count and percentage with the total;
- every variable: `n_distinct(data["v"])`, and `data.add(zemp_missing = is_missing(v)).tabulate(zemp_missing)`, from which come the rows, the rows without a value and their share, and for a variable that is not a number its N.

**"Few values" is the engine's reading, not the interface's.** Whether a variable is counted value by value is what the engine already does for the small distribution in its header. So years of schooling, a whole number of thirteen values, which the engine draws as a histogram, has a number's statistics and no table of values; union membership, a whole number of two labelled values, has both. A number of few values is given both, where the answer to question 3 named only the counts: it is a number still, and its mean is worth reading.

**No number is the interface's.** The pane shows cells read out of the engine's prints: a table's columns stand two spaces or more apart, and a cell is shown as it is printed (`18,201`, `27.370`, `17.56`, `1.1`). Nothing is computed, rounded or formatted here; the share of missing rows is the engine's own percentage. Where a print is not the table asked for (a type the engine refuses, a failed run), the pane shows what the engine said, never a blank. The distribution is drawn larger from the same bins or counts as the header's, with the summary's least and greatest at its ends for a number.

**Held to the released command line.** `tests/scripts/properties.json` holds the 24 statements for six variables (a number, a whole number of many values, one of few labelled values, a category, a date, and a number under a condition), each with what the released `zeff run` 0.8.0 printed. The worker's native test runs each through the engine and holds the print byte for byte; the unit tests hold the statements the interface writes to those, in order, and the cells it reads to the kept prints; the browser tests hold every cell of the pane to those prints.

**Found on the way: rows asked under a condition while a run starts.** Asking a frame's rows under a condition is two messages to the worker, the filter and then the rows, and a run that starts between them takes the worker's filter with its frames: the rows answered were then the whole frame's, shown as the condition's. Nothing ran between the two before this step; a variable's statistics, asked when the condition changes, now can. `Engine.rows` makes the filter again and asks again where a run has started meanwhile. Tests: unit (a run between the filter and the rows).

**Tests.** Script (the native test above); unit (`properties.node.test`: the statements by kind, the cells of each print, a name that is not an identifier; `engine.test`: the rows asked again); browser (`data.spec`: a number, a category, a whole number of many values and one of few labelled values, a date, and a number under a condition asked again when the condition changes).

**Reason.** The checklist's step 7b; open decision #203; the owner's answer of 22 November 2026.

## 22 November 2026: Help, a place (release 0.2.1, step 8)

**The place.** **Help** is the fourth place of the top bar, beside Plots, and "Place: Help" in ⌘K (#203; the owner's answer to question 1: a place only). In its middle is the engine's page, a function's as `zeff help` prints it or a code's as `zeff explain` does, whole and unchanged: the place divides the text into its sections so that each can be gone to, and the divided text is still the page, character for character. Its bar holds the link **Outline** at the left, the name of what is open and a field that opens a function's page or a code's by its name, and the link **Related functions** at the right; both panes are open at first.

**The outline** is the page's sections, read from the engine's text (`src/margin/helppage.ts`): a heading is a line of capitals begun at the first column (USAGE, WARNINGS AND NOTES), shown in the outline's case (Usage, Warnings and notes). A click brings the section to the top of the page's own pane; the section in view is marked. A page can hold more than one function of a name (`summary` of a frame and `summary` of a result): the outline then names each by its package over its own sections.

**The related functions** are those the page names under SEE ALSO, in its order and once each, each with what the first line of its own page says it does and its package, asked of the engine as they are listed; a click opens that page. A code's page names none.

**What opens it.** F1 on a name in the script, **Explain** in the list of what a run said, a related function, and the field. The page stays the one open when the reader goes to another place and comes back. **Explain** on a warning under its statement still opens the page in place, there, as 0.2 had it; `:help` in the console line still prints in the console.

**What is gone.** The Help panel beside the script (`HelpPanel.svelte`), its **‹ Hide**, and its switch "Follows the cursor" with what watched the function under the cursor (the owner's answer to question 1); the command "Help: show/hide".

**Tests.** Removed with the thing it held: `help.spec`, "the Help panel follows the function under the cursor, unless switched off". Rewritten: F1 opens the Help place at the page, the text the engine's whole (compared character for character with the kept page, where before it was compared with space collapsed); a code's page from what the run said, and from the field. New: the outline of a page of two functions, a section gone to and marked, the pane closed by its link and its ×; the related functions each with what it does, one opened with its own outline and related functions, a name the engine has no page for. Unit (`helppage.node.test`): the sections, the functions of a page of several, the related functions, the first line, a code's page. `workspace.spec`: the top bar's four places.

**Reason.** The checklist's step 8; open decisions #74 and #203; the owner's answer of 22 November 2026.

## 22 November 2026: The first visit in the new layout (release 0.2.1, step 9)

**The examples' opening comments** (the owner's answer to question 4). `main.zeff` said "click a note to open its result", which Run unfolding every output made untrue; it now reads "Press Run: each statement's result opens under it, and a note beside it says what it made." The showcase of plots said "unfold a note to see its figure"; it now reads "press Run and each figure opens under its statement; Plots shows them all." Each change is of a comment on its own line, so no line of either script moves and what `zeff run` prints and says for them is as it was (held again against the kept outputs); the composed text of the showcase with its exports (`tests/scripts/figures/plots-with-exports.zeff`) carries the same line. A Scratch project made before keeps its own text: an example is given once and never written over. The engine's `instruments` sample is as the engine ships it.

**The Start and welcome screens and "What is counted"** were read again: none speaks of the margin, of Panes, of notes or of a panel, so none is changed.

**A narrow window.** The line shown under 1,200 pixels stands as it is, and a narrow window opens with the same panes as any other (in Script, the notes alone): no smaller layout exists before 1.0 (#33), and a reader in a narrow window closes a pane by its link.

**The visit counter and WebKit.** The report WebKit refuses is made by Cloudflare's own Web Analytics script, added to the page by the host, to Cloudflare's own address; the page's isolation headers are as the host test holds them, and Chromium sends the report under the same headers. There is nothing of this repository's to mend, so it is recorded as it stands: visits from Safari may go uncounted (the notes' known issues; risk R10's measure).

**The reader test** keeps its folder (`docs/releases/0.2-reader-test/`, which a native test reads) and its ten scripts. Its README says that it was made ready at 0.2 and is run on the hosted 0.2.1, and its sheet tells a reader how a script is run there: the Scratch project, the script pasted in place of the one there, **Run**, each result under its statement.

**The draft notes** are `docs/releases/0.2.1-notes.md`.

**Reason.** The checklist's step 9; the owner's answer of 22 November 2026.

## 22 November 2026: The acceptance tests gone through again, and three corrections of 0.2's notes (release 0.2.1, step 10)

**Done.** Each acceptance test of the design's section 21 that 0.2's notes listed was gone through against the one layout and is set down in `docs/releases/0.2.1-notes.md` with the test that holds it now, by its name, or as not built, or as left for the hand at step 11.

**Three things in 0.2's notes were wrong**, and are corrected in a section added at the foot of `docs/releases/0.2-notes.md`, the released text above it left as it was:
1. The notes were not seen in 0.2 (found at step 2).
2. "The list of plots with the console line's apart: holds (`viewer.spec`)". No test held it and nothing in the list of plots knows a plot of the console line; the list holds the plots of the script's run. It is recorded as not built. The notes of the GitHub release of 0.2 say the same wrong thing; changing a published release is the owner's to decide.
3. The measure "⌘↵ on the last statement: 2.2 s in Chromium" took in the drawing of the figures after the run. The run's own facts give a few milliseconds for the statement with the two frames it reads, and the key to "done" tens of milliseconds in both engines, as WebKit's figure had it.

**The check after each deployment** timed ⌘↵ after clicking the last line the editor had drawn, which since Run unfolds every output is no longer the script's last. It now folds the outputs first, holds that the cursor is on the script's last line, holds that a second run was made, and reports the key-to-done time with the run's own time from its facts.

**A page's load is tried once more.** On GitHub's Linux machines WebKit at times never ends the load of a page at the start of a test (twice before 0.1's release, once at 0.2, and twice in the one run of step 8's commit, in tests of the editor's colours and of a pane's edge, neither of which that commit touched). The remedy named at 0.1's release is taken: in the tests' own `page`, a load that has not ended in twelve seconds is asked for once more. Only the load is tried again, never a test; no assertion is changed, and a page that loads and then fails still fails.

**Reason.** The checklist's step 10; the testing handbook's rule that a release's notes say what was validated.

## 22 November 2026: A figure the engine refuses costs itself alone (found reading the hosted alpha, step 11)

**What was found.** Reading the showcase of plots in the hosted alpha, the plot shown in the Plots place said "The engine wrote no figure." The Plots place asks for the thumbnails of every plot of the run and for the plot shown in one run of the script with an `export` for each. One plot of the showcase has twelve panels, which the engine will not draw on a page as small as a thumbnail's (Z0401, rightly); the engine ends a run at its first error; so every figure asked for after that one was never written, the plot shown among them. And where files of the same names were left from a drawing before, they were read as this run's: thumbnails of another size shown as drawn, and the refusal not seen at all. It has been so since the showcase was added at 0.2 (step 18c), whose test asked only that the list had 21 entries and that a figure was to be seen.

**Choice.** (1) A figure is this run's only where its own `export` statement ended in this run, by the run's own record of its statements; a file of its name left from before is not read. (2) Where a figure is refused, those asked for after it are asked for again without it, until none is left: a refused figure costs itself and one more run of the script. The refused thumbnail says what the engine said; chosen, the same plot is drawn at the size of the Plots place, where it has room. (`Workspace.#draw`.)

**Tests.** Browser (`first.spec`, the showcase): the plot shown is drawn, twenty thumbnails are drawn and the one refused says the engine's sentence, nothing says "The engine wrote no figure.", and the refused plot chosen is drawn at the place's size.

**Reason.** The checklist's step 11 (the examples read by eye in the hosted alpha); a fault of the app, mended where it lies.

## 22 November 2026: A variable's statistics are asked of the script that ran (found reading the hosted alpha, step 11)

**What was found.** In the hosted alpha, with the showcase of plots run, the Data place showed its frame `wages` (18,201 rows) and the Variables pane gave that variable's statistics for 15,571 rows: those of the returns to schooling, which also makes a frame `wages`. The statements were added after the text of the project's first script, not after the text of the script that ran last. (0.2's inspector asked its `summary` the same way; with one script run it was not seen.)

**Choice.** The statements are asked after the text of the last run, as it ran (`Workspace.askAfter`): the frames the Data place shows are that run's, whichever script is open now and however it has been edited since. Tests: browser (`data.spec`: with the showcase run, the pane's rows and N are the showcase's frame's).

**Reason.** The checklist's step 11 (the examples read by eye in the hosted alpha).

## 22 November 2026: The published notes of 0.2 carry the corrections

**Choice.** On the owner's word ("Yes, correct them"), the text of the GitHub release of v0.2.0 is `docs/releases/0.2-notes.md` as it now stands: the released text unchanged, and under it the section "Corrections, found while 0.2.1 was built" (the notes were not seen; the console line's plots are not listed apart; ⌘↵ on the last statement takes tens of milliseconds). The title, the tag (6c354f6) and the pre-release mark are untouched; nothing of the history is rewritten. Read back from GitHub and held to the file: the same.

**Reason.** A reader of the release page should not be told three things that were found wrong; the corrections stand apart from the released text so that what was said at the release can still be read.

## 22 November 2026: A test that reads every output waits until the editor has drawn every line

**What was found.** On GitHub the routine failed once in WebKit on a commit that changed the progress file alone (0c74438): the sample project "plots" read with its last print missing, the 18 lines of the statement `panels`. The same code had passed on the commit before. It could not be made to fail here in 44 runs under load. No picture of the page was kept, so the cause is reasoned, not seen: the editor draws the lines near the window; the helper `wholeScript` makes the window taller until nothing is left to scroll to, and a window just made taller has nothing to scroll to until the editor measures again and draws the lines it left out. The helper took two looks 150 ms apart as settled; on a slow machine the editor can take longer.

**Choice.** `wholeScript` holds only when nothing is left to scroll to and the editor holds no gap in the lines' place (`.cm-gap`, what it sets where lines are not drawn): the helper asks more before a test reads, and what the tests compare is unchanged. And the workflow keeps `test-results/` for 14 days where a browser test fails (the page as it stood, which Playwright writes there), so that a failure of this kind is read the next time.

**Reason.** A test that fails by its own timing teaches nothing and hides the day a real fault fails it; if the reasoning is wrong and the page itself was at fault, the test still fails, and the page kept will show it.

## 22 November 2026: ⌘↵ is sometimes slow on GitHub's machine, and the notes say only what is shown

**What was found.** The check after the deployment of de84a4a gave 2,468 ms from the key to "done" for ⌘↵ in Chromium, the run itself 31 ms; the deployments before and after gave 38 and 47 ms, WebKit 31 to 35 ms each time, and this Mac 14 to 20 ms at the address in every trial, whenever after Run the key was pressed. So 0.2's 2.2 s was not only a fault of the measure, and the correction published an hour before ("tens, in both engines"; "the page drawing its figures") said more than is shown. Probes from this Mac could not make it slow.

**Choice.** The correction in `docs/releases/0.2-notes.md` and the measure in the draft notes of 0.2.1 are reworded to what is shown, the cause given as not found, and it is a known issue of 0.2.1; the published notes of 0.2 are set to the file again. The check after a deployment now reports how much of the time passes before the run begins (the status leaving "done"), so that the next slow one says where the time goes: waiting for work before it, or the run and what follows.

**Reason.** A correction must itself be right. The cause is to be found before "Release 0.2.1" if a deployment shows it again; until then nothing is claimed.

## 22 November 2026: Help shows the engine's page formatted, and a reader of the print (release 0.2.1, steps 10a and 10b)

**The owner's choice.** "C, formatted", given in the session of release 0.1 on the mockup `zemp-lite-help-page-looks-mockup.html` of the shared notes and passed on from there: the Help place sets the engine's page in type (headings, prose in the app's type, code in the code's, each argument with its type, codes as coloured labels, names and codes as links, the examples as code) and no longer shows the terminal's print. Every word stays the engine's. It began with what was seen in the hosted alpha: with both panes open, as Help opens, a page 118 characters wide ran past the middle's edge in any window under about 1,560 pixels.

**What it supersedes.** The choice of this morning (step 8) that the page be shown "whole and unchanged", compared character for character with the kept page. From step 10b the tests compare the page's words, in order.

**The specification.** Section 5's row for Help says what the place shows and how it is opened, not how the page is set; nothing normative changes. A note for the register (an addendum to #74 and #203) is left in the shared notes for the Zeff session.

**Placing.** In 0.2.1, as two steps before step 11: Help is in this release's row, the engine is unchanged, and the reader test and the checks by hand should be made on the page as it will ship.

**The reader (step 10a, `src/help/read.ts`).** The engine gives a page only as its print, so the print is read: a function's first line (name, a dash, what it does, then its facts after a run of spaces); a heading, a line of capitals at the first column; a section's body, four characters in. By heading: USAGE one statement; ARGUMENTS rows of a name and a description that opens with its type, `(shared)` at the right edge; WARNINGS AND NOTES rows by `Note` or a code; VALUE its sentences, those of the form "Result interface: a, b" as lists of names; REFERENCES one by one, a new one where a full stop is followed by authors and a year; SEE ALSO names; EXAMPLES lines typed (`> `) and printed. Every other section is prose in blocks: a paragraph, a list (`- `), a sub-heading (a short line alone that ends no sentence), a table (the comparison with R and Stata, cells under the first row's columns), an example. In prose, backticks set code, `name()` is a function named, `W1001` a code; an asterisk sets a title in REFERENCES alone, since elsewhere it multiplies; a line whose backticks do not pair (Stata's quotation) is given as it is. A page of no known shape, a package's list among them, is kept as printed, and any line the rules do not account for makes the whole page so: the reader never guesses.

**Tests.** Unit, through the worker as built: every page the engine has (the 597 names of the catalogue, of which 596 answer, and the 144 codes) is of a known shape, and the words of what was read, in order, are the words of the print; each function has its first line, five facts and its usage, each code its four sections; nothing of a function's page is left as printed; every table is Zeff, R, Stata. On the kept pages: a page of two functions, a code's page, the engine's sentence for a name it has not, a package's list kept as printed. The pieces of a line of prose.

**Reason.** A page the reader has seen in a terminal should read better here, not differently: so no word is the interface's, and that is held for every page, not for the one drawn in the mockup.

## 22 November 2026: The formatted Help page as it is drawn (release 0.2.1, step 10b)

**Choice** (`src/help/HelpPage.svelte`, on the mockup's look C). The name is the title, in the code's type; what it does stands under it; the facts are a list of small labels. A section's heading is a heading, in sentence case, `R` and `Stata` keeping their capitals. Prose is in the app's type at one pixel over the code size, at most 800 pixels wide. Code between backticks is set in the code's type on a soft ground. The usage and what an example typed are coloured by the editor's own reader of Zeff (`editor/Code.svelte`, now also within a line); what an example printed is as printed, in a block that scrolls sideways and is a stop of the Tab key named "Example", so that a keyboard reaches what is out of sight. An argument is its name, its type and, where the print marks it, "shared", then its description: the mark stands by the name, where the print has it at the line's right edge, the one thing the page moves. Warnings and notes are a table by code: a note grey, a warning amber, an error red. The comparison with R and Stata is a table of three columns whose cells break. References stand one to a line, a title in italics. A code's page is set the same way.

**Links.** A function the prose names as a call (`base()`), a name under SEE ALSO or in one of VALUE's lists, and a code (`W1001`) in the prose or in the table each open their own page; they are buttons, since they act in the place and lead to no address. A bare name between backticks (`update`) is not a link: the print does not say which names are functions, and `wage` and `NA` are set the same way. Recorded as a known issue.

**The headings' levels.** The place's bar holds the page's name as the heading of the place; in the page a function is the next level down, its sections the next, a sub-heading of DETAILS the next: an outline a screen reader can walk.

**Colours.** No new colour and no new pair: code stands on `soft`, which the code's colours are already held to; a label is `ink-2` on `soft`, a link `accent` on `accent-soft`, a warning's code `warning` on `warning-soft`, an error's `error` on `error-soft`, each a pair `tokens.test` holds at 4.5 to 1. The mockup's prompt in `ink-4` would be text in a colour kept for decoration, so the prompt is `ink-3`.

**Sizes.** The app's own type in the page is never under 12.5 pixels at any code size (the labels are 12.5; code set within prose is the larger of 12.5 and 0.86 of the prose). A block of code is one pixel under the code size, as the page was before, and follows the reader's choice of it.

**What was removed.** `src/margin/helppage.ts`, the reader of step 8 that found a page's headings and its SEE ALSO: the outline and the related functions now come from the one reader. Its tests are kept as tests of that reader.

**Tests.** Browser (`help.spec`): the words shown are the print's, in order, for a page of two functions, a page of every kind of part (`add`, kept as `tests/scripts/help-add.txt` and held to the worker's) and a code's page, the comparison leaving out only what the type replaces (the backticks and asterisks, the dash and dots of the first line, a list's hyphen, the punctuation at a word's edge, a heading's capitals), and counting the marks of "shared"; the parts of a page each in its form; a name in the prose, a code in the prose and in the table, a name under VALUE and under SEE ALSO each open their page; the page inside its place at 1,200 pixels with both panes open, at the smallest and the largest code size, a 500-character line of an example scrolling in its block; a package's list as printed; a function to come as its line. Unit: the outline, the related names, every kind of part.

**Reason.** The owner's choice of the look; the rest follows from holding every word to the engine and every pair of colours and every size to the rules the app already keeps.

## 22 November 2026: A whole project saved to the computer is not in any release's row; where it should go, for the owner to place

**The owner's request**, passed on by the coordinating session ("Yes, ask it"): that saving a project to the computer be scheduled. A project of Zemp Lite lives in the browser's private storage alone; a visitor can copy a script's text and save a plot, and nothing else leaves the browser.

**What the reading found.**

1. **Open folder…** is on the welcome screen of the Zemp Specification (section 5) with no release named, and in no row of the release plan (section 15). The notes of 0.1 promised it "for the alpha"; the checklist of 0.2 neither built it nor listed it among what it left out; the start screen still shows it greyed, "not in this prototype yet". It fell between two plans. That is a fault of the planning of 0.2, recorded here.
2. **Export project** (the specification's paragraph on Zemp web, section 10; #117) is decided and placed with Zeff 0.11.0, the Zemp 0.5 desktop beta, together with asking the browser for persistent storage, the reminder to export, and **Open a replication package…**. Until then the browser may clear a project, and the visitor has no copy.
3. Nothing in either needs an engine later than 0.8.0, except the replication package itself (its run record is Zeff 0.11.0's).

**Two pieces, which differ.** (a) **Export project…**: the project's files as one zip, downloaded; with it, opening such a zip as a new project, so that what was saved can be brought back. Every browser; small; a copy, which the visitor must make again after more work. (b) **Open folder…**: the project lives in a folder of the computer and every save goes there. Only Chrome and Edge let a page do this; Safari and Firefox do not. The app's `Folder` (`src/project/folder.ts`) was written so that such a folder is one more kind of it, but the browser asks leave again in each session, and the list of recent projects must hold what it was given.

**Choice, as far as it is engineering's.** Nothing is pulled forward here: release 0.2.1 keeps its row, and its features stay frozen for the reader test. The placing is a priority, and the plan's rows are the specification's (section 15, under the freeze of #40), so it is put to the owner with a recommendation, and a note for the register is left in the shared notes (`zemp-lite-saving-a-project-for-the-register.md`).

**Recommended.** A small release of its own, 0.2.2 on Zeff 0.8.0, after 0.2.1 closes: **Export project…** and the opening of an exported zip, with the request for persistent storage and the reminder to export (the parts of #117 that wait on no engine), in every browser the alpha supports. **Open folder…** with the 0.5 desktop beta, where a folder of the computer is the project's own home, and on the web in Chrome and Edge at the same release; until then the greyed line says where it comes, not "this prototype".

**Reason.** A public preview that can lose a visitor's work, with no way to take a copy, should not wait five engine releases for one; the zip serves every browser and is small. A folder on the computer serves the browsers of some readers only and belongs with the edition whose storage it is.

## 22 November 2026: Release 0.2.2 is decided: a project saved to the computer, and the actions on its files

**The owner's word**, given in the coordinating session and passed on: to the recommendation of the entry above, yes; and, asked whether the file actions go with it, "Yes, into 0.2.2".

**What 0.2.2 holds**, on Zeff 0.8.0, after 0.2.1 is released:

1. **Export project…**: the project's files as one zip, downloaded, in every browser the alpha supports; and the opening of such a zip as a new project.
2. The request to the browser for persistent storage when a project is first made, and the reminder to export (the parts of #117 that wait on no engine).
3. **New script**, and in the project tree a file renamed, moved and deleted.
4. A project deleted from the start screen.

**Open folder…** stays for the 0.5 desktop beta (Zeff 0.11.0), on the desktop and, on the web, in the browsers that allow it. Until then the greyed line of the start screen says where it comes; its wording is changed in 0.2.2, not in 0.2.1, whose features are frozen for the reader test.

**What the reading found for item 3 and 4.** The project's own code can already rename and remove a file (`Project.rename`, `Project.remove`) and remove a project (`Projects.remove`), each with its tests, and nothing on screen calls them: the Project pane offers only **+**, to add a data file. A script is made today only by `:save` in the console line. So these are controls over machinery that exists.

**Left by the owner to engineering, with what is intended:** how a deletion is confirmed and whether it can be undone. Intended: a deletion asks once, naming the file or the project and saying that it cannot be brought back, since the browser's storage has no bin; the deletion of a project offers **Export project…** first. This changes what a reader sees, so it is put to the owner among the questions of the plan of 0.2.2, with this as the recommendation.

**The plan's row and the register.** The row of 0.2.2 in section 15 of the Zemp Specification, the register's entry and the line in `docs/spec_changes.md` are the Zeff repository's, which this session may not edit, and this repository's `docs/spec/` is its copy: the note `zemp-lite-saving-a-project-for-the-register.md` in the shared notes now carries the owner's decision and the row's words, for the Zeff session to enter, as #203 was entered for 0.2.1. The copy here is brought up to date when that is done.

**Not started.** `docs/releases/0.2.2.md` is written at "Start release 0.2.2", after 0.2.1 is tagged; no step of it is taken before.

**Reason.** The owner's decision; and a release's work is never pulled into the one before it.

## 22 November 2026: Release 0.2.2 widened: actions on files, folders and projects

**The owner's word**, given in the coordinating session and passed on, after his "Yes, into 0.2.2": "Add file actions, folder actions, project actions". He named the three groups; the list under each was proposed to him by the coordinating session and is taken here as the starting scope, adjusted below on engineering grounds. Nothing is built before 0.2.1 is released; the checklist is written at "Start release 0.2.2", where the questions marked for him are put.

**Scope kept.**

- **Files** (a menu on each row of the Project pane, every item also a command of ⌘K): new script; add files from the computer into any folder, not `data/` alone; rename; move to another folder; duplicate; delete; save a copy to the computer.
- **Folders:** new folder; rename; move; delete with what it holds, saying how many files go; save to the computer as a zip.
- **Projects** (the start screen and **Projects ▾**): new, as now; rename; duplicate; delete; **Export project…** as a zip; open an exported zip as a new project. With them, from the entry above: the request for persistent storage and the reminder to export.

**One thing found on the way, a reason of its own for "save a copy".** What a script writes with `export` (a table, a figure) goes into the project in the browser's storage, and nothing on screen takes it out: a visitor's exported table cannot be had today. Saving a file to the computer ends that.

**Adjusted.** Moving by dragging a row is left out of 0.2.2: **Move to…** in the row's menu does the same and is reached by the keyboard, which every control must be; dragging is a second way to the same end, and costs its own tests in two browsers. It is put to the owner at the plan as left out, his to bring back.

**The points settled.**

1. **`zeff.toml` is not deleted, moved or renamed**: a folder without it is not a project. The folders the engine knows by name (`scripts`, `functions`, `data`) are not renamed, moved or deleted either, though what they hold is: a `functions` folder under another name would stop a project's functions from being found, without a word.
2. **`.zemp/` stays hidden**, and is left out of an exported zip, as the specification leaves it out of a replication package (section 5): it is the interface's view state, not the project's. A project duplicated in the browser keeps it.
3. **Renaming a project changes its name in `zeff.toml`; its folder in the browser's storage does not follow.** That folder is the app's own key (the time each project was opened is kept by it); moving a whole tree there is a copy and then a deletion, which a closed tab can leave half done, for a name the visitor does not meet. An exported zip is named by the project's name.
4. **Renaming, moving or deleting a file rewrites no script**, as in R and Stata, and by the rule of Zemp Lite that no control writes a statement. **The app says so where it matters:** if a script's text names the old path, a line says which scripts and lines do, each a way to its place, and changes nothing.
5. **An open file follows.** Renamed or moved, the editor holds it under its new path, what was typed saved first; deleted, the editor shows another script. The results of a run stay with their script under its new path, and go with a script deleted.
6. **Names.** A name is one part of a path (no `/` or `\`, not `.` or `..`); a name taken is refused, in a sentence, and so is one that differs from a neighbour only in capitals, since the computers a zip is opened on mostly cannot hold both.
7. **No dialog.** A name is typed, and a deletion confirmed, in the row itself, as **New project…** is named now: the Lite build holds no dialog (the edition check).
8. **An exported zip opened** is refused where a path would leave the project or the whole is larger than the memory budget, as the specification says of a replication package. Whether the zip is written and read by a few lines of this repository's own or by a dependency is decided at the step, by the rule for dependencies.

**For the owner, at the plan of 0.2.2** (each with its recommendation): how a deletion is confirmed and whether it can be undone (asked once, in the row, naming what goes and how many files, and saying it cannot be brought back; a project's deletion offering **Export project…** first; no bin in 0.2.2); whether `scripts/main.zeff`, which the engine and the app both open by name, may be renamed or deleted (recommended: not); dragging to move (recommended: left out).

**The size.** This is no longer a small release: about eight to ten steps. The checklist will put **Export project…** and the saving of a file first, since each green step reaches the address, so that a visitor's way out arrives before the rest.

**The plan's row.** The words of the row for the Zeff session, in the shared note `zemp-lite-saving-a-project-for-the-register.md`, are widened to match.

**Reason.** The owner's decision of the scope; the adjustments keep to rules the app already holds (the keyboard, no dialog, no statement written for the user) and to what the browser's storage can do safely.

## 22 November 2026: The specification's copy is brought to Zeff 3159c99, where release 0.2.2 stands

**What was entered there**, by the Zeff session on the owner's word in it ("Yes, enter it"), from the shared notes of this session: the register's entry #208 (a project saved to the computer and the actions on files, folders and projects, with the three questions still to be put to the owner); the row "0.2.2 | 0.8.0" of section 15 of the Zemp Specification, and **Open folder…** in the row of the 0.5 desktop beta; a dated paragraph under #117 (built at 0.2.2: Export project, the opening of an exported zip without Verify, persistent storage and the reminder; staying at 0.11.0: **Open a replication package…** with Verify); the line in Zeff's `docs/spec_changes.md`. Also, with nothing normative: a paragraph under #74 and a line under #203 on the Help page set in type, and in Zeff's own decisions that the layout of the print of `zeff help` and `zeff explain` is from now on changed only knowingly, said in the release notes and told to Zemp Lite before the engine that carries it is released; a structured form of a help page is a candidate for the planning of Zeff 0.11.0.

**Choice.** `docs/spec/` is the Zeff repository's at commit 3159c99, each of its ten files taken from the commit and compared byte for byte. Four differ from the copy of 1beefc7: the register and the Zemp Specification, by the entries above; the catalogue and the Language Reference, by the work of Zeff 0.9.0 since (three functions' status, the codes Z0414, Z0417 and Z0717), none of which Zemp Lite on Zeff 0.8.0 reads.

**Reason.** The specification is the authority, and a release is planned from its row: the copy must hold the row of 0.2.2 before "Start release 0.2.2".

## 22 November 2026: Release 0.2.1 is closed

**The owner's word:** "Release 0.2.1". Asked what the notes should say of his part of step 11, he answered: the reader test, "Not run; carry it forward"; the checks by hand and his own trial, "Not done; say so".

**What that means, and where it is written.** The reader test is one test for Zemp Lite and Zeff 0.9.0 and stays owed at Zeff 0.9.0; what it needs is ready and it can be run on this alpha. The checks by hand are listed in the notes' known issues as not checked at this release, each held only as far as the automatic test named for it holds it. Step 11 is ticked on its own condition, the owner's word; nothing is said to have been checked that was not.

**The routine at the close.** Here: the whole routine green in both browsers (29 native tests, 18 message tests, the nine sample projects identical, 197 unit tests, 326 browser tests, 2 skipped by design). On GitHub: green in both browsers on the commit before the release, and again on the release's own. At the address, in Chromium, as a first visitor from the Start screen: the three examples print and say what `zeff run` does, every figure drawn (2, none and 21); the Help page read by eye in both themes. WebKit at the address is held by GitHub's check after each deployment, not by this Mac, whose WebKit takes no mouse.

**The registers.** They are the Zeff repository's. The review is left for it in the shared notes (`zemp-lite-0.2.1-release-review-for-zeff.md`): the reader test still owed at 0.9.0; R4's figures; the first start in WebKit at and over its goal; the dependence on the layout of the help print; #203 built, #208 decided for 0.2.2; #37 still the owner's.

**The release.** Version 0.2.1 in `package.json`, `worker/Cargo.toml` and their lock files; the commit "Release 0.2.1"; the tag `v0.2.1`; a GitHub release marked a pre-release, as 0.2 was, carrying `docs/releases/0.2.1-notes.md`.

**Carried to later.** The cause of the occasional slow ⌘↵ on GitHub's machine, which was to be found before this release and was not: the checks narrowed it to a wait before the run begins and did not show what stands before it. It is a known issue, with what is and is not shown.

## 22 November 2026: After the tag: a test's helper mended, and the notes brought to the release's own deployment

**What was found.** GitHub ran the release's commit twice, for the branch and for the tag. The tag's run passed whole. The branch's failed one test in WebKit (`margin.spec`, "Run from here, from ⌘K…"), and a failed run deploys nothing, so the address still served the build before. The page kept from the failure (kept since this morning's change to the workflow) shows the engine ready and the editor in focus: the test's helper `cursorTo` had set the selection on the page and the editor had not taken it. The helper set it once and then waited.

**Choice.** The failed job was run again on the same commit, passed, and the release was deployed and checked at both addresses: no test was changed to make the release green, and the tag stands on the commit as it was. Then, in the commit after the tag: `cursorTo` sets the selection again until the editor holds it; and the workflow keeps from a failure only the page as it stood and its pictures, not the whole folder, which held the browsers' own profiles (224 MB).

**The notes.** The text published with the GitHub release is `docs/releases/0.2.1-notes.md` as of that commit, which differs from the tag's in two places, both facts learned from the release's own run and deployment: that run's failure and re-run, and the slow ⌘↵, which appeared at the release's deployment too (2,529 ms, 2,503 of it before the run began) while the first drawing of the figures took 435 ms there. So the drawing is not what the statement waits for; the suspicion is withdrawn, and the cause stays not found.

**Reason.** A release is said done when it is deployed and checked, and its notes should not say less than was known when they were published.

## 22 November 2026: Release 0.2.2 opened (step 1)

**The owner's word:** "Start release 0.2.2", and, to the plan and its five questions, "Go, as recommended". Each answer is his to overturn.

**His answers, as recommended.**

1. **A deletion** asks once, in the row: it names the file, or the folder and how many files go with it, says that it cannot be brought back, and offers **Delete** and **Keep**. Nothing is undone in 0.2.2. The deletion of a project offers **Export project…** first.
2. **`scripts/main.zeff`** is not renamed, moved or deleted; every other script is.
3. **Dragging a row to move a file** is left out of 0.2.2; **Move to…** in the row's menu does it.
4. **The Scratch project** is not renamed; **Duplicate…** makes a named project of it; in place of **Delete** it has **Reset…**, which puts back its examples as a first visit has them.
5. **An exported zip** is `<the project's name>.zip` with one folder of that name in it, holding `zeff.toml`, `scripts/`, `functions/`, `data/`, `output/` and anything else the visitor put in the project; without `.zemp/` and without what `zeff new` keeps out of Git (the engine's caches, run records, lock and console session).

**What the reading found** is in `docs/releases/0.2.2.md`: the operations on a file exist and nothing on screen calls them; a project's folder in the browser's storage is made from its name, so a rename parts the two; what a script writes with `export` cannot be had today; the engine is told of files already; a zip needs no dependency, the browsers having its deflate built in.

**Choices of this step.** Version `0.2.2-dev` in `package.json`, `worker/Cargo.toml` and their lock files. The greyed line of **Open folder…** on the start screen says "comes with the desktop app, and then in Chrome and Edge" in place of "not in this prototype yet": it is no prototype, and #208 places the folder with the 0.5 desktop beta. Tests: browser (`page.spec`, the line's words).

**Reason.** The owner's decisions; and a line that says a thing is not here should say when it will be.

## 22 November 2026: A zip of this repository's own (release 0.2.2, step 2)

**Choice** (`src/project/zip.ts`). No dependency: the deflate of a zip is the platform's own (`CompressionStream` and `DecompressionStream`, "deflate-raw", in every browser the alpha supports and in Node), and the container is written here: each file's header, the directory at the end, a CRC-32. A file is deflated, or stored as it is where deflating does not make it smaller; names are UTF-8; a folder that holds nothing has an entry of its own, so that an empty `data/` comes back. Every entry carries the moment given, so the same files at the same moment are the same bytes. The 64-bit form is neither written nor read: a project of this browser is far under 4 GB and 65,535 files.

**Reading trusts nothing the archive says of itself.** The sizes and the CRC are taken from the directory at the end, never from a file's own header (so a zip written to a pipe, with each size after its bytes, is read). Refused whole, with a sentence, before a caller writes anything: what is no zip or is cut short; a zip split, or of the 64-bit kind; one protected by a password; a file packed otherwise than stored or deflated; a name not in UTF-8; a path that would leave the folder (`..`, `.`, an empty part, a path from the root, a drive, a backslash); a path twice; two paths that differ only in capitals, a folder's among them; one path as a file and as a folder; a file that does not unpack to its length and its CRC; and a whole larger than the limit given, counted as it unpacks, so that a hundred megabytes of zeros claimed as one kilobyte stops at the limit. A small file whose own header alone is in the 64-bit way (as a cautious writer does) is an ordinary zip and is read.

**Tests** (`zip.node.test.ts`, under Node, with Python's `zipfile` as the reference; 15 tests). What is written is read back the same; is the same bytes twice; deflates what shrinks and stores what does not; is read by the reference, every name, byte, folder and moment. What the reference writes is read: stored; deflated, with folders' entries and a comment at the end; written to a pipe. Each refusal by an archive made for it, with its sentence. The CRC-32 by its known value.

**The build.** The module is in no page yet: step 3 is its first use, and the measure is taken there.

**Reason.** A dependency is added only where it saves real work; here the platform does the hard part, and what is left is small enough to hold whole in tests against a reference.

## 22 November 2026: What a run writes is brought into the project (release 0.2.2, step 2b)

**What was found, building Export project.** The plan of 0.2.2 said that a file a script writes with `export` "goes into the project in the browser's storage". It does not. The engine works on its own copy of the project, in the worker's memory; `export` and `save` write there, and the interface had only ever read back the figures it asked for itself. A visitor's saved frame or exported figure was in no pane, could not be taken out, and was gone when the tab closed. The plan's finding is corrected in `docs/releases/0.2.2.md`, and a step is added before Export project, which would otherwise have given a zip without anything a script wrote.

**What the specification says.** The Engine and Project Specification, section 2: `save` and `export` "write only under the project folder (`output/` by default)". In the browser the project's folder is the browser's storage. So this is the behaviour the specification already asks for, and no entry of the register is needed.

**Choice.** (1) *The worker* (`worker/src/written.rs`): the host gives the engine a file store of its own, which passes every call to the engine's store in memory and notes each path written; the note is cleared when a run begins, and the run's outcome names what was written and is still there, by its path from the project's folder, without the engine's own `.zeff/`. It depends on the engine's `FileSystem` trait alone, which is its public way in, and on nothing of how the engine's store keeps its times. A file the interface puts in is not noted. (2) *The interface* (`Workspace.#keepWritten`): after a run the visitor asked for (**Run**, a part of the script, a statement of the console line) each file named is read from the engine and written into the project, the language engine is told, and the Project pane is read again. Not after the runs the interface makes for itself (figures, a print laid out afresh, a variable's statistics, a condition of the data viewer): they run the same script and write nothing of the visitor's that his own run did not. A path under `.zemp/` is never taken from the engine.

**What it changes for a visitor.** A file a script writes appears under `output/` in the Project pane when the run ends, is kept with the project, and from steps 3 and 4 is in an exported zip and can be saved to the computer. A run that writes large files takes the time to copy them.

**Tests.** Native (`host.rs`): a run that exports a figure and saves a frame names both, in order; one that writes nothing names none; a file put in by the interface is not named; the next run names only its own; a run that stops at an error names what it wrote before; `.zeff/` is never named. The worker's messages: the outcome carries the names. Browser (`kept.spec`, with a browser that keeps its storage, in Chromium and WebKit): the files stand in the Project pane with their sizes; in the browser's storage each is what the engine wrote (the figure's size in points, the frame's CSV to the character); a second run at another size replaces the figure; a statement of the console line that saves a frame brings it; all are there after the page is loaded again.

**Reason.** The specification's own rule; and a project given to the computer must hold what its scripts made.

## 22 November 2026: Export project… (release 0.2.2, step 3)

**Choice.** **Project: export…** in ⌘K, and **Export project…** in the menu of a project's row on the start screen, which exports it without opening it (`Projects.peek`: no time of opening is noted, so the list keeps its order). What is typed is saved first. The zip is as question 5 was answered: `<the project's name>.zip` with one folder of that name, holding everything of the project but `.zemp/` and `.zeff/` (`src/project/export.ts`). Both of those are what `zeff new` keeps out of Git; `data/`, which it also keeps out of Git, is in the zip, for the zip is the visitor's copy of his work and not a repository. A folder that holds nothing is kept, so an empty `data/` comes back. The name of the file and of the folder in it is the project's name with the characters no computer's file may hold replaced by a hyphen. The same project at the same moment gives the same bytes.

**When it was exported is remembered** by the project's folder, in the browser's own small record beside the time it was opened (`zemp-exported`): step 6's reminder counts from it.

**The row's menu** (`src/app/RowMenu.svelte`) is made here and used again by the Project pane's rows from step 4: a button at the row's end named for its row ("Actions for Scratch"), a stop of the Tab key, which opens a list; the arrow keys, Home and End move through it; Escape, a press elsewhere, the Tab key or a change of the window's size close it; focus goes back to the button. An action that does not apply to a row is not in its list. It is a list in the page, not a dialog. The start screen's list of projects became a list of rows, each a button that opens the project and its menu beside it, since a button may not hold another.

**The download** is the browser's own (`src/app/save.ts`): the bytes are the page's, nothing is sent anywhere. What the screen did is said where a screen reader hears it: the status line in a project ("exported as Scratch.zip"), a line under the list on the start screen.

**Tests.** Unit (`export.test`, 8 tests): the one folder and what it holds; an empty folder kept; `.zemp/` and `.zeff/` left out and a visitor's own dot-file kept; the same bytes twice; the name made safe; the time remembered and listed; a project looked into without being opened; a folder as a zip (for step 4). Browser (`export.spec`, both browsers): from ⌘K, the downloaded file's name, its entries read back by this repository's reader and by Python's `zipfile` with every CRC tested, the script as typed a moment before, the file the run wrote, the manifest to the character, nothing of `.zemp/` or `.zeff/`, the script unchanged; from the start screen, by the mouse and by the keyboard alone, with the project not opened.

**Reason.** The owner's answer to question 5; the rest is what makes the zip a project the command line runs, and the control one a keyboard reaches.

## 22 November 2026: A file saved to the computer, and a folder as a zip (release 0.2.2, step 4)

**Choice.** Every row of the Project pane has the menu made at step 3, named for its row by its path ("Actions for output/figure.svg"). A file's has **Save a copy…**, which gives the file to the computer as it is, under its own name; a folder's has **Save as a zip…**, which gives a zip named for the folder and holding it under its name (`exportFolder`). What is typed is saved first, so a script saved is the script as it stands. The file shown is saved from ⌘K too ("File: save a copy of main.zeff"). The status line says what was saved. A file is given with no type of its own, so that the browser saves it and does not open it.

**What it gives with step 2b.** A table saved and a figure exported by a script can now be taken out of the browser, one at a time or as the whole `output` folder.

**The rows.** A row is now its button, or its plain line where the file is not one the editor opens, and its menu beside it; opening a menu folds and opens nothing.

**Tests.** Browser (`files.spec`, both browsers): a script saved is what was typed a moment before; a figure and a frame a run wrote are the engine's bytes; a data file of every byte value comes back as it went in; the file shown is saved from ⌘K; a folder saved by the keyboard alone (the button in focus, Enter, Escape giving the focus back, Enter on the item), its zip read by this repository's reader and by Python's `zipfile`; an empty folder is a zip of that folder.

**Reason.** The row of the plan; and what a script writes is the visitor's work as much as the script.

## 22 November 2026: A file being rewritten is not a file that is gone (found on GitHub at step 3)

**Corrected the same day: this was not the cause of the failure it was written for.** The entry "A change of the view is written though others follow it at once", below, gives the cause, found when the same test failed again with this mend in place. What follows was reasoned from one page kept from a failure, and the reasoning was wrong: the view state was not read as absent, it had never been written. The mend itself stays: the race it guards against is real (it was met in release 0.2 as a swap file listed beside a file being written), and its tests hold it. The paragraph "What was found" below is kept as it was written, as the record of a wrong diagnosis.

**What was found.** GitHub's run of step 3's commit failed step 2b's new test in Chromium: after the page was loaded again, the Project pane was closed, though it had been open, and the script's place was empty. The page kept from the failure shows the project open by its name, with the panes as a new project has them. The test loads the page again a moment after a statement of the console line, while the view state is being written. In Chromium a file being written is replaced when the write ends, and a read at that instant fails: the browser says the file is not found, or has changed since it was looked at. `OpfsFolder.read` took every failure for "no such file". So `.zemp/views.json` was read as absent, and the project opened with a new project's view. A script read at such an instant would have been taken for gone and not opened. Nothing in the storage is lost by it; the page shows less than is there, and the view state of that moment is then written over by the default. The fault is as old as release 0.1; this release's test, which loads the page again straight after a write, is the first to meet it.

**Choice.** A read that fails is asked for again where the folder still lists the file, or the swap file Chromium keeps beside one being written (`name.crswap`): a little later each time (25, 50, 75 ms and on), twelve tries, about two seconds in all. A file the folder does not list is gone, and said so at once, so that asking for a file that is not there costs one look at the folder and no wait. After the tries a file listed and never read is given as absent, as before: the page must open.

**Tests.** Unit (`opfs.test`, on a stand-in for the browser's handles, with the waits counted and not waited): read at once where nothing is in the way; read after three failures, the waits growing; read where only the swap file is listed; gone at once where the folder does not list it; given up after twelve tries. Browser: the test that found it (`kept.spec`, "what a run writes is brought into the project…"), which cannot make the instant happen at will, so the unit test is what holds the mend.

**Reason.** A project must open as it was left; and a reader of the page must never be shown an empty script for one that is there.

## 22 November 2026: An exported zip opened as a new project (release 0.2.2, step 5)

**Choice.** **Open a project's zip…** on the start screen: a file is chosen; it is read and proved whole by step 2's reader, the limit being the memory budget the engine gives a window of the browser (the smaller of 3.5 GB and half the memory the device reports; the Engine Specification, section 8.3, point 7) and 65,534 entries; then it is made into a project (`src/project/from-zip.ts`, `Projects.adopt`). The project's files may lie at the zip's top or, all of them, in one folder there, which is taken off: **Export project…** writes the second, and so does a folder zipped on a computer. A zip with no `zeff.toml` there is refused, in a sentence that says what a project's zip holds. Nothing is written until all of that holds, and if a file then cannot be written what was written is removed: there is the whole project or none of it.

**What is left out of what the zip holds.** What a computer's file manager adds beside the files (`__MACOSX/`, `.DS_Store`): a visitor who unpacks a project, works on it and zips it again on a Mac sends these without knowing. And `.zemp/` and `.zeff/`, the interface's and the engine's own, which an exported zip does not hold either: a view state from elsewhere is not taken on trust.

**The name.** The project takes the name its `zeff.toml` gives, or its file's name where the manifest gives none, with a number after it where a project of that name is here already, whatever the capitals, the Scratch project's name being always taken (`Scratch 2`). Where the name had to change, the manifest's line of the name is rewritten (`renamed`): its comment stays in its column where the new name leaves room, and every other character of the file is as it was. Step 9 renames a project by the same function. The project's folder in the browser's storage is the first free one for the name (`wages`, `wages-2`).

**Not a replication package.** No **Verify**, no first page, no engine pinned and loaded: those wait for the run record of Zeff 0.11.0 (#117). A project whose manifest pins another engine than this one opens as any project does here.

**Not built: a zip dropped on the window.** The specification has a replication package "chosen or dropped"; this is the choosing. Dropping can come with that package at 0.11.0.

**Tests.** Unit (`from-zip.test`, 12 tests): the one folder taken off, and not where `zeff.toml` is at the top; the file manager's files and the two own folders left out, a visitor's `.gitignore` kept; each zip with no project refused; the name's line rewritten with its comment's column, there and back to the character; a manifest with no name given one; a free name; the project written and listed; the number after a name taken, in the manifest too; the file's name where the manifest gives none; a write that fails leaving nothing; the limit. Browser (`open-zip.spec`, both browsers): a project exported and opened again is the same script, runs to the same output, holds the same files, and its manifest reads "Scratch 2" with the comment in its column; a project's folder zipped by Python's `zipfile`, with folders' entries and a file manager's files, opens and runs; a file that is no zip, a zip with no project, one with a path that leaves the project and one with two names differing in capitals are each refused in their sentence, with no project made.

**Reason.** The row of the plan and #117's paragraph; a project given to the computer must be able to come back.

## 22 November 2026: A change of the view is written though others follow it at once (found at step 5)

**What was found.** The test of what a run writes (step 2b) failed once on GitHub in Chromium, and once here in WebKit after the mend of the entry "A file being rewritten is not a file that is gone" was in: after the page was loaded again the Project pane, opened earlier in the test, was closed. A probe that followed the test's own steps sixteen times in each browser, and read the browser's storage before and after the page was loaded again, showed it every time: `.zemp/views.json` did not exist. The view state was written a fifth of a second after the last change, and every change put the writing off. In the test the changes follow one another (a pane opened, two runs that unfold their outputs, a statement of the console line) with no fifth of a second between them, so nothing had been written when the page was loaded again; where the test passed, some step had happened to take longer. A reader who opened a pane and went straight on working would have found it closed the next time. As old as the view state itself (release 0.1).

**The first diagnosis was wrong.** It was read off one page kept from one failure, and took a view state never written for one that could not be read. What settled it was reading the storage itself, in a probe that could be run until it showed the fault each time. Recorded for the next time: a page shows what the app made of the storage, not the storage.

**Choice.** `Workspace.#keep` writes a fifth of a second after the first change not yet written, however many follow; the writing takes the state as it then stands, so later changes are in it or in the next. A pane's edge being dragged is thus written five times a second while it moves, a file of a few hundred characters. And a page being left writes what waits (`pagehide`), as far as the browser lets a page that is going finish it; nothing relies on that.

**Tests.** Browser (`kept.spec`, "a change of the view is kept though others follow it at once, and the page is loaded again in the middle of them"): a pane opened, then a second of changes each within 60 ms of the last, then the page loaded again at once: the pane is open. It was run against the code as it was, where it fails in both browsers, and against the mend, where it passes.

**Reason.** What a reader sets should be there the next time, whatever he does in the fifth of a second after.

## 22 November 2026: The browser asked to keep the storage, and the reminder to export (release 0.2.2, step 6)

**The specification** (section 10; #117): "Zemp web asks the browser for persistent storage when the first project is created; when that is refused, or a project has not been exported for 30 days, a line in the status bar says so, with **Export project** in ⌘K, and nothing is exported without the user."

**Choice.** (1) *The asking* (`src/project/keeping.ts`, `App.svelte`): when a project is made here (a new project, a zip opened, the Scratch project) the browser is asked for persistent storage, the first time only, which a note in the browser's own small record remembers; at every opening what it has already agreed to is read, without asking. A browser that cannot be asked, or fails when asked, is one that may clear. (2) *Three cases*: the browser has agreed (`kept`); it keeps the projects but may clear them (`may-clear`); it gives the page no storage at all, so a project lasts until the tab is closed (`none`, a private window, and WebKit's test profile). (3) *The line*, in the status bar of a project, with **Export project…** beside it as a button: where the browser may clear, always, "the browser may clear this project · not exported yet" or "· exported today", "yesterday", "12 days ago"; where it keeps nothing, "this browser keeps no project after the tab is closed · …"; where it has agreed, nothing, until the project has not been exported for 30 days ("not exported for 41 days") or, never exported, is 30 days old ("not exported yet, 30 days after it was made"). The export it offers is the one of step 3, and nothing is exported unless the button, or ⌘K, is pressed. (4) *The start screen* says which case holds, after "Kept on this computer."

**When a project was made** is now kept by its folder, beside when it was opened and exported; a project made by a release before this is noted when it is first seen, so its 30 days count from then. A project removed is forgotten in all three records.

**What a reader will meet.** Most browsers do not agree to keep a site's storage on a first visit, and say so without asking the reader anything. So for most readers the line will stand in the status bar from the first project on. That is the specification's rule, and it is the truth of where the work is kept; the line is quiet, in the colour of the status bar's other words, and tells when the last copy was taken.

**Tests.** Unit (`keeping.test`, 9 tests): agreed already, and not asked again; asked when a project is made, agreeing and refusing; not asked otherwise; cannot be asked, fails when asked; no storage at all; each wording of the line; silent within 30 days; speaking on the day they are up, from the export or from the making; when a project was made, kept, first seen, forgotten. Browser (`keeping.spec`): with the browser's answer stood in for, since a test cannot make one agree: refusing, the start screen and the line say so, the browser is asked once and not again, the button exports and the line says "exported today" (in WebKit's test profile, which gives no storage, the third case's words); agreeing, the line is absent, appears 31 days on by the page's clock, goes with an export, and returns 31 days after it (Chromium; skipped in WebKit, whose test profile has no storage to keep, the third test skipped by design in the suite).

**Reason.** The specification's rule, built as it is written.

## 22 November 2026: What a reader set as the page was left is kept too (found at step 6)

**What was found.** The mend of the entry "A change of the view is written though others follow it at once" had a consequence of its own. A test of where the notes stand (`panes.spec`) closes the Notes pane, opens it again, and leaves the page within a few milliseconds. With the writing a fifth of a second after the first change, a writing already under way could catch the pane closed, and the opening that followed was lost with the page: the project opened next with Notes closed, and the test failed about four times in ten (ten in ten passed with the old timing, which lost both changes together and so happened to leave what stood before). Either way a change made in the last fifth of a second before a page is left was lost: with the old timing every such change, with the new one the last of them. A page that is being left cannot be relied on to finish a writing to the browser's file storage that it has begun.

**Choice** (`src/app/left.ts`, `Workspace.leave`). The browser's own small record (`localStorage`) is written at once and outlasts the page. As the page is left (`pagehide`) the view state is noted there, by the project's folder; the next opening of that project takes the note up in place of what the project holds, writes it to the project, and forgets it. A project still being opened notes nothing, having no view state of its own yet. Where the browser keeps no such record, things are as before. The writing a fifth of a second after a change stays: it is what keeps the view state where the page ends without being left (a browser that is killed).

**Tests.** Unit (`left.test`): noted and taken up once; each project's own; nothing where the record holds no note or not one; quiet where the browser keeps none. Browser (`kept.spec`, "a change of the view made as the page is left is kept…"): Notes closed and the page loaded again in the same breath shows it closed; panes changed in quick turns, the last as the page is left, stand as the reader left them; and the project's own file holds them a moment later. The test that showed the fault passes twenty times in twenty.

**Reason.** What a reader sets should be there the next time, to the last press.

## 22 November 2026: The operations on a project's files and folders (release 0.2.2, step 7)

**Choice** (`src/project/files.ts`; `Project` passes them on). A script made, empty, with `.zeff` after its name where the name lacks it; a folder made; a file added into any folder under its own name (`addData` is that, into `data/`); a file or a folder renamed or moved, which are one operation, a new path; duplicated beside itself under a name with "copy" in it, the first that is free (`clean copy.zeff`, `clean copy 2.zeff`); deleted, with the files that go counted.

**A move is a copy, checked, and then a removal.** The browser's storage has no moving of its own. So the copy is made and held to the original, every file read back and compared, and only then is the original removed: a tab closed half-way, or a storage that fills, leaves the original whole. A copy that cannot be finished is itself removed, and the reader is told the thing "is where it was", with the reason. A folder's files and the folders in it that hold nothing all go.

**The rules of a name, in one place.** One part of a path: no `/` and no `\`, not `.` or `..`, no control character, no space at an end, at most 120 characters. Not taken in its folder, and not differing from a neighbour only in capitals, since most computers cannot keep both and a project is meant to leave the browser; a change of capitals alone in a thing's own name is a rename and is allowed. A folder is not moved into itself. A file added from the computer keeps its name, with what a path cannot hold made a hyphen.

**What is fixed** (the points settled on 22 November; question 2): `zeff.toml`; the folders `scripts`, `functions` and `data`; `scripts/main.zeff`; and `.zemp/` and `.zeff/` with all they hold. None is renamed, moved or deleted, and nothing is made or put in the last two. What a fixed folder holds is free, and what is fixed can be copied: the copy is an ordinary file.

**Every refusal is a sentence that says what to do**, and nothing is changed by an operation that is refused.

**`ProjectError`** moved to a file of its own (`error.ts`), so that the operations and the projects can both use it without depending on each other in a circle; it is still given out by `projects.ts`.

**Tests.** Unit (`files.test`, 12 tests, on a folder in memory and on one that fails at a write the test names): the rules of a name; what is fixed; a script, a folder and a file made, in the project and in folders of it; each refusal, with its sentence, and nothing made by any of them; a file renamed and moved, a change of capitals alone; a folder moved with its empty folders; what is fixed, a place taken, a folder into itself and a thing not there refused; a move that fails at a file's write, and at a folder's second file, leaving the original whole and no copy; duplicates under free names, of files and of a folder; the count, and the deletions, with what is fixed and what is not there refused.

**Reason.** The row of the plan; and that an operation on a reader's files must never leave him with less than he had.

## 22 November 2026: New script, new folder, and files added into a folder (release 0.2.2, step 8a)

**Choice.** The Project pane's **+** is now the menu of step 3, named "Add to the project", with **New script**, **New folder** and **Add files…**; a folder's own menu has the same three, for itself, above **Save as a zip…** (none of them in the app's own folder or the engine's). From the pane's **+** a script is made in `scripts/`, a folder in the project, and files go into `data/`, as the **+** did before. The name is typed in a row where the new thing will stand, the folder unfolded if it was folded: Enter or **Create** makes it, Escape or **Cancel** makes nothing. A name that cannot be is refused under the row, in the sentence of step 7, and typing takes the sentence away. A script made is opened. Adding files writes no `import` (section 2): the reader writes it.

**What the engine is told.** A script made and a file added are given to the engine and to the language engine before their next use (`changed`); a folder that holds nothing is nothing to either.

**How the language engine's having the file is held.** The plan named "by a run that imports it and by completion". The language server of Zeff 0.8.0 completes no paths of files (its own account of completion names bindings, functions, datasets, arguments and a frame's variables), so the test is another: a variable the added file does not hold is underlined as it is typed, and one it holds is not, which the language engine can only know from the file. A run that imports the file holds that the engine has it.

**Tests.** Browser (`files.spec`, both browsers): the **+** lists its three; a script named in the row, a name taken refused in its sentence with nothing made, a free name made with `.zeff`, opened, marked in the tree, and run; a folder whose name differs from `data` only in capitals refused; a folder made, and a script made in it from the folder's own menu; Escape making nothing. By the keyboard alone: the **+** in focus, Enter, the arrow, Enter, the name typed; files added into the new folder through its menu, listed there and not under `data/`; a run that imports one of them; a misspelt variable of it underlined and the right one not; a second file whose name differs only in capitals refused; the pane's own **+** still adding into `data/`. The keys of the list (End, Home, the arrows going round) are held in the folder's test of step 4.

**Reason.** The row of the plan.

## 22 November 2026: A file renamed and moved, and the engine made to forget one file (release 0.2.2, step 8b)

**The engine first.** The engine works on its own copy of the project, in the worker's memory. Until now the only way to take a file out of that copy was to give the engine the whole project afresh, which makes a new project there and with it loses the frames of the last run: every rename would have emptied the Data place. And left alone, the engine would go on having the file under its old name, so that a script naming it would run in the browser and nowhere else. So the worker learns to forget: its own file store (`worker/src/written.rs`, of step 2b) keeps a list of the files that are gone, each still in the engine's store beneath and there for no call (not read, not listed, not a file) until it is written or put in again; a folder is removed outright, which the engine's store can do. A message `remove` carries it, `Engine.remove` asks it, and a session (`Session.gone`) has the engine forget what is gone before it is given what changed. The manifest is never forgotten. The frames of the last run are kept.

**Choice** (`Workspace.moveTo`, `ProjectTree.svelte`). **Rename…** and **Move to…** in the menu of a file that is not fixed (`zeff.toml` and `scripts/main.zeff` have neither), and for the file shown in ⌘K, which opens the Project pane at its row. Both are answered in the row itself. *Rename*: the name stands in a field with its ending left alone and the rest selected, so that what is typed takes the name's place; Enter renames, Escape leaves. *Move to…*: a list of the project's folders, without the one the file is in and without Zemp's own, "the project's own folder" among them; **Move** moves. A refusal is the sentence of step 7, under the row.

**What follows the file.** What is typed is saved first. Then everything the window keeps by the file's path is kept by its new one (`#repath`): the text open in the editor, its tab and whether it is the one shown, which outputs are unfolded, which folders are folded, the last run and its results. The engine and the language engine forget the old path and are given the new, and a script open in the editor is made known to the language server under its new path, the old one closed there.

**Scripts that name the old path are said, not rewritten.** As in R and Stata, and by the rule that no control of Zemp Lite writes a statement. Where a script's text holds the old path, the pane says under the tree that the path "is named in a line of the project's scripts, which is not changed", with each place as a link to its line, twenty at most, and **Dismiss**. It is a group that a screen reader hears when it appears, and not a second status line, of which the window has one.

**Tests.** Native (`host.rs`): a file forgotten is not read back and a script naming it fails; the frame the last run left is still given; its neighbours stand; put in again it is there; a file a run wrote is forgotten and written again; a folder goes with all it holds; the manifest, a path that is not there and one above the project are not forgotten. The worker's messages; the session (`session.test`: what is gone is forgotten before what changed is given, once; a file changed and then gone is not given again). Browser (`files.spec`, both browsers): a script made, run, a line typed and the rename asked for at once by the keyboard: the name's stem selected, a name taken refused, the rename made, the file open and marked under its new name with what was typed, its printed result and its note still there, a second run green, the saved copy the text as it stands; Escape; no such items for what is fixed; ⌘K opening the row. A data file moved: the list of folders, the status line, the place named with its line and gone to, the script unchanged; a run that still names the old path ends with an error, as `zeff run` would; mended, it runs; the language engine underlines a wrong variable of the file at its new place; a place taken refused; Cancel.

**Reason.** The row of the plan and its points 4 and 5; and that the browser's engine must hold the project as it is, no more and no less.

## 22 November 2026: A file duplicated and deleted (release 0.2.2, step 8c)

**Choice.** **Duplicate** and **Delete…** in a file's menu, between the moving and the saving, and for the file shown in ⌘K. *Duplicate* makes the copy at once, beside the file, under the first free name with "copy" in it; what is typed is saved first, so a script's copy is the script as it stands; the status line says the copy's name; the script shown stays shown. Anything of the reader's can be copied, the main script and the manifest among it, since the copy is an ordinary file. *Delete…* is asked once, in the row (the owner's answer to question 1): "Delete pay.csv? It cannot be brought back.", with **Delete** and **Keep**. **Keep** has the focus, so that the Enter key, pressed without thought, deletes nothing; Escape keeps too. What is fixed has no **Delete…**. Nothing is undone in 0.2.2: the browser's storage has no bin.

**What a deletion takes with it.** The file leaves the editor: where it was the script shown, the main script takes its place. The results of a script deleted go with it. The engine and the language engine forget the file (step 8b's forgetting). Where another script names it, the pane says which, with the line, as for a rename; the script is left as it is, and its own results stay on the page, being what its last run printed.

**The question is not a dialog.** It is a group in the row, named by its question, with two buttons: no window over the page, nothing that takes the keyboard away. The edition's rule of no dialog is about the method dialogs of Zemp Studio; this keeps to its spirit all the same.

**Safari and the Tab key.** Safari gives a button the Tab key only with Option held, unless its owner has set otherwise. The test that goes from **Keep** to **Delete** by the keyboard does so in WebKit with Option held, which is how a reader there does it.

**Tests.** Browser (`files.spec`, both browsers): the main script copied twice, the names free each time, the script shown unchanged with its results; a copy opened holds the text and runs; **Delete…** asks in the row, its words and its two buttons, **Keep** in focus; Enter on it, and Escape, delete nothing; **Delete** deletes, the main script takes the place, the deleted script's results are gone, the status line says what went; from ⌘K for the file shown. A data file a script names deleted by the keyboard alone: the script named with its line and unchanged, its results still there, the next run ending with the engine's error, the folder `data` with no **Delete…**.

**Reason.** The row of the plan and the owner's answer to question 1.

## 23 November 2026: A folder renamed, moved, duplicated and deleted; and a menu that stays in the window (release 0.2.2, step 8d)

**Choice.** A folder's menu has what a file's has, after its own three for making: **Rename…**, **Move to…**, **Duplicate**, **Delete…**, then **Save as a zip…**. The operations are step 7's and the workspace's are steps 8b's and 8c's, which were written for a path of either kind. A folder's name has no ending to leave alone, so all of it is selected to be typed over. **Move to…** offers neither the folder itself, nor a folder inside it, nor the one it is in. The question of a deletion says how many files go with the folder ("Delete sketches copy and the 3 files in it? It cannot be brought back."), and for a folder that holds nothing says only its name. The folders the engine knows by name (`scripts`, `functions`, `data`) have no **Rename…**, **Move to…** or **Delete…**; a copy of one can be made.

**What follows a folder.** Every file in it: a script open in the editor is held under its new path with its text and its results; the folders in it that are folded stay folded; the engine and the language engine forget the old folder whole and are given each file at its new place. A folder deleted takes with it the script shown, where that lay in it, and the main script takes its place.

**Found on GitHub: the keyboard a moment ahead of the menu.** GitHub's run of step 8b failed step 8a's keyboard test in Chromium: the menu was opened by Enter and the arrow keys pressed, and a folder was being named where files should have been chosen. The menu gave its first item the focus in a way that could come before the list was drawn, on a slow machine; with nothing in focus, the first arrow went to the first item and not past it. The focus is now given once the list is drawn (Svelte's `tick`), and the test waits to see it there, as a reader's eye does, before it presses on.

**Found on the way: a menu that left the window.** A row near the window's foot opened its list downward, off the screen, and the list's last items could not be reached; with a file's menu at one item, then three, it had not shown. The list now stands under its button where there is room for it and over the button where there is not, and where neither is enough it takes the larger of the two and scrolls within itself. It is always inside the window.

**Tests.** Browser (`files.spec`, both browsers): a folder made in `scripts` with a folder and two scripts and a file in it, one script open and run; renamed, its whole name selected; the files under the new name, the open script marked, its text and printed result as they were, the folder in it still folded, a second run green; moved to the project's own folder, the list offering no folder it may not go to; duplicated with all it holds; a folder that holds nothing asked about by name alone; one of three files asked about with their count, deleted, the status line saying what went, the script shown untouched; the folder of the script shown deleted, the main script shown, the results gone; the fixed folders' menus without the three. And a row's menu in a window 420 pixels high: under its button for a row high in the pane, over it for the lowest, inside the window both times, its last item pressed.

**Reason.** The row of the plan.

## 23 November 2026: A project renamed, duplicated and deleted, and the Scratch project's own items (release 0.2.2, step 9)

**Choice.** Each project's row of the start screen has the menu of step 3, now of four: **Rename…**, **Duplicate…**, **Export project…**, **Delete…**. Each is answered in the row. *Rename…*: the name stands in a field, all of it selected; the line of the name in `zeff.toml` is rewritten and every other character of the file left (`renamed`, of step 5). *Duplicate…*: a name is asked, "Wages copy" offered; every file of the project is copied into a folder of its own, the interface's view state with it, the manifest naming the copy; the whole copy or none. *Delete…*: asked once (question 1), "Delete Wages and the 2 files in it? It cannot be brought back.", with **Export project… first**, **Delete** and **Keep**; **Keep** has the focus, and Escape keeps. The export offered leaves the question standing, to be answered after it. What the screen did is said in the line under the list, which a screen reader hears.

**A project's name and its folder part company.** A project renamed keeps its folder in the browser's storage (the points settled on 22 November). So a name is now refused where another project *has it*, whatever the capitals, not where a folder of that spelling exists; and a new project, a copy and an opened zip each take the first free folder for their name (`wages`, `wages-2`). A name freed by a rename can be taken again. The sentence of the refusal names the project that is here, as it is written.

**The Scratch project** (question 4). Its menu is **Duplicate…**, **Export project…** and **Reset…**. It is not renamed: it is found by its name. **Duplicate…** is the one step by which its work becomes a named project, which the specification asks for (section 3). **Reset…** stands where **Delete…** would: after the same question, with the count of its files, what it holds is deleted and it is made again with its examples as a first visit has them.

**From ⌘K, for the project open:** **Project: rename…**, **Project: duplicate…**, **Project: delete…**, and in the Scratch project **Project: duplicate…** and **Project: reset…**. Each writes what is typed, closes the project, and opens the start screen with the question in the project's row: one place where a project is asked about, and a project is not deleted from inside itself.

**Tests.** Unit (`projects.test`, the five of "a project renamed, duplicated and deleted"): the manifest's line alone changed and the folder kept, the old name then free in a folder of its own; names refused, its own name in other capitals a rename, the Scratch project not renamed; a copy with all it holds, the view state among it, an empty folder kept, the original untouched; the whole copy or none; the count without the app's and the engine's own, and the reset. Browser (`projects.spec`, both browsers): a project renamed in its row, the Scratch project's name refused, opened under its new name with its script and a manifest changed in one line; duplicated, a name taken refused, the freed name taken; the copy runs; Escape. Deleted: the question with its count and its three buttons, Enter and Escape keeping, the export from the question, the deletion, the address that no longer opens it, the name taken anew, and the exported zip opened again. The Scratch project's three items, a copy of its work under the reader's name, the reset with its question, the copy untouched. And each from ⌘K, what was typed a moment before being kept.

**Reason.** The row of the plan and the owner's answers to questions 1 and 4.

## 23 November 2026: The words, the keyboard and the address (release 0.2.2, step 10)

**The row of the plan.** The start screen says how a project is taken out; every new control is a stop of the Tab key with a name, and a command of ⌘K where it acts on what is open; no text under 12.5 pixels and every pair of colours at 4.5 to 1, the menus open; the check after a deployment exports the Scratch project at the address and reads the zip.

**Choice.** (1) *The words.* The start screen's paragraph on where projects are kept ends, in both its cases: "To take a project out, as a zip saved on this computer, choose **Export project…** in its menu (⋯) in the list, or in ⌘K while it is open; **Open a project's zip…** opens it again, here or in another browser." (2) *Three commands that were missing.* What the Project pane's **+** makes had no command: **Project: new script…** and **Project: new folder…** open the pane with the row in which the name is typed (in `scripts`, and at the project's top), and **Project: add files…** asks the computer for files and puts them into `data`. For them the naming of a new script or folder moved from the pane into the workspace's state (`Workspace.making`), as the questions of a row are (`asking`), and ⌘K has a file chooser of its own, so that it works with the pane closed. (3) *⌘K lists first what holds the words as typed.* With those commands in the list, "new project" typed in ⌘K found **Project: new script…** before **New project…**: the palette listed every command that holds every word, in the commands' own order. It now puts first the commands that hold the words one after another as they were typed (`matching`), and keeps the order otherwise. Found by the test of 0.1 that makes a project from the palette.

**Tests.** Unit (`commands.test`): the order for "new project", "project new", one word. Browser, both browsers: `palette.spec`, one test through every menu, naming row and question of the Project pane and the start screen, each open: every control shown is a stop of the Tab key or an item of a menu (reached with the arrows, `files.spec`), and has a name; ⌘K has the commands of the Scratch project and its main script and not those they are refused, those of a script and a project of the reader's own, and each of the three new commands does what it says. `workspace.spec`, in the light theme and the dark: with each menu, naming row, refusal and question open, no text under 12.5 pixels and none fainter than 4.5 to 1 against what is painted behind it. The second is a new measure (`faintText` in the tests' support): `tokens.test` holds each text colour to the grounds it is meant for, and this one reads the page as painted, so a colour set on a ground it was not meant for is found; it was seen to fail when asked for 7 to 1. `page.spec`: the paragraph's words. At the address (`host.spec`): the Scratch project exported from ⌘K is `Scratch.zip`, read by this repository's reader (its four files and its empty `data`), and opened again from the start screen as "Scratch 2", which runs.

**Reason.** The row of the plan; the testing handbook's accessibility items; and a reader who works from the keyboard must not need the pointer for anything this release added.

## 23 November 2026: A test that read the page a moment too soon (release 0.2.2, step 10)

**Found.** GitHub's run of step 10's commit (2469d2a) failed one test of release 0.2 in WebKit, and passed everything else: "when the check refuses a script, the results of the run before stay on the page" (`margin.spec`). At its end the whole script is written anew and run, and the test read what the page prints once, at the instant the run was said to be in step; the editor had not yet drawn the last output, so the last figure's description was missing from what was read. Nothing of step 10 touches it, and on this Mac it passed in the whole routine and twice more in both browsers.

**Choice.** The test reads the page until it holds what the run before printed (`expect.poll`), as the other tests of what a run prints do. What it asserts is unchanged: the same text, whole.

**Reason.** The editor draws its outputs a moment after the run ends; a test must wait for the page it reads. The same kind of slip as the one mended on 22 November in `wholeScript`.

## 23 November 2026: A test that asked for the file chooser as it pressed the key (release 0.2.2, step 10)

**Found.** GitHub's run of the commit after (1ffedbe), which changed one line of another test, failed one test of step 8a in Chromium and passed everything else: "by the keyboard alone a folder is made and files are added into it" (`files.spec`). The page kept from the failure shows the app as it should be after Enter on **Add files…**: the menu closed and the focus back on the row's button. The test was still waiting for the computer's file chooser, which it had begun to listen for in the same instant as it pressed Enter. The same test had passed on GitHub in the five runs before, and here.

**Choice.** The test begins to listen for the chooser before it opens the menu, and presses Enter after. What it asserts is unchanged. The cause is taken to be the test's: the test tool takes over the chooser only once it has been told to listen, and a key pressed in that instant can open the browser's own chooser, which no test sees. It is not shown by a failure brought about on purpose: the old form did not fail here in any trial. If the test fails again in this place, the fault is the app's and is looked for there.

**Reason.** A reader's Enter on **Add files…** runs the item at once, in the key's own turn, which is what a browser asks before it shows a chooser; nothing in the app waits between the key and the chooser.

## 23 November 2026: The reminder left the console no room in a narrow window (release 0.2.2, step 11)

**Found** by eye at the pre-release look, in pictures taken at the address. In the status bar the reminder of step 6 stands between the console's field and the keys. At 1,200 pixels, the narrowest window Zemp Lite lays out, it left the field 146 pixels in Chromium ("the browser may clear this project · not exported yet", which is what most first visitors see) and 39 pixels where the browser keeps nothing: the field's own hint was cut short, and a statement could hardly be typed in it. No test held the field's width.

**Choice** (`ConsoleLine.svelte`). The console's field keeps at least 240 pixels, whatever else the line holds; the reminder gives way before it, cut short with an ellipsis, its whole text then its title. And in a window under 1,440 pixels the keys ("⌘↵ run · ⌘K") are left out while the reminder stands: the top bar names both, beside Run and in the search box. With that the shorter reminder stands whole at 1,200 pixels.

**Tests.** Browser (`keeping.spec`, both browsers): at 1,200 pixels with the reminder standing the field is at least 240 pixels wide, before and after a run, nothing runs past the window's edge, the shorter reminder is whole, the line's title is its whole text and **Export project…** is there; at 1,600 pixels the keys stand beside it. The test of 0.2 that holds the status bar to one line in the design's order (`margin.spec`) now reads the line at both widths: the keys among its parts in the wide window, and in the narrower one only where no reminder stands.

**Reason.** The console is where a reader tries a statement; a reminder must not take its place. Features are frozen at this step, and this is a fault of the release's own making, mended before it is released.

## 23 November 2026: Release 0.2.2 is closed

**The owner's word:** "Release 0.2.2".

**The routine at the close.** Here, on the release's own tree, which differs from the commit before it in the version and the documents alone: format, lint, types, the edition check, the Rust checks, 31 native tests, 18 message tests, the measure, the nine sample projects identical, 271 unit tests, and the browser tests whole in Chromium. In WebKit all passed but five, the five that need the mouse (`console.spec` 95, `data.spec` 107 and 301, `language.spec` 67 and 114): at that hour this Mac's WebKit took no mouse, as it has at times since 0.1 (the tests' own probe found it so and four more tests stood aside by design); run again at once they failed the same way. The same five had passed here an hour before on the same code, and pass on GitHub. So the order of the release was changed to keep its promise: the commit "Release 0.2.2" was pushed without its tag, GitHub ran it whole in both browsers, and only when that was green was the commit tagged and the release published. On GitHub: green in both browsers on the commit before the release (`e894167`), which was deployed and checked at the address, and on the release's own. At the address, as a first visitor, in Chromium and in WebKit: a project made, a script and a data file added, renamed and moved, the project exported, its zip run by the released `zeff run` 0.8.0, the project deleted, opened again from its zip, and run; the new screens looked at by eye in both themes, which found the one fault mended at step 11.

**Not done, and said so in the notes.** The reader test (owed at Zeff 0.9.0 by the owner's decision at 0.2.1) and the checks by hand (a real keyboard, VoiceOver, Safari itself). The cause of the occasional wait before ⌘↵ on GitHub's machine in Chromium is still not found.

**The registers.** They are the Zeff repository's. The review is left for it in the shared notes (`zemp-lite-0.2.2-release-review-for-zeff.md`): #208 built as decided, with the owner's five answers; **Open folder…** and the replication package left for later under it; R4's figures; R10 answered as far as a way out of the browser goes; a browser's storage named as not a safe place; two things an engine could offer that Zemp Lite now does around it (what a run wrote, and a path told gone). No catalogued function shipped, so the catalogue's status column is not touched.

**The release.** Version 0.2.2 in `package.json`, `worker/Cargo.toml` and their lock files; the commit "Release 0.2.2"; the tag `v0.2.2`; a GitHub release marked a pre-release, as 0.2 and 0.2.1 were, carrying `docs/releases/0.2.2-notes.md`.

**What comes next for Zemp Lite** is not begun: the next row of section 15 of the Zemp Specification waits for the engine it names, and for the owner's "Start release".

## 23 November 2026: Paper for `.typ` files moves into Zemp 0.3, with Typst fetched on first use (#172, option A)

**The owner's ruling**, given in the coordinating session and passed to this one by it. He was asked: "Shall Paper start at Zemp 0.3, with Typst fetched on first use?" His answer, word for word: "Yes, as planned".

**What was decided.** Open decision #172 is decided as its option A: Typst inside Zemp is a module of Zemp's own, about 7 MB, fetched the first time a paper is opened and never part of the start bundle, built with a copy of the hyphenation crate that holds only the 33 languages under permissive licences. And Paper comes in three stages:

1. **At Zemp 0.3, with Zeff 0.9.0:** Paper for `.typ` files. The source and the live page side by side; a click on the page finds the source; an outline; tables and figures come from scripts through `export` (`.typ` and SVG) and are refreshed by Run; the PDF set by Typst in the browser, the same bytes everywhere; **Export script with output** as PDF.
2. **At Zemp 0.4, with Zeff 0.10.0:** the settings file beside the paper (#124), `refs.bib` with citations and cross-references checked as they are typed, and the Article template.
3. **After 1.0, unchanged:** `.zmd` with Zeff chunks.

**The specification.** The register and the Zemp Specification (sections 8 and 15) are the Zeff repository's, and the Zeff 0.9.0 session is entering the ruling there with the change logged. At the time of this entry it has not landed: the register committed there still shows #172 open. The copy in `docs/spec/` here is brought to that commit when it lands, each file taken from the commit and compared byte for byte, as was done for 0.2.2 (the entry of 22 November on Zeff 3159c99). Nothing in `docs/spec/` is changed by this entry.

**What this session does with it, and when.** Nothing of 0.3 is begun: a release is opened by the owner's "Start release", and 0.3 stands on Zeff 0.9.0, which is not yet released. When 0.3 is opened, stage 1 is planned in its checklist, and its first step is the spike of the Typst module, `[engine]`, which settles four things before anything is built on it: the licences of everything linked and shipped, the default font of the Article template (New Computer Modern) among them; the built size as it travels, compressed; the time to set a page in the browser; and the PDF's bytes against those of the desktop Typst for the same document.

**Still the owner's, from 0.2.2:** the reader test and the checks by hand.

**Reason.** The owner's ruling. The spike comes first because each of the four could change the plan: a licence that cannot ship, a module too large to fetch, a page too slow to keep live, or bytes that differ from the desktop's would each have to be known before the place is designed around them.

## 23 November 2026: Files chosen while an earlier choice was being written went into the wrong folder (found after release 0.2.2)

**Found.** GitHub's run of the commit after the release (`ab9a8f3`, which changed two documents and no code) failed one test in Chromium, the same test of step 8a that failed once on 23 November before the release ("by the keyboard alone a folder is made and files are added into it", `files.spec`), this time at its last lines: a file chosen with the pane's own chooser, for `data/`, was not in `data/`. The entry of that day said that a second failure in this place would be taken as the app's and looked for there. It is the app's.

**The fault** (`ProjectTree.svelte`, in the app since step 8a, and so in the released 0.2.2). When files are chosen the pane wrote them and only afterwards emptied its chooser and set the folder for the next choice back to `data`. A second choice made while the first was still being written therefore went into the first choice's folder; and the emptying of the chooser, when the first finished, could cut the second choice short, since the browser's list of chosen files is emptied with it. A reader meets it only by choosing files twice in quick succession, the first lot large enough to take a while: then the second lot lands in the first's folder, or part of it is not added. Nothing on the computer is harmed, and the pane shows where each file went. The chooser of ⌘K, added at step 10, emptied itself after the wait in the same way.

**Choice.** Both choosers take the list of files, and the pane the folder they were chosen for, before anything waits; the chooser is emptied and the folder set back at once. Each choice is then its own.

**Tests.** Browser (`files.spec`, both browsers): a large file and a small one chosen for a new folder, and at once a file chosen for `data/`: each is where it was sent, none in the other's folder, nothing refused. Before the mend it failed in both browsers in each of six trials; with it, it passes. The test that found the fault is unchanged.

**The first failure of that test** (23 November, before the release) was at another line, where the test waited for the computer's chooser to open. That one is still taken to be the test's, as recorded then; it is not shown to be the same fault, and nothing was being written at that point of the test.

**The release.** The tag `v0.2.2` stands on the commit before this; the mend is on the main branch, and so in the hosted alpha, which is built from it and still shows 0.2.2. The notes in the repository say so under the known issues, and so do the notes published with the GitHub release, which were brought to the repository's on the owner's word the same day ("Yes, add it"): the one item added, nothing else changed. No release is opened for it: that is the owner's to say.

**Reason.** A promise in the record is kept: the second failure was looked for in the app, and it was there.

## 23 November 2026: The specification's copy is brought to Zeff 635f19f, where release 0.2.3 stands

**What was entered there**, by the Zeff session on the owner's word in it ("Yes, enter 0.2.3"): the register's entries #209 (what the Variables pane shows for each kind of variable, due at the plan of Zemp 0.3), #210 (symbolic data, due at 1.0.0) and #211 (the Help place redesigned, decided on four drafts of a mockup kept outside the repositories, and its first stage placed); the row "0.2.3 | 0.8.0" of section 15 of the Zemp Specification, and a clause in the Help row of its section 7; the line in Zeff's `docs/spec_changes.md`.

**Choice.** `docs/spec/` is the Zeff repository's at commit 635f19f, each of its ten files taken from the commit, not from that repository's working folder, and compared byte for byte. Six differ from the copy of 3159c99: the register and the Zemp Specification, by the entries above; the catalogue, the Language Reference, the Engine Specification and the sample script, by the work of Zeff 0.9.0 since (`n_chars`, `row_number`, the sections of a script, and others), none of which Zemp Lite on Zeff 0.8.0 reads. The ruling on Paper of the same day (#172) is not yet entered there; the copy is brought up again when it is.

**Reason.** The specification is the authority, and a release is planned from its row: the copy must hold the row of 0.2.3 before its plan is written.

## 23 November 2026: Release 0.2.3 opened (step 1)

**The owner's word:** "Start release zemp-lite 0.2.3", and, to the plan and its three questions, "Go, as recommended". Each answer is his to overturn.

**His answers, as recommended.**

1. **R and Stata names in search** are found from the page's _Coming from R or Stata_ where it has one, and from the catalogue's `equivalent` column for every function; a match says where it was found.
2. **Home shows the names alone**, in columns under each package's heading; a function's one line is shown when the pointer or the keyboard rests on its name, on the package's page, and in search.
3. **The thirteen pages of Using Zemp Lite** are drafted in the steps from the app as it is, their pictures made from the app in the light theme; the thirteen are put to him to read before the release (step 9b) and changed on his word.

**What the reading found** is in `docs/releases/0.2.3.md`: the Help place keeps one page and no history; the worker, which builds the released engine in, can read the registry's packages, functions, summaries, datasets and the catalogue's `equivalent` through its public interface; the codes by family are given already; the engine has no one-line description of a package, and none is written here; 106 of the 250 pages of 0.8.0 have their comparison with R and Stata; the browser's own Back and Forward keys are settled at step 3.

**Choices of this step.** Version `0.2.3-dev` in `package.json`, `worker/Cargo.toml` and their lock files. Nothing of the app changes.

**Reason.** The owner's decisions.

## 23 November 2026: the check after a deployment waits for the build to arrive whole

**Found.** The deployment of the commit that opened 0.2.3 (52a0332) was reported failed: `tools/check-host.mjs` said that neither the worker nor the engine's WebAssembly was found from the page. The build had been sent whole; the check looked one second after the host said "deployment complete", when the files a script names were still answered with the page, as files not yet there. The same check, run from here some minutes later, passed at both addresses. It had happened once before, on 21 November, at the alpha's address.

**Choice.** Where neither the worker nor the WebAssembly is found, the build has not arrived whole and the check looks again, every 5 seconds, for a minute at most; then it reports what the last look found. Every other lack (a header missing, a file not kept, a "not modified" answer without its headers) fails as before at the first look that finds the build whole, and a build that never arrives fails after the minute, with the same two sentences.

**Reason.** A fault of timing in the check, not of the host or the build. Nothing is weakened: the conditions are unchanged, and only the one sign of a build still arriving is waited for. Tried against a stand-in host of the local build: whole at once (passes at the first look), arriving after 12 seconds (passes at the fourth), never arriving (fails after 60 seconds).

## 23 November 2026: the index of the help, from the worker (release 0.2.3, step 2)

**Choice.** A message of the worker, `helpIndex`, which needs no project, answers one line of JSON (`worker/src/index.rs`, `help_index`): the engine's version; `packages`, the registry's `packages_shipped` in the tiers' order, each with its `tier` and its `functions` in the order `zeff help <package>` lists them, each with its `name`, its `summary` (the page's one line) and its `names`; and `datasets`, each with its `name`, `title` and `summary`. Zeff 0.8.0 gives 255 functions in 10 packages and 4 datasets, 68 kB of JSON. A name a package has twice (a function of a frame and a function of a plot: `plot`, `histogram`, `density` and `boxplot` in `plot`) is listed once, where it is first printed, with the names of both; a name of two packages (`summary`, `min`) is listed in each.

**The R and Stata names** (question 1, as the owner answered it). Each is `{of, name, shown, from}`: the language (`R` or `Stata`), what a reader types (`feols`), how the source writes it (`fixest::feols()`), and which gave it: `page`, the table under _Coming from R or Stata_, or `catalogue`, the `equivalent` cell. The page's names come first; the catalogue's follow where the page did not give them; a name is kept once for each language. Both sources are prose and code mixed, so the names are read by rules, the same for every function:

- _R:_ every function called (`lm(`), with its package where one is written (`fixest::feols(`, and `car::deltaMethod` without brackets); every operator between percent signs (`%in%`); in the catalogue, an item between commas that is one bare name (`pnorm`, a package such as `haven`), and for "`dlnorm` family" the four functions of the distribution (`dlnorm`, `plnorm`, `qlnorm`, `rlnorm`); in a page's cell, the cell itself where it is one name (`pi`).
- _Stata:_ every function called (`inlist(`), and the first word of every command. A command begins the text, follows a semicolon, or follows "or", "then", "and", "after". In the catalogue, which lists commands between commas ("regress, reghdfe"), it follows every comma too; in a page's cell, which writes a statement ("tabulate x, missing"; "bysort g: gen s = sum(x)"), it follows a colon and never a plain comma, after which Stata writes options.
- _Both:_ nothing is read inside quotes or a Stata macro; a name of one letter is left out (in the examples it is an argument far more often than a function), unless a package is written before it (`fixest::i()`); a cell that says there is none ("no single function", "None built in") gives nothing; "Same name in R and Stata" is the function's own name in both.
- _The catalogue's languages:_ a piece between semicolons is of R until the word `Stata` stands in it, and of Stata from there until the word `R`. A piece that names neither is of R, as a package's function is, unless it is one bare word after a piece of Stata ("Stata estat firststage, …; ivreg2; weakivtest").

The rules are generous on purpose: a name too many is a match low in a list, a name missed is a reader who does not find the function (R10). What they are known to read amiss: an option of Stata written after a comma in the catalogue is taken for a command ("tabulate, chi2"; "summarize, detail"); "local n : word count" gives `word`; a pattern (`scale_x_*()`, `as.*`, `d*`), an index (`x[[1]]`), a returned value (`e(N)`, `r(table)`, `t$statistic`) and the time-series operators (`L.`, `D.`) give nothing. Step 6 ranks a match by an R or a Stata name below a match by a name or a title.

**Where the names are read.** In the worker, not in the interface: the message carries the names ready, as the checklist asks, and the reading is tested beside the registry it reads (9 tests of the rules in `worker/src/index.rs`; 4 of the index in `worker/tests/host.rs`, against the catalogue and against what the released `zeff help <package>` printed, kept in `tests/scripts/packages/`).

**A dependency named.** `zeff-registry`, the engine's own kernel crate (Apache-2.0), at the commit of `v0.8.0` as the other Zeff crates: the table of a page is of its type `Block`, which the worker must name. The engine links it already, and `worker/Cargo.lock` gains only the line of the dependency.

**Found: three packages have no page of their own.** `zeff help text`, `zeff help plot` and `zeff help datasets` print the page of the _function_ of that name (`text` and `plot` of the `plot` package, `datasets` of `datasets`), since `zeff help` looks for a function before a package; so the list of those three packages is printed by no command of 0.8.0. The plan's finding 4 said a package's page is `zeff help <package>`'s print; it is corrected, and step 5a sets a package's page from the index (the same names and one lines, in the same order) for every package alike. For the Zeff session: a way to ask for a package by name where a function has it (noted in `docs/progress.md`).

**The interface.** `Engine.helpIndex()` and the language worker's, which a run never holds up; the workspace asks the first time the Help place is shown and keeps the answer (`Workspace.indexHelp`, `helpIndex`; `src/help/once.ts`, which forgets an asking that failed so that the next asks again). Nothing on the screen changes at this step.

**The measure (R4).** The worker is 2,928.5 kB compressed, 7.0 kB more than at step 1 (2,921.5 kB), of 5,000 kB. The cold start read 120 to 259 ms at this step against 55.7 ms at step 1; the unchanged worker of step 1, built again and measured in the same minutes, read 174 ms, while two test runs of the Zeff repository held two processors: the difference is the machine's, not the change's. The limit is 1,000 ms.

**Reason.** The row of 0.2.3 and #211: Home, Topics and search are all drawn from one list of what this engine runs, in the engine's words.

## 23 November 2026: the history of the Help place (release 0.2.3, step 3a)

**The step split.** Step 3 (Back, Forward, Home and the trail) was too large for one session: a trail whose every step is a link needs pages that do not exist yet (a package's page for `plot`, `text` and `datasets`, which `zeff help` cannot print; a page of the codes by family). So the checklist has 3a, the history with its three buttons, its keys and the mouse (done here), and 3b, the trail and the pages its steps open.

**Choice.** The pages of Help this reader opened are a history (`src/help/history.ts`, pure, 8 unit tests): a stop is Home, a name (what `zeff help <name>` prints) or a code; a page opened follows the one shown and drops what lay forward; the page already shown is not entered again; past 200 pages the oldest is forgotten. `Workspace.helpHistory` holds it for the life of the window; nothing of it is kept with the project. A page gone back to is read from the engine afresh, so that the page of a function of the project follows its script; where two pages are asked for in quick succession, the later one stands.

**Where the history begins.** With the first page shown: Home where Help is opened with no page asked for, and the page itself where F1 or **Explain** opens Help the first time; **Back** is then greyed, as in a browser's new tab, and Home is one press away. The buttons go through what the reader opened, and the reader did not open Home.

**The buttons** stand at the head of the place, after the link of the left pane, as the mockup draws them: **Back** and **Forward** (arrows, named for a screen reader, saying on resting where they go: "Back: reg"), disabled where there is nowhere to go; **Home**, with its word, lit and marked as the current page while one is there. Home shows the sentence the place had with no page open until step 4 gives it the index. The page's name stays in the bar until the trail takes its place at 3b.

**The keys and the mouse (finding 6).** While the Help place is shown, ⌘[ and ⌘] (Ctrl with a bracket on other keyboards) and the mouse's fourth and fifth buttons go back and forward through Help's own history, and the page keeps them from the browser (`preventDefault` at the key, and at the press, the release and the click of a side button). The other way, an entry of the browser's own history for each page of Help, was not taken: the browser's Back would then also be the way out of the app from Help's first page, a press in the Script place would move Help unseen, and the address would have to carry Help's page. Outside Help these keys and buttons are the browser's, as before; so is the browser's own toolbar everywhere. **Help: back** and **Help: forward** in ⌘K come at step 10, as planned.

**Tested.** Five browser tests in both engines (`tests/browser/help-history.spec.ts`): Home lit, the buttons greyed at either end and saying where they go; a page from the field, from a link of the right pane, from F1 and from **Explain**'s code; the branch dropped and a page not doubled; the place kept when one leaves Help and returns; ⌘[ and ⌘] with the cursor in the field, each kept from the browser, more presses than pages; the three buttons from the keyboard alone (Safari gives a button the Tab key with Option held); the side buttons as events in both engines and, in Chromium, as the mouse sends them, the address unchanged. Not kept: where a page was scrolled to when one goes back to it; it opens at its top.

**Reason.** #211, part 3: a help system is read by jumping, so Back and Forward go through the reader's own path, and nothing a reader does in Help takes them out of the app.

## 23 November 2026: the trail of the Help place, and the pages its steps open (release 0.2.3, step 3b)

**Choice.** A trail stands in the bar of the Help place, where the page's name stood, after **Home**: where the page is, each step before the last a link, the last the page itself (`src/help/trail.ts`, worked out from the index of the help and the codes by family, both the engine's):

- a function: _Help › Packages › stats › t_test_; a name two packages have names both, side by side, each a link (_Help › Packages › data · results › summary_); a shipped dataset stands under `datasets`;
- a package: _Help › Packages › stats_;
- a code: _Help › Errors and warnings › Z01xx › Z0101_, the family by its pattern as the engine names it, which is short and exact, with what the family is of on the page it opens;
- a name the index does not know (a function of a later release, a name mistyped): _Help › a_learning_, over what the engine says of it;
- Home: _Help_ alone.

**Help** and **Packages** both open Home: in this stage Home is the index of functions by package, so it is the page of the packages too; at stage 2 of #211, when Home becomes the index of methods, **Packages** needs a page of its own. A name of the engine's (a package, a function, a family, a code) is set in the code's type, the words in the app's.

**A package's page** is set from the index of step 2 for every package alike (`src/help/pages.ts`, `src/help/ListPage.svelte`), as #211, item 7, draws it without the two parts that wait for the engine (a package's one line, and the methods that use it): the package's name; "package · tier 1" and "14 functions in Zeff 0.8.0"; its functions in the engine's order, each a link with its one line; under `datasets`, the four shipped datasets after its two functions, under the heading **Datasets**. It is a place of the history apart from the function of the same name: `plot`, `text` and `datasets` typed in the field open the function, as `zeff help` does, and the function's trail has its package one step back; a name that is a package's alone (`stats`, `regress`) opens the package. The engine's print of a package (`zeff help stats`) is no longer shown; the seven it prints are held to the same names and one lines in the same order by a test.

**The codes by family** are a page, **Errors and warnings**: every family the engine lists (12, with 144 codes at 0.8.0), its pattern and what it is of as a heading, each code a link with its title; the Outline pane lists the families. A family's step of a trail opens the page at that family's heading; it is one page, shown from different places, and each place is a stop of the history. The worker's message `codes`, there since 0.2.1 and unused, is now asked for with the index and kept (`Workspace.helpCodes`).

**A page and its trail come together.** The page shown is kept with the stop it is of (`Workspace.help.stop`), set when the page has been read, so that a trail never stands over the page before it. The index and the codes are asked for before the first page is shown.

**Known.** A function of the project's own with the name of a package that has no function of that name (`fn regress`) opens the package's page from F1, not its own; none of the samples has one, and it is left until a reader meets it. In a window narrower than the 1,200 pixels the app is laid out for, the field gives way first and then the page's own name, cut at its end.

**Words that are Zemp's.** "Packages", "Errors and warnings", "Datasets", "package", and the counts ("14 functions in Zeff 0.8.0", "144 codes", "12 families"): labels of the place, as "Outline" and "Related functions" are. Every name, one line, family and title is the engine's.

**Tested.** Unit: the trail of each kind of page, a name of two packages, a package and the function of its name, a dataset, an unknown name, a code with and without its family; the two lists (11 tests, `src/help/trail.test.ts`). The worker's `codes` under Node. Browser, both engines (`tests/browser/help-trail.spec.ts`, 5 tests): each step of a trail opens its page and goes into the history; the pages of `stats`, `results` and `regress` row for row what the released `zeff help` prints; `plot` the function and `plot` the package; `datasets` with its datasets; the 12 families and 144 codes, a family's step at its heading; the bar at 1,200 and 1,000 pixels; 12.5 pixels and 4.5 to 1 in both themes; the keyboard alone.

**Reason.** #211, part 3 and item 7; and step 2's finding that three packages have no page the engine prints.

## 23 November 2026: the check after a deployment looks again for any lack, not one

**Found.** The deployment of step 3b's commit (2eb7df7) was reported failed: two seconds after the host said it was done, the style sheet asked for a second time was answered whole (200) where a browser that has it is answered "not modified" (304). Run from here some minutes later, the check passed at both addresses. It is the fault of this morning in another form: a place of the host that had only just been given the build. The mend of this morning waited only where the worker or the WebAssembly was not found.

**Choice.** Where a look finds anything lacking, the check looks again, every 5 seconds, for a minute at most, and reports what the last look found.

**Reason.** In the first seconds after a deployment the check cannot tell a host still being given the build from a host at fault, whatever the lack is; a minute later it can. A fault of the host or of the build (a header missing, a file not kept, a "not modified" answer without its headers) is there at every look and fails as before, a minute later than it did. Nothing of what is checked changes. Tried against the stand-in host of the local build: whole at once, arriving after 12 seconds, never arriving (fails after the minute).

## 23 November 2026: Home, the Index of functions (release 0.2.3, step 4)

**Choice.** Home, the page Help starts on and **Home** returns to, is the **Index of functions** (`src/help/HomePage.svelte`), set from the index of step 2: the title; under it "Zeff 0.8.0 · 255 functions in 10 packages"; then each package the engine ships, in the tiers' order, a heading with the package's name (a link to its page) and its count, and its functions as links, in the engine's order, in as many columns as the middle has room for (three at 1,200 pixels with both panes open, more with them closed); under `datasets`, after its two functions, the four shipped datasets under **Datasets**. Only what this engine runs is listed. The Outline pane lists the packages, each going to its place, until it becomes Topics at step 5a.

**The names alone, and the one line on resting** (question 2, as the owner answered it). A function's one line, the engine's, is shown in a small box under its name while the pointer rests on it (after a third of a second) or the Tab key does (at once); it goes when the pointer or the key moves on and at Escape, follows its name if the page scrolls, and is tied to the name for a screen reader. It is the app's own box, not the browser's, which shows nothing for the keyboard.

**The counts.** A name two packages have (`summary` of `data` and of `results`) is listed under each and counted in each, as each package's own count has it: 255 is the sum of the ten counts, where the engine has 250 different names. A name a package has twice (`plot`, `histogram`, `density` and `boxplot` of `plot`) is one name, as in the index.

**Before the index is there.** Until the worker has given the index (a moment, the first time Help is shown), and where it cannot, Home shows the sentence it had: how a page is opened by F1, by Explain and by the field.

**A command of ⌘K:** **Help: index of functions**, which opens Home from any place, as a page of the history.

**Tested** (`tests/browser/help-home.spec.ts`, 6 tests in both engines): the title, the line of counts, the ten headings with their counts; the functions of `core`, `data`, `stats` and `regress` name for name what the released `zeff help` prints; the datasets; no function of 0.9.0 or of the roadmap; every one of the 259 names opened in turn, each giving the engine's page headed by that name; a package's heading opening its page; the one line by the pointer and by the keyboard, under its name and inside the window; three columns at 1,200 pixels with both panes, more with them closed, no name cut and nothing sideways at 1,000; 12.5 pixels and 4.5 to 1 in both themes, the box of the one line too; the command.

**Reason.** The row of 0.2.3: "Home an Index of functions by package until the methods arrive with the engine"; #211, part 1: Home lists only what the engine in use can run.

## 23 November 2026: the Topics pane and its sections (release 0.2.3, step 5a)

**Choice.** The left pane of the Help place is **Topics** (it was **Outline**): the link over it, its heading with its ×, and its command of ⌘K (**Help: show Topics**, **Help: hide Topics**) say so, from the one table of the panes (`src/app/panes.ts`). It holds sections that fold, each headed by a button with its mark (▾ open, ▸ folded), its words and its count (`src/help/TopicsPane.svelte`):

- **On this page**, where the page open has sections: what the Outline pane held, each section going to its place, the one in view marked. Home has none. It stands first so that nothing the pane did before is lost at this step; step 5b puts the page's neighbours over it and **‹ All topics** beside them.
- **Packages** (10): each package the engine ships, in its order, with its count; a click opens the package's page, and the package whose page is shown is marked.
- **Errors and warnings** (144): the 12 families as the engine lists them, each with its pattern, what it is of and its count; a family folds to its codes, each with its title, a click opening the code's page, the code shown marked.
- **Using Zemp Lite** is not listed until its pages exist (step 8).

**As they first stand:** the three sections open, every family folded to its name (144 codes unfolded would bury the pane). **Kept with the project:** which sections and families the reader folded or unfolded, as the part `help.topics` of `.zemp/views.json`, each by its key (`page`, `packages`, `codes`, `codes:Z01xx`) with whether it is open; a key the file does not name stands as it first does (`topicOpen`).

**The view state is of version 4.** The pane of Help is `panes.help.topics`. A file of 0.2.1 or 0.2.2, which says `panes.help.outline`, is read with the reader's choice carried over: a project whose Outline pane of Help was closed opens with Topics closed. An earlier build that reads a file of this one finds no `outline` and opens the pane, and keeps `help` as a part it does not know.

**Found and mended: a project left in Help opened in it empty.** The index of the help was asked for when the Help button was pressed; a project reloaded while Help was the place shown never pressed it, and came back with Home blank and, now, Topics without its sections. The Help place asks for its index and takes its stand on Home when it comes on the screen, however it came (`Workspace.readyHelp`). The test of what is kept reloads the page in Help.

**A row rested on.** The count and the mark of a row are set in the faintest ink, which on the darker ground a row takes under the pointer stood at 4.47 to 1; under the pointer they are one step stronger. Found by the test of the pane as painted.

**Tested.** Unit (`src/app/views.test.ts`): the old choice carried over, both ways, and gone when written back; the folded sections written, read and defaulted; a damaged part passed over. Browser, both engines (`tests/browser/help-topics.spec.ts`, 5 tests): the heads with their counts; a section and a family folded and unfolded by the mouse and by Enter and Space; what is folded standing after the Script place and back; each of the 10 packages and each of the 144 codes pressed in turn, each opening the engine's page, the row marked; **On this page** first, its sections as the Outline pane's tests had them; the pane closed by its ×, opened by its link and by ⌘K, the middle wider by the pane; 12.5 pixels and 4.5 to 1 in both themes; nothing off the pane's side. In `kept.spec.ts`: what is folded after a reload, and a project written as 0.2.2 left it, its Outline pane closed, opening with Topics closed.

**Reason.** The row of 0.2.3 and #211, items 4 and 9: the left pane lists what there is to read, in sections that fold, and is opened and closed as every pane is (#203).

## 23 November 2026: Topics beside a page (release 0.2.3, step 5b)

**Choice.** Beside a page that has neighbours the Topics pane holds, in place of the packages and the codes (`src/help/around.ts`, `src/help/TopicsPane.svelte`):

- **‹ All topics**, at its head;
- what the page stands in, as a heading with its count, and its neighbours under it, each a link, the page open marked and brought into view: beside a function, its package (the heading a link to the package's page) with the package's functions, a function's one line shown on resting; beside a shipped dataset, `datasets` with its two functions and, under **Datasets**, the four datasets; beside a package's page, its own functions, none marked, the heading plain; beside a code, its family (its pattern and what it is of, a link to the codes at that family) with the family's codes and their titles;
- **On this page**, the page's sections, as before, folding as before.

A name two packages have (`summary` of `data` and of `results`) has both beside it, each with the name marked. Home, the codes by family and a name the index does not know have nothing beside them, and the pane keeps to its sections.

**‹ All topics** returns the pane to its sections (On this page, Packages, Errors and warnings) without leaving the page: the page, the trail and the history are as they were. The next page opened has its neighbours beside it again. There is no button from the sections back to the neighbours of the same page: the package or the code open is marked in the sections, and any page opened brings its neighbours.

**The neighbours keep to a box of their own.** The plan and the mockup put the neighbours over **On this page**; a package has up to 71 functions, where the mockup's topics had five or ten methods, and a list of that length would push the page's own sections, the pane's commonest use, out of sight. So the neighbours scroll inside a box of at most 38 hundredths of the window's height (two packages share it), the page open brought to its middle, and **On this page** stays in view under it.

**Tested.** Unit (`src/help/around.test.ts`, 6 tests): each kind of page, a name of two packages, a package and the function of its name, a dataset, a code, and the pages with nothing beside them. Browser, both engines (`tests/browser/help-topics.spec.ts`, now 6 tests): the neighbours of a function with the open one marked, a neighbour pressed and gone back from, the package's head, All topics and the page unchanged, On this page folded across pages; both packages of `summary`, a function far down `core` in view with the page's sections, a dataset, a code and its family's head; each of the 10 packages from the sections and each of the 144 codes from beside its family, every page the engine's; the pane as painted beside a code, beside a function and in its sections, in both themes; All topics and a neighbour from the keyboard alone.

**Reason.** #211, item 4: beside a page the reader sees where it sits and has the pages around it one click away; and the sections are one press away without losing the page.

## 23 November 2026: what the search of Help finds, and in what order (release 0.2.3, step 6)

**Choice.** `src/help/search.ts`, a module with no screen yet (the list under the field is step 7): `entriesOf` makes what is searched from the index of the help, the codes by family and the pages of Using Zemp Lite (none until step 8), and `search` answers what was typed. It runs in the browser on what the engine has given; no request leaves the page.

**What is searched.** Each function once, as it is one page: a name two packages have (`min`, `max`, `append`, `quantile`, `summary`) with both packages, the first one's one line and the R and Stata names of both; 250 functions at 0.8.0. Each package (its line "14 functions", there being no one line of a package yet). Each shipped dataset, each code with its title, each page of the app by its title.

**The rules, in the order #211 sets (part 4), best first, from the second letter typed:**

1. a name typed exactly, whatever the capitals: a function's, a package's, a dataset's, a code, a page's title;
2. a name beginning with what is typed;
3. a word beginning with it: of a name after its first (`test` in `t_test`, `normal` in `dist.normal`), then of a title or a one line;
4. an R or a Stata name: one typed exactly, then one begun; typed as the name (`feols`) or as its source writes it (`fixest::feols`), with or without the brackets of a call;
5. a code begun (`W02`);
6. from the fourth letter, a name one key's slip away (a letter wrong, missing or added, or two changed over), of a function, a package, a dataset or a code.

A match is entered once, by the best rule that finds it, with why it matched where that is not its name: "R lm()", "Stata regress", as the source writes it; and the word of the name or the one line that matched, for the list to mark. Up to eight matches.

**Choices the register leaves open.**

- _A part of a name_ is counted with "a word of a method's name" of #211, before a word of a one line: `test` finds the tests by their names before the functions whose lines mention a test.
- _A code typed exactly_ is a name typed exactly (rule 1); only a code begun waits for rule 5.
- _A slip is not offered beside a name typed exactly._ `W0202` typed is that code, and `W0201`, one key away, is not a guess worth a place.
- _Ties_ within a rule: by the name as a dictionary has it, and for one name by its kind (function, package, dataset, code, page), so `plot` gives the function and then the package. The same letters give the same list, in whatever order the entries are held.
- _Two places kept for R and Stata names typed exactly._ The words of one lines are the commonest match and the weakest, and with eight places they crowded the better evidence out: `table` gave the function `table` and seven matches by a word of a one line or a title, and not `tabulate`, which is R's `table()`. Where more than eight are found, the one lines give up two places at the most to R and Stata names typed exactly. The order shown stays the order of the rules; no name gives up a place. This keeps #211's order and its purpose ("so a reader finds `reg` by the name they know").
- _Names of one letter_ (`E`, `n`) are not searched for, the list opening at the second letter; the field opens them by name with Enter, as before.

**Nothing found** is never an empty answer: the sentence "Nothing here is called or described by “xtreg”. The nearest names:" with up to three names of functions, packages or datasets, nearer first (one slip away for a word of up to four letters, two from the fifth; `xtreg` gives `ivreg` and `reg`); or, where no name is near, "… Try a function's name, a word of what it does, an R or a Stata name, or a code." The sentences are Zemp's words.

**Tested.** Unit (`src/help/search.test.ts`, 22 tests): what is searched; each rule by itself; the order between the rules, with a code begun and a slip; a match entered once; ties, and the same list from the entries turned about; eight at the most; the two places kept, one, none, and never from a name; nothing found, near and far; the measure of slips. On the whole index of Zeff 0.8.0 as the worker gives it (`src/help/search.node.test.ts`, 7 tests): every function, package, dataset and code found first by its own name; 25 names of R and of Stata each finding its function with why (`lm`, `feols`, `t.test`, `ttest`, `left_join`, `mutate`, `xtset`, `rnorm`, `geom_point`, `%in%` and others); a name begun, a part, a word, a code begun, a slip; `table` still finding `tabulate`; `xtreg`; and every keystroke of twenty words (169 different beginnings) answered in under a sixtieth of a second, each timed three times and its best time taken, since another program on the machine can make a timing longer and never shorter (the first form of the test, one timing each, failed once at 42 ms while the whole suite ran beside it).

**Reason.** The row of 0.2.3 and #211, part 4; R10: a reader who cannot find a function by the name they know is a reader lost.

## 23 November 2026: the suggestions under the field of the Help place's bar (release 0.2.3, step 7)

**Choice.** The field of the Help place's bar (`src/help/SearchField.svelte`) is the one that was there, as the owner asked, now a combobox: from the second letter typed a list opens under it with what step 6 finds, refreshed at each key. Each match is a row: what it is (function, package, dataset, code), its name, for a function its package (both, for a name of two), its one line with the word that matched in bold where it matched by a word, and under it why it matched where that is not its name ("matched R lm()", "matched Stata ttest"). Where nothing is found the list holds the sentence of step 6 and, under it, the nearest names as rows of the same kind.

**The keys.** ↓ marks the first match and then moves down, to the last and no further; ↑ moves up, and from the first to none marked; ↵ opens the one marked. With none marked ↵ opens the page of the name or the code as typed, as the field did before (a code in either case); so a name typed whole and entered opens its page whatever the list offers, and the names of one letter (`E`, `n`) are still opened. Esc closes the list and keeps what was typed; a key opens it again. `/` puts the cursor in the field from anywhere in the Help place that is not itself a field, and is a letter when typed in one. The pointer marks the row it rests on and a click opens it. Leaving the field closes the list. A page opened from the list is a page of the history as any other; the field is left empty.

**The Open button is gone:** ↵ does what it did, and the mockup's field has none. The field's own words: "Search functions, codes, R and Stata names", with a `/` at its right; to a screen reader it is "Search Help: a function, a package, a dataset, a code, or an R or Stata name", a combobox that controls the list "What was found", whose rows are options, the marked one told through the field (`aria-activedescendant`), the sentence of nothing found a status.

**The list waits for the index.** Typed in the moment before the worker has given the index (the first time Help is shown), the field would have answered "Nothing here is called…" of an index it had not read. The list stays closed until the index is there, and then answers. Found on the first picture taken of it.

**Two refinements of step 6, found on the engine's own index.**

- _`lm` found `anova` before `reg`_ (R writes `anova(lm())`, and ties went by name). Among the functions an R or a Stata name finds, the one that has it earlier among its own names now comes first: `lm` is the first R name of `reg` and the fifth of `anova`.
- _`ttest` found `test` beside `t_test`_, as a slip of one key. A slip is not offered beside a name typed exactly; that now holds of R's and Stata's names as of the engine's: `ttest` is Stata's name, not `test` mistyped.

**Tested.** Browser, both engines (`tests/browser/help-search.spec.ts`, 7 tests): one letter opens nothing, the second does; `lm`, `ttest`, `W02`, `regg`, a word of a one line (`kolmo`, marked), a name of two packages, a package beside the function of its name, a dataset; a match opened by ↵ and by the mouse, each into the history, the field emptied; nothing found, near (`xtreg`) and far, a nearest name opened; every key named above, with the cursor staying in the field; `/` from the page and from a button, and as a letter; typed before the index arrives; no request made while five words are typed and a match is opened; the list inside the window and under its field at 1,200 and at 1,000 pixels; the roles and names; 12.5 pixels and 4.5 to 1 in both themes. Unit: two tests more for the refinements (`src/help/search.test.ts`, 23; `search.node.test.ts`, 7). The older tests of Help type in the same field and enter, unchanged but for its role.

**Reason.** The row of 0.2.3 and #211, part 4, with the owner's word that the search is the field already in the bar.

## 24 November 2026: the frame of the app's own pages, Using Zemp Lite (release 0.2.3, step 8a)

**The step split.** Step 8 was the frame of the pages and their pictures made by a script; it is 8a, the frame with the first two pages (done here), and 8b, the pictures. Two pages were written at 8a because a frame cannot be shown, or a link from one page to another tested, without them; 9a and 9b have the eleven that remain (six and five).

**Where the pages are kept, and how they are written.** Each page is a text file of this repository, `src/using/pages/<name>.md`, in a small part of Markdown, so that it reads as a page wherever it is opened and Prettier keeps it tidy: `# Title`; the first paragraph, the page's one line, in plain words; `## Heading`; paragraphs; lists, plain (`- `) or numbered (`1. `), an indented line going on with its item; a picture, `![words for a screen reader](its-name)`. Within a line: `**a control**` as the screen names it; `` `code` ``; `<kbd>a key</kbd>`; and a link, `[to another page](its-name)`, `[to a function](help:reg)`, `[to a package](package:stats)`, `[to a code](code:W0201)`. Nothing else: no link out of the app, no heading below `##`, no HTML but the key.

**The reader** (`src/using/read.ts`) reads a page into its parts, and any mark it does not know, or that is not closed, is an error that names its line; a page with a slip is not half shown. The tests read every page there is, so a slip is found before it is shipped.

**The list of the pages** (`src/using/pages.ts`) is kept by hand: the name of each file, its title and its one line, in the order the pages are read. It is what the Topics pane, the trail and the search need at once; a test holds each entry to what its own file begins with, and the list to the files there are. The text of a page is not in the app's first load: each is a file of the build (about 0.9 kB compressed), fetched when its page is first opened, and a test watches that it is so.

**In the Help place** the pages are pages as any other: a kind of stop of the history (`using`, with the page's name, or none for the list of them); the trail _Help › Using Zemp Lite › Finding help_, whose middle step opens a list of the pages with their one lines; a section of Topics, **Using Zemp Lite**, with its count, and beside a page all of them with the open one marked; found by search as the kind "page", by a title begun or a word of a title or a one line; set in the type of the engine's pages (`src/using/UsingPage.svelte`), a control in bold, a key as a key, a link to the engine's page in the code's type. The Topics section lists the pages there are (two now), not the thirteen to come.

**The words are Zemp's,** the one exception #211 makes to the rule that every word of Help is the engine's; the list page says so ("on the app itself, in Zemp's own words"). Getting started and Finding help are drafted from the app as it is, short, in plain words, and are put to the owner with the rest at step 9b (question 3).

**The build, measured (R4).** The app's first load: the script 217.2 kB compressed (213.9 kB at step 7; the reader, the page and the list are 3.3 kB), the style sheet 10.8 kB (10.6 kB). The two pages are files of their own, 0.87 and 0.82 kB compressed, fetched when opened. The worker is unchanged.

**Tested.** Unit (`src/using/read.test.ts`, 9 tests): each kind of part; the pieces of a line; a paragraph of several lines and Windows' line ends; twelve slips, each named with its line; the list held to the files; links only to pages there are. Browser, both engines (`tests/browser/help-using.spec.ts`, 6 tests): a page opened from Topics, its title, one line, headings, lists, controls, keys and code, and every letter of it its file's; links to another page, a function and a code, each into the history; found by search; the trail and the list of pages; a page's text fetched on opening and once; 12.5 pixels and 4.5 to 1 in both themes; a link from the keyboard alone.

**Reason.** #211, item 9: how the app is used is the app's to say, kept with the app and changed with it.

## 24 November 2026: the routine is run with the display awake

**Found.** The routine of step 8a failed here on seven tests of WebKit, five of them in parts of the app the step does not touch (the console line, the data viewer, completion): every one a test that needs the mouse where it is aimed, or the pointer to rest on something. The display of this Mac had gone dark (it sleeps after two minutes, and it was past midnight), and while it is dark the WebKit of the test tool does not take the mouse. With the display woken and kept awake the seven passed, and then the whole suite, 455 tests in both browsers. It is the fault noted at the close of 0.2.2 ("the five tests that need the mouse, which this Mac's WebKit did not take at the close"), whose cause was not then known. GitHub's machines have no such display and were never affected; there a mouse that does not land is an error of the test tool's probe, as before.

**Choice.** On this Mac the routine is run with the display kept awake for as long as it runs: `caffeinate -d -u npm run routine` (a tool of macOS that holds the display on while the command runs and changes no setting). Nothing in the repository changes; no test is skipped or weakened.

**Reason.** A failure of the machine's, not of the app or the tests; and a routine that fails at night for no fault of the work would teach its reader to distrust it.

## 24 November 2026: the pictures of the app's own pages (release 0.2.3, step 8b)

**Choice.** A page of Using Zemp Lite shows a picture of the screen where its text has `![words](name)`: the file `src/using/pictures/<name>.webp`, drawn as wide as the page's column allows and never wider than it was taken, with an edge to set it off in either theme, its words those a screen reader says. The picture's place is kept before it arrives (its size is known), so the page does not jump.

**Made by a script, not by hand** (finding 7): `npm run pictures` builds the interface, serves it as the browser tests do, and runs `tools/pictures/pictures.spec.ts` in Chromium, where each picture has a scene: the steps a reader would take to the screen it shows (the Scratch project opened and run; `lm` typed in the search field of Help). The screen is taken in the light theme, in a window of 1,200 by 750 pixels, the narrowest the app is laid out for, and written as WebP, compressed by the test browser itself (a canvas), so that no tool is added to the repository; Safari, Chrome and the web views of the desktop app all show WebP. The scenes use the fixtures of the browser tests. The pictures are committed; they are made afresh when the screen they show has changed, and before a release (added to step 11). They are no part of the routine, and are not held byte for byte: a browser on another machine draws its letters a little differently.

**One size, and how sharp.** Every picture is 1,200 by 750, taken at one pixel to the point. A page shows it at 760 points at the widest, so on a screen of two pixels to the point it has about 1.6 pixels to the point, sharp enough to read the words of the screen, at half the bytes of a picture taken at two.

**Loaded when its page is opened.** The app's first load carries where each picture is (a short address for each) and none of the pictures; the browser fetches a picture when the page that shows it is on the screen and the picture is near. A test watches the requests: none for a picture until its page is opened, then that page's alone.

**Held to the pages** by a unit test: every picture a page names is a file there is, with words enough to say what it shows; no picture is left that no page shows; each page has its picture.

**The build, measured (R4).** The two pictures are 52.6 and 55.3 kB. The app's first load: the script 217.4 kB compressed (217.2 kB at step 8a), the style sheet 10.8 kB. Thirteen pictures of this size would be about 0.7 MB of the build, none of it in the first load. The worker is unchanged.

**Found by the test of the picture's place:** its edge made it two pixels wider than its column; the edge is now counted in its width.

**Tested.** Unit (`src/using/read.test.ts`, one test more). Browser, both engines (`tests/browser/help-using.spec.ts`, one test more and the two of the themes extended): no picture asked for with the app, Help and Home on the screen; opened, the page's picture arrives as it was taken (1,200 by 750) with its words; no wider than its column with the panes open, with them closed and at 1,000 pixels, its shape kept, nothing pushed sideways; the other page's picture fetched when that page is opened; on the page with its edge in both themes.

**Reason.** #211, item 9: "a picture of the screen stands where a method has its example"; finding 7: a picture taken by hand goes stale with each release.

## 24 November 2026: six pages more of Using Zemp Lite, and the test of the controls they name (release 0.2.3, step 9a)

**The pages**, drafted from the app as it is (question 3), each short, in plain words, with its picture: **Projects, scripts and files**; **Running a script**; **The notes beside each statement**; **Sections and the outline**; **The Data place**; **The Plots place**. With Getting started first and Finding help last they are eight of the thirteen; the order in Topics is the order they are read. What each says was taken from the tests of the place it describes, which state in plain words what the app does, and from the screen itself.

**Every control a page names is looked for on the screen** (`tests/browser/using-controls.spec.ts`; finding 7). A page names a control in bold, as the screen names it. The test reads each page from its file, takes the controls it names, brings the app to the screens that page speaks of (the screen of projects, a project with its panes and menus open, a run, the Data and Plots places, Help), and looks for each name among what the controls there are called: by a screen reader, in their own words, or on resting. A name is there whole, or as the words a longer name begins with ("Projects ▾"). A page with no screens in the test fails, so a new page cannot be added without them. A control that the app renames or drops now fails the page that names it, in both engines.

**What the test found at once:** the page said every file's menu has **Move to…**; the main script's has not, since what Zeff opens by name keeps its name and place. The page now says so.

**Corrected in Getting started:** the whole script is run by ⌘⇧↵; ⌘↵, with the cursor in the script, runs the statement at the cursor. The page said ⌘↵.

**Left unnamed on purpose:** Stop (the Run button reads so only while a run goes) and the arrow that runs a section (shown when the pointer or the Tab key rests on the section) are described in words, not in bold: a name in bold is one the test can find standing on the screen.

**The pictures:** eight now, each of its page's place as a reader comes to it (the Project pane; the commands that run; the notes with every output folded; the Outline pane; the Data place; the Plots place), 33 to 58 kB, 407 kB together, none in the first load; the first load's script is 218.1 kB compressed (217.4 kB at step 8b), the six entries of the list of pages.

**Tested.** The controls of the eight pages on their screens (9 tests in both engines). The tests of step 8a and 8b now run over all eight pages: each opens from Topics set in type, with its picture arrived as taken, at 12.5 pixels and 4.5 to 1 in both themes. Unit: each page read, held to the list, its links and its picture.

**Reason.** Finding 7 of the plan: a page that names a control is checked by a test to name one that is on the screen, so that the pages cannot fall behind the app unnoticed.

## 24 November 2026: the last five pages of Using Zemp Lite, and the keys held to the app (release 0.2.3, step 9b)

**The pages**, drafted as the eight before them: **Commands with ⌘K**; **Keyboard shortcuts**; **Exporting and opening a project**; **Where the work is kept**; **Reporting a problem**. The thirteen of #211, item 9, are all written, in the order they are read: Getting started first, the places of the app, Finding help, and then these five. Each has its picture (the list of commands; the console line with a statement run in it; the menu of a project's row; the screen of projects; the report of a script that fails).

**The page of keyboard shortcuts is held to the app** by a unit test (`src/using/shortcuts.node.test.ts`), both ways as far as can be: every key the page lists is named in the test with a test of the browser that presses that key and watches the app answer, by its file and its title, which must be there; the page's keys and the test's are the same set, so that neither can gain or lose a key alone; and every key the script's own editor is given (`Mod-Enter`, `Shift-Mod-Enter`, `Alt-Enter`, `F1`, read from `Editor.svelte`) is on the page. A key of the app that is neither the editor's nor yet on the page is not found by this; the page is read against the code at each release (#211, item 12).

**What the pages say of the engine** was taken from it: the report holds what `zeff report-bug` says it holds, in its own first lines (statements of the script, the names and types of the variables, the names of the files they were read from, no rows of data, and a message may name a value).

**The owner's reading is moved** from this step to a step of its own, 9e: on 24 November 2026 the coordinating session passed the owner's change of the Help place's layout (#211, item 13), which changes what several pictures show; it is step 9c; the check of his standing rule that the pages agree with the engine (#211, item 12) is step 9d; and the pages are put to him at step 9e, when both are done and the pictures are made again.

**The pictures:** thirteen, 34 to 63 kB, 679 kB together, none in the first load.

**Tested.** Unit: the three tests of the keys; each page read, held to the list, its links and its picture (13 pages). Browser, both engines: the controls each of the thirteen pages names, on its screens; each page opened from Topics with its picture, at 12.5 pixels and 4.5 to 1 in both themes; found by search by a title begun and by a word of a one line.

**Reason.** #211, item 9; and the plan's own rule for the page of shortcuts, that its list be held by a test to the shortcuts the app has.

## 24 November 2026: The specification's copy is brought to Zeff 58c3c2d, where the owner's layout of Help stands

**What came.** On 24 November 2026 the coordinating session passed two changes the owner made to the Help place of 0.2.3 after seeing it as step 5b left it: "remove "related functions" move search bar to right end, Move "on this pane" to the right pane", and "Also I want to remove "Help" from right to "Home"". They are recorded in the Zeff repository as item 13 of #211 (commits 8caf4c4 and 58c3c2d), with the row of 0.2.3 in section 15 of the Zemp Specification and the Help row of section 7 amended; items 11 (a Run button under each example, at Zemp 0.3) and 12 (the owner's standing rule that each release's Help agrees with the engine it carries, checked at the build, in force from 0.2.3) were added since the last copy.

**Checked before acting.** A message from another session is not the owner's word by itself. Both commits were read in the Zeff repository through Git alone (`git log`, `git show`), on its main branch as pushed, under the owner's name, before anything was changed here; `~/dev/zeff` was not touched.

**Choice.** `docs/spec/` is the Zeff repository's at commit 58c3c2d, each file taken from the commit and compared byte for byte. Four differ from the copy of 635f19f: the register and the Zemp Specification, by the entries above (and #212 to #214, of the engine); the testing handbook and the Language Reference, by the work of Zeff 0.9.0, none of which Zemp Lite on Zeff 0.8.0 reads.

**Reason.** The specification is the authority, and a step is built from what it says.

## 24 November 2026: the layout of Help as the owner changed it (release 0.2.3, step 9c)

**Choice,** as #211, item 13, has it:

- **The right pane of Help is On this page**: the sections of the page open, each going to its place, the one in view marked, as the Outline pane of 0.2.1 and the Topics pane of step 5a held them. It is opened and closed by its own link, the last thing of the bar, and by its ×; ⌘K has **Help: show On this page** and **Help: hide On this page**.
- **Related functions is removed**: the pane, its link, its command, and the asking of each related function's first line. A page's own **See also** keeps its links, as before. `relatedOf`, which only the pane used, is gone with its test.
- **Topics no longer holds the page's sections.** It holds its three sections that fold, and beside a page the page's neighbours with **‹ All topics**. With the sections gone the neighbours have the pane: each holder's list is as tall as 72 hundredths of the window (two packages share it), the page open brought into view.
- **The search field stands at the right end of the bar**, after Back, Forward, Home and the trail, with nothing after it but the link of the right pane. It was already there; a test now holds the order.
- **The trail no longer begins with the word Help.** It begins with the first step under Home: _Packages › stats › t_test_, _Errors and warnings › Z01xx › Z0101_, _Using Zemp Lite › Finding help_; a name the index does not know is its own name alone. **On Home there is no trail**: Home's button, marked, says where one is.

**What a list shows at the right.** The register says a list, "such as a package's page or Home", has no sections, and the pane says so: "This page has no sections." That is taken for every page that is a list: a package's page (the heading **Datasets** on that of `datasets` too), the codes by family, the list of the pages of Using Zemp Lite, and Home. The families of the codes are reached from Topics and from the trail's step, which still opens the codes at a family's heading. `partsOf`, which gave a list's parts to the pane, is gone with its tests.

**The view state** stays of version 4, which no release has carried: the panes of Help are `topics` and `page`. A file of 0.2.1 or 0.2.2, which says `outline` and `related`, is read with both choices carried over: a reader who had closed Related functions has the right pane closed. The key `page` of the folded sections of Topics is no longer read.

**The pages of Using Zemp Lite:** Finding help says where the page's sections are; nothing else in the thirteen spoke of what changed. Every picture was made again (`npm run pictures`), seven of them changed: those that show Help, and those whose run carries its time of day.

**Tested.** Unit: the trail of each kind of page without the word, and none on Home (12 tests); the view state, both old choices carried and the old keys gone when written back. Browser, both engines: the sections at the right, marked and gone to, on a function's page, a code's and a page of the app's own; "This page has no sections." on Home, a package's page, the codes and a name the engine has no page for; no pane, link or command called Related functions, and See also still a list of links, each opening its page; Topics beside a page with its neighbours and nothing of the page's sections; the trail beginning with its first step, never with Help, and absent on Home; the bar's order on Home, on a page, at 1,000 pixels and with the right pane closed; a project of 0.2.2 opening with its choices kept. The older tests of the outline, of the related functions and of the trail were rewritten to the new places; none was dropped but the one of the pane that is gone.

**Reason.** The owner's decision of 24 November 2026, #211, item 13.

## 24 November 2026: the pages Zemp keeps, held to the engine and to the app (release 0.2.3, step 9d)

**The rule** (#211, item 12; the owner, 24 November 2026: "you must update the help pages (including codes and figures) as per the zeff engine"): at every release the pages Zemp keeps agree with the engine the release carries; the build fails where they do not. In force from this release.

**Choice.** A page of Using Zemp Lite gives code between backticks, and every such piece is held in one of five ways; a piece held in none fails the build, so nothing can be written into a page that no test reads (`src/using/held.ts` lists the pieces by page; the two tests go through every page).

1. _A name of the engine's_ (a function, a package, a dataset, a code) needs no entry: it is looked for in the index of the engine the worker carries, under that name. A link to the engine's page (`help:`, `package:`, `code:`) is held the same way.
2. _What a page says the search finds_ ("`lm` and `reghdfe` both find `reg`"): searched for on that engine's own index, and the function found.
3. _A command of ⌘K_: read from the list of commands in the running app, by its name, or by the words it begins with (`Open file:`).
4. _What a page quotes from the screen_ (what a note says, `wages Frame · 15,571 × 13`; how a result stands to the script, `edited · not run`, `stale`, `not run`, `failed`, `running…`, `waiting`; the file `zeff.toml`; a section's comment; `saved`): each has a scene, which the browser's test makes in the app, in both engines, and the piece is read among the words the window shows. Where the piece is what the reader types (a condition of the Data place, `year == 2012`; `run` in the list of commands; a subsection's comment), the scene types it and looks at what the engine and the app answer: the rows kept and their count, the commands listed, the subsection in the Outline pane.
5. _A word of the command line or of a project's files_ which the app has no screen to show (`zeff run`, `zeff help`): listed with why, and read by a person when the engine changes.

**The pictures** are the third part of the rule: made again from the running app of each release, by `npm run pictures`, in the pre-release routine (step 11).

**What it does not reach.** A sentence of prose that says what the app does, with no code and no control named in it, is held by no test; it is read against the app at each release, and the owner reads the thirteen at step 9e. The controls a page names in bold are held by the test of step 9a.

**Tested.** Unit, on the engine as the worker carries it (`src/using/engine.node.test.ts`, 4 tests): the links of every page; every piece of code of every page held; nothing listed that a page no longer gives; the four things the search is said to find. Browser, both engines (`tests/browser/using-engine.spec.ts`, 12 tests): the ten scenes, each with the pieces the pages quote from it, and none made for nothing; the commands the pages name (twenty-one namings, nineteen commands), each in the list.

**Reason.** #211, item 12: no release ships a page that the engine it carries would contradict.

## 24 November 2026: the owner has read the thirteen pages of Using Zemp Lite (release 0.2.3, step 9e)

**The owner's word:** put the thirteen pages to read (question 3 of the plan, as he answered it), he answered: "The pages stand as they are".

**Choice.** No page is changed and no picture is made again for this step. The pages are those of steps 8a, 9a and 9b, as corrected at 9c for the layout of Help; their pictures are those made at 9c, and are made again from the app as it is released, at step 11.

**Also put to him at 9c, and not answered apart:** that a page which is a list (the codes by family among them) says "This page has no sections." in the pane at the right, as the register has it for a list; it stands so.

**Reason.** The owner's decision.

## 24 November 2026: The specification's copy is brought to Zeff af5b7a3, where the owner's Home for Help stands

**What came.** On 24 November 2026 the coordinating session passed the owner's choice of a new Home for Help in 0.2.3 (#211, item 14): of five drawings he chose the soft panels ("Soft panel is final and record it"), one panel under another and never side by side, with no Index of functions ("not required", as every function is reached from its package). It is recorded in the Zeff repository at commit af5b7a3, which was read through Git before anything was done: it is on the main branch there, under the owner's name.

**Choice.** `docs/spec/` is the Zeff repository's at commit af5b7a3, each file taken from the commit and compared byte for byte. Two differ from the copy of 58c3c2d: the register of open decisions (#211, item 14) and the Zemp Specification (the row of 0.2.3 in section 15).

**Reason.** The specification is the authority, and the copy here is the Zeff repository's at a named commit.

## 24 November 2026: Home of Help is a landing page of soft panels (release 0.2.3, step 9f)

**The owner's choice** (#211, item 14): a landing page with a few words on Zeff and on Zemp Lite, their versions, and every main topic with a few words; one after another, not side by side; no Index of functions; of five drawings, the soft panels.

**What Home is.** Under the title **Help**: a panel for **Zeff** (its version, three sentences, and the counts "255 functions · 10 packages · 144 codes") and one for **Zemp Lite** (its version, its stage **alpha**, two sentences); then, under the label **Topics**, a panel for each section of the Topics pane, with its count, a sentence and an arrow: **Packages** (with the ten packages' names as small links inside it, in the engine's order), **Errors and warnings**, **Using Zemp Lite**. The panels keep one width, at most 700 pixels, and stand one under another at every width of the window. Zeff's version and every count are read from the engine; Zemp Lite's version is the app's own; the words are those of the drawing the owner chose (`src/help/home.ts`).

**Engineering choices.**

1. _The Index of functions is removed whole_, with its columns, its one line on resting the pointer on a name, and its command of ⌘K. A test goes through the ten packages and opens every one of the 255 functions from its package's page, so that nothing is lost with the index; search and links reach them as before.
2. _A page of the packages._ The panel **Packages** has to open something, as the other two open the codes by family and the list of the app's pages. It opens a new page, **Packages**: the ten packages, each with its count of functions and its tier, a click opening the package. It is a page of the history as any other, and it is now where the first step of the trail of a package and of a function leads (that step led to Home while Home was the index).
3. _A panel answers anywhere on it._ The panel's heading holds its button, which is stretched over the whole panel; the packages' links inside the Packages panel stand over it. So the keyboard and a screen reader meet one button for each panel, named by the topic and its count, and then the ten links.
4. _The command of ⌘K is renamed_, **Help: home**, in place of **Help: index of functions**: it opens Home from any place, as before. The page **Commands with ⌘K** and one paragraph of **Finding help** (what Home is) are changed to match, after the owner's reading of step 9e; this is said to him.
5. _On this page lists Home's panels_: Zeff, Zemp Lite, Packages, Errors and warnings, Using Zemp Lite. A panel near the page's end cannot reach the top of the page, so the pane now keeps the section gone to marked while the page stands at its end, on every page of Help (before, the mark fell back to an earlier section).
6. _Home's words are held to the engine_ by the rule of item 12 (`src/using/engine.node.test.ts`): the code Home gives as its example (Z0103) is a code of the engine the app carries, and its page has the four parts Home says it has (meaning, common causes, example, fix); the counts are the engine's; every function has its one line. What Home says in prose of Zeff (that the same script gives the same numbers on every computer, that every function is checked against R and Stata) is the owner's wording and is read by a person, as any prose is.

**Found on GitHub while this step was made: the check of step 9c failed once, in Chromium on Linux**, in the test of the order of Help's bar. The fault was the test's: in a window narrower than 1,200 pixels the app shows a line at its top, which moves the bar down, and the test measured the first control before that line stood and the rest after. The test now waits for the line, and for its going. The app was right: the two commits after it, which carry the same layout, passed GitHub's check as they stood, the race not showing again, and it is they that were deployed.

**Tested.** Unit (`src/help/trail.test.ts`, `history.test.ts`): the counts, the panels and what each opens, the page of the packages, the trail under it. Node, on the built engine (`src/using/engine.node.test.ts`, 2 tests more). Browser, both engines (`tests/browser/help-home.spec.ts`, 6 tests): the panels with their versions, counts and words; one under another at one width; each topic's panel and each package's link opening its page, the panel answering anywhere on it; all 255 functions reached from the packages, and no Index of functions nor a command for it; **Help: home**; the sizes, the contrast and the keyboard in both themes. The pictures made again (`npm run pictures`); six changed.

**Reason.** The owner's decision; the choices under it keep every function one click from its package and every panel a single plain control.

## 24 November 2026: The specification's copy is brought to Zeff 860eb63, where the owner's rule for a name with two functions stands

**What came.** On 24 November 2026 the coordinating session passed the owner's decision on a name with two functions in the help (open decision #215, new: "Yes, option A"), recorded in the Zeff repository at commit 860eb63, which was read through Git before anything was done: it is on the main branch there, under the owner's name.

**Choice.** `docs/spec/` is the Zeff repository's at commit 860eb63, each file taken from the commit and compared byte for byte. Two differ from the copy of af5b7a3: the register of open decisions (#215) and the Zemp Specification (the row of 0.2.3 in section 15).

**Reason.** The specification is the authority, and the copy here is the Zeff repository's at a named commit.

## 24 November 2026: A name with two functions has a page for each, and a chooser (release 0.2.3, step 9g)

**The owner's decision** (#215, option A): one page for each function, told apart by what it is called on; the bare name opens a short chooser of the two; search, Topics and a package's page list the two apart; hover and F1 go to the one in use; On this page lists one page's sections. In Zemp Lite 0.2.3 on Zeff 0.8.0, from what the engine already gives; the engine's own part (`zeff help` printing the chooser) is for Zeff 0.10.0.

**What the engine gives, and what was added to the worker.** The engine registers 259 functions under 250 names: nine names name two (`histogram`, `boxplot` and `density`, each a layer of a plot and a plot of a frame's variable; `plot`, of a frame and of a result; `min` and `max`, of values and of a frame; `append`, of a list and of a frame; `quantile`, of a frame and of a distribution; `summary`, of a frame and of a result). The worker's index (`worker/src/index.rs`) listed a name once in a package; it now lists every registered function, each with the line its page gives under Usage (`usage`), whether it is written after the value it is called on (`method`), and that first value by the name the usage writes it with and its type (`first`), all read from the engine's registry, none written here. Each function now has its own R and Stata names, where two of a package shared theirs.

**Engineering choices.**

1. _The words are made from the type by one rule_ (`src/help/forms.ts`, `wordsOn`): one type is named with its article, in small letters, without what it holds ("of a frame", "of a plot", "of a result", "of a distribution", "of a list"); several types, which a function written before its values takes (`min(a, b, ...)` is of `Float | Date | DateTime`), are "of values". Should two functions of a name ever be called on the same type, each says its package too ("of a frame, in data"); a test on the built engine holds that the nine read apart. Nothing is written by hand for any name, as the decision asks. The register's own example said "of a fit" for `plot`; the engine's type is `Result`, so the app says "of a result".
2. _Which function a page is of_ is the package that has it and the type it is called on, kept in the page's place in the history (`form`). The bare name is another page, the chooser.
3. _The engine's print is cut in the app, not in the worker._ `zeff help histogram` prints both pages one after the other; the reader of pages (`read.ts`) already reads the print into one part for each function, and each function of the index finds its own part by its package and, where a package has two of the name, by its one line. A test on the built engine holds, for all nine, that each function finds a part, that no part is given to two, and that the part's usage is the function's own. Where the print is not of the index's functions (a function of the project's own of that name is printed in the engine's place) it is shown as it came, with no chooser.
4. _The chooser is a list_, as a package's page is: the name, a sentence ("histogram is two functions. Choose one by what it is called on."), and a row for each with what it is called on, its one line and its usage. It has no sections. It is a page of the history, and a step of each function's trail: _Packages › plot › histogram › of a frame_, the name opening the chooser. The chooser's own trail is the name's, under every package that has it.
5. _The counts follow_: a package's page, Topics and Home count every function, so `plot` has 35 where it had 31 and Home says 259 functions where it said 255. This is the engine's own count of what it registers.
6. _Search_ has an entry for each function: the two of a name stand apart, each with what it is called on beside its name, its package, its own line and its own R and Stata names; two of one name are ordered by package, then by what each is called on, so that the same letters always give the same list.
7. _Topics_ lists a package's functions with the two of a name apart; beside one function's page its own package is shown and it alone is marked; beside the chooser both are.
8. _F1 in the script_ asks the engine's language server for its hover at the name, with the script as it stands: the hover is the page of the function the call would run, and its first line (name, one line, package) says which. That function's page is opened directly, not the chooser. Where the hover is of neither, F1 opens the chooser. Hover itself is unchanged.
9. _A section is added to the page **Finding help**_ ("A name with two functions"), after the owner's reading of step 9e; this is said to him.

**Tested.** Rust (`worker/tests/host.rs`): the index lists each function once for each type it is called on, 259 in all, with its usage; `histogram`, `min` and `append` by what each is called on. Unit (`src/help/forms.test.ts`, 15 tests; the search's tests brought to two entries for a name of two): the words, the cut of the print, the chooser, the history, the trail, the lists, Topics, the hover. Node, on the built engine (`src/help/forms.node.test.ts`, 4 tests): the nine names and their words; each function's own part of the print; the hover; every other name one page. Browser, both engines (`tests/browser/help-forms.spec.ts`, 6 tests): the chooser and each function's page, with its title, its sections once and its trail; all nine names; search, Topics and the package's page; F1 on a frame, on a plot, before its values and on a frame's column; sizes, contrast and the keyboard in both themes. The older tests that opened `summary` as one long page now choose one of its two.

**Reason.** The owner's decision; the choices under it take every word from the engine and leave the engine's print untouched until Zeff 0.10.0 prints one function at a time.

## 24 November 2026: The words, the keyboard and the address of the Help place (release 0.2.3, step 10)

**Choice.**

1. _Three commands of ⌘K more_, beside **Help: home**: **Help: search** shows Help from any place with the cursor in its search field, as `/` puts it there in Help (the field takes the cursor once it is on the screen and the list of commands has closed); **Help: back** and **Help: forward** are listed only where there is a page to go to, each saying where it goes ("to reg; ⌘[ in Help"), and show Help if another place is shown. A command that could do nothing is not offered, as with the commands of the cursor.
2. _The keyboard._ One test goes through the Help place as release 0.2.3 leaves it (Home; a function's page; the chooser of a name with two functions and one of the two; a code; the list of the app's pages) and holds that every control on the screen is a stop of the Tab key and has a name; and that the four commands do what they say, from Help and from the Script place.
3. _Sizes, contrast and width._ One test, in each theme, goes through every kind of page Help shows (Home, the packages, a package, a function, a chooser, one function of two, the codes, a code, the app's list, a page of the app, a name the engine has no page for, and the search's list open and saying it found nothing), at 1,200 pixels and in a window of 1,000: no text under 12.5 pixels, every text at 4.5 to 1 against its ground, the page never wider than its column, and the bar on one line. No new pair of colours was made for the release: every one is of the tokens the unit test already holds.
4. _The check after a deployment_ has a sixth test, in both engines: at the address Help opens on Home with the engine's version and its counts; `lm` in the search finds `reg` by R's name and its page opens; and a page of the app's own is read with its picture, which is a file of the address.
5. _The notes_ are drafted (`docs/releases/0.2.3-notes.md`); what can only be measured at the close is marked so.

**Tested.** Browser, both engines: `palette.spec` (1 test more), `help-whole.spec` (2 tests). Host: `tests/host/host.spec.ts` (1 test more), tried here against the build served on this Mac before it was pushed.

**Reason.** The row of 0.2.3 and the design guide's rules for every release: the whole app from the keyboard, 12.5 pixels, 4.5 to 1.

## 24 November 2026: The owner keeps the nine wordings of #215; the specification's copy is brought to Zeff ca4c070

**The owner's word**, passed by the coordinating session on 24 November 2026 and read in the Zeff repository before it was taken (commits f0ba9ca and ca4c070, on the main branch there under the owner's name): put the words that tell the two functions of each of the nine names apart, as step 9g made them, he answered "Keep them". So `plot` and `summary` of a fitted model read "of a result", and `min` and `max` written before their values "of values".

**Choice.** Nothing is changed in the app. `docs/spec/` is the Zeff repository's at commit ca4c070, compared byte for byte; one file differs from the copy of 860eb63, the register of open decisions (#215: what was built, what the engine owes at 0.10.0, and the owner's answer).

**Reason.** The owner's decision; the copy here is the Zeff repository's at a named commit.

## 24 November 2026: A question to the language server waits for the text it was to be told (found on GitHub at step 10 of 0.2.3)

**Found.** GitHub's check of step 10 failed once, in WebKit, in a test of 0.2.1: **Format the script**, from ⌘K, said "formatted" and left the script as it was typed. What the page held, kept by the check, showed more: the typed lines stood unformatted and under them scraps of the script the project had held before. The test passed here forty times in a row, so the page was read, not the test changed.

**The cause, a fault of the app since 0.2.1.** A script's text is told to the language server a moment after the last key. The telling first brings the language worker in step with the project's files, which takes as long as a file just saved takes to read; only then is the text sent. The workspace noted the text as told when the telling _began_. A question asked meanwhile (formatting, completion, the usage of a call, a hover) was sent at once and overtook the text: the server answered of the text it still held. For formatting the answer is a list of edits, and they were made in the newer text, at places that were another text's. A reader who typed and asked for **Format the script** while the file was still being read could have had the script garbled; it is undone with ⌘Z, but nothing said that it had happened. On this Mac the file is read too fast for it to be seen; on GitHub's machine in WebKit it was slow enough once.

**Choice.**

1. _In the client of the language server_ (`src/engine/language.ts`): the tellings of a text go one after another, in the order they were given, and every question waits for the tellings begun before it. The opening of the conversation, which a telling itself waits for, is sent at once as before. A telling that failed holds up neither the next nor a question.
2. _In **Format the script**_ (`workspace-state.svelte.ts`): the edits are made in the text the server was asked about; where the script was changed while the server answered, it is asked again (three times at most), and never are the edits of one text made in another.
3. _The hover under the pointer_ is asked as the other questions are, of the script as it stands; it was asked without the script being told first.

**Tested.** Unit (`src/engine/language.test.ts`, 3 tests more), on a project whose file is slow to read: a question asked while a text is on its way is sent after it (this one fails on the code as it was); texts reach the server in the order given; a telling that failed holds nothing up. The browser test that found it is unchanged.

**Reason.** A formatter must never make edits in a text they were not computed for; and the language server's answers are of the script the reader sees.

## 24 November 2026: Release 0.2.3 is closed

**The owner's word:** "Release 0.2.3".

**The routine at the close.** Here, on the release's own tree, which differs from the commit before it in the version, the pictures and the documents alone: format, lint, types, the edition check, the Rust checks, 36 native tests, the worker's message tests, the measure (2,925.7 kB as it travels, of 5,000), the nine sample projects identical, 377 unit tests, and the browser tests whole in Chromium and in WebKit (529 passed, 3 skipped by design). The thirteen pictures of Using Zemp Lite were made again after the version was set, since the screen of projects and Home of Help show it; nine of the files changed. The walk of a first visitor at the address and the checks at both addresses were made at step 11 on the commit before, whose app is the same but for the version it shows.

**Not done, and said so in the notes.** The reader test (owed at Zeff 0.9.0 by the owner's decision at 0.2.1) and the checks by hand (a real keyboard, VoiceOver, Safari itself). The cause of the occasional wait before ⌘↵ on GitHub's machines is still not found. A function of R named with its brackets in a page's prose is still set as a link.

**The registers.** They are the Zeff repository's. The review was sent to the Zeff session at step 11: #211's first stage built as decided, with items 13 and 14; #215 built for Zemp Lite and its nine wordings kept by the owner; R4's figures; R10 unchanged. No catalogued function shipped, so the catalogue's status column is not touched.

**The release.** Version 0.2.3 in `package.json`, `worker/Cargo.toml` and their lock files; the commit "Release 0.2.3"; the tag `v0.2.3`; a GitHub release marked a pre-release, as 0.2 to 0.2.2 were, carrying `docs/releases/0.2.3-notes.md`.

**What comes next for Zemp Lite.** The owner has decided the content of 0.2.4 (open decision #220, Zeff 674aa9b): a landing page, the loading and project screens redrawn, the name drawn with a badge. The specification's copy is brought up to it after this release; nothing of it is begun before his "Start release 0.2.4".

## 24 November 2026: The specification's copy is brought to Zeff 674aa9b, where release 0.2.4 is entered (#220)

**The owner's word**, passed by the coordinating session on 24 November 2026 and read in the Zeff repository before it was taken (commit 674aa9b, on the main branch there under the owner's name): the content of Zemp Lite 0.2.4 is a landing page at the root of the address with the app at `/app/`, the loading and project screens redrawn, and the name drawn as "Zemp" with a raised "Lite" badge ("Record for 0.2.4", open decision #220).

**Choice.** `docs/spec/` is the Zeff repository's at commit 674aa9b, compared byte for byte, made after release 0.2.3 was tagged. Four files differ from the copy of ca4c070: the Zemp Specification (the row 0.2.4 of section 15), the register of open decisions (#220, and the entries Zeff's own release 0.9.0 added since), the function catalogue and the help examples (Zeff 0.9.0's own work, nothing of Zemp Lite's). Nothing is changed in the app and nothing of 0.2.4 is begun: it opens on the owner's "Start release 0.2.4".

**Reason.** The copy here is the Zeff repository's at a named commit, brought up to date before a release of Zemp Lite is planned from it.

## 24 November 2026: The owner's first answers on the pages of Help redrawn (not yet placed in a release's plan)

**The owner's words**, in this session, after release 0.2.3: "make the help place more smart and aesthetic. show mockups"; then, on the first draft, "reorder, restructure the individual help pages. completely revamp. don't make too much flashy"; then, on the second draft, "A, one page".

**Answered, on the second draft** (`~/dev/handbook/zemp-lite-help-pages-mockup.html`, outside the repositories): a function's page is one page, not tabs; its long parts are always shown whole, nothing folded; the one plain line about the reader's own script is kept, on a function's page and on a code's; the work is a release of its own after 0.2.4. The order of the parts he wishes changed, and has not yet said how. The third draft shows the page whole in the order proposed, the other examples at its foot.

**Not answered:** the first draft's proposals for Home and for search (`~/dev/handbook/zemp-lite-help-smarter-mockup.html`).

**Reason for recording here.** They are the owner's rulings on a screen of Zemp Lite; the register of open decisions is the Zeff repository's, and the coordinating session enters them there. Nothing is built: no release of Zemp Lite is open.

## 24 November 2026: The owner adds three things of the Help place to release 0.2.4 (not yet in the checklist)

**The owner's words**, in this session: "add few more things in 0.2.4: 1. If I hover over functions in scripts it should not show entire help instead it should show only the usage block. 2. in Help place, on the page button should be removed and on the page pane should be permanent, no grey shade, in the same help page (should look like a part of the help page) 3. Every new run will open the script place and when the help is ckicked, all the topics should be collapsed in the left pane and landing page should be shown. Revise the landing page of the help place as per new design."

**His answers to what three of the phrases mean** (asked by the question card, the same day): "every new run" is each start of the app, which opens the Script place whatever place was open before; the landing page with every topic of the left pane closed is what the first click on Help after a start shows, and later in the same visit Help returns to the page being read; "the new design" is the look of 0.2.4's screens (the cards with their hexagon icons, the name drawn as Zemp with the raised Lite badge), the landing page's content staying as it is.

**So, for the checklist of 0.2.4, when he says "Start release 0.2.4":** (1) the hover on a function's name in the script shows the function's usage block alone, F1 still opening its page; (2) On this page is no longer a pane: no button in Help's bar, always shown at the right of the text on the page's own ground, with no shade and no border; this changes item 13 of open decision #211, where each pane had its link; (3) the app starts on the Script place; Help, first opened after a start, shows Home with the Topics pane's sections closed; (4) Home of Help redrawn in the look of 0.2.4's screens. A drawing of the four is outside the repositories, `~/dev/handbook/zemp-lite-0.2.4-help-mockup.html`. Taken as engineering and said to him: in a window too narrow for the list beside the text, On this page stands once under the page's title.

**Shown the drawing, the owner answered:** "Yes, as drawn" (24 November 2026). So the four are as the drawing shows them, the narrow window's rule with them.

**Reason for recording here.** The owner's rulings on screens of Zemp Lite, given in this session; the row of 0.2.4 in section 15 of the Zemp Specification and the register are the Zeff repository's, and the coordinating session is told. Nothing is built: release 0.2.4 is not opened.

## 24 November 2026: Release 0.2.4 is planned; the specification's copy is brought to Zeff a110b4c

**The owner's word:** "Start release 0.2.4".

**The specification.** `docs/spec/` is the Zeff repository's at commit a110b4c, compared byte for byte; two files differ from the copy of 674aa9b: the Zemp Specification (the row of 0.2.4, extended with the four changes of Help) and the register of open decisions (#220's items 6 to 9 with the owner's words and his "Yes, as drawn"; item 13 of #211 marked replaced; #221 to #223).

**The engine.** Zeff 0.8.0, the row's, since Zeff 0.9.0 is not released (#220: "on the engine it carries"). The worker is not touched in this release.

**The plan.** `docs/releases/0.2.4.md`, 16 steps, with what the reading found and four questions for the owner. Engineering choices taken in the plan, each to be recorded at its step: the build keeps one `/assets/` for the root and for `/app/`, so the engine's file keeps its address and a browser that has it does not fetch it again; an address kept from before with a project in it is forwarded from the root to `/app/`; the root is a plain page that opens the app until the landing page stands, so that no commit leaves the address without a way in; a link of the landing page into Help opens the Scratch project on the Help place at the page named.

**Reason.** The standing instructions for the start of a release: the plan is shown and no code is written before the owner's "go".

## 24 November 2026: Release 0.2.4 opened, and the owner's answers (release 0.2.4, step 1)

**The owner's word:** "Go, as recommended", to the checklist of `docs/releases/0.2.4.md` (16 steps) and its four questions. So: (1) the landing page stands at the root of the address and the app at `/app/`; a reader who returns to the root sees the landing page each time; (2) "Report a problem" on the landing page leads to the page **Reporting a problem** of Using Zemp Lite, in the app, not to the public list of issues; (3) the two faults of Help's search are mended in this release (↵ opens the first match when the text typed is not a name; a suggested name is a link); (4) the paragraphs of Using Zemp Lite that this release changes are put to him to read before the release.

**Choices of this step.** Version `0.2.4-dev` in `package.json`, `worker/Cargo.toml` and their lock files. Nothing of the app changes. The lock file of the tools names one tool whose own version is 0.2.3; it is left as it is, the version of the project alone being changed.

**Reason.** The standing instructions: a release is opened on the owner's "go" to its plan, and his answers are recorded before the first step of work.

## 24 November 2026: The app at `/app/`, and the root that leads to it (release 0.2.4, step 2)

**Choices.**

1. _Two pages of one build._ The build has two pages over one folder of built files, `/assets/`: the front page at the root (`index.html`, entered at `src/root/main.ts`) and the app at `/app/` (`app/index.html`, entered at `src/main.ts` as before). The built files are named by what they hold and asked for by their address from the root, so a file has one address whichever page asks for it; the engine's file among them.
2. _The engine is fetched once for each release, as before, and the move adds no fetch._ The engine's file carries the worker's version, so each release's file differs from the last and a reader's browser fetches it once at each release (the Start screen then shows, as it has at every release). What #220 asks, that the stored engine survives the move, holds within a release: the file's address does not depend on the page.
3. _Projects._ The browser's private file system and the app's notes in the browser's storage belong to the origin, not to a path: nothing is moved or copied, and a project made at the root is there at `/app/`.
4. _An address kept from before._ Until 0.2.4 a project's address was the root with `#/p/<folder>` after it, and `#/new` asked for a new project's name. The root, given either, goes on to the same at `/app/` before anything is drawn, and replaces its own address, so that Back does not return to an address that would only forward again (`src/root/forward.ts`). Any other address at the root is the front page's own.
5. _The front page until the landing page stands_ (step 8): the name, the landing page's one line, **Open Zemp Lite** as a link to `/app/`, the version and the engine, and **What is counted**. It fetches nothing of the engine.
6. _What is counted_ stays at the root (`/counted.html`), linked from the app's screens and from the front page; its foot leads back to the app and to the front page.
7. _The checks._ The edition check walks from both entries of the build. The check of the host after a deployment asks for both pages and every file they name. The browser tests, the pictures' script and the checks at the address open the app at `/app/`.

**Tested.** Unit (`src/root/forward.test.ts`): an old address of a project and of the naming of a new one goes to the app, and nothing else does. Browser (`tests/browser/address.spec.ts`, and one test of `kept.spec.ts`): the root is the front page, opens the app and asks for nothing of the engine or its worker; a project made at `/app/` is opened, with what was written in it, by the address it would have had at the root, and Back then leaves the app; an old address of a project that is not here opens the app's welcome screen; `/#/new` asks the name in the app; the worker and the engine are asked for in `/assets/` alone; what is counted is reached from both pages and leads back to both. At the address (`tests/host/host.spec.ts`): the root is isolated, opens the app, and forwards an old address.

**Reason.** The owner's decision (#220, item 2, taken as recommended and confirmed by his "Go, as recommended"): a visitor first sees what Zemp Lite is, and a click opens it; nobody's work or bookmark is lost by the move.

## 24 November 2026: An address that opens a page of Help (release 0.2.4, step 3)

**Choices.**

1. _The address._ The app's address with `#/help` after it, and after that the page: nothing (Home); `using` and `using/<page>` (the list and a page of Using Zemp Lite, by the name of the page's file); `name/<name>`, and for one function of a name with two (#215) `name/<name>/<package>/<what it is called on>`; `packages`; `package/<name>`; `codes` and `codes/<family>`; `code/<code>` (`src/help/address.ts`, which reads an address into a page and writes a page's address).
2. _Which project._ Help is a place inside a project. An address of Help opens the Scratch project, made first where the browser has none, on the Help place at the page named. Given while another project is open, it closes that project and opens the Scratch project, as any change of the address to another project does.
3. _The browser's history._ The address of Help is replaced by the Scratch project's own without a step of the history, so that Back leaves the app for the page the link was on, and a reload comes back to the project, not to the link.
4. _An address that cannot be read_ (no such kind of page, no such page of the app, parts too many or too few) opens Home. Whether the engine has the function, the package or the code named is for the engine to say: its own sentence stands on the page, as it does for a name typed into Help. The checklist's sentence is reworded so.
5. _A first visit._ The Start screen comes first; once the engine is started the page asked for opens.

**Tested.** Unit (`src/help/address.test.ts`): every kind of page is read from its address and written back to it; a name with letters an address cannot hold; what is not an address of Help; twelve addresses that name no page. Browser (`tests/browser/help-address.spec.ts`): Home, with nowhere to go back to in Help; a page of the app, a function's, a package's, a code's and a family of codes; one function of a name with two, and the bare name's chooser; a wrong page and a name the engine has not; the address given while a project is open, the page still there after a look at the script; a first visit.

**Reason.** The landing page's links lead to pages of Help (#220, item 1: "every link goes to an address that exists"), and the app had no address for one.

## 24 November 2026: The facts the build takes from the engine (release 0.2.4, step 4)

**Choices.**

1. _One tool, asked by the build._ `tools/facts.mjs` loads the worker as built for Node and prints one line: the engine's version as the engine says it; the counts of functions, packages and explained codes, from the index of the help and the codes by family; the Scratch project's regressions with what the engine prints for them; and the size of the engine as it travels. The build (`vite.config.ts`) asks for the line and gives it to the pages as `FACTS` (`src/app/facts.ts`). A build stops, with the tool's sentence, where a fact cannot be had; the development server and the unit tests, before the worker is built, go on without them.
2. _The script shown._ The landing page's drawing shows the Scratch project's script without its description and its figure. So what is shown is taken from the script itself by rule: its first line, which says what it is, and the statements of its sections **Sample** and **Models**, without the lines that name the sections. That excerpt is a script of its own, which the tool runs; its print is the table of the three regressions with its notes.
3. _Held to the released engine._ The print must be a part, byte for byte, of what the released `zeff run` printed for the whole script (`examples/scratch/expected/main.stdout`, which the browser tests already hold the app to); a build whose engine prints anything else stops.
4. _The size that travels_ is the worker's script and its WebAssembly, each compressed as the host sends it (brotli at its highest setting), which is the measure of risk R4; a test holds the tool's figure to the measure's. Compressing the engine takes seconds, so the sizes are kept beside the tools by what the files hold (`node_modules/.cache/`), and measured again when a file changes.
5. _The tool's tests_ run under Node as the edition check's do (`npm run check:facts`), in the routine after the sample projects and in GitHub's job.

**The facts of this build:** Zeff 0.8.0; 259 functions in 10 packages; 144 explained codes; 2,926,416 bytes as it travels (2.9 MB; the file unpacked is 15.1 MB); the script shown is 10 lines and its print 21.

**Tested.** Under Node (`tools/facts.test.mjs`): each fact is the worker's own; every line shown is a line of the Scratch script in its order, and the print is the end of what `zeff run` printed; a script that lacks a section, an engine that does not say its version or lists nothing, a script that fails, prints nothing or prints something else, and a size of nought each stop with a sentence saying which; the travelling size is the files' own and is kept by what they hold; the tool's line agrees with the measure of risk R4. Unit (`src/app/facts.test.ts`): the app has the facts, they are of the engine it names, and sizes and counts are written as the screens write them. By hand: with the worker put aside, `npm run build` stops with "the worker is not built".

**Reason.** #220, item 1, and #211, item 12 (the owner's standing rule): every number, version and output on the pages is the carried engine's, and the build fails where one is not.

## 24 November 2026: The name drawn (release 0.2.4, step 5)

**Choices.**

1. _One drawing._ `src/theme/Name.svelte` draws _Zemp_ with the raised _Lite_ badge: a rounded pill in the text face at weight 700, violet on the soft violet with a violet hairline, 0.3 of the name's size and never under 11.5 pixels, as the approved drawings set it (the design guide's rule is "never under 11"). Inside the one filled button the badge is of the button's own ink.
2. _The name is still "Zemp Lite" to everything but the eye._ The space between the two words is in the page, set at no size. So a screen reader reads "Zemp Lite", a search of the page finds it, a copy of the text carries it, and every test and every control that finds a button or a heading by the name finds it as before. No label was added to say the name: the words themselves say it.
3. _Where a text may hold the name._ `named` (`src/theme/named.ts`) cuts a text at the name, and `Named.svelte` sets it with the name drawn: the titles and trails of Help, the Topics pane, On this page, the lists, the results of search, the commands of ⌘K and their hints, the messages of the welcome screen, and every sentence, heading and control of the pages of Using Zemp Lite. Where the name is written into a screen it is drawn there directly: the Start and welcome screens, the front page, the narrow window's line, the run's facts, Home of Help.
4. _Plain words stay_ where text cannot be drawn: the tab's title, a report, an export, a file, the labels read aloud of a region or a list, and this repository's documents.
5. _The page of what is counted_ is no part of the app's build, so the same drawing is written into it by hand, with its rules.
6. _The smallest text of a screen._ The app's rule is 12.5 pixels for the text of the interface. The badge is a mark of the name, whose size the owner ruled for it (#220, item 5: about 0.3 of the name, never under 11 pixels). So the tests' measure of the smallest text leaves the badge out, and a test of its own holds the badge to its floor on every screen. Nothing else is left out of that measure.

**Tested.** Unit (`src/theme/named.test.ts`): a text is cut at the name and nowhere else; a text without it is one piece; the pieces put together are the text. Browser (`tests/browser/name.spec.ts`), in both themes: on the front page, the page of what is counted, the Start screen, the welcome screen, a project in a narrow window, Home of Help, the list and a page of Using Zemp Lite, and ⌘K, the name is drawn, is read as "Zemp Lite" each time, stands written plainly nowhere, its badge is never under 11 pixels, and nothing on those screens falls under 4.5 to 1; the heading, the link and the button are still found by the name; the tab's titles write it. The test found one place the first pass had missed, the heading of the Topics pane beside a page, which is now drawn.

**Reason.** The owner's ruling (#220, item 5; the design guide, section 9, "The name drawn"): the name is drawn so wherever it is shown, read aloud as "Zemp Lite", and written plainly where text cannot be drawn.

## 24 November 2026: The loading screen redrawn (release 0.2.4, step 6)

**Choices.**

1. _As drawn_ (`~/dev/handbook/zemp-lite-start-screens-mockup.html`, the states "fetching" and "ready"; the design guide, section 9, "Loading screen"): the top bar with the mark, the drawn name, the version and the theme button; the alpha notice as a thin strip under it; the name at 84 pixels with the landing page's line and **Open Zemp Lite**; the card **Starting the engine**; the four promises in the deep violet band, each with its icon in a hexagon; the bottom line as before. The bar and the strip are one component (`src/app/FrontBar.svelte`), which the project screen takes at step 7; the icons are one component (`src/theme/HexIcon.svelte`).
2. _One bar over the three steps._ The fetching is the long step and has seven tenths of the bar, the check and the start fifteen hundredths each. Under it "Step n of 3" with the percentage, and "Ready" at the end. Each step has its mark (its number while it waits, a turning ring while it runs, a green tick when done, a red mark where it failed), a line on what it does, and its state at the right. The ring does not turn for a reader who has asked the computer for less motion.
3. _The size that travels._ The first step says "2.9 MB, once": the build's own figure (step 4), in place of the 15.1 MB of the file unpacked that the screen gave until now. While the engine comes, the step's state is the share of it that has come.
4. _Return opens it too._ Once the engine runs the cursor is put on **Open Zemp Lite**, and the line under the button says "or press ↵"; until then the button is grey and the line says when it will open.
5. _A failure_ keeps its sentence and **Try again**, in the card under the steps, and the step that failed is marked.
6. _Three colours are added to the theme_ for the deep band and the two inks written on it (`deep`, `deep-ink`, `deep-muted`), held to 4.5 to 1 in both themes as every colour of text is.
7. _A narrow window and a phone:_ one column, the name smaller, the promises two and then one to a row. The line that says the app is laid out for 1,200 pixels still stands at the top of a narrower window (open decision #33): it is true of the project's own screens.

**Tested.** Browser (`tests/browser/start.spec.ts`, and the first-visit test of `first.spec.ts` brought to the screen): with the engine's file held back, the button is grey, the bar at nought, "Step 1 of 3", the steps waiting; let go, "Ready" and 100 %, the cursor on the button and Return opening the app; the size given is the build's own travelling size, and no figure of the unpacked file is on the screen; a fetching answered 503 says so, marks its step, keeps the button grey, and **Try again**, by the keyboard, starts it afresh; in both themes, at 1,440, 1,000 and 375 pixels, nothing under 12.5 pixels or 4.5 to 1, nothing wider than the window, the four promises there and the button reachable.

**Reason.** The owner's ruling (#220, item 3; the design guide, section 9).

## 24 November 2026: The project screen redrawn, and Open project… (release 0.2.4, step 7)

**Choices.**

1. _As drawn_ (`~/dev/handbook/zemp-lite-start-screens-mockup.html`, the states "first visit" and "with recent"; the design guide, section 9, "Project screen"): the top bar and the alpha strip of the loading screen, with "Something wrong? In a project, ⌘K → **Report a problem**" at the right; no heading of the screen's own; four cards in two rows, each with its icon in a hexagon, its name at 16.5 pixels and its line at 13.5; under them the note on where the work is kept, in two columns; at the right the card **Recent**.
2. _The screen's heading_ is the name in the bar, so that a reader who moves by headings still finds one of the first rank; the drawing has no other.
3. _The cards._ **New project…** (its naming row takes the card's place, as it took the row's); **Open project…**, the name the owner gave what was **Open a project's zip…**; **Open folder…**, which waits for the desktop app and says so in a dashed tag (the drawing's words; the words "and then in Chrome and Edge" are no longer on the card); **Scratch project**, on the soft violet, with "Start here →". The card that waits is set in the small-print ink, not faded, so that its words keep 4.5 to 1.
4. _The rename._ "Open a project's zip…" was the name of one control, on this screen, and of nothing in ⌘K. It is **Open project…** on the card, in the storage note and in the two pages of Using Zemp Lite that name it. "A project's zip", the thing, keeps its words: in the card's line, the chooser's label and the sentences that refuse a zip.
5. _Recent._ The count above the list ("8 projects · the last opened first"; "1 project" for one). Each row has the mark, the name at 16 pixels, "in this browser · " and when, and its ⋯ menu, all as they were. Five rows are in view; the lower 64 pixels fade while more lie below, and the fade goes at the end of the list and is never there for a list that fits. The list is measured again when its rows, a question asked in a row, or the window change.
6. _A first visit_ has, in place of the list, "No project yet", a sentence, and a button that opens the Scratch project.
7. _A phone:_ one column, the cards and the note one to a row, and the list of projects first when there are any. Under 900 pixels the bar's sentence on reporting a problem gives way.
8. _The badge's sizes_ are set as the design guide gives them: 11 pixels in the bar, 0.26 of the name in the loading screen's title.
9. _The tests' way to the Scratch card._ Seventy-seven tests opened it by a button whose name holds "Scratch project", which the first visit's new button ("Open the Scratch project") also does; they now name the card by how its name begins. Nothing they hold is changed.

**Tested.** Browser (`tests/browser/welcome.spec.ts`; and `page.spec.ts`, `kept.spec.ts`, `keeping.spec.ts`, `open-zip.spec.ts` brought to the screen's words): one heading of the first rank, the name; the four cards, their words, two to a row, level with the list; **Open folder…** inactive with its tag; the note in two columns; the old name nowhere; a first visit's card and its button; the count with one, three and eight projects, the last opened first; five rows in view of eight, the fade there, gone at the end and back at the top, and absent for three; a row's menu and a row's opening as before; every card and row a stop of the Tab key in the screen's order, the inactive card passed over, Return on **New project…** asking the name; in both themes at 1,440, 1,000 and 375 pixels nothing under 12.5 pixels or 4.5 to 1 and nothing wider than the window; on a phone one column with the list first.

**Reason.** The owner's ruling (#220, item 4; the design guide, section 9).

## 24 November 2026: The landing page (release 0.2.4, step 8)

**Choices.**

1. _As drawn_ (`~/dev/handbook/zemp-lite-landing-mockup.html`; the design guide, section 9, "Landing page"), in the app's own components, in place of the plain front page of step 2: the top bar, which stays at the top as the page is read; the name at 92 pixels with its line, and **Open Zemp Lite** with the version and the engine under it; the bands **Why Zemp Lite?**, **See it work**, **Made for**, **In version …** and **Learn and take part**, each title with a short rule under it; the dark foot with its three columns and the tagline.
2. _Every number, version and output is the build's_ (step 4): the size that travels, the counts of functions, packages and codes, the engine's version, the Scratch project's regressions and the table the engine prints for them. The count of the app's own pages is counted from the pages and written in words ("thirteen"). The version is the app's.
3. _The script is coloured without the editor_, which the landing page does not carry: a small reading of the script into comments, keywords, functions, options, numbers and operators (`src/root/colour.ts`), in the code colours of the design guide. No letter of the script is changed.
4. _Where the links lead._ **Open Zemp Lite** and "Open the app" to `/app/`. Into Help, by the addresses of step 3: "Getting started", "Finding help", "The Data place", "Exporting a project" and "Privacy: where your work is kept" to their pages of Using Zemp Lite; "Open Help" and "Help in the app" to Home; "The 259 functions, in Help" to the list of packages; "Errors and warnings, in Help" to the codes. **Report a problem**, in the band and in the foot, to the page **Reporting a problem** (the owner's answer to question 2). The source, the licence and the notices to the repository. **What is counted** is added to the foot's terms, since both pages link to it.
5. _A version's notes._ A release links to its notes in the repository (`docs/releases/<version>-notes.md`), and a build of a release stops where that file is not written. A build between two releases, whose notes are not yet written, links to the repository's list of releases.
6. _The "Run" mark_ in the head of the script is a picture of the app's button, as drawn, and is hidden from a screen reader: the way into the app is the page's button.
7. _A page to read:_ its text is at the reading size (16.5 pixels), it scrolls as a document, and on a phone its bands are one column. The table of results keeps 12.5 pixels on a phone and is moved sideways inside its own frame (the drawing set it at 11.5 there, under the floor of 12.5).
8. _Four colours are added to the theme:_ the foot and its two inks, held to 4.5 to 1, and the rule under a band's title, which is decoration.
9. _The tests' measure of contrast_ read a colour mixed from two (`color-mix`) wrongly, taking its parts as of 255 where the browser gives them from 0 to 1; found on this page's bar, which is such a colour. It now reads them rightly, which makes the measure stricter everywhere.

**Tested.** Unit: the colouring changes no letter and tells the kinds apart, a digit inside a name left alone (`src/root/colour.test.ts`); a small count in words, the addresses into Help, and where a version's notes are read (`src/root/words.test.ts`). Browser (`tests/browser/landing.spec.ts`): the bar's links, the five bands and their ten parts, the foot; the bar still in view far down the page; the counts, the size, the version, the engine's version, the script and the table, each equal to what the facts tool gives for this build; no request for the engine or its worker; the keyboard's order through the bar to the way in, and Return opening the app; every link within the site answered, every part of the page a link names there, every link out of the site the repository's own, the notes' link as the version requires; each of eight links into Help opening its page in the Scratch project, Back returning to the landing page; in both themes at 1,440, 900 and 375 pixels nothing under 12.5 pixels or 4.5 to 1 and nothing wider than the window; one column on a phone. At the address (`tests/host/host.spec.ts`): the root is the landing page with the engine's counts and table, every link out of the site answers, and a link into Help opens its page on a first visit.

**The page's weight:** its own script 13.3 kB and its styles 7.3 kB before compression (4.7 kB and 1.8 kB with gzip), with the shared 52 kB of the interface's runtime and the fonts; nothing of the engine.

**Reason.** The owner's ruling (#220, item 1; the design guide, section 9).

## 24 November 2026: The hover shows the usage alone (release 0.2.4, step 9)

**Choices.**

1. _Read from the engine's own answer._ The language server answers a hover on a function's name with that function's page, as `zeff help` prints it, the one the call would run where a name has two functions (#215). The card now shows the page's usage block and nothing else, read out of that answer (`src/help/hover.ts`); so the usage is always the engine's own for the function under the pointer, and nothing is looked up by name.
2. _Anything else is shown as the server says it:_ a word that is not a function, and an answer that is not one function's page or gives no usage. Nothing is hidden that has no usage to stand for it.
3. _F1 is unchanged:_ it opens the whole page in Help, and still asks the server for the whole answer to tell which of two functions is meant.
4. _The test of the card uses the mouse itself_ and stands aside where a test browser does not deliver the mouse where it is aimed, as the older tests that need the pointer do; on GitHub it is made in both engines.

**Tested.** Under Node, on the engine the app carries (`src/help/hover.node.test.ts`): for every function of one name the usage read from its page is the usage the engine's index gives for it, and the card holds nothing else; for each of the nine names with two functions, the usage of the one the hover is the page of, and the print of both at once shown as it is; a sentence that is no function's page shown as it is. Browser (`tests/browser/hover.spec.ts`): the card on `reg` begins with its usage, ends with it, and holds no first line, heading or sentence of the page; F1 on the same word opens the whole page, whose Usage is the card's word for word; `histogram` called on a frame and on a plot each show their own usage, and the two differ.

**For the specification.** Section 3 of the Zemp Specification says in its table that the hover gives "every function's help page". The coordinating session amended it and logged the change (Zeff 011f2e4: "hover in a script gives its usage block (the one the call would run, where a name has two functions; from 0.2.4, #220)"), and `docs/spec/` here is the Zeff repository's at that commit, compared byte for byte; one file differs from the copy of a110b4c, the Zemp Specification.

**Reason.** The owner's ruling (#220, item 6): "If I hover over functions in scripts it should not show entire help instead it should show only the usage block."

## 24 November 2026: On this page, a part of the page (release 0.2.4, step 10)

**Choices.**

1. _No pane._ Help has one pane, **Topics**, at the left. The list of the open page's sections is drawn inside the place itself: the words "On this page" and, under them, the sections, with a hairline at their left and the part in view marked in violet. Nothing is painted behind it and no rule divides it from the text. Its link in Help's bar, its × and its command of ⌘K are gone, and the bar ends with the search field.
2. _Beside the text_ where the place is at least 860 pixels wide: a column of 190 pixels at the right of the text, which stays in view as the page is read. At 1,200 pixels with Topics open it is beside the text; so it is at 1,000 pixels with Topics closed.
3. _Under the title_ where the place is narrower (1,000 pixels with Topics open): once, after the page's title and its line and before its first section, with a hairline under it. The page is measured as its place changes, so opening or closing Topics moves the list at once. This is the session's choice, told to the owner and approved with the drawing.
4. _A page with no sections has no list:_ a package's page, the codes by family, the list of the app's pages, a chooser, and what the engine says of a name it has not. The sentence "This page has no sections." is no longer shown.
5. _What is kept with a project._ Which panes are open is kept for each project; a project left with this pane open or closed is opened as any other, and what its file says of the pane is passed over. The old name of the left pane is still carried over to Topics.
6. _The page that names it._ **Finding help** said "**On this page**, at the right, lists the sections of the page you are reading", naming a control that is no longer one. It now says: "At the right of a page its sections are listed, under the words On this page; press one to go to it." It is among the paragraphs put to the owner at step 14.

**Tested.** Unit (`src/app/views.test.ts`): a project's file that speaks of the old pane is read, the pane passed over, and written back without it. Browser (`tests/browser/help-onpage.spec.ts`, and seven older files brought to the list's new place): on a function's page at 1,440 pixels the list is at the right of the text, outside it, with nothing painted behind it, no border and no pane, and there is no link, pane, × or command of it; far down the page it is still at the top of the place, one part marked; a part pressed is gone to and marked, by the mouse and by the keyboard; a code's page, a page of the app and Home have their lists, and four pages that are lists have none; at 1,000 pixels with Topics open the list is once inside the page, after its title and before its first section, and still goes to a part; with Topics closed it is beside the text again; Home and a page of the app do the same.

**Reason.** The owner's ruling (#220, item 7): "on the page button should be removed and on the page pane should be permanent, no grey shade, in the same help page (should look like a part of the help page)".

## 24 November 2026: Each start on the Script place, and Help first on Home (release 0.2.4, step 11)

**Choices.**

1. _What a start is._ A project opened: by its address, by a reload, from the project screen. Each is a start, since each makes the project's window anew.
2. _The Script place._ Whatever place a project was left on (Data, Plots or Help), it opens on the Script place, with the file it last showed there: the file it was left on if it was left on one, otherwise the first script among the files open, otherwise a file, otherwise none. The files open, the panes, what is unfolded, the plot viewer's and the data viewer's state are as the project keeps them; gone to, a place is as it was left.
3. _Help._ The pages a reader opened were never kept between visits, so the first click on Help after a start shows Home. Every section of the Topics pane is then closed (Packages, Errors and warnings, Using Zemp Lite, and each family of codes inside its section), whatever the reader had unfolded before. Within a visit nothing is reset: Help returns to the page being read, and Topics is as the reader left it.
4. _What changes of what is kept._ Until 0.2.4 a project opened on the place it was left on, and what was folded in Topics was kept with the project. Both are now the start's own (`started`, in `src/app/views.ts`): the project's file still records them, and a start does not follow them. Whether Topics itself is open or closed is still the reader's choice, kept with the project.

**Tested.** Unit (`src/app/views.test.ts`): left on Help, Data or Plots, the first script open is shown; left on a file, that file; with no script, a file, and with no file, none; every section of Topics closed, the families with them; the files open, the panes and everything else unchanged, and the state given not altered. Browser (`tests/browser/kept.spec.ts`, where a browser keeps what was made): the first click on Help shows Home with the three sections closed and no list; the reader unfolds two sections and a family and reads a code's page; from Script back to Help the page and Topics are as they were; after a reload the Script place is shown with the project's script, and Help, clicked, is on Home with every section and the family closed again; left on Data and reloaded, Script; a project as 0.2.2 left it, on Help with its left pane closed, opens on Script, Help has the pane closed, and opened it has its sections closed. The tests of what Topics holds unfold its sections first, as a reader does; the plot viewer's test goes to Plots after the reload and finds it as it was left.

**Reason.** The owner's ruling (#220, item 8), with his answers of the same day: "every new run" is each start of the app; the landing page with the topics closed is what the first click on Help after a start shows; later in the visit Help returns to the page being read.

## 24 November 2026: The loading bar glides, and the size the screens give is the size the host sends (release 0.2.4, step 6b)

**The owner's word**, passed by the coordinating session and read in the Zeff repository before it was taken (commit 437e8f9, #220, item 10): shown the live loading screen, where with the engine kept the bar was full before it could be seen, "Yes, make it glide". `docs/spec/` is brought to that commit, compared byte for byte; one file differs from the copy of 011f2e4, the register of open decisions. The step is added to the checklist as 6b.

**Choices.**

1. _Two things kept apart:_ where the three steps have got to, and what the bar shows. The bar moves towards the steps at each frame, never faster than the whole bar in a second and never ahead of them (`src/app/start.ts`). So a start that is done in a third of a second is still seen to be made, over about a second; a slow fetching is followed as it comes, as before.
2. _The marks follow the bar._ A step is marked done once it is done and the bar has reached its end of the bar (seven tenths for the fetching, then fifteen hundredths for each of the others). So the marks, "Step n of 3" and the bar never disagree, and **Open Zemp Lite** turns violet, takes the cursor and answers Return when the bar is full, not before. A step that failed is marked at once.
3. _Less motion._ A reader who has asked the computer for less motion is shown where the steps are at once, with no glide.
4. _How the engine came._ The browser keeps its own record of each fetch (Resource Timing). Where a file has a body and nothing of it travelled, or only the short answer that it has not changed, the engine was already in this browser, and the first step says "already in this browser". Where it was fetched, the step gives the bytes that travelled, to a tenth of a megabyte. While it is still coming, and where a browser's record does not say, the step gives the size the build reckons.
5. _The measures._ The first start at the address is timed to the engine running, which the card says of itself, and not to the bar's end; so the figures stay comparable with those of earlier releases.

**Found on the way: the size the screens gave was not the size that travels.** The host, Cloudflare Pages, compresses a file with brotli as it sends it, at a low setting. Measured at `https://lite.zeff-lang.dev` on 24 November 2026, the engine of 0.2.3 (15,145,953 bytes) travelled as **4,080,713 bytes** with brotli and 4,182,045 with gzip. The 2.9 MB that the loading screen and the landing page gave, and that the notes of 0.1 to 0.2.3 call "as it travels", is the same file at brotli's highest setting (2,922,126 bytes here), which takes most of a minute to make and which this host does not use: it is the least a host could send, not what this one sends. So:

- the build now reckons the travelling size at brotli's setting 2, which comes within half of one per cent of what the host sent (`tools/facts-lib.mjs`); for this build, **4,063,622 bytes, 4.1 MB**, and that is what the landing page and the loading screen say;
- the check after each deployment holds the landing page's figure to the bytes the address really sends, within a tenth of a megabyte, and to the limit of risk R4;
- the measure of risk R4 (`tools/measure-worker.mjs`, the Zeff repository's own) is not changed here: it still prints the size at brotli's highest setting and with gzip. Against the limit of 5 MB the engine stands at 4.1 MB as this host sends it, not 2.9: the room left is 0.9 MB, not 2.1. This is told to the owner and to the coordinating session, whose the risk register is; it recorded the finding there the same day (Zeff 7a7a8ee: R4's early warning now says that "compressed" means as the host sends it, and #220 reads 4.1 MB), and `docs/spec/` here is brought to that commit, compared byte for byte.
- Whether the engine could be sent smaller (already compressed at the highest setting, and served so, which would send 2.9 MB) is an engineering experiment with the host for a later release; it is no part of 0.2.4's row and nothing of it is done here.
- The notes of 0.1 to 0.2.3 call the smaller figure the size "as it travels". They are corrected with a dated line when the notes of this release are written (step 15).

**The preview of the build** now answers a built file with the host's own headers for built files, as it already answered every page with the host's isolation headers, so that a browser is told here what it is told at the address. A test browser still does not keep a file of 15 MB between two visits, so the kept case is tested by giving the screen the browser's record as it stands for a kept file, and at the address by what the record there says.

**Tested.** Unit (`src/app/start.test.ts`): where the steps have got to; a start done at once fills the bar in about sixty frames; a slow fetching followed, never ahead and never back, a long wait between frames carrying it no further than the steps, and the steps begun again; the marks against the bar at each of its thirds, while a step runs, and where one failed; how the engine came, for a fetched file, an uncompressed one, a kept one, one answered "not changed", and a record that does not say. Under Node (`tools/facts.test.mjs`): the travelling size at the host's setting, kept by what the files hold; more than the measure's least, less than gzip, under 5 MB. Browser (`tests/browser/start.spec.ts`): the glide, frame by frame; the first step's three wordings. At the address (`tests/host/host.spec.ts`): the screens' figure against the bytes sent, and the kept case.

**Reason.** The owner's ruling (#220, item 10), and his standing rule that every number on a screen is true of the release that shows it (#211, item 12).

## 24 November 2026: Home of Help in the look of the screens (release 0.2.4, step 12)

**Choices.**

1. _As drawn_ (`~/dev/handbook/zemp-lite-0.2.4-help-mockup.html`, which the owner approved: "Yes, as drawn"): each part of Home is a card of the project screen's kind, white with a hairline, rounded, a soft shade under it, its icon in a hexagon at the left, its name in bold and its line under it. The title **Help** and the word **Topics** are in the display type. The versions are set plainly beside the names, the stage in a small outlined pill.
2. _The way on._ A topic's card says "Open →" at its foot, as the Scratch project's card says "Start here →". It is drawn, not read out: the card's button, whose name is the topic and its count, is the control, and it still covers the whole card. The arrow that stood at a panel's right is gone.
3. _The icons:_ a letter Z for Zeff, a window for Zemp Lite, a box for the packages, a warning sign for the errors and warnings, an open book for the pages on the app. They say nothing to a screen reader; the words beside them do.
4. _What Home holds is unchanged_ (#211, item 14): Zeff and Zemp Lite one after the other, each with its version and its words, the engine's counts, then the three topics, the packages' names as small links inside their card. Its sizes still follow the size chosen for code.

**Tested.** Browser (`tests/browser/help-home.spec.ts`): the tests of 0.2.3 hold what Home says, its counts, its panels' buttons and links, the keyboard, its column, 12.5 pixels and 4.5 to 1 in both themes, unchanged and green; a new test holds the look: five cards, each on the window's own white, rounded, with a shade, its icon a hexagon at the left of the words and hidden from a screen reader; the title and **Topics** in the display type; "Open →" on the three topics' cards and on no other, drawn and not read out; the name drawn twice; a card opened by its button.

**Reason.** The owner's ruling (#220, item 9): Help's landing page takes the look of 0.2.4's screens, and what it holds is unchanged.

## 24 November 2026: The small faults (release 0.2.4, step 13)

**The owner's word:** "Go, as recommended" took question 3 of the plan as recommended: the two faults of Help's search are mended in this release.

**Choices.**

1. _The font._ One rule of a list page of Help (the words that tell two functions of a name apart, as "of a frame") named a font the app does not ship, so the reader's computer chose one. It names the app's text font. Every rule of the app that names a font is now read by a test: the first font named must be one of the three shipped, and what follows it only the computer's own faces of the same kind, for the instant before the shipped font has come (#222).
2. _Return in Help's search, with no match marked._ It opens the page of what was typed where that is a name the engine has (a function, a package, a dataset) or a function of the project's own, as before; so `histogram` still opens the chooser of its two functions, and a name is never passed over for a longer one that begins with it. Otherwise it opens the first match the field offers: `lm` opens `reg`, `ttest` opens `t_test`, and a name with a slip of one key opens the name meant. Where the field offers nothing, the engine's own sentence is shown, as before. Whether a name the index has not is a function of the project's own is asked of the engine, since no index holds those.
3. _A suggested name is a link._ Where the engine says it has no such name and asks "did you mean" another, that other name is a link to its page. The name that was not found is said, not offered. Only the name after "did you mean" is linked; every other word of the engine's sentence is as it was.

**Tested.** Unit: every source of a screen read for the fonts it names, in style sheets and in the editor's theme, more than forty rules, none naming a font not shipped (`src/theme/fonts.node.test.ts`; with the old rule put back it fails and names it); the suggestion read from the engine's sentence, and none where it suggests nothing (`src/help/suggested.test.ts`). Browser (`tests/browser/help-search.spec.ts`): `lm`, `ttest` and `regg`, each with Return, open `reg`, `t_test` and `reg`; `histogram` opens its chooser and `reg` its own page; a word nothing matches shows the engine's sentence; on the page of a name the engine has not, the suggested name is a button with its title, the name not found is none, and the button, by the mouse and by the keyboard, opens the suggested name's page.

**Reason.** Faults found after 0.2.3 (`docs/progress.md`, 24 November 2026), and the owner's answer.

## 24 November 2026: The pages of Using Zemp Lite brought to this release (release 0.2.4, step 14)

**The standing rule** (#211, item 12): at every release the pages Zemp keeps itself agree with the app that release ships; every control they name is on the screen under that name, and every picture is made again from the running app.

**What changed in the words**, each put to the owner to read before the release (his answer to question 4):

1. **Finding help**, under _Search_, one sentence added: "With no match marked, ↵ opens the page of what you typed where that is a name of Zeff's, and otherwise the first match of the list: `lm` and ↵ opens `reg`." (Step 13.)
2. **Finding help**, under _Browse_: "a panel for each kind of page" is "a card for each kind of page" (step 12); "The **Topics** pane at the left lists the packages and the errors and warnings; beside a page it lists the pages around it" is "The **Topics** pane at the left has a section for each of the three; press a section's name to unfold it. Beside a page the pane lists the pages around it" (step 11: the sections are closed when Help is first opened); and "**On this page**, at the right, lists the sections of the page you are reading" is "At the right of a page its sections are listed, under the words On this page; press one to go to it" (step 10).
3. **Finding help**, under _From the script_, one sentence added before the one on F1: "Rest the pointer on a function's name in the script, and its usage is shown: the function's name with its arguments." (Step 9.)
4. **Projects, scripts and files** and **Exporting and opening a project**: **Open a project's zip…** is **Open project…** (step 7).
5. **Where the work is kept**: the words of its picture, for a reader who cannot see it, now describe the redrawn screen of projects: its four cards, the note under them, and at the right "No project yet" with the button that opens the Scratch project.

**The pictures.** All thirteen made again from the app by the pictures' script (`npm run pictures`), in the light theme; nine of the files changed: every one that shows the screen of projects, the Help place, the name, or the version. The script needed no change but the address of the app, made at step 2.

**Tested.** The tests of the pages as at 0.2.3, green: every control a page names is on the screen under that name; every function, package and code a page names is the engine's; what a page says the search finds, it finds; every picture is there with its words. One test that lists the keys **Finding help** names is brought to the page's new sentence.

**Reason.** The owner's standing rule, and his answer to question 4 of this release's plan.

## 24 November 2026: The check of the landing page's links out of the site asks GitHub's interface, not its pages (found on GitHub after step 8)

**What was seen.** Two deployments (of steps 8 and 9, commits a5c139b and cc1a83f) were reported failed, though each was deployed and every check of the site itself passed there, in both browsers. The one test that failed was step 8's own: it asked for each address the landing page links to out of the site (the repository's front page, its licence, its notices, its list of releases), and GitHub's pages answered 429, "too many requests", to GitHub's own machines, which ask often. A 429 says nothing of whether a page is there.

**Choice.** The question is put to GitHub's interface for programs instead: the repository, a file of its main branch, its releases. After a deployment it is asked with that run's own token, which the deployment job now gives the checks; from a desk it is asked without one. A link that is none of the three kinds the landing page uses fails the check outright, so a link added later has to be one the check knows how to ask about.

**Tested.** From this Mac at `https://lite.zeff-lang.dev`, in both browsers: the check passes, each of the five addresses answered 200 by the interface.

**Reason.** A check that fails for the asker's own frequency hides the failures that matter; #220, item 1, asks that every link goes to an address that exists, which is what is now asked.

## 24 November 2026: The whole, the measures and the notes (release 0.2.4, step 15)

**Choices.**

1. _One test of the whole_ (`tests/browser/front-whole.spec.ts`), in both themes: the landing page and the page of what is counted at a desk's width and a phone's; the loading screen while the engine comes and once it runs, at both widths; the project screen empty, naming with a name refused, with six projects, with a row's menu open, with a deletion and a new name asked, and on a phone; Home of Help and a function's page at 1,440, 1,200 and 1,000 pixels. Each state is held to the same floor: nothing under 12.5 pixels, nothing under 4.5 to 1, nothing wider than the window; and where the keyboard is walked, every stop of the Tab key has a name. The walk presses the key until it comes round to a control it has already stopped at, so every stop is seen wherever the cursor began; what a control says is taken without what is drawn for the eye alone.
2. _Two faults it found, before any release carried them, both mended here:_
   - _A row's menu cut by the fade._ With enough projects for the list to fade (step 7), the fade was a mask of the list, and a mask is laid over everything drawn inside it: a row's menu, which opens out of the list, was faded and cut with it, and its lower items could not be pressed with the mouse. The fade is now drawn over the list's lower edge, on the card's own ground, and takes no press; the list is not masked. The project screen's own test now presses the last item of a menu in a list of eight, and holds that nothing above it is masked.
   - _The badge in the grey button._ While the engine comes, **Open Zemp Lite** is grey, and the badge of the name inside it stood at 3.9 to 1: the small-print ink on a ground tinted with the same ink. In the grey button the badge has no ground of its own.
   - Besides: the badge written by hand on the page of what is counted was not marked as the badge it is, so the measure of the smallest text counted it; it is marked.
3. _The measures at the address._ The check after a deployment now times the landing page to its first drawing and adds up what it fetched, holds that nothing of the engine is among it, and that the whole is under a megabyte. From this Mac at `https://lite.zeff-lang.dev`: 2.2 and 2.6 s to its first drawing on a first request, 491 kB in 10 or 11 files.
4. _The notes_ are drafted (`docs/releases/0.2.4-notes.md`), their measures and their record of the checks to be completed at the release.
5. _The correction of the earlier notes._ Under the line of the measures of 0.2, 0.2.1, 0.2.2 and 0.2.3 that gives the engine "with brotli as it travels", one dated line says what the figure is (the least a host could send) and what a visitor downloads (about 4.1 MB). The old lines are left as they were written. The known issues of 0.2 had already said that the host sends 4.07 MB; the measures and the screens did not follow.

**Tested.** As above; and from this Mac at the address, the new measure and the corrected check of the links, in both browsers.

**Reason.** The checklist's step 15; the testing handbook's routine before a release; and the owner's rule that what a release says of itself is true.

## 24 November 2026: The test of the gliding bar does not count frames (found on GitHub after steps 12 and 13)

**What was seen.** GitHub's check of steps 12 and 13 (commits 0bbf2e4 and fbb380f) failed in one test, in one browser and then in both: the test of the gliding bar, written at step 6b and loosened once at step 12. On GitHub's machines, which run many browsers at once, the loading screen drew six to ten frames in the second the bar takes; the test asked for more than twenty, and judged the bar's pace between two of its own looks at the screen, which do not fall at the instants the screen draws.

**What it is not.** A fault of the bar. The bar is paced by the clock: at each frame it moves by the time that has passed, never more than the whole bar in a second and never past where the steps are (`glided`, held by unit tests). Few frames make it move in larger steps over the same second.

**Choice.** The test holds what does not depend on how many frames there were: the bar was seen short of full and ended full; it never went back; the button stayed grey, and the first step unmarked, until the bar had passed them; and from where the bar was first seen to full took at least that share of a second. The count of frames and the pace from frame to frame are no longer asserted; the pace is the unit tests' to hold.

**The steps' record.** The commits of steps 6b to 15 carry the test as it was, so GitHub's check of each may fail in it and in nothing else; the routine was green here at each. The check must be green on the commit that mends the test before step 16 is begun, and the notes of the release say so.

**Reason.** A test must fail for the fault it is of. This one failed for the speed of the machine it ran on.

## 24 November 2026: The test of the gliding bar notes each change as it is made (found on GitHub after the commit that mended it)

**What was seen.** GitHub's check of commit cc81972, which had mended the test of the gliding bar, failed in that test again, in one browser: the last thing the test's record held was the bar at 97, where the test expects it full.

**What it is not.** A fault of the bar or of the button. The screen's number and the button are drawn from one value in one stroke, and the button opens only when that value is full.

**What it was.** The test kept its record by looking at the screen once in each frame, before the screen drew that frame, so the record ran one frame behind the screen; and it read the record as soon as the button was seen open. Where frames are a sixth of a second apart the record did not yet hold the last frame. Reproduced here, in both browsers and every time, by slowing the frames to 160 ms and reading the record at once.

**Choice.** (1) The test notes the bar, the button and the first step at each change of the page as it is made, so the record is what the screen showed, and when; and it waits until the record itself holds the open button. (2) The test is run at two paces of frame: the machine's own, and frames 160 ms apart, so that what a busy machine does is tried on every run and not only on GitHub. (3) The number on the bar is the bar's value rounded down, not to the nearest: it says 100 only when the bar is full, which is when the button opens (rounded to the nearest, it could say 100 for one frame while the button was still grey). The test holds that too: the button is grey for as long as the number is short of 100.

**Reason.** As before: a test must fail for the fault it is of. And a machine's slowness that only GitHub has is found late and dearly; the second pace brings it to this Mac.

## 24 November 2026: The project screen shows no first-visit card before its list is read (found on GitHub at step 16)

**What was seen.** GitHub's check of commit 0b9606a passed the test of the gliding bar and failed in the whole-screen test of step 15, in one browser: on the project screen, after six projects were made, the Tab key reached **Open the Scratch project**, the button of a first visit's card, and no row of the list. The same test had failed once before, at the commit of step 15, among the failures of the gliding bar, and passed at the commit between.

**What it was.** A fault of the screen, of step 7. The list of projects is read from the browser's storage after the screen is drawn, and until it had been read the screen showed the card of a first visit, "No project yet", to a visitor who has projects. On this Mac that is a few thousandths of a second; on a busy machine it was long enough to be read.

**Choice.** (1) Until the list has been read the screen shows neither the list nor the card: the heading **Recent** alone. (2) A test notes every change of the page from the moment the project screen is asked for, and holds that the card's words never stand on it for a visitor with a project; it failed in both browsers before the mend. (3) The whole-screen test waits for the list's rows before it measures the screen with six projects, and for the card before it measures the empty one.

**Reason.** A visitor must not be told, even for a moment, that work is not there. And the test that found it did so by the chance of a slow machine; the new test finds it on any.

## 24 November 2026: Release 0.2.4 is closed

**The owner's word:** "Release 0.2.4".

**The routine at the close.** Here, on the release's own tree, which differs from the checked and deployed commit bce5ed5 in the version, the pictures and the documents alone: format, lint, types, the edition check, the Rust checks, the native tests of the worker, the worker's message tests, the measure (2,926.6 kB at brotli's highest setting; 4.1 MB as the host sends it, of 5 MB), the nine sample projects identical, the seven tests of the build's facts, 422 unit tests, and the browser tests whole in Chromium and in WebKit (635 passed, 3 skipped by design). The thirteen pictures of Using Zemp Lite were made again after the version was set, since the project screen shows it; eight of the files changed. The walk of a first and of a returning visitor at the address and the checks at both addresses were made at step 16, on bce5ed5.

**Not done, and said so in the notes.** The reader test (owed at Zeff 0.9.0 by the owner's decision at 0.2.1) and the checks by hand (a real keyboard, VoiceOver, Safari itself). The cause of the occasional wait before ⌘↵ on GitHub's machines is still not found.

**The registers.** They are the Zeff repository's. The review was sent to the coordinating session at step 16, which holds its edits for this release: #220 done in all ten items; #211's item 13 as replaced; #215 built; R4's figures (4.08 MB sent, 0.9 MB of room, no early warning seen); the seven red checks that only GitHub's slower machines showed. That session has added two details of this release to the design guide, section 9 (the bar's number rounded down; **Recent** alone until the list is read); they are not yet committed there, so `docs/spec/` here stays the copy at Zeff 7a7a8ee and is brought up when they are. No catalogued function shipped, so the catalogue's status column is not touched.

**The release.** Version 0.2.4 in `package.json`, `worker/Cargo.toml` and their lock files; the commit "Release 0.2.4"; the tag `v0.2.4`; a GitHub release marked a pre-release, as 0.2 to 0.2.3 were, carrying `docs/releases/0.2.4-notes.md`.

**What comes next for Zemp Lite.** The pages of a function and of a code reordered (#223), a release of its own, once the owner has typed the order of the parts; then Zemp 0.3 on "Start release 0.3", after Zeff 0.9.0 is released. Nothing of either is begun before his word.

## 24 November 2026: The specification's copy brought to Zeff 6e57f99, after the release

**What.** `docs/spec/` is the copy of the Zeff repository's `docs/spec/` at commit 6e57f99 ("Record the release of Zemp Lite 0.2.4 in the registers"), compared with it byte for byte. Two files differ from the copy at 7a7a8ee: the open decisions (#220 marked done in all ten items, with the two details the build settled; #211's item 13 built as changed; #215's hover) and the risk register (R4's figures at this release, and the seven red checks that only GitHub's slower machines showed; R4's rating unchanged, with the owner).

**The design guide** is not in `docs/spec/`: it is kept outside both repositories, and its section 9 now says the two details (the bar's number rounded down; **Recent** alone until the list is read). The sentence of the entry above that waited for a commit of it is answered by this.

**Reason.** The copy here names one commit of the Zeff repository and is that commit's, whole. This commit follows the tag `v0.2.4`, which carries the copy at 7a7a8ee.


## 24 November 2026: Proposed for the next release: the engine sent packed at the tightest setting

**The owner's words**, in this session, after release 0.2.4: "how to reduce engine download"; then, given the measures below and five ways with their costs, "enter tight packing as a proposal for the next release".

**What is proposed.** The build packs the engine's WebAssembly with brotli at its highest setting, once, and the host sends that file as it is, in place of packing it afresh at a low setting each time it is sent. Nothing of the engine changes, and no result: the browser unpacks the same bytes. The size the landing page and the loading screen give would then be reckoned at the highest setting, and the check after a deployment, which already holds that figure to the bytes the address sends, would prove it at the address.

**Measured**, on the engine of 0.2.4 (15,148,342 bytes unpacked: the compiled program 7,980,020, the data it carries 5,679,565, the table of internal names 1,467,616):

- as the host sends it now, brotli at about setting 2: 4,058,127 bytes;
- brotli at its highest setting: 2,918,859 bytes, which is 1,139,268 bytes less, 28 per cent;
- with the script of the worker, the measure of risk R4: 2,926.6 kB of 5,000 kB, against 4.1 MB as it travels today.

**To be tried before it is promised.** The host, Cloudflare Pages, does not send a file packed beforehand by itself. The trial at the address must show that the file arrives as packed and is not packed a second time; that the isolation headers and the year-long keeping of a built file are sent with it as now; that the browser still compiles the engine as it arrives; and that the first start is no slower in either engine. Where the host cannot be made to do so, the proposal falls and the download stays as it is.

**Not proposed here**, though measured and told to the owner in the same answer: leaving out the table of internal names (0.11 MB more at the highest setting); an optimiser run over the compiled program (not measured: the tool is not installed); compiling for size, which slows every run; and the help pages, their examples and the sample datasets as a separate download fetched when first asked for (about 0.4 to 0.5 MB of the download; a change of the engine's design, for the Zeff repository's register).

**Which release.** "The next release" is read here as whichever release of Zemp Lite the owner opens next: the pages of Help reordered (#223) or 0.3. That reading is this record's, not his word; the plan of that release puts it to him.

**Reason for recording here.** It is the owner's word on what a release of Zemp Lite is to carry; the register of open decisions is the Zeff repository's, and the coordinating session enters it there. Nothing is built: no release of Zemp Lite is open.

## 24 November 2026: The owner opens release 0.2.5: the app back at the root, the landing page removed, the tight packing its second step

**The owner's words**, in this session, after release 0.2.4: "I want "https://lite.zeff-lang.dev/app/" content would be landing page instead of content of https://lite.zeff-lang.dev". Asked what should become of the present landing page, he typed in place of an option: "I want moving I want "https://lite.zeff-lang.dev/app/" to https://lite.zeff-lang.dev"; asked when, he chose "A small release now, 0.2.5". Asked again whether the present page is kept at an address of its own or removed, he chose "Remove it". Asked whether 0.2.5 carries the tight packing (#224), he chose "Yes, as a second step": the release moves the app first, then tries the packing at the address, and goes out without it where the host cannot do it.

**What it means.** The app opens at the root of `lite.zeff-lang.dev`, as before 0.2.4. The landing page of 0.2.4 (open decision #220, items 1 and 2) is deleted with its tests, and its text and its table of the three regressions are shown nowhere. What else 0.2.4 brought stays: the loading screen and the project screen redrawn, the name drawn with its badge, the four changes of Help, and the address for a page of Help, now `/#/help` and a page after it.

**Engineering, taken here.** An address with `/app/` in it, kept from 0.2.4, goes on to the same place at the root, as an address of the root went on to `/app/` in 0.2.4. How is settled in the release's plan.

**Not begun.** The row 0.2.5 of section 15 of the Zemp Specification and the entry of the register are the Zeff repository's; the coordinating session was asked for them the same day. The plan is written from that row and shown to the owner, and no code is written before his "go".

**Reason.** The owner's word on what a visitor meets at the address; a change of what the specification says of 0.2.4, so a release of its own carries it.

## 24 November 2026: Release 0.2.5 planned; the specification's copy brought to Zeff b1597bf

**The owner's word**, passed back by the coordinating session and read in the Zeff repository before it was taken (commit b1597bf, on the main branch there under the owner's name, "Enter Zemp Lite 0.2.5: the app back at the root, the landing page removed (#225, #224)"): the row 0.2.5 of section 15 of the Zemp Specification; open decision #225, decided, with his four answers as he gave them here; #224 placed as this release's second step; #220 noted as undone in its items 1 and 2 alone; #223's deadline now "its own release after 0.2.5".

**Choice.** `docs/spec/` is the Zeff repository's at commit b1597bf, compared byte for byte. Two files differ from the copy at 6e57f99: the Zemp Specification (the row 0.2.5) and the register of open decisions (#224, #225, the notes on #220 and #223). The plan is `docs/releases/0.2.5.md`: six steps, and no question for the owner, since his four answers settle what the release carries.

**Engineering, chosen in the plan.**

1. _`/app/` is a page that goes on_, not a rule of the host: a page that draws nothing and replaces its address by the same place at the root. It is the way 0.2.4 led an old root address to `/app/`, turned about; it is served and tested here as at the host, and it would go with the app to another host.
2. _The landing page is deleted in the step that moves the app_, and what only it used is cleared out in the step after, so that neither commit leaves a page with no address or a check of a page that is gone.
3. _The tight packing is tried on a deployment beside the real one first_ (a preview of the host under its own address), and the real address is given the packed engine only when the checks pass there: a fault in how the engine is sent would leave the app unable to start.
4. _If the trial falls_, the step's changes are taken out by a commit of their own, never by rewriting history.

**Reason.** The checklist is written from the row, as the standing instructions ask; no code is written before the owner's "go".

## 24 November 2026: Release 0.2.5 is opened (step 1)

**The owner's word:** "Go", on the plan of `docs/releases/0.2.5.md`, which put no question to him.

**Choice.** Version `0.2.5-dev`, in the app's manifest and the worker's. The findings of the reading and the four engineering choices are those of the entry above ("Release 0.2.5 planned"): `/app/` a page that goes on; the landing page deleted in the step that moves the app and its leavings cleared in the step after; the tight packing tried on a deployment beside the real one first; a fallen trial taken out by a commit of its own.

**Reason.** The checklist's step 1.

## 24 November 2026: The app at the root, and `/app/` a page that goes on (release 0.2.5, step 2)

**Choice.**

1. _Two pages still, turned about._ The build's page of the root is the app's (`index.html`, `src/main.ts`); `app/index.html` is a page with no element to draw in and one small script (`src/moved/`), which replaces the address by the same place at the root. One folder of built files for both, as before.
2. _What goes on, and how._ Whatever follows the `#` of an address of `/app/` is carried to the root unread: a project, the naming of a new one, a page of Help, or nothing. The app reads it there as it reads any address, so the page at `/app/` knows nothing of what an address may name and need never change. The address is replaced, not followed, so Back does not return to `/app/` to be sent on again. `/app/index.html` is the same file and goes on the same way.
3. _An address of before 0.2.4_ (the root with a project after its `#`) is the app's own again: nothing sends it on, and a test holds that.
4. _The landing page is deleted whole in this step_, its page, its helpers (the words, the colours of the printed table, the going-on of 0.2.4) and its tests: the helper of its words read the going-on that this step removes, so the two could not be parted as the plan had them. Step 3 keeps what else the plan gave it: the facts of the build that no screen shows now, the build's stop on unwritten notes, and the comments.
5. _The page of what is counted_ leads back to Zemp Lite by one link, to the root; its link to "the front page" is gone with that page.
6. _The size the build reckons, kept on the loading screen for the check._ The check after a deployment held the landing page's figure of the engine's size to the bytes the address sent. With that page gone, the loading screen's first step carries the build's figure as a mark of its own (`data-reckoned`) beside what it says, and the check reads it there: the step itself says the figure only until the engine has come, which is too short a time for a check to read it.
7. _The checks at the address_ (`tests/host/host.spec.ts`, `tools/check-host.mjs`): the root answers with the app's page and starts the engine; `app/` answers with the page that goes on, with the isolation headers, and goes on with nothing after it, with a project and with a page of Help; `/#/help/…` opens its page. Gone with the landing page: its links out of the site, its weight and its first drawing.

**Tested.** Unit: where an address of `/app/` leads, for a project, the naming of a new one, a page of Help, nothing, and anything else. Browser, in both engines: the root is the project screen with nothing of the landing page; a first visit opens on the loading screen, which starts the engine at once; each kind of `/app/` address goes on and Back does not return; a project made is found by its address of 0.2.4; an address of before 0.2.4 is not sent on; the page of what is counted leads back. Forty-one files of tests that opened `/app/` open the root.

**Found by the routine.** The test that reads every rule naming a font, and holds each to the three shipped faces, first makes sure its reading finds the rules at all: it asked for more than 40, and finds 35 now that the landing page's own are gone. That floor is of the reading, not of the fonts; it is set at 30 with the count beside it, and what the test holds of each rule is unchanged.

**Reason.** The checklist's step 2; open decision #225, items 1 to 3.

## 24 November 2026: What only the landing page used, cleared out (release 0.2.5, step 3)

**Choice.**

1. _The facts the build takes from the engine are the engine's travelling size alone_ (`tools/facts.mjs`, `tools/facts-lib.mjs`, `src/app/facts.ts`). The engine's version, the three counts, the part of the Scratch script and its print were shown by the landing page and by nothing else: the app names its engine from the engine itself, and Help's Home counts from the engine as it runs. With them go the build's run of the Scratch script under Node and the five tests of what could stop it; the two tests of the size stay, with the hold to the measure of risk R4.
2. _The build no longer stops where a release's notes are not written._ It stopped because the landing page linked to them; nothing in the app does. The notes are still a part of closing a release, which the standing instructions ask for.
3. _Four colours go from the tokens_ (the landing page's foot with its two inks, and the short rule under a band's title), with their pairings in the test of contrast; no rule of the app names them. The deep violet band stays: the loading screen has it.
4. _The check after a deployment no longer asks GitHub's interface about links_, so the deployment's workflow no longer hands it a token.
5. _A test holds that the build carries nothing of the landing page_: the built pages are three (the app, the page at `/app/`, what is counted); no built page, script or style holds one of the landing page's headings or its marks; and the page at `/app/` has no style, no element to draw in, and one script under a thousand characters that names no file but the small helper the build tool puts before every page's script (under two thousand characters, naming nothing).

**The words, read again.** No page of **Using Zemp Lite** names the landing page, `/app/`, an address or **Open Zemp Lite**; `README.md` names neither. None of the thirteen pictures shows the landing page or an address. Nothing is changed, and nothing is put to the owner to read.

**Reason.** The checklist's step 3; open decision #225, item 3.

## 24 November 2026: The engine packed tight by the build, sent by a function of the host, and tried beside the address first (release 0.2.5, step 4)

**What the reading of the host's documents found**, before anything was written (Cloudflare's own pages, read on 24 November 2026): Pages does not send a file packed beforehand by itself, and a `Content-Encoding` set through the headers file is not a supported way. What is supported: a function of the host (`_worker.js` in the built folder) may answer with a body that is packed already, saying so (`encodeBody: "manual"`), and the host then sends it untouched to a browser that takes that packing; `_routes.json` names the addresses a function answers, and every other file is served without it and without its cost; the headers file is not applied to what a function answers; a preview of the host (a deployment under a branch's name) runs functions as the real address does.

**Choice.**

1. _The worker's build packs the engine_ (`worker/build.mjs`, `tools/pack-lib.mjs`): brotli at its highest setting, 11, with the widest window a browser unpacks, 24; written beside the engine as `zemp_worker_bg.wasm.br`. It takes 26 seconds on this machine, so the packed bytes are kept by the engine's digest (`node_modules/.cache/zemp-lite/`) and an engine built again to the same bytes is not packed again; what is kept is used only if it unpacks to the engine. Measured on this build's engine: 2,917,778 bytes of 15,148,342.
2. _The build of the app puts three things into the built folder_ (`vite.config.ts`): the packed engine beside the engine under the engine's built name; `_routes.json`, which names the engine's address alone; and the host's function as `_worker.js`, with the headers of `public/_headers` written into it, so that the headers have one source. The build stops where the packed file does not unpack to the engine it carries.
3. _The function_ (`tools/host-worker.js`) answers the engine's address for a browser that takes brotli with the packed file, marked as brotli, as WebAssembly, with the headers and the file's tag; it answers "not modified" to a browser that has it; and whatever it does not know (a browser that does not take brotli, no packed file beside the engine, the host failing to find it, another method, another file) it hands to the host to answer as it always did. Nothing in it can leave the engine unsent.
4. _The size the loading screen gives_ is the packed file's own size with the small script reckoned as the host packs it: 2,923,265 bytes, "2.9 MB". It is no longer a reckoning of what the host will do to the engine, but the size of the file the host is given to send.
5. _The server of the tests answers as the function does_, so the browser tests meet an engine sent packed: Chromium asks for brotli over the plain connection of the tests and is sent it; WebKit asks for it only over a secure connection, so here it is sent the engine whole, as the function would send it, and meets the packed engine at the address.
6. _Tried beside the address first, at every deployment from now on_ (`.github/workflows/deploy.yml`). The build is sent to a preview of the host (`https://trial.zemp-lite.pages.dev`), and the whole check of the address is made there, in both engines; only then is it sent to the address and checked again. A build that cannot start the engine never reaches the address. It costs each deployment about a minute.
7. _The check of a host asks for the engine twice_ (`tools/check-host.mjs`), as it travels and not as Node unpacks it: packed, it must be marked as brotli, be WebAssembly, carry the headers, unpack to the engine sent whole, and be the build's packed file to a byte where the build is at hand (elsewhere: under two ninths of the engine, which the host's own packing does not reach); whole, it must not be packed. Run against the address as it stands today, it finds the fault this step removes: "the host packed the engine itself".

**Left as it is.** The measure of risk R4 (`tools/measure-worker.mjs`, the Zeff repository's own): it packs at setting 11 with the usual window and reads 2,928.6 kB for the two files; the engine now travels 5 kB under that, by the wider window.

**A limit to know.** Each fetch of the engine by a browser that has not kept it is one call of the function, and the host's free plan allows 100,000 a day over all functions of the account. The engine is kept by a browser for a year, so only first visits and new versions call it. For the notes' known issues.

**Tested.** Under Node: the packing (it unpacks to the same bytes; packed once and kept by what the file holds; what is kept for other bytes is never used); the function, run as the host runs it with a host of the test's making (packed to a browser that takes brotli, with every header; "not modified"; the headers alone; whole to a browser that does not take it, in five ways of not taking it; whole where no packed file stands or the host fails; nothing else touched); the size reckoned. In the browser, both engines: the build carries the packed engine and the one route; the function as the build wrote it carries every header of the headers file; the engine asked for packed and whole is the same engine; a first visit fetches it, checks its digest, compiles it as it arrives and runs a script.

**Reason.** The checklist's step 4; open decision #224; findings 7 and 8 of the plan.

## 24 November 2026: The loading screen's button is named Start (release 0.2.5, step 4b)

**The owner's word**, given in the coordinating session and read in the Zeff repository before it was taken (commit d934ffb, on the main branch there under the owner's name, "Name the loading screen's button Start in Zemp Lite 0.2.5 (#225)"): "open zemp lite ->" should be replaced by "Start". It is item 5 of open decision #225, placed in 0.2.5, and the row 0.2.5 of section 15 names it. The coordinating session then passed his "go" for building it within this release. `docs/spec/` is the copy at d934ffb, compared byte for byte; two files differ from the copy at b1597bf (the row, and #225 with the note on #220).

**Choice.**

1. _A step of its own, 4b_, added to the checklist after the plan and the owner's "go", before the closing steps, so that the whole-screen test, the measures, the pictures and the notes all carry the new name.
2. _The button says "Start" and nothing else_: the name drawn with its badge and the arrow are gone from it, with the three rules of style that served them. It is drawn in capitals, as the drawing has it, and is read aloud and found as "Start". Grey until the bar is full, then open with the cursor on it, Return pressing it; the line under it says what it said ("Opens as soon as the engine is ready.", then "or press ↵").
3. _Nothing else names the button._ No page of **Using Zemp Lite**, no page of Help and no picture shows or names it, and `README.md` does not; so no sentence is put to the owner to read.

**Tested.** Browser, in both engines: the button is the loading screen's one button, says "Start" and is read as "Start", grey and then open; nothing is drawn inside it and no arrow stands on the screen; the line under it in both states; no button is named **Open Zemp Lite**. Fifteen places of the tests that pressed the button by its old name press it by its new one, and the whole-screen test finds "Start" among the stops of the Tab key. The test of the name drawn counts it twice on the loading screen (its heading and its sentence), not three times.

**Reason.** The checklist's step 4b; open decision #225, item 5.

## 24 November 2026: The trial of the tight packing held (release 0.2.5, step 4)

**What was seen**, on GitHub, for commit f8956dd. Its check was green in both browsers. The deployment sent the build to the trial address (`https://trial.zemp-lite.pages.dev`) and there: the host sent the engine, to a browser that takes brotli, as the build packed it, to a byte (2,929,528 bytes of 15,145,953, GitHub's own build of the engine, which differs by a few thousand bytes from this machine's), marked as brotli and as WebAssembly, with every header of the headers file and the year's keeping; it unpacked to the engine sent whole; and sent whole to a browser that does not take brotli. All 16 checks of the address passed in Chromium and WebKit: the digest of what arrived was the engine's, the engine was compiled as it arrived (no word of the binding on the console), a kept engine was said to be kept, and the first start took 0.8 s in Chromium and 1.8 s in WebKit. Then the build was sent to the address, and both addresses and the 16 checks passed again: the engine travelled as 2,929,528 and 2,932,876 bytes as the two engines count them, against 4,081,843 and 4,085,764 at the deployment before; the first start took 1.5 s and 2.0 s (at the three deployments of this release before it: 1.3 to 1.6 s in Chromium, 1.6 to 2.1 s in WebKit). Read again from this machine at `https://lite.zeff-lang.dev`: the same bytes.

**So.** Each of the conditions of open decision #224 is shown: the engine arrives as about 2.9 MB and is the engine; the isolation headers and the keeping are sent with it; it is compiled as it arrives; "already in this browser" is still said; the first start is no slower. The step stays, and 0.2.5 carries the tight packing. The engine travels 1.15 MB lighter, 28 per cent.

**Reason.** The checklist's step 4, its "done when".

## 24 November 2026: The whole, the measures and the notes (release 0.2.5, step 5)

**Choice.**

1. _The whole-screen test stays as 0.2.4 wrote it_, without the landing page's states (taken out at step 2) and with **Start** among the stops of the Tab key (step 4b): the loading screen while the engine comes and once it runs, the project screen empty, naming, with projects, with a menu open and with a question asked, the page of what is counted, and Help's Home and a function's page, each through 12.5 pixels, 4.5 to 1, both themes, a desk's width and a phone's. Nothing new is drawn by this release, so no state is added.
2. _One test is added_: an address of a part of the landing page of 0.2.4 (the root with `#see-it-work` after it) opens the app, as the notes say.
3. _The measures_ are those the checks at the address print at each deployment, read from GitHub's record of each; the notes give them as ranges over the deployments of the release, and the size of the engine before and after the packing.
4. _The notes_ (`docs/releases/0.2.5-notes.md`) are drafted: what shipped, the three changes a reader meets (the address, the landing page gone, **Start**), the reference versions, what is left out, known issues (the function's limit of calls a day among them), the measures so far. The record of the pre-release routine and the last measures are added at step 6.
5. _The specification's copy_ is brought to Zeff 6dfb777 ("Record that the tight packing held in Zemp Lite 0.2.5 (#224, R4)"), read there before it was taken and compared byte for byte: the register of open decisions and the risk register differ from the copy at d934ffb.

**Reason.** The checklist's step 5.


## 24 November 2026: The host's page is never passed on as the engine (found at the pre-release routine of 0.2.5)

**Found.** At the deployment of the commit of step 4b, one check at the trial address needed its second try: in Chromium the engine had not started within thirty seconds of the first request, and started in three seconds on the retry. The record does not say what the loading screen showed. Looking for a cause, an old weakness of the host was found and confirmed at the address: an address under `/assets/` that is no file is answered with the app's page (status 200, `text/html`), and with the headers the headers file gives a built file, `Cache-Control: public, max-age=31536000, immutable`. For some seconds after a deployment a place of the host may not have been given a new file yet (the check of a host has always allowed for this), and a browser asking that place for the new engine would be sent the page and told to keep it for a year: the loading screen would say the digest differs, and **Try again** would be answered from the browser's own keeping with the same page. It is not of this release's making: it has been so since the alpha was first deployed (release 0.2, step 17). Whether the second try above was this is not known.

**Choice.**

1. _The function added at step 4 no longer hands such an answer on._ Asked for the engine, where the host answers with a page, it answers "not yet": status 503, not to be kept (`no-store`), with the isolation headers. The loading screen then says the host answered 503, and **Try again** fetches afresh, which a test of the screen already holds. This covers the engine for every browser, since the engine's address is the function's; it is the file a reader waits for and the one the function already answers.
2. _The check after a deployment prints what the loading screen says_ where the engine does not start, so that another such failure names its cause.
3. _Not done here: the other built files_ (the app's scripts, styles and fonts, and the worker's script). They are served by the host without the function, which is why they cost nothing, and the same weakness stands for them in the seconds after a deployment. A remedy is a design question (the function over every built file, at a cost against the host's daily limit; or files named so that the host cannot answer a missing one with a page), so it is put to the coordinating session for the registers and named in the notes' known issues.

**Tested.** Under Node: the host answering with its page, to a browser that takes brotli, to one that does not, and for the headers alone, is answered 503, not to be kept, with the isolation headers and no page in the body; with the packed file there and the engine not, the packed engine is still sent to a browser that takes it.

**Reason.** The pre-release routine (testing handbook, section 2.4, item 1): only fixes from here on, and this mends the release's own new piece so that it cannot carry on a fault of the host.

## 24 November 2026: The pre-release routine of 0.2.5 (step 6)

**What was done**, of the testing handbook's section 2.4, the items that exist here.

1. _Features frozen_ after step 4b. One change followed, a mending: the host's function no longer passes the host's page on as the engine (the entry above).
2. _The whole suite_, on the last commit that changes the app or its host (b30d349): green on this Mac and on GitHub in both browsers. GitHub's check was green on every commit of the release it checked (b52b563, 4b1ca01, f8956dd, 44b14fc, e1fd6e3, b30d349), and each was deployed.
3. _The samples and the pictures._ The nine sample projects are identical to what `zeff run` prints, at every run of the routine. The thirteen pictures were made afresh and looked at: four identical, nine differing only in the version a screen shows (0.2.5-dev for 0.2.4) and in a time of day or a run's duration. They are made once more at the release, when the version is 0.2.5.
4. _At the address._ The commit was sent to the trial address and then to the address, and the 16 checks passed at each in both engines; from this Mac both addresses answer as they must. The walk in both engines (a scratch test, not kept in the repository): a first visitor and a returning one, as the notes set out. In Chromium the returning visitor's project was found by its address of 0.2.4 and by its address of before 0.2.4; WebKit's test browser keeps no project between pages, so there the addresses were seen to go on to the app.
5. _The notes_ are completed: the measures over the six deployments, the record of the trial and of this routine, the known issues.
6. _The registers_ are the Zeff repository's: the review is sent to the coordinating session (#225 done in its five items; #224 held and built; R4's figures; the weakness of the host for the registers to place).

**Not done, and said in the notes:** the reader test (carried to Zeff 0.9.0 by the owner's decision at 0.2.1) and the checks by hand.

**Reason.** The checklist's step 6. The release itself waits for the owner's word.

## 24 November 2026: Release 0.2.5 is closed

**The owner's word:** "Release 0.2.5", after the report of step 6.

**What was done.** Version 0.2.5 in the app's manifest and the worker's. The worker built again (the version is in it): the engine of the release packs to 2,918,316 bytes of 15,148,342 on this machine, and the measure of risk R4 reads 2,928.2 kB. The thirteen pictures made again: nine differ, in the version a screen shows and in a time of day or a run's duration. The notes dated, with those two figures of the release's own tree.

**The routine at the close.** Here, on the release's own tree, which differs from the checked and deployed commit b30d349 in the version, the pictures and the documents alone: format, lint, types, the edition check, the Rust checks and tests, the worker's messages, the measure, the nine samples identical, the eleven tests of the engine's size, its packing and the host's function, 418 unit tests, and 647 browser tests in both browsers (3 skipped by design). Green. GitHub's check of the release's commit and its deployment are read after the tag is pushed, and what they show is told to the owner.

**The functions' catalogue** has no row of a Zemp release; its status column is the Zeff repository's.

**The registers.** They are the Zeff repository's. The review was sent to the coordinating session at step 6, which entered the finding of the host as risk R13 and holds what says "released" for this word: #225 done in its five items; #224 held and built; R4's figures.

**Reason.** The standing instructions' closing of a release.

## 24 November 2026: The specification's copy brought to Zeff 6af2614, after the release

**What.** `docs/spec/` is the copy of the Zeff repository's `docs/spec/` at commit 6af2614 ("Record the release of Zemp Lite 0.2.5 in the registers (#225, #224, R4)"), read there before it was taken and compared byte for byte. Two files differ from the copy at 6dfb777, which the tag `v0.2.5` carries: the open decisions (#225 done in its five items, with the tag and the commit; #224 done) and the risk register (the owner's rating of R4, Low, given in the coordinating session; R4's figures at this release; and the new risk R13, "A browser keeps a wrong file of Zemp Lite for a year", which is the weakness of the host found at step 6, its remedy for the app's other built files left as this repository's engineering at its next release).

**Reason.** The copy here names one commit of the Zeff repository and is that commit's, whole. This commit follows the tag `v0.2.5`.

## 24 November 2026: A test of the project screen waits for the list before it presses Tab (found on GitHub at the release's commit)

**Found.** GitHub checked the commit "Release 0.2.5" twice, once for the branch and once for the tag. The check for the tag was green; the check for the branch failed in one browser test of 647, in Chromium: "every card and every row is reached by the Tab key, in the order of the screen" did not find the project's row among the stops. The commit after it, which changes documents alone, was green and is the one deployed; both addresses show version 0.2.5 and send the engine packed.

**The cause, reproduced here.** Since 0.2.4 the project screen draws its list only once the list has been read from the browser's storage, so that a visitor with projects is never shown the card of a first visit. The test made a project, returned to the project screen and pressed Tab at once. Where the storage answers late, the Tab key has passed the place of the list before the row is drawn. With the storage made to answer 400 ms late, the test fails here every time, with the same words as on GitHub; with a wait for the row, it passes in both browsers. The screen is right: the row is there a moment later, and a reader who presses Tab then reaches it. The same thing was mended for another test at 0.2.4 (the whole-screen test); this one was missed.

**Choice.** The helper of the project screen's tests that makes a project and returns to the screen now waits for that project's row before it hands back. Nothing of the app changes, and nothing a test holds is loosened. The tag `v0.2.5` is not moved: the release's commit carries the test as it was, and its app is the app that passed.

**Reason.** A failure of GitHub's check is read and its cause found, never passed over because another run was green.

## 24 November 2026: One run of the routine failed in an unrelated test, once, and the commit was pushed before it was read (after release 0.2.5)

**What happened.** The commit that makes the project screen's tests wait for the list (23f1b6c) was committed and pushed before the result of its routine had been read: the command that read the result went straight on to the commit. That run had failed, in one browser test of 647, in WebKit: "Run to here, on a statement's line number, runs the statements before it" pressed **Run to here** and no run began within five seconds. The test is not one the commit touches, and the commit changes no part of the app: one helper of the project screen's tests, and documents.

**What was done about it.** The test was run forty times over in WebKit and passed forty times. The whole routine was run again on the pushed commit and was green (418 unit tests, 647 browser tests, 3 skipped by design). The cause of the one failure is not found; it has not been seen in the twenty-odd runs of the routine of this release, here or on GitHub. It is recorded so that a second sighting is known for one.

**For the working.** The result of a routine is read, as a step of its own, before anything is committed on it. A command never both reads the result and commits.

**Reason.** A step is committed only when the routine is green, and a failure is told as it was.


## 27 November 2026: Release 0.3 is planned; the specification's copy is brought to Zeff f0c83be

**The owner's word.** On 26 November 2026 he asked for 0.3 and was told that it stands on Zeff 0.9.0, then finished and not released; he released it that evening, and on 27 November wrote "ready to start 0.3". That is taken as "Start release 0.3".

**What was confirmed.** `v0.2.5` is tagged (b6ded13) and the working tree was clean, the three commits after the tag changing a test's helper and documents. Zeff 0.9.0 is released: the tag `v0.9.0` on commit 670e73f of the Zeff repository, with a GitHub release.

**The copy.** `docs/spec/` is the copy of the Zeff repository's `docs/spec/` at commit f0c83be ("Record the signing, the installation check and the publishing of release 0.9.0"), each file taken from the commit and compared with it byte for byte. Two files differ from the copy at 6af2614: the register of open decisions (#226 to #230 entered, among them #228, a project's other text files opened to be read, decided by the owner on 25 November 2026 and placed in the next Zemp Lite release, and #230, the reader test moved to 0.11.0; the status at the close of 0.9.0) and the risk register (the review at 0.9.0).

**The plan.** `docs/releases/0.3.md`: 23 steps in seven parts, with what the reading found, what the release leaves out and four questions for the owner. Three readings of it are this session's, and are said in the plan so that he may overturn them:

1. _The spike of the Typst module is step 2_, straight after the opening, as the record of 23 November 2026 asks, and before the engine's steps, though Paper's own steps come later: what it finds of licences and fonts may need his answer, and the other steps go on while he gives it. A fifth thing is added to the four it settles: whether a place on the set page is traced to its place in the source, on which two pieces of the row rest.
2. _#228 is in this release._ Its decision places it in "the release of #223 if it comes before 0.3, otherwise 0.3"; the release of #223 has not come.
3. _What the editor asked of the engine (#175: C5, C6, C22; #197; #178) is taken up here_, in steps 6 and 7. The row names the release's methods alone, but the app's stand-ins were each recorded as lasting until the engine gave its own (the sections read from comments, 0.2.1; the plot of a name bound twice, 0.2), and Zeff 0.9.0 gives them. No screen changes by it but the one known limit lifted.

**Left out, and why.** **Run section** (#178) is named by the Zemp Specification as planned "before Zemp Lite 1.0" and by no release's row, so it is not pulled into this one. The remedy of R13 is in (step 4): it was left to this release at 0.2.5, and the Typst module is one more built file to guard.

**Nothing is built.** No file of the app is changed by this entry; step 1 opens the release on the owner's "go".

**Reason.** A release is planned before any code, and the plan is put to the owner in plain words with the questions only he can answer.

## 27 November 2026: Release 0.3 is opened; the owner's four answers

**The owner's word.** On the plan of `docs/releases/0.3.md` and its four questions, each put with a recommendation: "Go, as recommended".

**His answers, so given.**

1. _The Variables pane (#209): option A._ Every kind of variable in the register's table, at this release: long text by the lengths of its values, with its empty and missing rows, five values in full and the values that repeat; text of few values with a line naming `category()`; a variable whose every value differs said to look like an identifier; an ordered category in the order of its levels; a number with its unit and measure where the data carries them; an opaque column counted, with its first values as printed. Steps 20 and 21 are both in the release.
2. _What **Run** does in Paper: the scripts whose exported files the paper uses_, in the order of their names, the page set again with what they wrote; a paper that uses none says so.
3. _Where a new paper is made: a folder `paper/` of the project._ **New paper…** asks its name and makes it there (`paper/paper.typ` for the first); a `.typ` file anywhere in a project opens in Paper.
4. _The Scratch project carries a short sample paper_: one page that sets a table and a figure its scripts export, fetched and set only when Paper is opened.

**#228 stays in this release** (a project's other text files opened to be read): he was told it is here by its own words and is his to move, and did not move it.

**For the coordinating session**, which alone edits the register and the specification: #209 decided as A at Zemp 0.3; the row of 0.3 in section 15 of the Zemp Specification to name #209 and #228; the folder `paper/` (answer 3), which the project's folders in section 2 of the Engine Specification do not name. Nothing in `docs/spec/` is changed here; the copy is brought up when those entries are made.

**The version.** `0.3.0-dev` in `package.json`, `package-lock.json`, `worker/Cargo.toml` and `worker/Cargo.lock`, as each release since 0.2.1 is opened; the interface writes it as 0.3-dev (`src/app/version.ts`: the patch left out where it is 0). The engine stays Zeff 0.8.0 until step 3.

**Four tests that named the release.** One unit test and three browser tests held the version to the 0.2 line (`/^0\.2\./`, "0.2" on the Start and welcome screens) or, in Help's Home, compared the screen with the version as `package.json` writes it, where the screen writes it by the app's own rule (`0.3.0-dev` is shown as 0.3-dev; the two agreed at every release since 0.2.1 because its patch was never 0). The screens were right. The tests now name the 0.3 line, and Home's test writes the version as the interface does. Each holds what it held; none is weakened. Found by the routine, which was run three times: the unit test stopped the first, the three browser tests the second, the third is green.

**The engineering choices of the plan**, recorded with it in the entry above (the spike as step 2; what the editor asked of the engine taken up in steps 6 and 7; R13's remedy in step 4), stand.

**Reason.** The owner's "go". A release is opened by a commit that changes the version and the records and nothing of the app, so that the routine is seen green before the first change.

## 27 November 2026: The spike of the Typst module (release 0.3, step 2; #172, option A)

**What was done.** Typst was built as a module for the browser outside the app and outside both repositories (`~/dev/handbook/zemp-paper-spike-0.3/`, with a note of what the folder holds): `typst`, `typst-layout`, `typst-pdf`, `typst-svg` and `typst-ide` 0.15.1, bound with `wasm-bindgen` 0.2.129 as the engine's worker is, with the flags of the worker's build. It was given a sample paper of eight pages (A4, justified, numbered headings, two displayed formulas, cross-references, a table and the lines of a test as `export` wrote them to `.typ`, and a scatter of 18,000 points as the engine's SVG, 846 kB), and measured under Node and in Chromium and WebKit through Playwright. Nothing of the app is changed. The five things the step was to settle:

**(a) Licences.**

- _The crates._ 294 are linked for the browser's target. Each is under MIT, Apache-2.0, BSD, ISC, Zlib, the Unicode licence, or more permissive (0BSD, CC0, the Unlicense, the Boost licence offered beside Apache-2.0, Apache-2.0 with the LLVM exception offered beside the others). None names the GPL, the LGPL, the AGPL, the MPL or the LPPL. Read from the licence field of every crate in the build's tree.
- _The hyphenation patterns._ A copy of the crate `hypher` 0.1.8 with fifteen languages taken out, the patterns deleted and their features removed: the thirteen under the LPPL alone (Afrikaans, Catalan, Greek, Croatian, Icelandic, Georgian, Kurmanji, Dutch, Russian, Serbian, Swedish, Turkish, Ukrainian), Hungarian (MPL, GPL or LGPL) and Slovak (the crate's copy still states the GPL). It is put in place of the published crate by a `[patch]`, and the build takes it. 33 languages remain, as the Zeff session read their licences at this version (Zeff's record of 19 November 2026). A paper in a language taken out sets without an error and without a warning, its words unbroken: tried with Dutch and Russian, whose page is the same whether hyphenation is asked for or forbidden, while the pages of German and English differ, so their words are broken.
- _The data inside Typst's assets_ (the fonts that stand for a PDF's standard fonts, the colour profiles, the line-breaking data, the tables of HTML and MathML) are permissive, as Zeff's record found for this version; Typst's own bundled fonts are behind a feature that is left off.
- _The fonts, which is where a choice is needed._ Typst names three faces by default. Text, Libertinus Serif: SIL Open Font Licence 1.1, allowed by the ruling of 0.1. Mathematics, New Computer Modern Math: the GUST Font Licence, which is the LPPL with a request added, **not allowed**. Code, DejaVu Sans Mono: the Bitstream Vera terms, free and permissive, but not the Open Font Licence, and so **not yet ruled on**. Typst's choice of the mathematics font is fixed by name: where that font is absent it sets formulas in the text face and warns "current font is not designed for math" at each formula (seen in the trial). A line in the paper, `#show math.equation: set text(font: "…")`, changes it, and with that line the formulas set without a warning (tried with STIX Two Math, which is under the Open Font Licence and was on this machine).

**The choices taken on the owner's behalf** (his instruction of this day, "take all decisions of my behalf"), each his to overturn before step 11 builds on it:

1. _Text:_ Libertinus Serif (regular, italic, bold, bold italic), Typst's own default, so that a paper looks in Zemp Lite as it does in Typst.
2. _Mathematics:_ Libertinus Math, of the same family and under the Open Font Licence, in place of New Computer Modern Math. Because Typst fixes its default by name, **a new paper begins with the line that names the font**; a paper brought from elsewhere without it is told, in words, the one line to add. The trial measured with STIX Two Math; Libertinus Math is fetched at step 11 from its publisher's repository at a named commit, unchanged, with its licence file, as the app's fonts were at 0.1, and its size measured then.
3. _Code:_ kept strictly inside what he has ruled: JetBrains Mono, the app's own code face (Open Font Licence), named by a second line at the head of a new paper. **One question is left with him, and nothing waits on it until step 11:** whether the module may carry DejaVu Sans Mono under the Bitstream Vera terms. If yes, code in a paper sets as Typst sets it with no line in the paper, and a paper brought from elsewhere needs nothing for its code.
4. _New Computer Modern_ (the Article template's face at stage 2, #124) is under the same GUST licence, and one of its files under the GPL with exceptions. That is a matter for Zemp 0.4 and is told to the coordinating session; nothing of stage 1 needs it.

**(b) The size as it travels.** The module with seven font files compiled in (2.74 MB of fonts unpacked) is 30.1 MB, **7.98 MB packed at brotli's highest setting**. Without the fonts 6.59 MB, so the fonts cost about 1.5 MB. The parts by which a click finds the source cost about 1 kB; painting a page inside the module, which is not needed, 0.15 MB more. Compiled for size, the whole is 7.37 MB (`opt-level = "s"`) or 7.04 MB (`"z"`), against 8.06 MB for the same sources compiled for speed. The limit recorded for step 11's measure: **8.5 MB packed, the module and its fonts together**; whether the fonts travel inside the module or as files of their own, and the level of optimisation, are settled there by its measures (the trial favours size: see (c)).

**(c) The time.** With the module's bytes in hand:

| | Node | Chromium | WebKit |
| --- | ---: | ---: | ---: |
| The eight pages set for the first time | 183 ms | 164 ms | 149 ms |
| Set again after one letter typed on page 1 (ten times) | 6 to 26 ms | 5 to 9 ms | 4 to 7 ms |
| Set again after one letter typed on the last page | 2 to 3 ms | 2 to 3 ms | 2 to 3 ms |
| The eight pages written as SVG | 48 ms | 47 ms | 46 ms |
| Those SVGs drawn by the browser, all eight at once | | 275 ms | 513 ms |
| The PDF (1.12 MB) | 143 ms | 136 ms | 130 ms |

A paper is held between settings, so a second setting reuses what the first worked out. Compiled for size the first setting takes 194 ms (`"s"`) or 255 ms (`"z"`) under Node and a letter typed costs the same as before. The slow part is the browser drawing the page that holds the heavy figure, not Typst. So the live page is affordable at every keystroke after a short pause, and only the pages in view are to be drawn.

**(d) The PDF's bytes.**

- The module gives **the same bytes under Node, in Chromium and in WebKit** for the sample (one SHA-256), and its own code built for this Mac gives those bytes too.
- Against the desktop Typst 0.15.1 (built here from the published crate with its own lock file, into the trial's folder; the Typst installed on this machine is 0.15.0 and was left alone), given the same font files and no others (`--ignore-system-fonts --ignore-embedded-fonts --font-path`) and the same creation time: **the first build differed** in the full sample by 398 bytes, and in some small papers and not others. Every stream of the two files unpacked to the same content; what differed was how some streams were compressed, and the identifier that Typst derives from the file. The cause: a build that chooses its crates afresh takes 160 of them at later versions than the released program pins, the compressor among them (`zlib-rs` 0.6.9 against 0.5.1; `flate2` 1.1.11 against 1.1.2) and the line-breaking data (ICU 2.4.0 against 2.2.0).
- **Built from the released program's own lock file, the module's PDF is the desktop Typst's, byte for byte**: six papers (plain text, formulas, a long ragged paper, a justified one, the full sample with and without its figure), natively and as the browser's module, in Node, Chromium and WebKit.
- So: **the module is built from the lock file of the released Typst it carries**, with its own few crates added, and the creator and the identifier are left as Typst writes them ("Typst 0.15.1"), since a PDF that Typst set says so truthfully and only so can the bytes be the desktop's.
- _The one departure, and what it costs._ The released program pins `hypher` 0.1.5, which holds 35 languages, fifteen of them the ones taken out here; the copy is made from 0.1.8, whose licences were read and which adds twelve Indian languages and Galician. Of the 33 kept: sixteen have the same patterns in both versions, English and French among them (Belarusian, Bulgarian, Czech, Danish, English, Spanish, Estonian, French, Italian, Latin, Lithuanian, Mongolian, Norwegian, Polish, Slovenian, Turkmen), and a paper in one of them is set to the desktop's bytes; four changed between the versions (German, Finnish, Portuguese, Albanian), and thirteen the released program does not hyphenate at all, so a justified paper in one of these seventeen may break its lines differently from the released desktop program, as it would from any desktop Typst built with another version of the patterns. This is said in the notes and on the page about Paper.
- An upgrade of Typst changes the bytes; the module pins one version, and the notes of each release name it.

**(e) From a point of the page to the source, and how a page is drawn.** `typst-ide` answers a click with a file and a place in it. Tried over the first two pages of the sample: the title, headings, paragraphs and formulas lead to their lines; a cross-reference leads to the place on the page it points at; the figure leads to the line that places it; text inside an included file leads into that file where it is written as markup. **A table as `export` writes it is the exception:** its cells are written as strings, which carry no place, so a click on a cell finds nothing; a click on one of its rules finds the table's file, and a click on its caption the line of the paper. Step 14 therefore adds a small piece of its own: a click inside an exported table or figure leads to the line of the paper that brings it in. A page is drawn from Typst's own SVG of it (46 to 48 ms for eight pages, and no weight in the module), not painted.

**What changes in the plan.** No step is added, removed or blocked. Taken into the steps as they stand: step 11, the module built from the released Typst's lock file with the hyphenation copy of 0.1.8, the fonts fetched from their publishers, the limit of 8.5 MB; step 12, a new paper beginning with the lines that name its mathematics and code fonts; step 13, pages drawn as SVG and only those in view, and the missing mathematics font said in words; step 14, the piece for exported tables; step 16, the creator and identifier left to Typst, and the test of the bytes against a hash kept from the desktop Typst.

**Scripts the three faces do not hold.** Libertinus Serif covers Latin, Greek and Cyrillic. A paper in another script (Devanagari, Bengali and the other Indian scripts whose hyphenation the copy keeps, Arabic, Chinese) needs a face that holds it, which the module does not carry. Taken as engineering for steps 11 and 13: a font file (`.ttf`, `.otf`) kept in the project is given to Typst with the module's own, so a paper can name it; the page about Paper says so.

**Not measured.** The time to fetch 8 MB at a visitor's line (it is a second fetch, made once, after the app has started); the module's memory over a long sitting (what no setting has used for ten settings is dropped, by Typst's own means); a paper of a hundred pages.

**Reason.** Each of the five could have changed the plan. Two did change how the module must be built: the fonts Typst assumes are not all ones this project may ship, and the same bytes as the desktop are had only from the same pinned parts.

## 27 November 2026: The worker on Zeff 0.9.0 (release 0.3, step 3)

**Decision.** The worker is built on the released Zeff 0.9.0: its nine pins name the commit of the tag `v0.9.0` (670e73f) in place of that of `v0.8.0`, and `worker/Cargo.lock` is brought to them. The lock file changes in the engine's own crates alone (0.8.0 to 0.9.0, and `zeff-glm` added); no third-party crate changes version, so nothing is added to the list of dependencies. The compiler is the one Zeff pins for 0.9.0, the same 1.99.1, and the binding tool the same `wasm-bindgen` 0.2.129.

**What the engine's changed interfaces required of the worker: nothing.** It compiles and passes `clippy` with warnings denied without a line of its code changed.

**The ten sample projects** of the released engine, `binary` among them, run through the worker and print and say what the Zeff repository keeps for them, byte for byte.

**Measured (R4).** The engine as it travels: 3,069,812 bytes packed at brotli's highest setting, of 15,870,911 (2,918,316 of 15,148,342 on 0.8.0), 5 per cent more than at 0.2.5; by the measure of R4, with the worker's script, 3,082.8 kB of the 5,000 allowed. Cold start under Node 56 ms.

**The released command line** was built from the same commit with its own lock file (`cargo install --git … --rev 670e73f… --locked zeff-cli`; kept at `worker/target/zeff-0.9.0/`, not committed, beside that of 0.8.0), and made every kept output of this repository again. The way of making each was first proved by making the kept files of 0.8.0 again with the command line of 0.8.0, to the byte, and then used with 0.9.0. What it found:

- _The same bytes as 0.8.0:_ the five short scripts with what they print, say and what `zeff check` says of them; the example; the Scratch project's `main` and `plots`; the specification's sample refused; `zeff explain W0201`; `zeff help` of a name that is none; the lists of `time`, `dist`, `stats` and `regress`; what `:vars` prints and the script `:save` writes; and every figure: the example's two, the 21 of the showcase by their digests, and the saved plot as SVG, PDF and PNG.
- _Changed, each as the notes of 0.9.0 say:_ the Scratch project's `instruments` (a coefficient that printed as `0.000` in `report` is written to two significant digits, `-0.00041`, and the columns are wider by it); the pages of `add` (a second note, of `len` of a text variable, naming `n_chars`) and of `summary` (the frame's page in the fuller form); the lists of `core` (`timer`; the words of `first` and `last`), `data` (`row_number`; the words of `row`) and `results` (`margins`); the console's first line, which names the engine; and the two reports, whose line of the version and so whose names changed.
- The `zeff.toml` that `zeff new` writes is the same but for the version.

**Counts of this engine**, held by the tests: 266 functions of 262 names by package, nine names with two functions as before; 11 packages (`glm`, tier 2, last); 148 codes with an explained page (Z0708, Z0711, Z0717 and W1008 are new) in the same 12 families; 4 datasets.

**The tests brought to it.** No behaviour of the app is changed by this step, and no test is weakened: each that named the engine, a count, a list or the order of a page's sections now names what 0.9.0 gives, checked against the released command line or the engine's own index. Three kinds are worth saying:

1. _A page's first section._ The pages of `data`, `datasets`, `dist` and `stats` are in the fuller form and begin with **In brief**, where tests took **Usage** to be first. The reader of a page reads every part of the fuller form already (it was written on the page of `add` at 0.2.3); the tests now say In brief where it is, and still hold that Usage is there.
2. _R and Stata names from the pages._ Eighty-four more pages carry the table under **Coming from R or Stata**, so their names are now the page's and no longer the catalogue's (`rnorm()` where the catalogue wrote `rnorm`; `lm` now also leads to `posthoc`, whose page writes it). From a Stata cell the index reads a word written with brackets as it reads a function called, so the options `by()` and `level()` are among the names of `t_test`, as `vce()` has been among those of `ivreg` since 0.2.3. That is the rule as it was written, generous on purpose, and it is left; whether common options now crowd the search's suggestions is looked at in step 5, through the screens.
3. _Four tests that named a release's line_ were mended at step 1; the same file's `ENGINE` is now 0.9.0.

**Found, and made a step of its own (3b).** A project whose `zeff.toml` names Zeff 0.8.0 **runs on this engine without a word**. At 0.2 the engine itself refused a project pinned to another version (Z0710), and the interface showed its refusal (the record of 21 November 2026). In Zeff 0.9.0 that check is made by the command line, which now stands behind a launcher that finds the engine a project pins; the engine's library runs what it is given. Every project a visitor made in the hosted alpha names 0.8.0, so this is no longer the owner's own trial projects alone. The Zemp Specification says what the desktop does (several engines side by side, and **Update engine**, section 9.1) and nothing of the web, which carries one engine. The design question goes to the coordinating session for the register. What is built meanwhile, taken on the owner's behalf under his instruction of this day, is step 3b in the checklist, and its reasons are recorded with it.

**Reason.** The row of 0.3; the standing rule that Zemp uses the engine through its released versions.

## 27 November 2026: A project that names another engine (release 0.3, step 3b)

**The question, and why it is answered here.** A project's `zeff.toml` names the engine it runs on, exactly (Engine Specification, section 2). Zemp Lite in a browser carries one engine. From this release that engine is Zeff 0.9.0, and every project made in the hosted alpha names 0.8.0. The Zemp Specification says what the desktop does (engines side by side, each project on the one it names, **Update engine** showing the differences before `zeff.toml` is changed; section 9.1) and nothing of the web. At 0.2 the engine itself refused such a project; from Zeff 0.9.0 the engine's library runs it and only the command line refuses (step 3's record). Left alone, a project would print the results of 0.9.0 under a manifest that says 0.8.0. The choice is taken on the owner's behalf, under his instruction of this day, and is his to overturn; the design question goes to the coordinating session for the register.

**The choices that were open.** (a) Run it on the carried engine without a word: no friction, and a manifest that says what is not so; a project exported would ask a desktop Zeff for 0.8.0 and print other numbers than the browser showed. (b) Refuse it and offer nothing: every project of the alpha could no longer be run. (c) Rewrite every project's manifest as it is opened: no friction, and a file of the reader's changed without the asking, which the app does nowhere else (the record of 21 November 2026: "rewrites nothing"). (d) **Refuse the run as the command line does, say why in plain words in a line under the bar, and offer the move as one press.** Taken: (d).

**What is built.**

1. _The worker makes the command line's check_ wherever it would run a project's code: a run, a check, the list of bindings, a filter of the data viewer, a report. It gives the engine's own diagnostic (Z0710), rendered by the engine's own code against the manifest, and is held to what the released `zeff run` and `zeff check` of 0.9.0 say of the manifest `zeff new` of 0.8.0 wrote, byte for byte (`tests/scripts/pin/`), with exit code 4. For a run it tells the refusal as the engine tells what its check says before a first statement, so the interface has it as a run the engine refused.
2. _The line_ (`src/app/EngineLine.svelte`), under the top bar, as the line of a narrow window is: "This project names Zeff 0.8.0 in its zeff.toml, and Zemp Lite carries Zeff 0.9.0. A project runs only on the engine it names." with **Move to Zeff 0.9.0**. After a run the engine refused, the line also carries the engine's own first line. The move is in ⌘K too (**Project: move to Zeff 0.9.0**), while it applies.
3. _The move_ rewrites the version in the one line of `zeff.toml`, its comment kept at its column, and nothing else (`movedTo` in `src/project/projects.ts`): the manifest `zeff new` of 0.8.0 wrote becomes, to the character, the one this engine's `zeff new` writes. An open tab of the manifest shows it. The line then says "This project now names Zeff 0.9.0; it named 0.8.0. Run it to see its results on this engine.", until it is closed or the project is left. No result is shown as if it were already this engine's: nothing has run.
4. _The manifest edited by hand_ names what it names: the line comes and goes with the text as it is typed.
5. _The Scratch project_ is the app's own example, and is moved without the asking, as the engine moves its own scratch project; whether it is come back to by the Scratch card, by its row or by its address. What the reader left in its scripts is not touched.
6. _A manifest that names no engine that can be read_ gets no line: the engine says of it what it says.
7. _A project exported_ keeps the engine its manifest names, moved or not.

**Not built, and why.** A comparison of the project's results on the two engines before the move, as the desktop's **Update engine** makes: a browser carries one engine, and fetching a second (3 MB) to run every script twice is a design of its own, not this step's. The line does not link to the notes of the engine's release: the page **Projects, scripts and files** says that they tell what changed.

**The words for the owner to read.** One new section at the foot of **Projects, scripts and files** (Using Zemp Lite), _A project that names another Zeff_, seven sentences. It names no control in bold, since the button's words carry the version.

**A note on the tests' WebKit.** A reload in the middle of a test showed the project gone in WebKit, which for a while looked like a fault of the app. It is the test browser's short-lived profile, which keeps a private file system only for the life of the tab, as a private window does, and the suite already says so (`tests/browser/support.ts`; the tests of kept projects are in `kept.spec.ts`). The new tests leave a project and open it again from its row in place of a reload.

**Tests.** Rust (the refusal at a run, a check, the bindings and a report, in the command line's words; the same project moved runs). Unit (the engine a manifest names; the move: the version alone, the comment at its column, a longer version, a line written otherwise, a manifest with no such line left as it is; the Scratch project of an earlier engine moved by either way back to it, and no project of the reader's). Browser, both engines (a project of the earlier engine opened from a zip: the line, a run refused with exit code 4 and the engine's words in the line, sizes and contrast in both themes, the move from the keyboard, the run, the manifest as saved, the line closed and not back when the project is opened again; the manifest edited by hand and the command of ⌘K; the Scratch project of an earlier visit).

**Reason.** A project runs on the engine it names and on no other; the app says what is so, changes a reader's file only when asked, and leaves no visitor of the alpha with a project that cannot be run.

## 27 November 2026: Step 3 at the address, and one measure not yet explained

**The deployment of step 3** (commit 0b58c22). GitHub's check is green in both browsers; the build was sent to the trial address and then to the address, and all 16 checks passed at each. The engine travels as 3,068,246 bytes to Chromium and 3,071,711 to WebKit (2,929,173 and 2,932,485 on 0.8.0); the loading screen says 3.1 MB. First start at the address: 1.70 s in Chromium and 1.97 s in WebKit (0.88 s and 1.64 s at the deployment before, on 0.8.0; 1.5 s and 2.0 s at the release of 0.2.5). At the trial address the same build started in 0.81 s and 2.25 s. So the first start is within what earlier deployments showed, and in WebKit it is at the goal of 2 s, with no room: one of the two WebKit starts was over it. The check of the address reports the time and does not fail on it. It is a figure to watch at each step of this release, and is told to the owner.

**The measure not yet explained.** A statement run alone with ⌘↵, after a run of the Scratch project's script: on GitHub's machine, in Chromium, 3.4 s and 3.6 s passed between the key and the start of the run (at the address and at the trial address), where the deployment before, on 0.8.0, took 9 to 60 ms; in WebKit on the same machine it took 10 to 14 ms, as before.

**What was tried.** The same measure at the address from this Mac: 18 to 32 ms in both browsers, four times. With the browser held to low priority here: about 200 ms, of which the engine's check of the script is about 100 ms, what the statement needs 10 ms, and waiting for the engine to end what it was doing 1 ms. The engine's check of the same script by the released command lines of 0.8.0 and 0.9.0, natively: 10 ms each. So the engine's check has not become slower, this machine does not show the wait, and a slower machine by itself explains a tenth of it at most.

**What is done about it.** The app now notes, in the browser's own user timings, the three parts of the time before a one-statement run (waiting for the engine, the check, what the statement needs), and the measure at the address reports them and presses the key a second time, so that what is paid once is told from what is paid at every statement. The next deployment says where the time goes. Until it is explained it is listed as an open matter of this release, not as a known fault of the app: no reader's machine has shown it.

**Reason.** A measure that moves by a hundredfold on one machine is not passed over because the checks are green; and it is not called a fault before it is seen where a reader would meet it.

## 27 November 2026: A wrong file never kept for a year (release 0.3, step 4; risk R13)

**The risk, as it stands at the address before this step**, shown by the check written for it: an address under `assets/` that holds no file is answered with status 200, with the app's page, and with `Cache-Control: public, max-age=31536000, immutable`. For some seconds after a deployment a place of the host may not yet hold a new file; a browser that asked then would be told to keep a page for a year as the script, style or font it asked for, and the app would not start in it until its data was cleared. From 0.2.5 the engine alone was guarded.

**The three remedies the register names, and the choice.**

1. _The host's function over every built file._ Taken. The function that already answers the engine's address answers `/assets/*`: it asks the host for the file, passes it on untouched where it is the file, and answers "not yet" (503, `no-store`, to be asked again in 5 seconds) where the host gives a page in its place; whatever else is not the file (not found, a fault of the host) is passed on by its status, `no-store`. The year's keeping of a real file is as it was.
2. _A page for a missing file_, so that the host answers an unknown address as not found. Not taken: whether the host then puts the year's keeping on that answer under `/assets/*` is not in our hands, and a "not found" kept for a year breaks the app as surely as a page does. It would also change what every unknown address of the site answers.
3. _The year's keeping given up for a short one with a question at each visit._ Not taken: some nineteen questions at every start, the engine among them, against the start-up goal of 2 s, which the measure of step 3 already touches in WebKit.

**What it costs, and its limit.** The function is called once for each built file a browser asks for: about nineteen on a first visit, none on a later one while the browser keeps them. The host's free plan allows 100,000 calls a day, so some 5,000 first visits a day. That is far above an alpha whose address is not announced, and it is a ceiling to be raised (the host's paid plan allows a hundred times as many) before it is reached; it is said in the notes and to the coordinating session for the register.

**The page's own word.** With the guard, a script of the app that is asked for in those seconds does not arrive, where before a wrong one was kept. The app cannot say so, being what did not arrive. So the page itself carries one small script of its own: where a script of it fails to arrive and nothing is drawn, it says "Zemp Lite could not be loaded: a file of it did not arrive. That can happen for a few seconds while a new version is put in place." with **Load again**. Where every file arrives it is never seen.

**The preview of the build** answers as the function does: an address under `/assets/` that holds no file is answered "not yet", not to be kept. `_routes.json` names `/assets/*`.

**Tests.** The function under Node (a script, a style and a font that are there passed on untouched and asked for once, and "not modified" when asked again; each kind of built file answered "not yet", not to be kept, with the isolation headers, for GET and HEAD, where the host gives its page; a "not found" and a fault of the host passed on by status and not to be kept; what is not a built file asked for left to the host). Browser, both engines (an address under `/assets/` that holds no file; every built file still sent whole with the year's keeping; a page whose script did not arrive says so and loads again; the line never shown where every file arrives). The check after a deployment: three addresses under `assets/` that hold no file must be answered as no file, without a page, `no-store`, with the isolation headers. Run against the address as it stands today the check fails on all three, which is the risk shown; run against the preview of this build it passes.

**The trial.** Every deployment sends the build to the trial address first and makes every check there; only then is it sent to the address. So the function over every built file is tried at the host before a visitor meets it, and a fault in it leaves the address as it was.

**Reason.** Risk R13; the promise of 0.2.5 that the remedy for the app's other built files would be chosen at the next release.

## 27 November 2026: The measure of a one-statement run, read by phase

**What the next deployment said** (commit 5bdb4d5, which carries steps 3 and 3b; all 16 checks passed at the trial address and at the address). In Chromium at the trial address the first ⌘↵ on a statement again took 2.97 s from the key to done, 2.94 s of it before the run began. Of that, by the app's own notes: waiting for the engine 0 ms, the engine's check 23 ms, what the statement needs 11 ms. The key pressed a second time: 40 ms in all. At the address, the same build, minutes later, in the same browser: 32 ms for the first press. In WebKit: 28 and 39 ms.

**What that settles.** The engine and the worker are not slow: their part of the wait is 34 ms on that machine. The wait is paid once, not at every statement. And it is not always there on that machine: twice of twice at step 3, once of twice here. The time passes between the key and the moment the app's own code is run for it, which means the page itself was busy with something else on GitHub's machine, in Chromium, shortly after the first run of a script that draws figures.

**What is not known.** What the page was busy with. The measure now also reports the stretches for which the browser says the page could answer no key (Chromium's long tasks), so a later deployment that shows the wait will say whether it was one such stretch and how long. No reader's machine has shown it: at the address from this Mac, 18 to 32 ms, in both browsers, with the browser at full speed and held to low priority (about 200 ms).

**What is done.** Nothing in the app. It stays an open matter of this release, read at each deployment, and is said in the notes if it is still unexplained at the release.

**The first start, on the same deployments.** 0.59 s and 1.20 s at the trial address, 0.81 s and 1.57 s at the address (Chromium, WebKit), against 1.70 s and 1.97 s at the deployment before for the same engine. So the first start moves by a factor of two from one run of GitHub's machine to the next, and the figures of step 3 were a slow run, not a slower engine.

**Reason.** A measure is read until it is understood or shown to be the machine's; here it is shown to be neither the engine's nor the worker's, and the rest is still to be seen.

## 27 November 2026: The release's methods in the app (release 0.3, step 5; #112)

**Decision.** Nothing is built for the methods of Zeff 0.9.0: the engine gives each its print, its type, its page and its plot, and the app shows them as it shows every other function's. The step is the tests that hold this through the screens, and the pictures made again.

**Held by tests, in both browsers.**

1. _A script of the methods_ (`tests/scripts/binary.zeff`, eleven lines: a logit with `glm`, the same read as odds ratios, a marginal effect, the classification table, the ROC curve drawn, and a fit the engine refuses for separation) is shown in the page as the released `zeff run` of 0.9.0 prints and says it, to the byte, and checked as `zeff check` checks it; its kept output was made with the released command line.
2. _Zeff's own sample project of binary outcomes_ (`samples/binary`, 79 lines of script, 216 printed) reads in the page as `zeff run` prints it, beside the three samples held before.
3. _Through the screens_ (`tests/browser/binary.spec.ts`): each statement's note with the name it binds and the type the engine names (`lg`, `GlmFit`); the odds ratios, the marginal effect and the classification table in their blocks; the separated fit's error under its line (Z0803, with the engine's excerpt and advice), its code on the note, the statement after it not run, and **Explain** opening the code's page in place; the ROC curve drawn under its statement and standing in the Plots place, where it stays light in the dark theme as every figure does; the new names coloured as functions in both themes, `glm` completed after a dot, its usage shown as the call is opened, and F1 opening its page; in Help, `glm` found by Stata's `logit` after Zeff's own `logit` and `inv_logit`, its page read whole (its sections, the table of R and Stata), `curve` found by Stata's `lroc`, `margins` by its own name, and the package's page listing its three functions.

**The search, looked at as step 3 promised.** With 84 more pages carrying a table of R and Stata, more words of those tables are names the search knows (`by()`, `level()`, `predict`, `table()`). Typed, each gives Zeff's own names first and then the functions matched by a name of R or Stata, in a list of eight at most, as the search was built at 0.2.3 (`by`: six of Zeff's own, then `kruskal_test` and `t_test`; `predict`: `predict` and `margins`, then `influence`, `confusion` and `curve`). The suggestions are not crowded, and the rule is left as it is.

**A limit met, and placed.** A plot is drawn by a run of the script with the lines the interface adds after it, so where a later statement of the run fails, the plot of an earlier one is not drawn. The script of the tests ends in a fit that fails, so its ROC curve is tested in the same script without those lines. It is the limit the engine's handing-over of plots lifts, and step 7's text in the checklist now names it beside the plot of a name bound twice.

**The pictures.** All thirteen are made again from the running app: they show Zeff 0.9.0, its 266 functions, 11 packages and 148 codes, and the package `glm` on Help's Home; the picture of the search shows three functions for `lm` where it showed two. Its description in the page **Finding help** says so now: one sentence changed, "a list of three functions, reg, anova and posthoc", for the owner to read with the others.

**Reason.** The row of 0.3: the preview gains the release's methods through the engine. What the app adds is the proof that it shows them truly.

## 27 November 2026: Step 6 split in four; a statement's result as the engine gives it (release 0.3, step 6a; #175, C5)

**The split.** Step 6 of the checklist ("what the editor asked of the engine, taken from the engine") covered four stand-ins that share nothing but their reason: each statement's facts, a print made again at another width, a script's sections, an error's chain of calls. They are steps 6a to 6d, each a commit of its own.

**What the worker did until now (6a).** After each run it checked the script again and read, from the checked program, the name each `let` binds and the type the check gives it; and it matched the frames the run kept to the statements that bound them by their order. A fit's or a test's observations it could not say.

**What it does now.** It takes the engine's own facts of each statement (`zeff_engine::statements::statement_facts`, new in Zeff 0.9.0 for this purpose, C5), exactly as the engine's own host for the browser takes them: the name a statement binds; the type of what it made, as `type_of` names it; the rows and columns of a frame or a table; the length of a column or a list; the observations a fit or a test used; and, where the statement stopped the run, the engine's record of the error with its chain as fields (which step 6d reads). The worker's own reading of the checked program (`made`) is removed. The outcome of a run gains `rows`, `columns`, `length`, `n` and `error` for each statement, and keeps every field it had.

**What changes on the screen.**

1. _The note of a fit or a test bound to a name carries its N_: `m3 RegFit · N 15,366`, as section 5 of the Zemp Specification writes a note, which the app could not until the engine gave the number. A table bound to a name carries its rows and columns, as a frame does. (The record of the plan said no screen would change by these steps but one limit lifted: that was wrong for this one, and the specification is the authority.)
2. _A statement that gives nothing has no type._ The worker wrote `Nothing` for `print(...)`, from the check; the engine names the type of a result, and such a statement has none. No note showed the word, so nothing is seen of it.
3. _A statement that did not run has no type beside its name._ The type was the check's forecast; the engine's facts are of what ran. Its note says "not run", as before.
4. _The type is the type of the value made_, not the check's forecast of it. They agree wherever both exist; a value an `attempt` kept as a failure is named as what it is.

**Not shown.** The length of a column or a list bound to a name: the specification's notes show a frame's size and a fit's N and no other, so the length is carried and not written. It is the owner's to add.

**The words.** One sentence of **The notes** (Using Zemp Lite) now says that a fit or a test carries the observations it used, with the example `m3 RegFit · N 15,366`, held to the screen by a scene of its own (a run with its outputs folded, where the whole script's notes are on the page). The pictures that show notes are made again.

**Tests.** Rust (the facts of the example's nine statements: a frame's rows and columns, a table's, a fit's N, which is the N its print gives; of the script of binary models: a `GlmFit` and three results of tests with N 18,390, a table of 4 by 6, the statement that stops the run with the engine's record of the error, code Z0803, and the statement after it not run). Unit (a note for a frame, a fit, a test, a table, a column and a number; the test that every word of a note is one the engine returned now also holds a fit's N to the engine's number). Browser, both engines (the Scratch project's notes with `m3 RegFit · N 15,366`; the binary script's `lg GlmFit · N 18,390`).

**Reason.** Open decision #175, C5: the app says beside a statement what the engine says of its result, and counts nothing itself.

## 27 November 2026: Step 4 tried at the host, and the measure read again

**The trial of step 4** (commit 21eb677). GitHub's check is green in both browsers. The build was sent to the trial address, where the check of the host found nothing lacking: 45 answers with the isolation headers, 19 files, 19 answered "not modified" when asked again, **the three addresses under `assets/` that hold no file answered as no file and not to be kept**, and the engine sent packed as the build packed it (3,069,496 bytes of 15,871,958); and all 16 checks in the two browsers passed. It was then sent to the address, where the same held at `zemp-lite.pages.dev` and at `lite.zeff-lang.dev`. The risk R13 is closed for every built file at the address. First start with the function over every built file: 0.93 s and 2.03 s at the trial address, 1.68 s and 1.91 s at the address (Chromium, WebKit): within what the same machines showed before it (0.59 to 1.70 s and 1.20 to 2.25 s on this engine), so the function costs nothing that can be seen in the start.

**The wait before a one-statement run, a third reading.** Seen again once, in Chromium at the trial address: 3.03 s before the run began; the engine's check and what the statement needs took 12 ms of it; the browser's long tasks in that time add to 0.29 s (102, 58, 82 and 52 ms), so the page was not busy either; pressed again, 37 ms. At the address, 48 ms and 18 ms. So the app is waiting, not working. Between the key and the engine's check it waits for two things: the engine to end what it was doing (measured, 0 ms) and the browser's storage to take what waits to be written (not measured until now). The app now notes that wait too. If it is the storage, it is the test machine's disk under a file being written, and what a reader would see of it is a first statement that starts late once after a run; the next deployment says.

**Reason.** The checklist's "done when" of step 4: the checks pass at the trial address and at both addresses.

## 27 November 2026: A print made again at another width, without a run (release 0.3, step 6b; #175, C6)

**What the app did until now.** When the place an output is unfolded in changed its width, the app ran the script again at the new width, relying on the engine giving the same results. So did **Copy as text** where the place was not 118 characters wide. A window dragged narrower ran the whole script once more.

**What it does now.** The worker runs a script with the engine's `run_script_showing` (new in Zeff 0.9.0), which gives back, for each statement, the values it printed and their places in what it printed. The worker keeps them, and a new message, `printedAt`, answers with each statement's print made again at any width by the engine's own `printed_at`: what `zeff run --width` prints, character for character, with nothing run. The workspace asks for it when the width changes and for **Copy as text**.

**Where the script is still run again, as before.** The engine holds the prints of its last run only. So the app runs again, exactly as it did, where they are not the page's: after a run of some statements alone (the page then holds results of two runs of the engine's); after a line of the console; and where the engine's worker was started afresh. The worker answers "none" unless its last run was of the same script and of the same text, or of that text with lines after it (the run the interface makes of a script to draw its figures, whose statements stand on the same lines); and the workspace takes the prints only where every statement the page shows is among them. Too many runs is safe; a print that is not the page's would not be.

**Not changed.** A figure is still redrawn by a run when its place changes size: that is step 7.

**Tests.** Rust: after one run of the example, its statements' prints at 40 and at 80 characters, put together, are what the released `zeff run --width` printed at each (`tests/scripts/widths/`); at the run's own width they are what the run printed; no event of a run is told for any of them; the same script with a line after it; another text, another script, a run of two statements alone and a project in which nothing ran give none; under 40 characters it is refused in words. Under Node: the same through the worker's messages. Browser, both engines: every run asked of the engine is counted by its message to the worker; a script that prints a wide frame is run once, the window is made narrower (the tables wrap, the run keeps its number), **Copy as text** gives the print at 118, the window is made wide again (the prints are what they were, to the character), and the count is still one; then, after a statement run alone, a narrower window does run the script again, and the prints fit.

**Reason.** Open decision #175, C6: what a statement printed is laid out again by the engine that printed it, and a reader who drags a window does not wait for a script to run.

## 27 November 2026: The sections of a script from the engine (release 0.3, step 6c; #178)

**What the app did until now.** It read the sections of a script from its comments itself (`sectionsOf` in `src/editor/sections.ts`, Zemp Lite 0.2.1, step 3), with the engine's reading of the statements to tell a heading from a line of that look inside a statement. The record of 0.2.1 said the reader would be replaced when the engine reported sections, at Zeff 0.9.0.

**What it does now.** The worker gives the sections with the statements of a text, by the engine's own `sections_of` (the function from which the engine's language server reports the outline of a document as `textDocument/documentSymbol`): for each, the line of its heading, its last line, its level and its title. The workspace keeps them with the statements, and the Outline pane, **Run section** and the section the cursor is in read them. The reader is removed, with its tests; which section a line is in (`sectionAt`) is still the interface's.

**Why with the statements, and not by a question to the language server.** The outline must be of the text as it stands, and the app already asks the engine for the statements of the text a moment after each key, for the marks of what is stale. The sections ride on that one question, so the outline and the statements are never of two different texts; a second question, to the language server, which is told the text on a timer of its own, could be. They are the same reading either way: one function of the engine.

**Between a key and the engine's answer** (about a tenth of a second) the outline shows the sections of the text as it was last read, where the reader, which was the interface's own, answered at once. The outline does not empty and fill at each letter.

**One case the engine reads otherwise, and rightly.** A heading set in from the margin, between two statements (`  // # Title`): the reader passed it over, taking any indent for the inside of a block; the engine knows where each statement begins and ends, and counts a heading wherever it stands between two. Every other case the reader's tests held, the engine answers the same: the headings of a script with their lines, levels, titles and last lines; none in a script without headings or in an empty one; the spaces round the marks; the title as written; no title, no space after the mark, three marks, a comment after code, no comment, a line of help text and the mark at the end are not headings; a heading-like line inside a statement that runs over several lines is a comment; a subsection ends at the next heading of any level and a section at the next section.

**Tests.** Rust: all of those cases, on the engine's reading, and the one case said above; the line of JSON with the statements. Unit: which section a line is in, on sections as the engine gives them (the six tests of the reader are gone with it, each case now held in the worker's test). Browser, both engines: the Outline pane's tests as they were, but for one line of one test's script, which was the indented heading and is now another line that is no heading.

**The page of Using Zemp Lite** (**Sections and the Outline**) says nothing of the margin or of an indent, so no word of it changes.

**Folding.** The engine also says where a text folds, a section among the places (`folds_of`). The app's editor folds outputs, not code, so nothing reads it yet; it is there for when code folds.

**Reason.** Open decision #178, and the promise of 0.2.1: the sections are the engine's to read, and the app no longer reads Zeff's comments itself.

## 27 November 2026: An error's chain of calls from the engine's fields (release 0.3, step 6d; #175, C22)

**What the app did until now.** It read the trail of an error (open decision #183) out of the engine's printed message, line by line: the place after `-->`, and each line that begins `= in:` for a call and where it was called. The message does not say which pass of a loop an error was raised in, so the trail could not either; its own comment said so.

**What it does now.** The outcome of a run carries, for the statement that stopped it, the engine's own record of the error (step 6a), with its chain as fields: for each call the function, what each argument was given, and the file, line and column it was called at; and for a loop the pass, of how many, the loop's variable and what it held. The trail is read from that record: from the script's line down to the line that raised the error. The reading of the printed message is removed.

**A pass of a loop is a link of the trail**, written `pass 3 of 3: k = 0`: the number of the pass and of the passes, the variable and its value, each the engine's field; the three small words between them are the app's. A loop that does not know how many passes it has says the pass alone. Its link leads to the loop's line, as a call's leads to the call's.

**What is the same.** For the kept script of the trail (`tests/scripts/trail.zeff`) the trail is, link for link, the one read from the message until now, and each call is written exactly as the engine's message writes it (`returns(data: a frame of 0 rows × 11 variables)`); this is held on the engine itself. The trail stands under the error, each link a way to its line; the lines it names have their notes.

**One difference in time.** The record comes with the outcome of the run, which is when the run has stopped; the message was told a moment earlier, as the statement failed. So the trail appears as the run ends, with the notes, and not a moment before it. Nothing is seen of the difference: an error stops the run.

**Tests.** Unit (the trail of a record of two calls; of a call inside a pass of a loop; a loop of unknown length and one with no variable; no chain, no record and a record that is not one give no trail). Unit on the engine, under Node (the kept script's error has the trail it had, and what the run said is the kept message; a function called in the third pass of a loop over three numbers gives `pass 3 of 3: k = 0`, the call and the error, and the printed message has no word of the pass; an error raised at the script's own line has no trail). Browser, both engines (the kept script's trail as before; the loop's trail of three links, the pass first, its link putting the cursor on the loop's line, with nothing run again).

**Reason.** Open decision #175, C22, and #183: the trail is the engine's own account of how an error came about, read as the engine gives it and not out of its print.

## 27 November 2026: The wait before a one-statement run, read a fourth time and set down

**The deployment of steps 5 to 6b** (commit c2c9be4): GitHub's check green; all 16 checks at the trial address and at the address. First start 0.52 s and 1.16 s at the trial address, 0.74 s and 1.59 s at the address (Chromium, WebKit).

**The wait, with every part of it now measured.** At the trial address, in Chromium: 2.99 s between the key and the start of the run. Of it, by the app's own notes: waiting for the engine 0 ms, for the browser's storage 0 ms, the engine's check 13 ms, what the statement needs 5 ms. The page itself was busy for 61 ms. Pressed again: 32 ms in all. At the address, the same build, a minute later: 15 ms before the run, 34 ms in all. In WebKit: 7 and 9 ms.

**What four deployments show together.**

| Deployment | Trial address, Chromium | Address, Chromium | WebKit, either |
| --- | ---: | ---: | ---: |
| step 3 (0b58c22) | 3.56 s | 3.41 s | 10 to 14 ms |
| steps 3 and 3b (5bdb4d5) | 2.94 s | 12 ms | 8 to 9 ms |
| step 4 (21eb677) | 3.03 s | 48 ms | 13 to 18 ms |
| steps 5 to 6b (c2c9be4) | 2.99 s | 15 ms | 7 to 9 ms |

The wait is there at the trial address every time and at the address once in four; the trial address is the first the checks are made at, on a machine GitHub has only just prepared, with the browser only just installed. It is about three seconds each time, whatever the app waits for, which is 12 to 34 ms. It is paid once: the second press is always tens of milliseconds. It is never in WebKit, and never on this Mac, at the same addresses, with the browser at full speed or held back.

**Conclusion.** It is the first session of the test machine's Chromium, not the app, the engine or the host: nothing the app does takes the time, the page is not busy, and the same build at the address a minute later does not wait. What that browser is doing in those three seconds is not known and is not looked for further. The measure stays as it is, with its parts, so that a wait that did belong to the app would show in one of them; and the figure at the trial address in Chromium is read with this in mind. It is not listed as a known issue of the release.

**Not concluded from it.** That the measure at the address before 0.3 never showed it (9 to 94 ms on 0.8.0, at both addresses): that was four readings on two deployments, and the wait has since been absent at the address three times in four. It is not evidence that the new engine brought it.

**Reason.** A measure is read until it is understood or shown to be the machine's. Here it is shown not to be the app's by measuring every part of the app's wait, which is as far as can be seen from outside that machine.

## 27 November 2026: The worker keeps a run's plots and lays one out at a size (release 0.3, step 7a; #197)

**The split.** Step 7 is two steps: the worker's half (7a), which is whole and proven by itself and changes no screen, and the screens' half (7b), which replaces how every figure is drawn. The first is committed green before the second is begun.

**What the app does today.** A plot leaves the engine only as a file `export` writes. So to draw a figure the interface runs the script again with an `export` added after it, at the size of the figure's place, and reads the file (the record of 15 November 2026). A window made narrower runs the script once more for its figures. Two limits follow from adding lines after the script: the plot of a name bound again further down is not drawn, since the name then holds another value; and no plot of a run is drawn where a later statement fails, since the lines added are never reached.

**What the worker does now.** `run_script_showing` gives back the plots the statements of a run made, each with the line of its statement and the name that binds it. The worker keeps them, lists them in the run's outcome (line, name, kind, theme, as the engine's own host for the browser lists them), and answers a new message, `plotSvg`, with the plot of a statement laid out on a page of a size by the engine's `svg_at`: the same layout and the same writer as `export`.

**The size is given in millimetres**, as the interface already reckons a place (a pixel is 1/96 of an inch, to a hundredth of a millimetre), and becomes points in the worker exactly as `export` makes them (72 to the inch of 25.4, multiplied before divided). So a figure on the screen is, byte for byte, the file `export(…, size: [width, height])` writes for the same plot, and the statement the plot viewer shows for it is true of what is seen. This is held to the two figures kept from the released `zeff run`.

**Not held.** As for the prints (step 6b): the engine holds the plots of its last run, and gives one only where that run was of the text asked about. Where the statement gave no plot of its own (`print(p)` prints a plot's summary and gives nothing), it is not held either, and the interface draws it as before.

**The kind in the engine's list is the mark a layer is drawn with** (`bars`, `ribbon, points, lines`), where a plot's print names the layer (`histogram`, `fit band, points, fit line`). The interface shows the print's words, as it does now, and does not show the list's.

**Tests.** Rust: the outcome's list for the example (four plots: two bound, and the two statements that are those names alone); each laid out at the size `export` was given is the kept file, byte for byte; another size is another figure; nothing is told of a run; a page of 8 by 6 mm gives the engine's words and says the size is at fault; a statement that made no plot, another text and a project in which nothing ran are not held. The two limits: in a script that binds `p` to a plot, then to another, then makes a third, then fails, each of the three is held as its own statement's, and each is what `export` writes for that plot in a script of its own; the statement after the failure made nothing. Under Node: the same through the worker's messages.

**Reason.** Open decision #197: the engine hands the plots of a run to the interface, and a figure is laid out, not run for.

## 27 November 2026: The screens draw from the plots the engine kept (release 0.3, step 7b; #197)

**What changed.** A figure under its statement, in the Plots place, in a comparison and in a window of its own is laid out by the engine from the plot its run kept, at the size of its place. Nothing is run for it, and nothing is run when a place changes its size. The Plots place says so under the figure: `laid out by the engine in 3 ms`, where it said `drawn by a run of the script in …`.

**The two limits are lifted.** A name bound to a plot and bound again further down: each statement's plot is drawn, its own. A run that fails at a later statement: the plots made before it are drawn.

**Where the engine's last run was not the page's** (a line of the console after the script was edited, a plot saved as a file, a worker started afresh), the text of the page's run is run again once, with nothing told, and the engine is asked again; the place then says `drawn by a run of the script in …`. The worker's answer says which of two things "not held" is (`ran`): the last run was of another text, where a run brings the plot; or it was of this text and the statement gave no plot of its own (a list of plots, say), where the figure is drawn as it was, by a run with an `export`.

**After a statement run alone** the page shows results of more than one run of the engine's, which holds the plots of the last only. The figures are then drawn as before, by a run with an `export` after the script, and with the limits as before (a name bound again is left out). The next whole run puts it right.

**Save… stays a run with an `export`**, which is what writes PDF and PNG. Its `export` is now written straight after the plot's own statement, not after the script: there the name still holds that plot, and the file is written before anything further down can fail. So a saved file is the plot seen, in both cases the limits covered.

**A fault found by the new test, and mended.** The Plots place knew a plot by the text of its statement. Two plots of one run with the same text (a name bound twice; a name printed twice, which was there before this step) broke its list. Each plot now has an identity of its own: its text, and for a second of the same text the text with ` · 2` after it. Views kept by a browser from before are read as they were.

**Not done, and why.** The engine's list of the plots of a run (step 7a) is not what decides which statements are plots: the page still reads the engine's facts of each statement (a print that begins `plot ·`, or a value named `Plot` that printed nothing), which say the same and are there after a statement run alone too.

**Tests.** Unit: the plots of a run with a name bound twice, each with its identity; the same on a page of more than one run; the size in millimetres; the `export` written after the plot's statement. Browser, both engines: a window made narrower in four steps with one run asked of the engine in all; a name bound twice drawn at each statement, listed twice in Plots, saved as its own, then laid out again after the save by one run and after that by none; a plot drawn above a fit that fails (and the ROC curve of the binary script, which now runs whole with its failing fit); after a statement run alone, drawn by a run; the kept figures of the example and of the showcase's 21 plots as before. The worker's tests hold `ran`.

**Reason.** Open decision #197 and the Zemp Specification, section 7 ("the engine returns a resolution-independent scene, and the viewer redraws it to the exact size of its pane"): a figure is laid out, not run for.

## 27 November 2026: A session of its own for an example of Help (release 0.3, step 8; #211, item 11)

**What the worker does now.** A new message, `example`, runs a text in a session that is not the reader's, and needs no project to be open. The session is a project of its own in the worker's memory, made afresh for each example, so nothing is left from one to the next. It tells its steps as a run does (each marked as an example's), and gives its outcome with the plots its statements made; `examplePlot` lays one of them out at a size, as for a run.

**The session is the engine's own project for the examples of its pages** (`zeff_engine::examples`): called `examples`, with the three small files the pages read (`data/wages.csv`, `data/staff.csv`, `data/wages_de.csv`), the datasets the engine ships, and the pages' clock (1 November 2026, 09:30), and the text is run as `examples.zeff`, the name the pages' own diagnostics show. So an example prints here what its page says, which step 10 holds page by page. The engine runs the examples of one page as one script, in order, because a later example uses what an earlier one bound; step 9 follows it.

**Nothing of the reader's project is seen or changed.** The session has its own store: a file of the reader's at the same path is not read, a name of the reader's script is no name, a frame of the reader's run is not there; what an example writes stays in the session and is gone with it; and the reader's kept prints, plot, frame and file are byte for byte as they were afterwards.

**The order of work (`src/engine/examples.ts`).** One example runs at a time, in the order asked. An example waits behind a run of the reader's. Where the reader begins a run while an example is going, the example is stopped before its next step and run again, from its start, when the run has ended: the reader never waits for Help. The examples of a page that is left are dropped: those that wait are never run and the one running is stopped.

**The time.** An example may run ten seconds (`EXAMPLE_LIMIT`); beyond that it is stopped before its next step and told as too slow. The worker's own script keeps the time, so it holds where the page shares no memory with the worker. Stopping at once (the reader's run, a page left) is asked through a flag of the example's own, apart from the run's; where the browser gives no shared memory, the example runs on to its end or its limit, and a reader's run waits that long at most. As with a run, the engine reads the flag between steps, not inside one long statement.

**Tests.** Rust: a reader's project whose file, names and frame would clash; the session's file, datasets and clock; a name of the reader's refused, in a diagnostic of `examples.zeff`; a file written in the session and not in the project; a plot laid out; the reader's prints, plot, frame and file unchanged; a seeded draw the same twice, each in a session made afresh. Worker under Node: the same through the messages, with no project open; every event marked; an example beyond its time stopped as slow, one stopped by its flag (the reader's flag untouched), and the worker usable afterwards for an example and for a run. Unit: the engine's calls and the routing of events; the queue (order, behind the reader's run, run again after an interruption, dropped by page, all dropped, too slow, a worker ended).

**Reason.** Open decision #211, item 11, and finding 5 of the plan: an example must run in the page without touching the reader's work.

## 27 November 2026: Run under every example of Help (release 0.3, step 9; #211, item 11)

**What a reader meets.** Every example of a function's page is a block of its own: its line of comment, its statements in the editor's colours, **Run** and **Reset** with one line beside them, and under them what the engine printed and said, each plot drawn by the engine. The statements can be changed where they stand; **Run** (or ⌘↵ in them) runs them, **Reset** puts the page's own back and runs them. The code of a warning or an error (`warning[W0201]`) opens its page. As a page opens its examples are run, and until an example's own output arrives the page's kept text stands under it, so nothing jumps: the output that arrives is the same text. The existing tests that hold a page word for word to the engine's print now read the page after its examples have run, so they hold the live output to the print as well.

**How an example is run.** As the engine runs the examples of its own pages: those of a page's EXAMPLES are one script, in order, because a later one uses what an earlier one bound and a warning names its line of that script. So **Run** on an example runs it with those above it, as they stand, and shows each of them afresh; the examples under it are left as they were. An example that stands elsewhere on a page (the wrong call of _A common mistake_) is run after all the page's examples, as the engine runs it. One script for the examples and one for each such call go to the engine as a page opens.

**A diagnostic is shown as the engine's pages show one**: without its source excerpt, which would name the examples' script and a line of it that the page does not show, and with its `= help:` line two spaces in. This is the engine's own rule for its pages (`is_source_excerpt`, `help_line`), followed here. An error the check finds before anything runs is put under the example whose line it points at.

**An explained code's example is an illustration, and is not run as its page opens.** Measured over the 148 codes of Zeff 0.9.0, each example run as it stands: 21 print what their page says. With the shipped datasets bound by their names, 26 print it, 33 print it and more, and 89 print something else: they name a frame, a variable or a fit the page does not make, stand for a longer text with `...`, or the engine's words have moved since the page was written. The engine does not hold these examples to itself as it holds a function's. To run them on opening would put another message under the page that explains this one. So the page's text stands, the line beside the buttons says `the page's illustration · not run`, and **Run** runs the statements as they stand, for a reader who completes them. Step 10 lists them. For the coordinating session: the examples of the explained codes are not held to the engine in Zeff.

**Plots.** Laid out by the engine at the width of the page, to 620 pixels at most and 0.62 as high, on white in both themes. Where the page is made wider or narrower they are laid out again, once the change has stopped, by a run of the examples as they last ran (not as they may have been edited since): a session holds the plots of its last run only.

**Names for a reader who does not see the page.** The buttons are named _Run the example_ and _Reset the example_, apart from the top bar's **Run**, which runs the script; the line beside them is announced politely and is not the app's one status line.

**Words of the app's own, the owner's to change:** `waiting to run`, `running…`, `run by the engine in 12 ms`, `edited · not run`, `stopped: the examples ran for more than 10 seconds`, `not run: the engine stopped at an error in another example`, `the page's illustration · not run`. They are marked apart in the page; every other word is the engine's.

**Not there.** The engine prints no page of the language itself at 0.9.0, so there is none in Help to carry a **Run**. **Copy to script** is step 10.

**Tests.** Unit: the examples of a block read apart (comment, statements, kept output; no empty line between two; a common mistake); the script and its lines; what each example got from a run (a plot after its statement, a diagnostic without its excerpt, a check error under the example it points at); an example's states (kept, waiting, running, ran, edited, reset, too slow, not reached, the engine not there); a code in a line of output; the queue asking a session for its plots before the next example. Browser, both engines: a page opened and its examples run, by the count of what went to the engine, with no run of the reader's; an example changed, run, run by ⌘↵ and reset; an error, its code opening its page, the example under it saying it was not run; two plots drawn, light in the dark theme, laid out again narrower at their own size; the reader's script, prints and figure untouched, the reader's run not kept waiting by a slow example, and the engine still holding the reader's run; a code's illustration not run until **Run**; an example stopped after ten seconds; the keyboard and 12.5 pixels.

**Reason.** Open decision #211, item 11, as the row of 0.3 has it (option A: an example runs by itself when its page opens).

## 27 November 2026: Copy to script, and every example held to the engine (release 0.3, step 10; #211, item 11)

**Every example of every page is run by a test of the build** (`src/help/examples.node.test.ts`), in the worker as it is built for the browser, by the page's own reading and script. At Zeff 0.9.0: 270 pages with examples (the 266 functions and the 4 datasets), 1,216 examples, each printing what its page says, line for line; the slowest page's examples take under half a second, and the test fails a page that takes more than a second and a half (a reader's browser stops them at ten).

**The examples that cannot be held: none of a function or a dataset.** The list is empty for the pages the engine holds to itself.

**The examples of the explained codes are illustrations, all 148, and 121 do not print what their page says** when run as they stand; 27 do. The reasons, by kind: the example names a frame, a variable or a fit that the page does not make (`wages`, `w`, `m`); it stands for a longer text (`...`, a file of `functions/`); or the engine's words have moved since the page was written, or it says more than the page shows. Which code is which is kept in `tests/scripts/code-examples.txt`, written and held by the same test, so that a new engine shows what changed. Beside such an example the page says `the page's illustration · not run`, and **Run** runs it as it stands. (Step 9's entry gave 21: it counted a `= help:` line set in differently as a difference, which the page's own reading does not.)

**One correction to step 9, found by the test.** An example of a page's EXAMPLES is shown as the engine prints it, the source excerpt of a diagnostic included: the pages of `assert` and `error` show the excerpt, and the engine holds them so. Only a call that stands apart (the wrong call of _A common mistake_) is shown without the excerpt and with its `= help:` line two spaces in, which is the engine's own rule for that call.

**Copy to script** puts the example's statements, as they stand in the page (without its comment and its output), into the open script at the cursor, as one edit that undo takes back, and shows the script: what ⌘↵ on the console line already does. The cursor is where the reader left it in that script; in a script the cursor has not been in during this visit, the statements go at its end. On a line that holds a statement they go on lines of their own after it.

**"Where no script is open" does not arise in Zemp Lite today**: a project always has its main script, which cannot be deleted, and a script is always open. The words are there for when it can (`no script is open: open one in the Script place, then copy again`), and are held by a unit test with a stand-in for the app, not by a browser test, which has no way to bring the app there.

**Finding help** in **Using Zemp Lite** gains the section _Running an example_ (four paragraphs), listed for the owner to read; the test that holds every control a page names to the screen now opens a function's page for it.

**A fault found by the routine, and mended.** A page of Help is read again when the engine's index arrives after it, and its examples were then made afresh, so a change a reader had typed into one was lost (seen once, in WebKit, under the load of the whole routine). A page now keeps its examples for as long as their lines are the same, and each block finds its examples by its place in the page.

**Tests.** Node: every example of every page, and the list of the codes. Unit: the page's holding of its examples with a stand-in for the app (run as it opens, an example with those above it, illustrations, dropped, the engine not there, copy and its words). Browser, both engines: Copy to script at the cursor on an empty line, undone, a changed example after a line that holds a statement; from a page opened by its address, at the end of the script.

**Reason.** Open decision #211, item 11; the owner's standing rule of 24 November 2026 that the pages agree with the engine the release carries.

## 27 November 2026: The Typst module as a crate of its own (release 0.3, step 11a; #172, option A)

**Step 11 is split in three** (the checklist says why): 11a, the module as a crate with its own tests; 11b, built for the browser, sent by the host and fetched on first use; 11c, the fonts of mathematics and code and the final measure, which wait on the owner for a licence to rule on (DejaVu Sans Mono) and for leave to fetch a file (Libertinus Math).

**The crate.** `paper/`, package `zemp-paper`, apart from the engine's worker: its own manifest, lock file, toolchain file (the worker's compiler, 1.99.1) and build folder. It is Typst 0.15.1 and nothing else sets a page: the crate is the room Typst works in (the files and fonts the page gives, the day) and the questions the page asks: put a file in or forget it; set the paper; a page as Typst's own SVG; the PDF; what Typst says of a source, each thing with its file, line and column; and the place in the source of a point on a page.

**Dependencies, each pinned exactly, all at the versions of the released Typst's own lock file** (the reason is step 2's: only so is a PDF the desktop Typst's, byte for byte):

| Crate | Version | Licence | For |
| --- | --- | --- | --- |
| `typst` | 0.15.1 | Apache-2.0 | the language and its library |
| `typst-layout` | 0.15.1 | Apache-2.0 | a paper laid out in pages |
| `typst-pdf` | 0.15.1 | Apache-2.0 | the PDF |
| `typst-svg` | 0.15.1 | Apache-2.0 | a page as SVG |
| `typst-ide` | 0.15.1 | Apache-2.0 | from a point of a page to the source |
| `comemo` | 0.5.1 | MIT or Apache-2.0 | Typst's memory between settings, to drop what is no longer used |
| `serde_json` | 1.0.138 | MIT or Apache-2.0 | what is told of a setting, as JSON; Typst links it already |
| `wasm-bindgen` | 0.2.129 | MIT or Apache-2.0 | the binding for the browser, as the worker's |
| `hypher` | 0.1.8, the copy in `paper/hypher/` | MIT or Apache-2.0 | hyphenation, 33 languages (below) |

**Everything linked, 279 crates for the browser, is listed with its licence in `paper/DEPENDENCIES.md`**, not here: a list of that length is kept where a tool writes it and the routine holds it. `npm run check:paper` reads the tree for the browser's target, refuses any crate that cannot be met on permissive terms (MIT, Apache-2.0, BSD, ISC, Zlib, Unicode, or more permissive: 0BSD, CC0, the Unlicense, the Boost licence), and fails where the tree is not the list kept; so a crate cannot arrive, or change its licence, unread. Today every one is permitted. The lock file is the trial's, less the nine crates only the trial used; no version in it changed.

**The hyphenation copy** is the trial's: `hypher` 0.1.8 with the fifteen languages whose patterns are not under a permissive licence taken out, put in place of the published crate by a `[patch]`. What is changed is said in `paper/hypher/CHANGES.md`, as its licences ask.

**No font is compiled into the module; the page gives the fonts as files.** This settles the question step 2 left to step 11. It lets a font file of a reader's project be given to Typst with the module's own; it lets each font be kept by the browser on its own; and it costs nothing in size (a font packs the same inside the module or beside it).

**The text face is Typst's own copy of Libertinus Serif**, the four files taken unchanged from the crate `typst-assets` 0.15.1 as cargo fetched it (the files the desktop Typst embeds), with the copyright notice and the licence that crate's own notice gives (`paper/fonts/`, `SOURCE.md`, held to their SHA-256 by a test). So a paper is set here in the very files the desktop Typst sets it in.

**Compiled for size** (`opt-level = "s"`), as step 2's measures favoured: the module travels once, and a paper sets as fast either way after its first setting. Measured now: the module 25.2 MB, **5.76 MB packed** at brotli's highest setting, without fonts; the four text files 0.77 MB packed. So 6.53 MB of the 8.5 MB allowed, before the faces of mathematics and code.

**The day in a paper** (`datetime.today()`) is the day the page gives, the reader's, not a day the module knows. **The PDF's time** is given by the page too, and its creator and identifier are left as Typst writes them (step 2).

**In the routine and on GitHub:** the module's `cargo fmt`, `cargo clippy` with warnings denied and `cargo test` beside the worker's, and the check of its licences.

**Tests** (12 of the module's own, natively): a paper of two pages of A4 set, each page an SVG, the PDF the same bytes twice and others at another time; set again after a change, and the same page as a paper made afresh from the same text; a source Typst refuses said with its file, line and column, the last pages that set staying; the other files of a project read (a table as text, a figure as bytes), one that is not there said by its path, an error inside a file said of that file, a path that would leave the project refused; a warning said and the paper still set; German and English broken at the ends of lines; Dutch, one of the fifteen left out, set the same whether breaking is asked for or forbidden, with nothing said; a click on a heading and on a paragraph leading to their lines, an empty corner nowhere; the day; a file that is no font; the font files held to their source. Three more hold the fonts' folder, and two the reading of a licence.

**Reason.** Open decision #172, option A; step 2's findings.

## 27 November 2026: The Typst module built for the browser, carried by the build and sent by the host (release 0.3, step 11b)

**Built as the engine's worker is.** `npm run build:paper` compiles the crate to WebAssembly, binds it for the browser and for Node with the same `wasm-bindgen` 0.2.129, and packs it at brotli's highest setting beside itself. The module is 24.1 MB, 5.79 MB packed.

**A worker of its own, with messages of its own** (`paper/js/host.mjs`): a font; open a paper; a file of text or of bytes; forget a file; the day; set; a page; the PDF; a click. It holds one paper at a time and keeps the fonts for every paper opened afterwards. It is apart from the engine's worker, so a paper is set while a script runs and neither waits for the other. The same messages are tested under a worker thread of Node, on the build a browser runs.

**The page's side** (`src/paper/`): the worker's client (`module.ts`); the fetching of the module's WebAssembly and of each font, one after another, with how far it has gone told at every piece received and each file checked against the SHA-256 the build was made with, so that what a browser was sent or had kept is this release's file and no other (`fetching.ts`); and the module as the window holds it, not there until a paper is opened, then fetched and started once (`lazy.ts`). The part of the app that knows the module's files is itself asked for only then.

**The build** carries two WebAssembly files where it carried one, and stops where either is missing or its packed file is not its own. The four font files are built files like any other, each packed beside itself. What the app says of the module's size before fetching it comes from the build (`__PAPER_FACTS__`): the module and its fonts as they travel.

**The host's function** sends the module and the fonts packed beforehand, as it sends the engine: it tells what the build packs by a file's ending (`.wasm`, `.otf`, `.ttf`) and sends each as its own type. Step 4's guard covers them already, being files under `/assets/`. The check made after each deployment finds the module and the fonts from the page's scripts, as it finds the engine, and holds each to the same things: the headers, kept as never changing, the packed bytes the build's own, the same file packed and whole.

**Measured as it travels: 6,557.2 kB of the 8,500 allowed** (the module 5,786.0 kB, the four text files 771.2 kB), before the faces of mathematics and code (step 11c). `npm run measure:paper` holds it in the routine and on GitHub.

**A limit to know.** The host takes no file over 25 MiB (26.2 MB). The module unpacked is 24.1 MB, which is 23.0 MiB: under it, with 8 per cent to spare. A browser test holds it under. Should Typst grow past it, the module would be sent as its packed file alone, which every browser this app runs in takes.

**What a reader sees of the fetching is step 12's.** The size said before and the bar while it comes belong where a paper is first opened, and there is no such place until the Paper place exists. The checklist says so under both steps. So that the module is known to run in both browsers before a screen is built on it, a browser test starts the built worker itself, gives it the built fonts and has it set a page and a PDF, in Chromium and in WebKit.

**Until step 11c** a formula is set in the text face and Typst says at each that the font is not designed for mathematics; code is set in the text face too.

**Tests.** Node: seven of the worker's messages (ready; a font read before a paper is open, and a file that is none; a paper set in the fonts given, its pages and its PDF, the same bytes twice; what Typst refuses, with its file, line and column, and a file forgotten; a figure, a click and the day; a second paper with the fonts and nothing of the first; messages it cannot act on). Unit: the client (six), the fetching (four: order and bytes; progress that only goes on and is 100 only when every byte has come; a file that is not the build's, and one the host does not send; a file the build said nothing of), the module held by the window (two). Browser, both engines: what the build carries; the start fetching no byte of the module through the loading screen, a project, a run and the three other places; the built worker setting a page and a PDF. The host's function: the module, an `.otf` and a `.ttf` sent packed, each as its own type, and whole to a browser that takes no brotli.

**Reason.** Open decision #172, option A; risk R13 for the files a browser keeps for a year; step 2's limit.

## 27 November 2026: release 0.3, step 11c: the fonts of mathematics and code

**The owner's word.** "Yes to both": the Paper module may carry DejaVu Sans Mono under the Bitstream Vera terms, and Libertinus Math may be fetched from its publisher.

**Code: DejaVu Sans Mono**, Typst's own default, so code in a paper sets as Typst sets it with no line in the paper, and a paper brought from elsewhere needs nothing for its code. The four files (upright, bold, oblique, bold oblique; 1,178 kB, 591 kB as they travel) are Typst's own copies, unchanged, from the crate `typst-assets` 0.15.1 as cargo fetched it, as the Libertinus Serif files were. All four are carried: a test shows Typst finds each for bold or slanted code and embeds only those a paper uses. Their terms are kept beside them as that crate's notice gives them (`paper/fonts/DejaVuSansMono-LICENSE.txt`); each file also carries the whole notice inside itself, so it travels with every copy a browser is sent. JetBrains Mono is not carried for papers.

**Mathematics: Libertinus Math 7.051**, the same version as Typst's copies of Libertinus Serif (589 kB, 383 kB as it travels), under the SIL Open Font License 1.1. The publisher's repository (`alerque/libertinus`) holds the font's sources, not the finished file, which is only in the archive of their release: so the bytes of that one file were taken out of `Libertinus-7.051.zip` of release `v7.051` (the 453 kB of the archive that are the file, asked of the host by range, not the 9.4 MB of the whole), checked against the archive's own check of them, and the licence text taken from the repository at the same tag. Nothing else was downloaded. Source, sizes and SHA-256 of every font are in `paper/fonts/SOURCE.md`, and a test holds each file and the folder's list to them.

**A new paper begins with one line**, `#show math.equation: set text(font: "Libertinus Math")`, because Typst names its own face for mathematics in its code and that face is not carried (decision of step 2). With the line, formulas set with nothing said. Without it (a paper brought from elsewhere) the paper still sets, in Libertinus Math by fallback, and Typst warns at each formula, "current font is not designed for math"; what the app adds to those words, the line to begin the paper with, comes with the messages of the live page (step 13). The cost stays as recorded at step 2: the desktop Typst does not carry Libertinus Math, so a paper taken there needs the font installed or the line removed.

**The measure.** The module with its nine fonts: 27,133.5 kB, 7,531.1 kB as it travels, of the 8,500 kB allowed (step 2); 969 kB of room are left. No file is near the host's limit of 25 MiB but the module itself (23.0 MiB), as at step 11b.

**The licence texts are not in the built site**, as the app's own fonts' are not (0.1): each font file carries its copyright and licence notice within itself, and the texts are in the repository beside the files. Whether the site should also show them on a page of its own is a matter for closing the release, not for this step.

**The edition check and a build not yet made.** The check of step 11b failed on GitHub at the edition check alone: it follows every import, and on a fresh copy the Paper module's built files are not there yet, as the engine's are not. The check now passes over both built folders, and a test holds that and that any other missing file still fails. It had passed here because the built files were on this machine: a routine here cannot show what a fresh copy lacks, which is why GitHub's check is read before a step is called done.

**WebKit's clicks behind a locked screen.** In the routine of this step 21 browser tests failed in WebKit and passed in Chromium, the same 21 twice: every one at a real mouse click, which WebKit on macOS does not deliver while the Mac's screen is locked (the owner was away; a test of the Start screen, which this step does not touch, fails alone in the same way). Nothing is changed in the tests. Everything else was green here (683 browser tests and all the rest of the routine), the commit is pushed on that, and GitHub's run of the whole routine, WebKit's clicks among them, is read before the step is ticked or the next begun.

**What the build packs beforehand is kept by the browser alone.** The first deployment with the fonts (the build of step 11b) passed every check at `zemp-lite.pages.dev` and failed one at `lite.zeff-lang.dev`: one font travelled as 213,808 bytes, not the 183,006 the build packed, and was not answered "not modified" when asked again. The cause is the host's own cache, which stands in front of the function at the owner's domain and not at the project's address. It keeps an answer by the ending of its address (a font's is among those it keeps; the engine's `.wasm` is not, which is why 0.2.5 never met this) and under one key whatever packing was asked for. Once it holds a font whole (the first asking at that place of the host came from something that takes no brotli, as the check's own first asking does), it packs that copy itself, at a low setting, for every browser after, and the function is not asked again: seen from here as `cf-cache-status: HIT` with a weakened tag on three of the four fonts. The content is right either way; a visitor fetches up to a fifth more bytes for a font, and the check, rightly, does not pass. The deployment of step 11c's own build then passed at both addresses, by the order its askings happened to arrive in. Two changes make it certain. (1) The function marks every answer for a file the build packs beforehand (the engine, the Paper module, the fonts; packed, whole, or "not modified") `private, max-age=31536000, immutable`: a browser keeps it for a year as before, and the host's cache keeps none, so every asking reaches the function. Any other built file is kept as it was, the host's cache included. (2) The fonts of a paper are named apart in the build (`paper-<name>-<mark>.otf`), because the cache already held copies under the first names of the four text fonts, for up to a year, and a file's name follows what it holds: under the new names it has kept none. The four first names are no longer asked for by anything. The preview of the build answers in the same way, and the check after a deployment now holds both: such a file must be marked `private`, and must not have been answered from the host's cache.

**Tests.** Tools: the function (the engine, a font with its packed file and one without, each asked for with brotli, without and with nothing said, and asked again: every answer for the browser alone; another built file kept as the host keeps it). Browser, both engines: every built file's keeping by its kind; the engine packed and whole. Native: five of the faces (the three families; code in DejaVu Sans Mono with no line and nothing said; bold and slanted code each in its own face; mathematics in Libertinus Math by the line; without the line it sets and Typst warns at each formula), and the three of the font files now over nine files and three licence texts. Node: the worker's messages with every font given. Browser, both engines: the build carries the nine fonts, each packed; the built worker reads the three families and sets text, a formula and code with nothing said. Tools: the edition check before a build.

**Reason.** The owner's answers of 27 November 2026; open decision #172; the decision of step 2 on the fonts.

## 27 November 2026: release 0.3, step 12: the Paper place

**The place.** **Paper** stands in the top bar after Plots and before Help. It is the fifth place of the frame of #203: **Project** and **Outline** at the left, the source in the middle, and the page at the right. The page is a pane the place draws beside the source itself, as the Script place draws its notes, because the two panes of the frame share one width with every place (240 to 560 pixels) and a page needs more: it takes a share of the place, half as it opens, a quarter to three quarters by its edge (dragged, or moved with the arrow keys), and the share is kept with the project. A project opened for the first time has Project and Outline closed and the page open.

**One paper open at a time.** A script opens in a tab of the Script place; a paper opens in the Paper place, wherever it was pressed (the Project pane of any place, or ⌘K), and a script pressed in Paper's Project pane goes to Script. A `.typ` file anywhere in the project is a paper (question 3): a table a script exported as `.typ` opens here too. The place remembers its open paper and its panes with the project (the view state, now of version 5); a start still opens on the Script place (#220, item 8), and **Paper** then shows the paper it was left with. **Close**, in the place's bar beside the paper's path, closes the paper and leaves the file. A paper renamed or moved is followed; one deleted leaves the place with none.

**With no paper** the place says what Paper is in three sentences, lists the papers of the project (those of the folder `paper` first, then every other `.typ` file), and offers **New paper…**.

**New paper…** (question 3, as recommended) asks the name in a line of the place, not in a window over it: the first free name of the folder is offered (`paper`, then `paper-2`) and selected, so that a name typed takes its place; the line says where the paper will be; **Make** or Enter makes it, Escape or **Cancel** leaves. It is made in the folder `paper` at the project's top, which is made where it is not there, with `.typ` after its name where the name lacks it; a name taken, or one that differs only in capitals, is refused in the words the Project pane uses. It is in ⌘K as **Paper: new paper…**, from any place.

**What a new paper holds.** A comment and the line that names the face of its mathematics (step 11c), an empty line, and a heading of the paper's name with its first letter raised. Nothing else: no title block, no author, no page settings, which are the Article template's at Zemp 0.4 (#124).

**The source** is in the app's editor, with long lines wrapped (a paper's paragraphs are long lines) and scrolling in its own pane. **Typst's colouring** is a small reader of the app's own (`src/editor/typst.ts`), as Zeff's is: headings, strong and emphasised text, raw text, mathematics, labels, references and addresses, comments, and the code a `#` begins, with its keywords, functions, named arguments, texts and numbers, carried over the lines a call, a block comment, a block of raw text or a formula spans. It goes by shape and is not Typst's parser: where the two differ a colour is wrong and nothing else, since what a paper is, the module says when it sets the page. Typst's own reading (the crate `typst-syntax`, inside the module) was not used for the colours: it would colour only once the module had been fetched, and a keystroke later than the letter typed. The colours are the theme's tokens, those of Zeff's code where the two have the same kind of word.

**Typst is fetched when a paper is first open**, not when the place is first shown: a reader who looks at Paper and has no paper fetches nothing. The page's pane says the size before and while it comes ("Fetching Typst, 7.5 MB: 42%. This browser keeps it afterwards."), with a bar, then "Typst 0.15.1 is ready."; the paper can be written meanwhile. Where it cannot be fetched the pane says why, in the fetching's own words, and offers **Try again**; it is not begun again of itself. It is fetched once in a window, whatever papers are opened after. Until step 13 the pane holds these words and no page.

**The Outline pane** is there, with its link and its command, and says that the headings are listed once the page is set: its list comes with step 14.

**Run and Check in Paper** do what they do everywhere, on the script, until step 15 gives Run its meaning here (question 2).

**At a phone's width** (under 760 pixels) the page stands under the source, not beside it, and its edge is not shown. The app is still laid out for 1,200 pixels and says so (#33).

**Moved to step 15:** the sample paper of the Scratch project (question 4), which sets a table and a figure its scripts export, and so cannot be a page before a paper sets either.

**Tests.** Unit: the reader of Typst (nine: the kinds, the lines a thing spans, a paragraph's end, every token inside its line); the place (which files are papers and their order, the name offered, the file a name gives, a new paper's lines, what the place shows, the words of the fetching); the view state (the place's panes, its paper and the page's share read, written and held to their limits); a paper made in a project's files (the folder made, a name refused, no folder left for a name that cannot be given). Browser, both engines, eleven: the top bar and the place with no paper, which fetches nothing; a paper made, named and refused; Typst fetched on the first paper with its size and its bar, the nine fonts once each, nothing more for a second paper; a fetching that fails, and Try again; the Project pane in both places; the colours; the keyboard and ⌘K, the page's edge among them; sizes and contrast in both themes; a phone's width; and a paper typed, closed, found again, and found again after the page is loaded anew with the place's panes.

**Reason.** The Zemp Specification, sections 5, 8 and the row of 0.3 in section 15; open decisions #172, #203 and #220; the owner's "Go, as recommended" to questions 3 and 4.

## 27 November 2026: release 0.3, step 13: the live page

**The paper is set as it is typed**, 200 ms after the last key, and at once when it is opened. Settings are made one at a time in the order asked; a text typed while one is being made is set after it, so the page is never of an older text than the last it showed. The pane's foot says Typst's own time for the last setting ("Typst 0.15.1 · set in 12 ms").

**The module now says two more things of each setting** (`paper/src/lib.rs`), both of its own making and neither a change to Typst. (1) _A mark for each page_, a hash of what the page is drawn from (its frame and its ground): two pages of one mark are drawn the same, so the page asks the module only for the pages whose mark changed, and a letter typed on page 3 of 40 draws one page, not forty. A page may get another mark and still be drawn the same (a frame also holds where in the source each piece came from, so pages after one put in are marked afresh); that costs a drawing and nothing else. A hash of the drawing itself would be exact, and was not taken: it would write every page as SVG at every key, 6 ms a page by step 2's measure. (2) _The files the paper asked for and does not hold_, by their paths in the project, noted as Typst is told that each is not there.

**The files a paper reads come from the project as Typst asks for them.** The paper is given no file beforehand: a project's data may be large, and a paper reads little of it. After a setting, each file Typst lacked is looked for in the project; those found are given (a `.typ` file as text, anything else as bytes) and the paper is set again, until Typst lacks nothing the project holds, 24 rounds at the most. Typst stops at the first file it lacks, so a paper with three files is set four times when it is opened, each a few milliseconds, and never again for those files. A file the project does not hold is left to Typst's own words, at the line that names it ("file not found (searched at output/wages.svg)"), and is looked for again at the next setting, so one a script has written since is found. A file of the project that changes after it was given is not yet given again: that comes with **Run** in step 15.

**The page is drawn page by page, each a picture of Typst's own SVG**, in an `img`, not put into the page as elements: the SVG stays whole and apart, so the window's theme and styles cannot reach it, nothing in it can run, and a page is the light print theme whichever theme the window is in, on a white ground of its own. A picture is asked for when its page is within 900 pixels of the reader's view, and its place is kept at its size before that, so a long paper opens as fast as a short one (step 2 found the drawing by the browser the slow part). While a page is being set again its last picture stays in its place until the new one has come.

**The size** is to the width of the pane as a paper opens (**Fit width**), or a size smaller or larger at **−** and **+**, through 50, 67, 80, 90, 100, 110, 125, 150, 175 and 200 per cent of the printed size, a printed point being 96/72 of a pixel; the per cent is said between them, also when fitted. From a fitted page a step goes to the next of those sizes below or above it. The three controls change only the view and are drawn as such; the size is kept with the project. The count of pages stands at the pane's head ("3 pages").

**Where Typst refuses the text** its words stand under the line they are of, in the editor, as a block of the interface's own type, and stay with their line while the reader types on; they are also listed above the pages, each with its line, which is gone to by pressing it. The pages of the text as it last set stay, quieter, each with the words "not the present text", and a sentence above them says so. A warning is shown in the same two places, in the warning's colours, and the paper is set. What is said of another file the paper reads is listed with that file's path and line. For a formula set with no face for mathematics the app adds, after Typst's words, the line the paper is to begin with (step 11c).

**Not in this step, and noted:** a font file in the reader's project is not yet given to Typst (the module can take one; no step of this release asks for it); and the pane has no search and no text to select, a page being a picture.

**Tests.** The module's, five: the same source gives the same pages and marks; a change marks the page it changes and no other; a refused source keeps the pages and marks of the last that set, with its place; a paper never set has none; the files lacked are named at each setting, found once given, and named again once taken away. The worker's messages carry both. Unit: the setting (eight, on a stand-in for Typst: opened once; files given as asked, a source as text and a figure as bytes, each asked of the project once; a file not there named and found once it is; a refused text keeps its pages; a page asked of the module once for a mark; never the page of a later setting as an earlier one's; one setting at a time; a chain of files that never ends is stopped); the words (Typst's with its hints and the line for mathematics; each thing placed, once; the sentence above the pages); the sizes and their steps. Browser, both engines, twelve: typing redraws and lets the old picture go; the page at the pane's width, each size and its limits, and the pane made narrower; the light print theme in both themes; a refused text, its words at their line, the last page kept and marked, the line gone to, and put right; a warning with the line to add; 24 pages, the far ones not drawn until scrolled to; files from the project and one not there; sizes and contrast in both themes; and from a key to the page drawn again, held under a second and a half (200 ms of it the pause).

**A mistake of step 12 put right.** Its test of a paper found again after the page is loaded anew kept a browser's profile in a file of its own. In WebKit every such test shares one storage, which is why they all stand in `kept.spec.ts` and run there one after another; run beside them, mine emptied the storage under theirs, and tests of that file failed now and then, here and not yet on GitHub. The test is in `kept.spec.ts` now, and also holds the size of the page.

**Reason.** The row of 0.3 in section 15 of the Zemp Specification ("the source beside its live page"), its section 5 ("exported tables and plots always use the light print theme"); open decision #172; step 2's measures.

## 27 November 2026: release 0.3, step 14: a press on the page finds the source, and the Outline

**A press on the page.** A press on a word, a heading, a cell of a table or a figure of a page puts the cursor at its place in the source, in the word pressed and not at the start of its line, brings that place to the middle of the editor, and gives the editor the keyboard, so that what is typed next goes in there. The place is Typst's own answer (`typst-ide`, which the desktop tools use for the same thing); the page gives it the point in printed points, whatever size the page is drawn at. A press on the margin, or on anything that came from no line of the paper, does nothing.

**What came from another file** (a cell of a table the paper includes) is gone to at the line of the paper that names that file, read as Typst reads a name (from the paper's own folder, or from the project's top where it begins with `/`). The other file is not opened in its place: a paper being written does not change under the reader's hand because a table in it was pressed. Where no line names the file, nothing happens.

**A page is a picture and has no parts for the keyboard to stand on**, so the press is the mouse's alone, and the keyboard's way through a paper is the Outline.

**The Outline** lists the headings of the paper as it last set, in its order, each with its line, a heading under another further in. They are Typst's own reading of the document that set (the module's new `outline`), not a reading of the source by its `=` signs: a heading made by a function, or inside an included file, is listed, and one written in a comment is not. A heading goes to its place in the source (its line brought to the editor's top, with the cursor on it) and on the page (its page brought into the pane, the heading a little under the pane's top), by a press or by Enter. One that came from an included file goes to the line that names the file, and says so on resting over it. While Typst refuses the text the headings are those of the pages that stay.

**The heading marked** is the one the cursor is under in the source: the last written at or above the cursor's line, as the Script place marks the section the cursor is in. The checklist's words are "the one in view"; of the two things in view in this place the reader's own place of writing was taken, since the mark then follows a press on the page and the keyboard alike, and does not move while the reader only scrolls the page to look at something else.

**Tests.** The module's, five: the headings with their levels, lines, pages and places; a heading of an included file, with that file; none where there is none or the paper never set, and those of the last pages where it is refused; a point of the page to the heading, the paragraph, the included table's cells and the second page; a figure to the line that places it. Unit: the setting (the headings asked for only when the pages change; a point never answered by the page of a later setting); the line that names a file; the Outline's rows; the row the cursor is under. Browser, both engines, three: a press on the heading, a word and a word further along its line, the paper's own table, the figure, the included table and the second page, each to its line, with typing going in there (the points pressed are asked of Typst itself, set beside the test from the same text and fonts); the Outline's list, its levels and lines, a heading gone to by the keyboard in the source and on the page, and the mark following the cursor; the Outline as the paper is typed, refused, with a heading from another file, and with none.

**Reason.** The row of 0.3 in section 15 of the Zemp Specification ("a click on the page finds the source; an outline"); open decision #203 for the pane.

## 27 November 2026: release 0.3, step 15a: tables and figures from scripts, refreshed by Run

**Step 15 is split in three** (the checklist says why): 15a, what Run does in Paper and what a run redraws; 15b, the stale mark, which needs a kept record of which script wrote which file; 15c, the sample paper of the Scratch project, which needs its table and figure made at the build.

**Run in the Paper place** (question 2, answer A, as the owner took it): with a paper open, **Run** (the button, ⌘↵ and ⌘K, which all ask the same thing) runs the scripts whose exported files the paper uses, one after another in the order of their paths; the reader stays in Paper; a script that ends with an error stops those after it; and the page is set again with what they wrote. A paper that uses no file a script exports says so in the status line ("this paper uses no file a script of the project exports: there is nothing to run"), and nothing runs. With no paper open Run runs the script, as everywhere. Pressed before Typst has arrived, Run waits for it and for the paper's first setting, since which files a paper uses is known only once Typst has read it.

**Which scripts those are** is a reading of each script's text for the paths it exports to (`x.export("output/fit.typ")`, or the value given first), comments passed over, held against the files the paper reads (those it was given and those it lacks). It is not a run: a path a script builds from other values is not seen, and such a file is simply written when its script is run from the Script place. The engine could say what a script would write without running it; that is a question for the coordinating session (open decision #175's list), not settled here.

**A file a run writes again redraws the page**, whichever place the run was asked from: every run brings what it wrote into the project (0.2.2), and a paper that was given one of those files, or lacked it, is then set again at once, the file read again from the project and no other. A file gone from the project is gone from the paper, and Typst says it is not there.

**An export the paper lacks is named with its script**, above Typst's own words: "output/fit.typ is written by scripts/main.zeff: press Run to make it." A file no script of the project exports is left to Typst's words alone.

**A figure is the engine's own SVG, untouched:** a file that is not a Typst source is given to Typst as the bytes the project holds, which are the bytes the engine wrote.

**Tests.** Unit: the paths a script exports to (after a value and with the value first, over lines, each once; a comment, a text that only names a path, and a path not written out passed over); the scripts that write a paper's files, in order; the words of a lacking file; a file written again read again, once, and no other; a file gone let go, and found when written at last. Browser, both engines, three: an export lacked is named with its script, Run in Paper makes it with one run and sets the page, the reader still in Paper and the files in the project; a script changed and run again changes the page, by Run in Paper and by a run asked from Script; a paper that uses no script's file says so and runs nothing, and a file no script writes is left to Typst.

**Reason.** The row of 0.3 in section 15 of the Zemp Specification ("tables and figures from scripts through `export` (`.typ` and SVG), refreshed by **Run**"); the owner's "Go, as recommended" to question 2.

## 27 November 2026: release 0.3, step 15b: the stale mark

**What is stale.** A table or a figure of a paper is stale when the script that wrote it reads differently now than it did when it wrote it. Each run that writes files (a run of a script, of part of it, or a statement of the console line after it) notes, for every file written, the script and the SHA-256 of its text as it then stood; the record is kept with the project in `.zemp/written.json`, the interface's own folder beside the view state, so the mark is there after the page is loaded again and in a project opened again another day. A change of any kind marks the file, a comment included, and the script put back as it was unmarks it: too many marked is safe, too few is not (the Zemp Specification, section 5, "Stale output"). A file no run in this browser is known to have written (one that came with a project's zip) is not marked, since nothing is known of it; nor is one whose script is gone from the project, since no run can write it again. A file or a script renamed or moved is followed in the record; one deleted leaves it.

**Where it is said.** Above the pages, at the top edge of the page's pane, in a sentence for each script: "output/fit.typ and output/wages.svg are stale: scripts/main.zeff has changed since it wrote them. Press Run to write them again." It is hatched, as a stale result is in the Script place, and in the warning's colour at its edge. The page under it is still drawn from the files as they are: nothing is hidden or greyed, since the table on the page is exactly what the file holds. The checklist's words are "on the page's edge"; the mark is not put beside the table itself on the page, because where on a page a file's content stands is known only for headings, and a mark at a guessed place would be worse than one in words at the pane's edge.

**Cleared by the run that writes it again**, from Paper or from Script: the run notes the script's text as it now is, and the paper is set again with the file.

**A paper speaks only of the files it uses as it now stands.** The module now also says, of each setting, which files Typst asked for and was given (as it says which it lacked, step 13): a figure taken out of the paper's text is no longer among its files, is not marked, and does not bring its script into **Run**. Before this the files were those the paper had ever been given.

**Tests.** The module's, one more: the files a setting read, the same when set again and when a word changes, fewer once the text names one no more, none for a paper of words alone. Unit: the record (noted at each run, the last standing; written and read back; nothing read from a file that is damaged or holds something else; a file and a script followed when renamed or moved, a folder with all under it, and let go when deleted; the digest); what is stale (a script that reads differently; only the paper's files; a file no run wrote, and a script that is gone, mark nothing); its words; and the files a paper uses now, with a file written while unused read fresh when it is named again. Browser, both engines: the mark set by a change and gone when the script is put back; set again and cleared by Run in Paper; of the one file a paper uses and not of the other; and, with the tests that keep a profile, there after the page is loaded again, cleared by Run, and still clear after another load.

**Reason.** The checklist's step 15; the Zemp Specification, section 5, "Stale output", whose rule this is for a paper's files.

## 27 November 2026: release 0.3, step 15c: the sample paper of the Scratch project

**What a first visitor meets** (question 4, as the owner took it). The first time Paper is opened in the Scratch project it holds a paper, `paper/paper.typ`, with its page set: one page of A4, "Returns to schooling", with two sentences, the wage equation, a table of two regressions and a scatter of the log wage on schooling with its line. Nothing has run: the table and the figure are in the project already. **Run** runs the one script they come from and writes them again, to the byte, so the page is the page it was; change the script, and both are said to be stale until Run.

**What is given**, four files: the paper; `scripts/paper.zeff`, a fourth example, which fits the two regressions and exports the table as `output/returns.typ` and the figure as `output/schooling.svg`; and those two files. The paper's own first lines say what it is and where its table and figure come from. The first example, `main.zeff`, is left as it is: it is the first thing a visitor reads, and what it prints is held by tests to the engine's own output, so the exports were given a script of their own.

**The table and the figure are the engine's own, held to it.** They are kept in the repository (`examples/scratch/output/`) and a test runs the script through the engine as the browser loads it and holds each file to what the engine writes, byte for byte; another sets the paper with Typst, the two files and the fonts the page carries, and holds it to one page with nothing said. So a release that changes what the engine exports cannot ship a sample that Run would change: the test fails until the files are written afresh (`ZEMP_KEEP_SAMPLE_PAPER=1`).

**Fetched only when Paper is opened.** The sample is a part of the app of its own (the figure alone is 127 kB), asked for the first time the Paper place is shown in the Scratch project and at no other time: a visit that never opens Paper fetches none of it, and the app's start is no heavier.

**Given once, and never over anything.** The browser keeps a note that the sample was given (`zemp-scratch-paper`, beside its other notes); a reader who closes or deletes the paper does not get it back. A Scratch project that already holds a paper, or a file of one of the sample's four names, is left as it is and only the note is taken. A Scratch project made before 0.3 is given the sample the first time its Paper is opened, as the examples of earlier releases were given to it. Only the Scratch project is given it; a project of the reader's own opens Paper with no paper, as step 12 has it.

**The tests' browser** is one that was given the sample before, so that Paper opens with no paper in every other test, as a returning visitor's does who has put the sample away; the tests of the sample ask for a visitor who has not.

**Tests.** With the engine and Typst under Node, four: the script exports the table and the figure and nothing else; the kept files are what the engine writes, to the byte; the paper sets to one page with nothing said, reading those two files and no other; it begins its mathematics with the line every new paper begins with. Browser, both engines, three: a visitor's Paper shows the page with no run, the sample fetched only then, its heading in the Outline and its four files in the project beside the reader's scripts; Run makes the same page again with one run, and the script changed marks both files stale until Run writes another page; closed, the paper is not put back.

**Reason.** The owner's "Go, as recommended" to question 4 ("yes, one page that sets the table and a figure its scripts export, so that a first visitor meets Paper with something on the page; it is fetched and set only when Paper is opened").

## 27 November 2026: release 0.3, step 16: the PDF of a paper

**Export PDF…** stands in the Paper place's bar, at the right, while a paper is open, and in ⌘K as **Paper: export PDF…** with the paper's name. It saves the paper as Typst sets it, from the text as it stands, under the paper's name with `.pdf` (`paper.pdf`), where the browser saves what it downloads; nothing is sent anywhere. Pressed while a text just typed is being set, it waits for that setting. The status line says "saved as paper.pdf".

**No time and nothing of the machine is in the file.** It holds no day of making or of change, so the same paper gives the same bytes in Chromium and in WebKit, today and next year, and a PDF kept beside a project does not change when nothing in the paper has. What it does say is that Typst 0.15.1 made it, as the desktop Typst says of its own.

**Where Typst refuses the text no file is written**, and the status line says so ("Typst refuses the paper as it stands: no PDF is written"). The pages still on the screen then are of an earlier text, marked as such; a PDF of them would be handed on as the paper, and would not be it.

**The same bytes as the desktop Typst.** The sample paper of the Scratch project, with its table, its figure and the nine fonts the page carries, is the kept paper. Its PDF with no time is held by its SHA-256 (`2df5a0d6…`) in four places: the module built for this machine, the module as the browser loads it under Node, and the file saved by **Export PDF…** in Chromium and in WebKit. The desktop Typst cannot write a file with no time, so the comparison with it is made at a time: for 1 December 2026, 12:00 UTC, the module's file and the file `typst compile` 0.15.1 writes from the same sources and the same fonts alone (`--ignore-system-fonts --ignore-embedded-fonts --font-path paper/fonts --creation-timestamp 1796126400`) are one file (`bbee9dbe…`, 151,967 bytes), taken on this machine today from the desktop Typst built at step 2, and that digest is held by the module's tests too. A change of Typst, of a font, or of what the engine exports for the sample fails these tests until the digests are taken again.

**Tests.** The module's, two: the sample's PDF with no time is the kept file, written twice and from a paper set afresh, with no date in it; with a time it is the desktop Typst's. The worker's, one: the same two digests of the module as the browser loads it. Unit: the PDF is of the paper as it last set, with no time, and never of a setting the paper has left behind. Browser, both engines: the saved file's name, its first bytes and its digest, the kept one; no date in it and Typst's name in it; from ⌘K, the same bytes; a sentence more, another file; refused, no file and the status line's words.

**Reason.** The row of 0.3 in section 15 of the Zemp Specification ("the PDF set by Typst in the browser"); open decision #172; step 2's finding (d).

## 27 November 2026: release 0.3, step 17: a script with its output as a Typst document

**What the document is.** From a script as it stands and its last run the app writes a Typst document (`src/paper/script-document.ts`), which the module of step 11 sets. At its head: the script's path, large; under it one line, "Project Scratch · Zeff 0.9.0 · 9 statements, each result of the script as it stands"; a rule. Then the script as typed, comments and blank lines included, every line with its number in the script; and under each statement what the engine printed, then its figure, then what the engine said. At the foot of every page: the script, the project and the engine at the left, and "1 of 2" at the right.

**The layout proposed** (the owner's to approve or change on the sample, before step 18 fixes it): A4 upright, margins of 2 cm; the head and foot in Libertinus Serif, the code and the prints in DejaVu Sans Mono at 8.5 points; line numbers in grey at the left of the code; a print set in from the code behind a thin grey rule; what the engine said behind a heavier, darker rule, so a warning is told from a table at a glance without colour; a figure at 72 per cent of the text's width, laid out by the engine for a page of 150 by 100 millimetres. Black on white throughout, the light print theme, whichever theme the window is in: no colour carries meaning, so the page prints the same on any printer. A table wider than the page is set smaller, so that its longest line fits (a table at the engine's own width of 118 characters comes to 6.7 points), and never under 4 points. A print of up to 45 lines is kept whole on one page, a figure always, and a statement is not left at the foot of a page without what stands under it.

**Every character of a print is the engine's.** Each print, each thing the engine said and each piece of the script is held in the document as a text in quotes, which Typst sets as it is; the document writes no number and no word of a result itself. A test reads the texts back out of the document and holds them to what `zeff run` prints for the script, to the character. A figure is the engine's own SVG, placed as a file beside the document.

**A result is shown only where it is the result of the statement as it now stands.** A statement edited since it ran has "edited · not run: no result is shown" under it; one below such a change, "stale: its result is of an earlier text, and is not shown"; one added or never reached, "not run". The rule is the one the Script place marks its notes by (the engine's reading of both texts), so the document and the screen never disagree; and the head says how many statements are without a result. A script that has not run at all is set as the script alone, and says so once, at its head.

**No time and nothing of the machine is in it:** not the hour of the run, not how long it took, not the day. The same script and run give the same file, which step 18 holds by a digest. The Zemp Specification asks for "the run record line" at the foot; run records come with Zeff 0.11.0, and the foot holds the engine's version until then.

**The samples for the owner** are the first two scripts of the Scratch project, run by the engine and set by Typst: `docs/releases/0.3-samples/main.pdf` (2 pages) and `docs/releases/0.3-samples/instruments.pdf`. The third script's document is made and tested too, and not kept: its 21 figures make a file of 1.5 MB.

**Tests.** Unit, eight: a text in quotes keeps every character and is read back as it was; the size of a print, at the page's width, for a wide table and at its least; the head and the foot, with nothing of the hour in them; the script as typed in pieces, each with its output under it and its figure beside the document; every character of the prints and of the script held; an edited statement, those below it and one added said to be so, with no old table, count or figure in the document; a script not run; what the check found before the script, and how a run ended. With the engine and Typst under Node, three: each script of the Scratch project is run, its document made from the run as the app hears it, and set with nothing refused, each figure read, and all of what `zeff run` prints there in order; set twice, the same file.

**Reason.** The row of 0.3 in section 15 of the Zemp Specification ("**Export script with output** as PDF"), its section 5 ("writes the script with every output unfolded… with the engine version"; "exported tables and plots always use the light print theme"); open decision #172.

## 27 November 2026: release 0.3, step 18: Export script with output

**The layout is the one of the samples of step 17**, taken on the owner's behalf as he asked ("take all decisions on my behalf") and his to change: the two sample PDFs are with him, and a change of the layout is a change of one file (`src/paper/script-document.ts`) and of the kept digest.

**The command** stands in the Script place's bar, before **Fold all**, under its name in the specification, **Export script with output**, and in ⌘K under the same name. It saves a PDF under the script's name (`main.pdf`), and the status line says "saved as main.pdf". It is idle while the engine runs.

**A script that has not been run** has no output to set. The command then asks, in a line of the place and not in a window over it: "scripts/main.zeff has not been run, so it has no output to set." with **Run, then export** (the script is run, its results are on the page, and the PDF is the one a run and an export give), **Export the script alone** (the script as typed, with nothing run) and **Cancel**.

**The prints are the engine's own, at its own width**, not the screen's: on the screen a table is printed at the width of the reader's window, and a document made from that would change with the window. The engine prints each statement again at its own width (118 characters, what `zeff run` prints) from what its last run kept, with nothing run; where it holds another text's run, the page's text is run once more, quietly, which by the determinism of the engine gives the same results. So the same script and run give the same file whatever the window, and a test saves it at two widths. Each plot is laid out by the engine for a page of 150 by 100 millimetres.

**Typst is fetched the first time it is needed**, by this command as by a first paper: the status line says its size and how far it has come ("fetching Typst, 7.5 MB: 42%"), and a second export fetches nothing. Typst holds one paper at a time: a paper open in the Paper place gives way while the script is set, and is set again when Paper is next shown.

**One file in three places.** The saved PDF of the example the browser tests are written on is held by its SHA-256 (`eb52760f…`) in Chromium, in WebKit, and under Node, where the engine runs the script and Typst sets the document with no browser at all: the file a reader saves is the one those two give.

**Tests.** With the engine and Typst under Node: the example's document set to the kept digest. Browser, both engines, three: a script that has run saved with its output, its name, the kept digest, Typst and its nine fonts fetched by the first use and nothing by the second, the same bytes again, and again from ⌘K in a narrower window; a script not run asked about, cancelled with nothing done, exported alone with no run, and run then exported to the kept digest, and not asked a second time; a paper open in Paper set again after Typst was used for a script.

**Reason.** The row of 0.3 in section 15 of the Zemp Specification; its section 5 ("A ⌘K command **Export script with output** writes the script with every output unfolded"); open decision #172.

## 27 November 2026: release 0.3, step 19: a project's other text files opened to be read

**What opens** (#228, option A). The app edits scripts, the manifest and plain notes (`.zeff`, `.toml`, `.txt`, `.md`) and sets papers (`.typ`). Every other file of a project that is text now opens too, in a tab of the Script place, to be read and not edited: a table a script exported for LaTeX, a data file of comma-separated values, a figure's own SVG. Its row in the Project pane is pressed as a script's is, and it is among the files ⌘K opens.

**What counts as text.** A file whose bytes are valid UTF-8 from first to last, with no byte that only a file that is not text holds (a null, or a control character other than a tab, a line break, a form feed or an escape), and no larger than a megabyte (1,000,000 bytes; a file a byte larger is saved to the computer and read there). An empty file is text. A file in another encoding (Latin-1, say) is not shown as text it is not. The files are read to see this when the Project pane's list is made, and again only where a file's size has changed.

**A file that is not text stays a row with no action**, with its name and its size, and **Save a copy…** in its menu, as before.

**Read only, and said to be.** The tab's line under the bar says: "Read only: this file is shown to be read, and is not changed here." The top bar says "read only" where a script's says "saved". The cursor moves through the file and it can be copied from; nothing typed, pasted or deleted changes it. It is not coloured as a script, and nothing of a run stands beside it.

**A file a script wrote names its script, and Run is that script's.** Where the project's record (step 15b) knows which script wrote the file, the line says so: "scripts/instruments.zeff wrote it: Run runs that script, and writes it again." And **Run**, pressed while the file is shown, runs that script, not whichever script happens to be the first open, which is what it did before this step for any file that is no script; the tab then shows what the run wrote. For a file under `output` that no run is known to have written the line says that the next run that writes it replaces it.

**A flaw found on the way, and mended.** In the light theme the size beside a file's name stood at 4.47 to 1 while the pointer rested on its row, a shade under the 4.5 the app keeps to. It is set a shade darker on a row pointed at.

**Tests.** Unit: what is text (in any language, with tabs and line breaks, an SVG, an empty file, a terminal's colours; not Latin-1, a sequence cut short, a null, a PNG's first bytes; at the megabyte, and a byte over it); the words of the line. Browser, both engines, four: the LaTeX table of the Scratch project's second example opened and read, its text the engine's, the line naming its script, nothing typed into it, its menu, and the script come back to; a CSV opened, a file of bytes and a Latin-1 file left as rows with no action, and ⌘K opening the one and not offering the other; sizes and contrast in both themes, and the tab showing what a run wrote again while it was open.

**Reason.** Open decision #228, option A, as the checklist of this release has it.

## 27 November 2026: release 0.3, step 20: a text of many values in the Variables pane

**What the pane shows for a column of reviews** (#209, option A, its first row; question 1 as the owner took it). A text the engine does not count value by value in its column's header (a `Str` of many values) had only its two lines, the distinct values and the missing rows. It now has:

- _A chart, of the lengths of its values in characters_, under the heading "Lengths, in characters", with the shortest and the longest at its ends. A text has no chart of its values; the lengths have one, and it is the engine's own histogram.
- _Its rows by what they hold:_ "rows with text", "rows of empty text", and the missing rows above them as for every variable. An empty answer and a missing one are not the same, and each is counted.
- _The shortest, the median and the longest length._
- _Its first five values, in full and wrapped_, an empty one said to be "an empty text".
- _The values that repeat_, each with the rows that hold it (a default answer, a text pasted again), or "No value repeats."

**Every figure is a cell of what the engine prints; the interface computes none**, as since 0.2.1. The statements asked, after the script as the console line runs one: the engine makes a frame of the pane's own with each value's length (`n_chars`, new in Zeff 0.9.0), and prints its `summary` and its `quantile` at 0, 0.5 and 1; it counts `v == ""` with `tabulate`, which gives the rows with text, of empty text and missing in one table; it prints `head(5)` of the column, and `duplicates` of it. The histogram is read from the header of the frame of lengths, where the engine puts the histogram of every number. The pane's frame and its column are named `zemp_lengths` and `zemp_n_chars`; they are made in the engine's session of the last run and are never listed among the frames of the run.

**Which text is "of many values" is the engine's word**, not a threshold of the interface's: the engine either counts a column's values in its header or does not. A text column kept to a few rows by a condition is then a text of few values, and is shown as one, with each value counted.

**Left out, as the register says:** counts of words and of frequent words, which are text analysis and belong to a later package.

**Tests.** With the engine under Node, on a kept frame of forty reviews (one empty, one missing, one of 200 characters, one text three times and one twice; `tests/scripts/properties-text.json`): the column is a long text by the engine's word; each statement asked is run and its print held to the one kept; the rows with text, of empty text and missing; the shortest, median and longest length, agreeing with the engine's minimum and maximum; the first five values in full, the empty one among them; the values that repeat with their counts; the engine's histogram of the lengths, with every row that has a text in a bin; and the readers of the prints on a value with spaces in it, an empty frame, no repeats and another print. Browser, both engines, four: the pane for the kept frame, every figure held to the kept prints; kept to some rows by a condition, with no value repeating; a number beside it shown as before; sizes and contrast in both themes.

**Reason.** Open decision #209, option A (the owner's "Go, as recommended" to question 1); the rule of 22 November 2026 that every figure of the pane is the engine's print.

## 27 November 2026: release 0.3, step 21: the other kinds in the Variables pane

**What the engine now says of a column, through the worker.** Three facts the engine's column already holds are passed on with its name, type and label: the **unit** and the **measure** its data carries (the Language Reference, section 4.3; `USD per hour` on `wages.wage`, `years` on `educ`, `ordinal` on an ordered category), and whether a category's levels are **ordered**. Nothing of the engine is changed; the worker reads what is there.

**A text of few values** (a country code kept as text) is counted value by value, as before, with one line under its counts: "Text of few values: category() would make it a category." Text never becomes a category silently, and the line says how it would.

**A variable whose every value differs.** The engine's count of its distinct values is held against its count of the rows with a value: two of the engine's cells compared, the commas between thousands apart, and nothing counted by the interface.

- _A text of few values_: no chart and no table of counts, which would be a row of ones; the line "Every value is different: this looks like an identifier.", and its first and its last value in the order of the rows (the engine's `head(1)` and `tail(1)`).
- _A whole number_: its histogram and its statistics stay (incomes in whole rupees may all differ), with the same line under them. A number with decimals whose values all differ is not called an identifier.
- _A text of many values_ keeps what step 20 gave it (the lengths, the first five values, "No value repeats."), since a column of reviews has no two alike either and is no identifier. It is said to look like an identifier only where its values are all of one length (the engine's shortest and longest length are the same cell: `P001` to `P040`); otherwise the line is "Every value is different." The register lists the long text and the variable whose every value differs as two kinds and does not say which a column of reviews is; this is the reading taken, with no threshold of the interface's own.

**An ordered category** is said to be so beside its type ("Category · ordered"), with the measure the engine gives it; its bars and its counts are in the order of its levels, never of their counts, which is the order the engine gives them in. Its cumulative share and its median level are not shown: the engine of 0.9.0 prints neither, and the pane computes no figure. They wait for an engine release, as the register says.

**A number with a unit** has a row **Unit** under its type where its data carries one, and **Measure** where it carries that; a number that carries neither has neither row. Its figures are those of any number.

**An opaque column** (a list, a record, a file, a geometry) cannot be shown, because Zeff 0.9.0 has none: a frame's column holds a truth value, a whole number, a number, a text, a date or a time, and the engine's own message says the opaque types arrive after 1.0. Nothing is built for a kind no frame can hold, and no test could meet one; the row of #209's table waits for the engine, and this is told to the coordinating session.

**Tests.** With the engine under Node, on a kept frame holding each kind (`tests/scripts/properties-kinds.json`), eight: each statement asked is run and its print held to the one kept; a text of few values; a text of few values all different, with its first and last value, and the column beside it; a text of many values all different and of one length, and of several lengths; a whole number all different, and a number with decimals; two cells held against each other; an ordered category, its measure and its levels' order, and a category with no order; the units of the shipped data. Browser, both engines, five: a text of few values and an ordered category; the identifiers, a text with no chart and a number with its statistics; a unit, and none; sizes and contrast in both themes. Three tests of the Data place that read `wage`'s facts now read its unit too.

**Reason.** Open decision #209, option A, its remaining rows; the rule that every figure of the pane is the engine's print.

## 27 November 2026: release 0.3, step 22: the whole, the words, the measures and the notes

**The whole.** One browser test (`tests/browser/whole-03.spec.ts`) holds what this release drew to the floor the earlier whole-screen tests keep, in both themes, at a desk's width (1,280) and a phone's (390): nothing under 12.5 pixels, nothing fainter than 4.5 to 1, nothing wider than the window at a desk's width. Its states: a function's page of Help with its examples run, and one edited and not run; Paper with no paper, with the line that asks a name refusing one, with a paper set and both left panes open, with a paper Typst refuses that lacks a file, and with a paper set with a warning whose table is stale; a script asked about its PDF; a file being read; the Variables pane for a text of many values. In Paper every stop of the Tab key has a name, the place's own controls among them.

**What it found, each mended.** (1) The view of the pages scrolls, so the keyboard stops at it, and it had no name: it is now a group named "The pages of the paper". (2) A folder's mark in the Project pane stood at 4.47 to 1 on the ground of a row pointed at, in the light theme, as a file's size did before step 19: it is set a shade darker there, by the same rule. (3) The measure of faint text counted a control that is wholly clear until its row is pointed at (the **×** that hides a column of the grid) as text at 1 to 1. What is not drawn at all is not faint: the measure now passes over text whose opacity is nought, as it always passed over what is hidden. No other test changes for it.

**Using Zemp Lite.** A fourteenth page, **Papers and PDFs** (`src/using/pages/papers-and-pdfs.md`), in five sections: a paper; the page; tables and figures from your scripts; a paper as a PDF; a script with its output as a PDF. It stands before **Finding help**. Its one line of code (`export`) is held to the carried engine as every page's is; its picture, `the-paper-place`, is the Scratch project's sample paper, made by the pictures' tool with the others, all fourteen afresh. One paragraph added to **Projects, scripts and files**, on a file opened to be read. The sample paper's source is written with each paragraph on one line and three short comment lines, so that the picture shows the paper and not a column of broken lines; its PDF is the same bytes as before.

**The measures at the address.** One test added to the checks made after each deployment (`tests/host/host.spec.ts`): a visitor who has never opened Paper presses it in the Scratch project. Held: nothing of Typst is asked for before the press; the sample paper sets without a word from Typst; ten files travel (the module and nine fonts), over 5 MB and under the 8.5 MB allowed. Measured and reported, not held to a limit, since the specification names none: the bytes that travelled, by the length each answer gives; the time from the press to the first page drawn; the time from a key to the page drawn anew, twice. The key's time is taken as the existing browser test takes it (a letter typed in the paper's title, to another picture of the first page). The test finds the title by its words, not its line, so it reads the same at a deployment that still carries an earlier sample.

**The first figures** (this Mac, Chromium, the build of commit 4bd048c at `https://lite.zeff-lang.dev`): the engine 3,073,637 bytes; Typst and its fonts 7,535,496 bytes; first start 1.1 s; the first paper 1.3 s, Typst's setting 70 ms of it; a key to its page 0.24 s, the pause 0.2 s of it and Typst's setting 5 to 6 ms; one statement 21 ms; a plot drawn afresh 99 ms. WebKit's clicks do not arrive here while the screen is locked, so its figures are GitHub's, read at step 23.

**The notes.** `docs/releases/0.3-notes.md` is drafted in the form of the earlier notes. What step 23 completes is marked in it: GitHub's measures in the two engines, the counts on the release's commit, the pre-release routine and the walk, and "To try it".

**Reason.** The checklist's step 22; the testing handbook's floor for a screen; risk R4's habit of measuring what travels at the address, extended to the module the row keeps outside the engine.

## 27 November 2026: release 0.3, step 23: the pre-release routine

**The commit.** `78a2bb5`: step 22's tree with the fourteen pictures made afresh (seven identical, seven differing in a time of day or a run's duration). Features are frozen at it; what follows it is documents, and at the release the version and the pictures that show it.

**The routine.** On GitHub, green in both browsers: 86 native tests of the worker and the Paper module, the messages of both, the two measures (3,085.3 kB of 5,000; 7,535.5 kB of 8,500), the ten sample projects identical, 550 unit tests, 825 browser tests (3 skipped by design). Here, the same but five browser tests in WebKit (`using-engine.spec.ts`), which timed out at a mouse click when the screen locked during the run; run again by themselves, the file's thirteen pass. A run of WebKit's tests made with the screen locked throughout is not evidence either way (eighteen failed, at a click or by time on a slowed machine) and is not counted.

**The deployments.** Step 22's commit (`ffdc979`) passed GitHub's check and was not deployed: the deployment's own machine could not install the test browsers, its package list refused by a server (403), before anything was sent. Nothing was done about it but to push the next commit, whose deployment went through: sent to the trial address, 18 checks passed there, sent to the address, 18 passed there, and `check-host` held at the trial address, at `zemp-lite.pages.dev` and at `lite.zeff-lang.dev`. That both addresses serve this build was confirmed from this Mac by a name that exists only from step 22 on.

**How the samples and the walk were made.** By two scripts kept outside the repository, driving the test browsers: one opens each of the engine's ten sample projects in the app from a zip, runs it, compares what the page printed with `expected/stdout.txt`, and pictures the Script and Plots places, which were then read; the other walks the address as the checklist's step says, picturing each screen. Controls are pressed by their click event, as the tests do where the mouse does not work, and **Start** by Return. The figures and what was seen are in the notes.

**Seen at the walk, and left.** From this Mac the first start took 4.6 to 6.5 s and the first paper 6.6 to 7.3 s, against 1.1 s and 1.3 s an hour before and 1 to 2 s from GitHub's machines: the network's time, the bytes being the same. Nothing is changed for it; the notes say it.

**The review of the registers, for the coordinating session.**

- **#209** (the Variables pane): decided as option A by the owner on 27 November 2026 ("Go, as recommended") and built at Zemp Lite 0.3, all rows but two that wait on the engine: an opaque column, of which Zeff 0.9.0 has none, and an ordered category's cumulative share and median level, which the engine does not print. Where the table is silent, a text of many values whose values all differ is called an identifier only where they are all of one length. Its status can move from "open".
- **#228** (other text files): built at 0.3 as decided. Text is valid UTF-8 of at most 1,000,000 bytes; the tab names the script that wrote the file where that is known, and **Run** runs it.
- **#172, stage 1** (Paper): built. Typst 0.15.1 from the released program's own lock file; hyphenation for 33 languages; nine fonts as files; 7.5 MB as it travels, fetched at the first paper or the first PDF and never at the start; the PDF the desktop Typst's, byte for byte. For the register: New Computer Modern, the Article template's face at stage 2 (#124), is under the GUST licence with one file under the GPL with exceptions, and is not shipped; mathematics is set in Libertinus Math. The owner ruled on 27 November 2026 that DejaVu Sans Mono (the Bitstream Vera terms) may be carried.
- **The answer to question 3** (where a paper lives): a new paper is made in a folder `paper/` of the project, and a `.typ` file anywhere in a project opens in Paper. The Engine Specification's list of a project's folders (section 2) names no place for a paper; whether it should is the register's.
- **#211, item 11** (examples run in the page): built. 1,216 examples of 270 pages are held to their pages at every build. The examples of the explained codes are not: run as they stand, 127 of 148 print something other than their page says. That is the engine's to mend; until then a code's page shows its illustration unrun.
- **#219** (named values written to a `.typ` file): still open; a paper of 0.3 quotes a number only inside a table a script exports.
- **New, from this release:** which files a script would write is read by Zemp from its text; the engine could say it without a run. And the engine's check of a project's `zeff` line moved to the command line at 0.9.0, so Zemp's worker makes it (step 3b); what the web edition is to do with a project that names another engine is not in the specification.
- **R4** (the download): the engine travels as 3.07 MB of 5 MB at the address, 5 per cent more than at 0.2.5. The Typst module is outside that measure by the row's words: 7.54 MB, of a limit of 8.5 MB set at the spike, held at the build and at every deployment. First start 1.0 s in Chromium and 2.0 s in WebKit, at the goal with no room. Rating unchanged, Low and High; the early warning (the size) not seen.
- **R13** (a wrong file kept for a year): the remedy is built (step 4) for every built file, the Typst module and its fonts among them. One more form of it was met and closed at step 11c: the owner's own zone cache kept a pre-packed font and packed it again; pre-packed files are now marked for the browser alone. Proposed: Low and Low, to be reviewed at the next release.
- **#230** (the reader test): not run at this release, as decided.

**Reason.** The checklist's step 23; the testing handbook, section 2.4, the items that exist here (1, 2 on the two browsers this project has, 3, and 6 as far as the notes; 4 moved by #230; 5 is the engine's).

## 27 November 2026: release 0.3 closed

**The owner's word:** "Release 0.3", after the report of step 23.

**What was done.** Version 0.3.0 in the app's manifest, the worker's and the Paper module's, with their lock files and the module's list of dependencies (its own row). The worker and the module built again. The fourteen pictures made again: nine differ, in the version a screen shows and in a time of day or a run's duration. The notes dated, with the figures of the release's own tree.

**The routine at the close.** Here, on the release's own tree, which differs from the checked and deployed commit `78a2bb5` in the version, the pictures and the documents alone: format, lint, types, the edition check, the Rust checks and tests of the worker and the module, the messages of both, the two measures (3,088.6 kB of 5,000; 7,535.3 kB of 8,500), the ten samples identical, the tests of the build's facts and of the host's function, 550 unit tests, and 825 browser tests in both browsers (3 skipped by design). Green, WebKit's mouse tests among them this time. GitHub's check of the release's commit and its deployment are read after the tag is pushed, and what they show is told to the owner.

**The tag and the release.** `v0.3.0` on the commit "Release 0.3"; a GitHub release marked as a pre-release, as every release of the alpha has been, titled as the notes are and carrying them.

**The functions' catalogue** has no row of a Zemp release; its status column is the Zeff repository's.

**The registers.** They are the Zeff repository's, and `docs/spec/` here is a copy. The review is the entry of step 23, for the coordinating session, which holds what says "released" for this word: #209 built as option A but two rows; #228 built; #172's stage 1 built; #211's item 11 built; R4's and R13's figures.

**Reason.** The standing instructions' closing of a release.


## 28 November 2026: release 0.3.1 opened and planned

**The owner's words.** "Start release 0.3.1", and while the plan was being read, "continue to next step once a step is finished". His three answers to the plan were given the same day to the coordinating session ("Yes, all three") and are recorded in the Zeff register (#243, #245): Plots keeps every layout of today; the watermark stays, faint, behind the front page and the projects screen; a tablet held sideways is a small laptop (option A). The reading here raised no further question for him, so his second word is taken as the "go" the rule for starting a release waits for.

**The plan.** `docs/releases/0.3.1.md`, 15 steps: the draft of the coordinating session (`~/dev/handbook/zemp-lite-0.3.1-plan.md`, 14 steps), adopted after the reading the rule asks (the row of 0.3.1 in section 15 of the Zemp Specification; #33 as amended, #243, #244 and #245 in full; the risks R4, R10 and R13; the testing handbook; the mockup at 1,280 × 800 and at 1,024 × 768) and checked against the code as it stands.

**The specification.** `docs/spec/` is the copy at the Zeff repository's commit 3357e40, each file compared byte for byte with that commit (eight files changed since the copy at f0c83be). It was taken from the commit itself, not from that repository's working folder, where another session has changes not yet committed.

**What the reading corrected in the draft** (finding 10 of the plan). The tag is `v0.3.0`; there are 14 pages of **Using Zemp Lite** and 58 files of browser tests. And what the draft drew as new but the app has: the search of Help by an R or a Stata name, a function's card under the pointer (its usage), **Explain**, "On this page" and "See also".

**Engineering choices of the plan, each mine to take under #245 ("the order of building is engineering") and #243 ("the notice's wording, the width at which it appears, and the size of touch targets are engineering").**

1. **"Computers only" is built at step 3, before the frame and the places,** not after them. Reason: a screen redrawn while the tests of a phone's layout still stand would have to be made to pass them, and that work is thrown away two steps later.
2. **"Every screen is tested at 1,024 × 768" is a whole-screen suite,** in both themes and both engines: every place and every state of it, with nothing hidden, cut or overlapping and no sideways scroll. The 825 browser tests are not each run at two sizes. Reason: #243 asks it of every screen, not of every test; the routine here already takes a quarter of an hour in the browsers and GitHub's half an hour.
3. **Touch targets of 32 pixels where the pointer is a finger** (`pointer: coarse`, the browser's own word for it); with a mouse the sizes #245 draws hold (a line of 26 pixels, rows of 25). Reason: #243 says "touch gets targets of at least 32 pixels", and #245 draws controls smaller than that for a computer.
4. **The notice below 1,000 pixels has a way on, Go on anyway,** kept for the visit. Reason: #243, "may go on at their own risk; their projects and the engine work as on a computer". A popped-out plot's window is not the app and never shows the notice.
5. **⌘1 to ⌘5 are taken by the app while it has the keyboard.** They are also a browser's own keys for its tabs. Each place is reached as well by its icon and by ⌘K, so nothing depends on them; whether each browser gives them up is seen only in the browser itself, by hand, and is told to the owner if one does not.
6. **The frame is redrawn in two steps (4 and 5), and each place's own bar stays until that place's step.** Reason: a step small enough to finish green; what stands under the top bar today is the engine's line and each place's bar of pane links, and the second is the row #245 draws for each place.
7. **The view state goes to version 6** where a pane becomes a menu or a strip, and a file of an earlier version opens with nothing lost, as at every earlier change of it.
8. **Each step changes, in its own commit, the words of the pages of Using Zemp Lite it touches and the checks at the address,** since both are held to the screen by tests; step 14 is the pass over all 14 pages and the pictures.
9. **Each green push goes to the address,** as in every release: between step 2 and step 13 the address shows an app redrawn in part, marked `0.3.1-dev` and alpha. Reason: holding the deployments back would leave the checks at the address unrun for the whole release, which is where three faults of 0.3 were found.
10. **The release itself waits for the owner's word** ("Release 0.3.1"), as the standing instructions close a release; step 15 is the pre-release routine and the notes.

**For the coordinating session.** Section 5 of the Zemp Specification and the design guide are amended there; what was built is listed for it at steps 14 and 15. The editors' colour files (`editors/`, #244) are the Zeff repository's.

**Done, step 1.** Version `0.3.1-dev` in the seven places that carry it; nothing of the app changes.

## 28 November 2026: release 0.3.1, step 2: cobalt, and the code's colours

**Built (#244).** The accent is cobalt wherever the interface named the violet: `#2448a8` in light and `#9db2ff` in dark for the accent, the logo's strokes and the one filled button; `#e9eefb` and `#181e38` for the soft accent; `#142a66` and `#e3e9ff` for the logo's centre; white and `#0d1330` on a filled button. A function's name in code is teal (`#0f7b8a`, `#6fd3dc`) and an operator slate grey (`#5d6b82`, `#a3adbf`), in a script, a paper's source and every example. The figures, a script exported with its output and a paper are untouched: none of them draws from the interface's colours.

**Choices, mine to take.**

1. **A token for the accent under the pointer** (`accent-hover`, `#2f57c4` and `#bccaff`, the fourth of #244's five values), used by every filled button when it is pointed at. Until now a filled button did not change under the pointer.
2. **The colours #244 does not name move to the cobalt's family,** taken from the mockup's cobalt where it has one: the second colour of the mark's gradient and the watermark (`#7d95dc`, `#5068c6`); the deep band of the loading screen and its two inks (`#142a66` and `#131a38`; it goes with the front page at step 13); the tinted ground of a cell the search of the data found (`#f5f7fd`, `#111526`); the four shadows that were a violet at half strength. The two tokens named `violet-2` and `violet-3` are `mark-2` and `mark-3`.
3. **A keyword of code stays the purple it was** (`#7b4fd6`, `#c4a7ff`): #244 moves function names and operators and says nothing of keywords, and the mockup's cobalt keeps it.
4. **The greys of the interface are not changed at this step.** The mockup draws on a white page with cooler greys than today's; that is the frame's look and is taken with the frame (step 4), not with the accent.
5. **No favicon is added.** The draft of the plan named one; the app has none and no ruling asks for one. For the coordinating session, if one is wanted.
6. **`public/counted.html`,** the page "What is counted", writes the accent by hand, being a page of its own; it is changed with the tokens, and the test of the built files reads it too.

**Tests.** Unit: the accent's values are #244's and its two contrasts are the 8.2 and 9.4 to 1 it reckons; every text colour at 4.5 to 1 against its grounds in both themes, the new hover colour among them; none of the old values among the tokens. Browser, both engines (`cobalt.spec.ts`): no built file holds any of the 18 old values, as six digits or as three numbers; the badge, the mark, the filled button and its ink, the place shown, a selection and a link are cobalt in both themes; the filled button under the pointer. Three tests that named the old colours name the new (`editor.spec.ts`, `binary.spec.ts`, `workspace.spec.ts`).

## 28 November 2026: release 0.3.1, step 3: computers only

**Built (#243).** Below 1,000 pixels of width a page stands over the app and says that Zemp Lite is made for a computer: the window's width, that the screens are laid out for a window at least 1,000 pixels wide ("a laptop, a desktop, or a tablet held sideways"), and that the visitor may go on at their own risk, their projects and the engine working as on a computer. **Go on anyway**, or Escape, takes it away for the visit (the tab); a window made wide enough loses it with nothing pressed. From 1,000 pixels nothing is said, and the layout is the computer's. The line a window under 1,200 pixels was shown (#33) is gone, and so are the arrangements for a phone and a narrow window: of the front bar, the loading screen, the projects screen and the Paper place. Where the pointer is a finger, whatever is pressed is at least 32 pixels high and wide.

**Choices, mine to take (#243: "the notice's wording, the width at which it appears, and the size of touch targets are engineering").**

1. **The page stands over the app and does not take its place.** The app is started beneath it, so the engine is ready when the visitor goes on, and a window narrowed in the middle of work loses nothing: made wide again, the work is as it was. It is the browser's own modal window, so the keyboard and a screen reader cannot reach the app beneath.
2. **It is shown on every screen, not on the loading screen alone.** #243 says "on the loading screen" and #245 "below 1,000 a page says"; a returning visitor never sees the loading screen, and would be told nothing.
3. **Kept for the visit by the tab,** not for good: a phone that goes on today is told again tomorrow, which is one press.
4. **The wording,** for the owner to change: "Zemp Lite is made for a computer"; "This window is 375 pixels wide. Zemp Lite shows a script beside its results, its notes and its data, and its screens are laid out for a window at least 1,000 pixels wide: a laptop, a desktop, or a tablet held sideways."; "You may go on at your own risk. Your projects and the engine work as on a computer, but parts of the screens will not fit a window this narrow."; **Go on anyway**.
5. **The touch rule is one rule of the shared style sheet,** under the browser's own word for a finger (`pointer: coarse`): a least height and width of 32 pixels for buttons, switches, tabs, a menu's and a list's entries; a list to choose from is given its height outright, since WebKit gives it no least height. Links inside a sentence are left as the sentence sets them.
6. **The whole-screen suite** (`whole-1024.spec.ts`, with `notWhole` among the tests' shared helpers) holds each screen at 1,024 by 768 in both themes: the page no wider than the window; every control that is drawn inside the window and inside whatever holds it, unless what holds it scrolls; none lying under another, unless under a window, a menu or a list opened over the screen; nothing under 12.5 pixels; nothing fainter than 4.5 to 1 but a control that cannot be pressed. At this step it holds the screens as they stand: the front page, the projects screen in three states, Script in five, Data, Plots, Paper and Help as they open and with every pane open, and three pages of Help. Each later step adds the screen it draws.

**The tests of a phone's or a narrow window's layout, each replaced and none simply deleted** (the plan, finding 6; the ruling that allows each is #243):

| Test, until 0.3.1 | Now |
| --- | --- |
| `workspace.spec.ts`: a window narrower than 1,200 pixels says that no smaller layout exists | `computer.spec.ts`: nothing said from 1,000 pixels; the page below it, over the work, and gone when the window is wide again |
| `first.spec.ts`: the same line on the Start and welcome screens | `computer.spec.ts`: on a first visit the engine is started beneath the page, and Start is open once the visitor goes on |
| `paper.spec.ts`: at 390 pixels the page stands under the source | the same file: at 1,024 by 768 the page stands beside the source, the edge between them there, nothing past the window |
| `welcome.spec.ts`: the floor at 1,440, 1,000 and 375 pixels, one column on a phone with the list first | the floor at 1,440, 1,024 and 1,000; at the narrowest, the cards and the list side by side |
| `start.spec.ts`: the floor at 1,440, 1,000 and 375 | the floor at 1,440, 1,024 and 1,000 |
| `front-whole.spec.ts`: the page of what is counted, the loading screen and the projects screen's states at 375 | each at 1,024 |
| `whole-03.spec.ts`: every state of what 0.3 drew at 390 by 844, sizes and contrast alone | every state at 1,024 by 768, and nothing wider than the window there too |
| `name.spec.ts`: the name drawn in a project's narrow line | removed with the line; a project shows the mark alone, which the frame of step 4 keeps |
| `help-whole.spec.ts` and `help-trail.spec.ts`: the narrow line shown at 1,000 pixels | the line's expectations removed; the pages and the bar of Help are held at 1,200 and 1,000 as before |
| `margin.spec.ts` (three tests) and `help-run.spec.ts`: a window of 760 pixels, to make the place narrower than a print or a figure | the place made as narrow at 1,024 pixels by a pane: the Project pane opened beside the script (80 columns, the same as 760 gave), and Topics drawn wide by the keyboard |

**Found by the new suite, in the app as it stood.** In WebKit the list **Save as** of the Plots place was set at 11 pixels, the browser's own size for such a list, under the floor of 12.5: the shared style sheet gave buttons and fields the app's type and left lists to choose from out. They are given it too.

**Found by the new suite, and mine.** An edit of mine took 60 lines too many out of the Paper place's style sheet with its phone rule; the suite's first run showed **New paper…** drawn as the browser's own grey button in the dark theme, and the file was restored with only the rule removed. Nothing of it was committed.

**Tests.** Unit: the rule of the width (375, 768 and 999 told; 1,000 and 1,024 not) and of going on, kept or not. Browser, both engines: the page at 375 and at 768 pixels in both themes, its words, its floor, that it covers the window and that Tab never reaches the app beneath; **Go on anyway** and Escape, kept for the visit and not for another tab; nothing said at 1,024 and 1,000, the page at 999 over a run, and gone at 1,024 with the script and the run as they were; a first visit on a phone; no page in a plot's own window; under a finger, nothing pressed smaller than 32 by 32 on the projects screen and the five places, and none of them made to overlap by it; the whole-screen suite.

## 28 November 2026: release 0.3.1, step 4: the frame's one top bar and the side menu

**Built (#245; #33 as amended).** One top bar of 38 pixels: the mark, **Projects ▾**, the project and its file with whether it is saved, the field of ⌘K, the size of code text, Dark, **Check** and **Run**. The five places have left it for a side menu of 52 pixels at the left of every place: Script, Data, Plots, Paper, a rule, Help, and **All projects** at its foot. Its entries are icons, the mockup's own drawings; each says its name, what it holds now and its key when it is pointed at and when the keyboard is on it, and carries its name, with those words as its description, for a screen reader. The place shown is marked in the accent with a bar at the window's edge. ⌘1 to ⌘5 (Ctrl elsewhere) open the places from anywhere in a project, and each place's command in ⌘K names its key.

**Choices, mine to take ("the exact sizes and words of the bars … are engineering", #245).**

1. **Projects ▾ is a list of four,** as the ruling names them: **All projects**, **Export project…**, **Rename project…**, **Report a problem…**. It is the menu a row of the projects screen already has, with a word for its button: the arrows move through it and Escape closes it. In the Scratch project the list has no **Rename project…**: that project has no name of its own to change, as on the projects screen. Until this step the word went straight back to the projects; **All projects**, in the list and at the foot of the side menu, does that now.
2. **The mockup's key beside Export project… (⇧⌘E) is not built.** The ruling's table names ⌘1 to ⌘5 and no other new key; for the coordinating session, if it is wanted.
3. **What an entry says it holds** is the project's own state: the script shown by its file's name; "2 frames of the run" and "1 plot of the run" after a run, "the frames of a run" and "the plots of a run" before one; the paper open by its name, else how many papers the project has or "no paper yet"; for Help, "functions, messages, Zemp Lite", the name drawn as everywhere (#220, item 5).
4. **An entry just pressed with the pointer keeps its words to itself until the pointer leaves it.** They would otherwise stand over the top left of the place it has just opened. The keyboard's focus shows them always.
5. **⌘1 to ⌘5 are taken wherever the focus is,** in the script and in a field too, and close the list of commands if it is open. A figure with Shift or Alt held, and one past the fifth, are left alone. A browser has the same keys for its tabs and may keep them: that is seen only in the browser itself, by hand, and the page of Help on the keys says so.
6. **Dark stays a switch for a screen reader and is drawn as a word,** marked in the accent when it is on, as the mockup draws it; **Run** shows its key (⌘↵) inside the button and is still named Run.
7. **The greys of the interface are the mockup's cooler ones** (deferred to this step at step 2): the soft and softer grounds, the two hairlines and the three inks in both themes, and the dark window (`#0d0e12`). The warm outer ground of #146 is used by no screen. Every pair still reaches 4.5 to 1, by the unit test and by the screens' own.
8. **Under the top bar the engine's line and each place's own bar stay as they are,** until step 5 and the places' own steps. Where the pointer is a finger the top bar is 44 pixels, so that its controls can be 32.
9. **The words of Help changed in this commit,** since tests hold them to the screen: in **Getting started**, the section is "The places" and says the icons down the left, their words and their keys, with Paper among them and **All projects**; in **Projects, scripts and files**, how to go back to the list; in **Keyboard shortcuts**, ⌘1 to ⌘5. The pictures follow at step 14.

**Found by the new tests, in the app as it stood.** **Report a problem** closed while the engine was still building the report came back a moment later with the report (since 0.2). A window closed stays closed now.

**Tests.** Unit: the keys (⌘ or Ctrl with 1 to 5 and nothing else held; no other), as each computer writes them, and what each place says it holds, before and after a run, with and without a paper. Browser, both engines (`frame.spec.ts`): the bar's place and height and the menu's, under every place, with the one shown marked for the eye and for a screen reader; by the keyboard alone, Tab to each entry, its words beside it and one at a time, Enter opening its place; ⌘1 to ⌘5 from the script, from a field, from another place and over the list of commands, with nothing typed into the script; each place from ⌘K; every entry of **Projects ▾** doing its work, by the pointer and by the keyboard, and the Scratch project's shorter list; the words on hover and their quiet after a press. The whole-screen suite at 1,024 by 768 has the list of Projects open and an entry saying its words. Tests that pressed **Projects** to go back press **All projects** (15 files); those that read the places out of the top bar read them from the side menu; three that measured from the window's left edge allow for the menu's 52 pixels.

## 28 November 2026: release 0.3.1, step 5: the frame's one line below

**Built (#245).** The line at the foot of a project is 26 pixels high and holds, in the ruling's order: the console's input after its mark; the state of the page after its coloured dot; the run ("run 1 · 9 statements in 134 ms"); its warnings ("1 warning"); the note on where the work is kept, with **Export project…**; what was last done; and the engine ("Zeff 0.9.0 · in this browser"). The console still grows upward into its drawer.

**Corrected in the plan.** The plan said the engine's line under the top bar would go. That line is a notice for one case, a project that names another engine than the one carried, with the one press that moves it; #245 does not draw that case and takes nothing away, so the notice stays where it is. What #245 calls "today's second bar" is each place's own bar, which the places' steps redraw as their rows.

**Choices, mine to take.**

1. **The run and its warnings are two things to press,** each opening what the bar of the Script place opens for it: the run's facts, and what the run said. The warnings left the state's words, where they stood as "in sync · 1 warning": the state now says "in sync" and the warnings say "1 warning" after the run, as the ruling orders them.
2. **The run is written as the Script bar writes it, without the time of day,** which the bar has; before the first run the line says nothing of a run, the state beside it saying "not run yet". One function writes both (`src/margin/runline.ts`).
3. **What was last done stays in the line, before the engine** ("done", "saved as main.pdf", "fetching Typst: 40%", what went wrong). The ruling's list does not name it; it says things nothing else in the line says, so it is kept. A long sentence gives way with its whole in its title.
4. **The note on where the work is kept gives way from its first words,** and its last words never do: at a tablet's width, after a run, the line reads "the brow… · not exported yet", with the whole note in its title and on the projects screen. The specification asks the line to say that the browser may clear the project (section 3, #117), and the ruling's drawing has room for "not exported yet" alone; at 1,024 pixels both cannot stand whole beside the run, its warnings and the console. Wide enough, the note is whole. **For the owner to know, and for the coordinating session:** this is the one text of the frame that is shortened at a tablet's width.
5. **The keys the line named ("⌘↵ run · ⌘K") are gone from it:** the top bar names both since step 4.
6. **The console keeps at least 200 pixels** (240 until now, set at 0.2.2 for a window of 1,200), and its hint is "Type a statement · ⌃`", whole at that width, with the longer sentence as its title. It is set at 12.5 pixels whatever the size of code text, which a line of 26 pixels has no room for; its drawer follows the size of code text as before.
7. **Where the pointer is a finger the line is 38 pixels,** for controls of 32.

**Found by the tests of step 3, made honest at this step, in the app as it stood under a finger.** The test of what a finger can press measured the Data place before its table was drawn, and so found nothing; made to wait for the table, it found each column's name squeezed to a few pixels by the two buttons beside it, which the touch rule had made 32 pixels each. Under a finger a column is now wider by that much. And the test of a window narrowed over a run read the script from a window too short to draw the whole of it; it is given a tall one, as the tests of the margin editor are. That test failed GitHub's check of step 4 in WebKit, once, and nothing else did: step 4 was therefore not deployed by itself, and is deployed with this step.

**Tests.** Unit: the run's one line, with and without the time of day, for a run going, done, failed, cancelled and stopped, a check, and no run. Browser, both engines: the line's parts in the ruling's order on one row at 1,600, 1,280 and 1,024 pixels, its height of 26 and its place at the window's foot, the console's room, the run's words and that pressing it opens the run's facts and pressing the warnings what the run said (`margin.spec.ts`); the note's two halves at 1,200 and 1,024 pixels before and after a run, its last words never cut and the engine ending the line (`keeping.spec.ts`); the whole-screen suite at 1,024 by 768 with the line's height and the console's drawer open. Eleven expectations that read "in sync · 1 warning" from the state read the state and the warnings.

## 28 November 2026: release 0.3.1, step 6a: Script's row

**Step 6 is split in three at the step** (the row; the results, with **Explain**; the notes), as the checklist now has it: each part is a change of its own with tests of its own, and the three together were more than one green commit.

**Built (#245).** The row of the Script place is 36 pixels high: **Project**, **Outline** and **Notes** together at its left, each a word, in the accent where its panel or column is shown; a rule; the run ("run 1 · 15:14 · 9 statements in 134 ms") with its warnings beside it in their colour ("· 1 warning"); and at the right end **Export script with output…**, a rule, **Fold all** and **Unfold all**. A line of the script is set at 1.6 times the size of code text (1.75 until now).

**Choices, mine to take.**

1. **The panes' words of every place take the same look at this step,** since they are drawn by the one frame all places stand on: a word, with no picture of its side beside it, in the accent where its pane is open. Each place's own row is still redrawn at its own step.
2. **Notes stands with Project and Outline,** not at the row's right end over its column as #203 had it: the ruling puts the three together and gives the right end to the export and the two folds.
3. **The warnings beside the run are a thing to press,** which opens what the run said, as the count at the foot does; they are a part of their own beside the run's facts, so that the facts read as they did.
4. **Export script with output… takes its three dots,** as the ruling writes it and as every command that asks before it acts has them. The command of that name in ⌘K is unchanged.
5. **Fold all and Unfold all are words as the others are;** the dashed line under them, which marked the controls that change only the view (#174), is gone with the mockup's drawing.

**Tests.** Browser, both engines: the row's parts in their order, its height, its right end, no picture in the panes' words, the warnings beside the run opening what the run said (`panes.spec.ts`, in place of the test that held Notes over its side); a line set at 1.6 times the code size at each size from 12 to 22 (`workspace.spec.ts`); the row's words 32 pixels high under a finger and the row whole at 1,024 by 768, by the suites of step 3. Help's page **Papers and PDFs** names the button with its dots.

## 28 November 2026: release 0.3.1, step 6b: Script's results

**Built (#245).** The header of a result is one line: what the statement made, by the name its note gives it (the name a `let` binds, or the statement's verb), its line and its time ("summary  line 10 · 9 ms"), and at the line's end **Copy as text**, **Open in Plots** where it is a plot, and **Fold**. What the engine said of a statement is one line each: what it is (warning, note, error), its code, the engine's sentence, and **Explain** at the line's end. **Explain** opens the code's page in the Help place, and that page begins with the way back: "Back to line 10 of main.zeff, where the run said W0201."

**Choices, mine to take.**

1. **The engine's print is shown whole under the header, its own first line with it** ("summary · by female"). The mockup puts that line in the header and leaves it out of the print; here the header takes the note's name and the print is not touched, since every print on the page is the engine's own, to the character, and tests hold it so.
2. **Explain no longer opens the page in place, under the warning.** The ruling sends it to Help, where the page is set in type with its sections, its example and what stands beside it. The words "warning", "note" and "error" stay before the code: what a thing is, is never said by its colour alone.
3. **A sentence longer than its line runs on under itself;** it is never cut, as the mockup's drawing would cut it.
4. **The way back is kept while the run that raised the code is the last run,** however the page is reached again, and is gone at the next run, when that line may raise nothing. From **What the run said**, a message that names no line leads back to the statement it was said under.
5. **A result keeps its rounded box for what the engine said,** inside the block; the mockup's band across the block's width is its drawing of one warning, and a statement may be told several things.

**Tests.** Browser, both engines (`margin.spec.ts`, in place of the test of Explain in place): the header's words and that they stand on one line no taller than 28 pixels; the warning's words on one line with Explain at its end and nothing under it; Explain to the page of W0201 in Help; the way back, its words, and that it puts the cursor on the line in the Script place; that it is still there when the page is reached by ⌘5 and gone after another run. The failed fit of the binary sample and the list of what the run said lead to Help and back the same way (`binary.spec.ts`, `help.spec.ts`).

## 28 November 2026: release 0.3.1, step 6c: Script's notes

**Built (#245).** A note in the margin leads to the place that shows what its statement made at length. The note of a frame a `let` binds is a button, with an arrow at its end: pressed, Data opens on that frame. The note of a plot folds and unfolds its figure as before, and a small arrow beside it, at the end of the notes' column, opens Plots on that plot. The note of a table, a fit or a test folds and unfolds its result as before. **Open in Plots**, in a figure's header, opens Plots on that figure's plot; until now it opened Plots on whichever plot was last shown.

**Choices, mine to take.**

1. **A plot's note keeps folding its figure, and the way to Plots is the arrow beside it.** The mockup, which draws no figure under a statement, sends a plot's note straight to Plots. The app draws the figure under its statement (since 0.3), and nothing it can do is taken away: so the note does what it did, and the arrow is the new way. The same holds for a frame whose statement also said something: its note unfolds what was said, and the arrow opens Data.
2. **A frame's note with nothing to unfold is itself the way to Data,** since a press on it did nothing until now.
3. **The note says what it does** to a screen reader and on resting over it: "wages, Frame · 18,412 × 11; open in Data"; the arrow, "schooling: open in Plots".
4. **A note of anything else with nothing to unfold stays words alone:** a number or a text a `let` binds has no place of its own.
5. **The coloured dot the mockup draws before a note, by kind (frame, table, fit, plot), is not built.** It would say by colour alone what the note already says in a word ("Frame", "Table", "RegFit", "Plot"), and the ruling's table does not name it. For the coordinating session, if it is wanted.
6. **The Project panel's list of past runs, which the mockup draws, is not built:** the app keeps no record of runs before the last, and the ruling's table does not name it. For the coordinating session.

**Tests.** Unit: each note's place for the example (Data for the two frames, Plots for the two statements that draw, none for the table and the fit). Browser, both engines (`notes-place.spec.ts`): a frame's note by a press and by the keyboard, Data opening on the frame of the note pressed and not on the first of the run; a plot's note folding and unfolding its figure, its arrow's place in the notes' column, the arrow by a press and by the keyboard opening Plots on that plot, and **Open in Plots** doing the same; a table's and a fit's note with no arrow; a number's note as words alone. The tests' reading of the script's text leaves the arrow out with the note. Help's page **The notes** says the row as it now stands and has a section on going from a note to Data and to Plots.

## 28 November 2026: release 0.3.1, step 7: the card of a function under the pointer

**Built (#245, which revises #220, item 6, where the card was the usage alone).** Resting the pointer on a function's name in a script shows a card: the function's name and what it does, as the first line of its page says; its usage, on a soft ground; what it matches in R and Stata ("Equivalents: R data(); Stata sysuse, webuse."); and **Open its page →**, which opens its page in Help. Where a name has two functions the card is of the one the call would run, as before. A word that is no function shows what the language server says of it, as it says it.

**Found at the step, and the choice it asked.** The plan took the equivalents "from the page's own Coming from R or Stata". In Zeff 0.9.0, 202 of the 266 pages have that section, and the page of `reg`, which the mockup draws, has none. The engine's index of the help does name what each function matches, with where each name comes from: the catalogue, or a page's examples. So the card shows **the page's own sentence where the page has one, and otherwise writes the same sentence from the names the catalogue gives** ("Equivalents: R lm(), fixest::feols(); Stata regress, reghdfe."). The names a page only mentions in its examples (`tapply()`, `by()`) are left out: they are not what the function matches. Ten functions have neither, and their card says nothing of R or Stata. Every name shown is the engine's.

**Choices, mine to take.**

1. **The card is shown for the keyboard too, by ⇧F1 with the cursor on the word,** and goes at Escape, at a move of the cursor, or when the script changes. Reason: a card with a thing to press in it must not be the pointer's alone; F1 still opens the whole page. The key is on Help's page of shortcuts, and a test holds it there.
2. **The card is at most 440 pixels wide,** its words at 13 pixels and its code at 12.5, the mockup's sizes.
3. **The sentence keeps the page's word "Equivalents:",** so that the card and the page read the same.

**Tests.** Unit, on the engine the app carries: for every function of one name, the card's name, what it does (the index's own one line) and its usage; the page's sentence for `dataset` and `mean`; for `reg`, no sentence on its page and the sentence written from the catalogue's names; that what a page only mentions is left out; and for every function, that the sentence shown is the one its page's section begins with, or that the page has none. Browser, both engines (`hover.spec.ts`): the card under the pointer on `reg`, each of its parts, that it holds nothing more of the page, its width and its smallest text, **Open its page →** to the page whose first line and usage are the card's; a name with two functions; and by the keyboard alone, the card on `dataset`, on `summary` and on `reg`, taken away by Escape and by a move of the cursor, a word that is no function, and F1 to the page. Help's pages **Finding help** and **Keyboard shortcuts** say the card and its key, and the tests that hold those pages to the screen show the card.

## 28 November 2026: release 0.3.1, step 8a: Data's row

**Step 8 is split in two at the step** (the row; the grid with a selected column's summary), as the checklist now has it.

**Built (#245; #203 revised).** The Data place has one row of 36 pixels over the table: the frame shown, as a menu of the frames of the run (each "wages · 18,412 × 11 · line 4"), with the frame's size, what it is a panel of, and the line of the statement that made it; **Data | Variables**, two words in one box; **Keep rows where** with **Keep**; **Search the cells**; and **Copy as Zeff**. The Frames pane at the left is gone, and the table takes the place's whole width. **Variables** shows the variables of the frame in the table's place, the list or one variable with its properties (#209) as before; **Data** shows the table again.

**Choices, mine to take.**

1. **The frames' menu is the menu the rows of the projects screen and Projects ▾ have,** so the arrows, Enter and Escape work in it as in them.
2. **The engine's header of a frame stays the heading of the row, whole, for a screen reader** ("wages · 18,412 rows × 11 variables · panel worker × year"); the name is not drawn a second time beside the menu's button, which says it.
3. **Variables is the same thing it was, shown in the table's place:** the list with each variable's box, Find, Hide all and Show all, and one variable in the list's place with the way back. Its own × is gone; **Data**, or **Variables** pressed again, shows the table. Whether Variables is shown is kept with the project under the word it had as a pane, so a project left with the pane open opens on Variables.
4. **The view file is version 6.** It no longer says whether the Frames pane is open; a file of version 5, or of 2, is read with that word passed over and everything else kept.
5. **At a tablet's width the frame's facts give way first** (the size and the panel, cut with their whole in the title and in the menu), then the two fields share what is left, neither under 120 pixels nor, for the condition, under 200 with its label. At 1,024 pixels a panel's facts do not fit whole beside the rest of the row. **For the owner to know:** this is the second text shortened at a tablet's width, after the note at the foot.
6. **A column's name in the table's head still opens Variables at that variable** at this step; step 8b makes a press on a head select the column and say its summary under the table.
7. **The command "Data: show Frames of the run" is gone from ⌘K** with the pane; "Data: show Variables" stays.

**Tests.** Unit: a view file of version 5 read with nothing lost and written as version 6; the panes of a first opening. Browser, both engines: the row's parts in the ruling's order on one line of 36 pixels, the menu's entries, a frame chosen by the keyboard and by a press, the heading whole, the table from the side menu to the window's edge (`data.spec.ts`, in place of the test of the Frames pane); Variables in the table's place, a variable hidden there leaving the table, by the box, by the keyboard and from the table's head; the list or one variable; Data and Variables each going back (three tests rewritten to step between the two, which stood side by side until now). The tests of a variable's properties choose it as a reader now does, by a helper of the tests' own: Variables, then its name in the list. The whole-screen suite at 1,024 by 768 has the menu open and Variables as the list and as one variable. Help's page **The Data place** says the row.

## 28 November 2026: release 0.3.1, step 8b: Data's grid

**Built (#245).** The rows of the table are 25 pixels high (26 until now). A press on a column's head selects the column: its cells are tinted down the table, its head is marked as before, and a line of 26 pixels under the table says "Selected wage", its type, the engine's figures of it and its count of missing values, with **All its properties** at the line's end, which opens the variable in Variables. The head pressed again lets the column go. A column's head holds its name, its type, its count of missing values and its histogram, as it did.

**Choices, mine to take.**

1. **The figures of the line are those the Variables view has, asked of the engine once for both:** for a number its mean, sd, min, median and max, in the mockup's order; for any other kind what the engine counts of it (its distinct values, a date's least and greatest), without the count of rows, which the row over the table says. While the engine is asked the line says so.
2. **A column's name in its head no longer opens Variables** (as it had since #203): it selects the column, and **All its properties** is the way on. The column selected is the variable Variables shows, and is kept with the project as it was.
3. **A column with no missing value says "no NA"** in the line; the mockup's word in the head, "complete", is not added there, where the count is shown only when there is one, as before.
4. **The tint of a selected column is 7 per cent of the accent,** under the stronger tint of the cells chosen to copy, so the two are told apart.
5. **The mockup's "in sync" at the end of the line is not repeated there:** the line at the foot of the window says it.

**Tests.** Browser, both engines (`data.spec.ts`): the line's place, width and height; a column selected by a press and by Enter on its head, marked for a screen reader; every row of the column tinted and no other; the five figures in their order, and cell for cell the statistics of the Variables view that **All its properties** opens; the column still selected back in Data, and let go at a second press; a column with no missing value; a category; sorting from a head with the column selected; and the rows' height of 25 pixels with the head's four parts. The whole-screen suite at 1,024 by 768 has a column selected. Help's page **The Data place** says the selecting and the line, and its test shows both.

**One failure in the routine of this step, not of this step.** In the whole routine one browser test failed in Chromium: the loading screen's test of a first visit, where **Start** was not open 30 seconds after the engine's file was let through (`front-whole.spec.ts`). It touches nothing this step changed. Run alone three times it passed each time, and the whole of the browser tests run again in Chromium passed (449). The Mac was busy when it failed: a run of the routine begun too soon had just been stopped. It is set down here in case it is seen again.

## 28 November 2026: release 0.3.1, step 9: Plots

**Built (#245, as completed on 28 November: every layout kept).** The plots of the run are a strip in the row of the Plots place: each a small picture with its name, its line and its kind, and its **Compare**. After the strip stand the sizes a plot is drawn at (**Fit**, **One column**, **Two columns**, **Slide**), what is being compared with **Unpin all**, and **Pop out**. The plot is drawn in the middle, under the row. At its right is its panel, 300 pixels wide: the statement that drew it, its line, its kind and the size it is saved at; then **Save it**, with the format and **Save…**; then the statement that saves the figure, with **Copy as Zeff**, and how long the engine took to lay it out.

**Choices, mine to take.**

1. **The panel can be hidden and shown, by the word The plot at the end of the row** (and from ⌘K), as the pane it was could be. Reason: with it hidden the plot has the place's whole width, which a slide at its true size needs on a laptop; the app could do that, and nothing it can do is taken away. The strip is always there: it is one row high.
2. **The strip gives way to the words after it and scrolls sideways** where a run drew more plots than the row holds; the sizes and Pop out are never squeezed. (The whole-screen suite found the sizes squeezed, "Slide" cut by 16 pixels with two plots compared at 1,024 pixels, in the first drawing of the row; mended before anything was committed.)
3. **The format, Save… and the statement that saves the figure moved from the bar and from under the plot into the panel,** as the ruling draws them. They are reached with the panel shown, which is how the place opens.
4. **The statement that saves the figure is shown whole,** on as many lines as it needs; under the plot it was cut to one line.
5. **A thumbnail is the engine's figure drawn small,** as before, 72 pixels wide in the strip (160 in the pane).
6. **The view file, version 6 as at step 8a, no longer says whether the pane of the plots is open;** it still says whether the plot's panel is, under the word it had.

**Tests.** Unit: the view file's panes of Plots, read from versions 2, 3 and 5. Browser, both engines (`viewer.spec.ts`, in place of the test of the two panes): the strip in the row with its plots side by side, the sizes and Pop out after it, the plot under the row and its panel at its right, 300 pixels wide to the window's edge; the panel's two headings, the format, Save…, the statement that saves and Copy as Zeff; the panel hidden and shown by its word, the plot taking the whole width while it is hidden. The tests of sizes, of comparing, of reordering by the keyboard and by dragging, of saving in each format and of the popped-out window stand as they were, reading the list of plots from the strip. The whole-screen suite at 1,024 by 768 has two plots compared, a slide's size and the panel hidden. Help's page **The Plots place** says the strip across the top and the panel.

**GitHub's check of step 8b failed at one test, in WebKit, and it was the test's fault.** The test of an example's figure laid out again when Help's page is made narrower (`help-run.spec.ts`), which step 3 had moved from a window of 760 pixels to a tablet's width with Topics drawn wide, narrowed the page in two moves and expected the examples to be run again once; GitHub's slower machine answered each move, and ran them twice. The app is right to. The test now draws Topics wide first, lets the page settle, and counts the one move after it. Step 8b was therefore not deployed by itself, and goes out with this step. It is the second test of step 3 to fail on GitHub for its own timing (the first at step 4), each mended in the step after; neither failed in what the app does.

## 28 November 2026: release 0.3.1, step 10: Paper

**Built (#245).** The row of the Paper place has **Project** and **Outline** at its left, as words; the paper, and where its tables and figures come from ("paper/paper.typ · its table and figure from scripts/paper.zeff"); **Close**; and at its right end **New paper…**, **Export PDF…** and **Page**. The Outline lists the paper's headings with its tables and figures among them, where they stand on the pages: each by the name the page gives it ("Table 1", "Figure 1"), one level under the heading it follows, with its line, going to its place in the source and on the page as a heading does; its caption is said on resting over it. The Project panel stands beside the source, and the page and its zoom are as at 0.3.

**Choices, mine to take.**

1. **The tables and figures are Typst's own account of the paper, not a reading of its source.** The Paper module's answer for the Outline now holds them with the headings: each figure's kind, the word Typst sets before its number, its number among those of its kind (none where the paper numbers none), its caption, the line it is written at and its place on the pages. The module is ours (`paper/`), so this is a change of our own crate; Typst and its pinned parts are untouched, and the module travels as 7.5 MB of 8.5 as before. A reading of the source would have missed a table an included file sets and could not have said where on the pages a figure stands.
2. **A figure's number is counted here, in the order of the paper, among the figures of its kind that the paper numbers,** which is how Typst counts them where a paper leaves its counters alone. A paper that sets a figure's counter by hand would be numbered otherwise on its page; none of the app's own papers does. For the coordinating session, with Paper's second stage.
3. **Where its tables and figures come from is read from what the place already knows:** the scripts that write files the paper uses (step 15a of 0.3). A file written for Typst to include is called a table, any other a figure.
4. **Page stays in the row,** after Export PDF…: it shows and hides the page, which the mockup's row does not draw and the app can do.
5. **A caption is not drawn in the Outline's row,** where a long one would run to three lines of the pane; the mockup draws the name alone.

**Tests.** Native, of the Paper module (`paper/tests/places.rs`): four figures of a paper, a table and a drawing with captions, a second table with none, and one on a second page that the paper does not number, each with its kind, word, number, caption, line and page, in the paper's order down the page; the headings beside them as before; a paper with neither. Unit: the Outline's rows with tables and figures placed among the headings by where they stand, their levels, their names in Typst's own word or ours, one of an included file, and the rows of a paper with none unchanged; the words on where they come from, for one script and several, tables and figures, a file two scripts write, and none; the live paper's figures asked for with its headings in the one asking. Browser, both engines (`paper-sample.spec.ts`): the row's words for the sample paper and the order of its right end; the Outline's three rows with their lines; the table's caption on its row, Enter on it going to its line and marking it, and its level under its heading. Help's page **Papers and PDFs** says the Outline and the row.

## 28 November 2026: release 0.3.1, step 11a: Help's index

**Split.** Step 11 is split in two at the step, as the checklist allows: the index at the left (11a), and the page with what stands beside it and under its examples (11b).

**Built (#245).** The search field stands at the top of the pane at the left of Help, and no longer at the right end of the place's bar. It stays at the top while the index moves under it. From the second letter what it finds stands under it, in the index's place, each match on a few short lines: what it is, its name and its package, its one line, and why it matched; the index is back once the field is left. `/`, and **Help: search** in ⌘K, open the pane where it is closed and put the cursor in the field. The index under the field is **Start here**, **Packages**, **Functions**, **Errors and warnings** and **Using Zemp Lite**. The bar keeps **Topics**, **Back**, **Forward**, **Home** and the trail.

**Choices, mine to take.**

1. **What is found is drawn in the pane, under the field, and not as a list floating over the page.** The ruling draws the search "over the index"; and a list floating out of a pane 268 pixels wide would lie over the page being read. Everything the search did at 0.2.3 is kept: the same matches in the same order, the arrows, Return, Escape, the sentence where nothing is found, and what a screen reader is told.
2. **Start here holds Help home, Getting started and Finding help.** The mockup's third entry is "Coming from R or Stata", a page that does not exist; none is written here, since the pages of Using Zemp Lite are fourteen and a new one is a question of words for the owner. **Finding help**, which says how to search by an R or a Stata name, stands there. For the coordinating session: whether a page of that name is wanted.
3. **Functions is every function the engine has, by its name, each with its package at the right,** 266 at Zeff 0.9.0; a name that is two functions is listed twice, each saying which it is (#215). The order is that of the names as they are written, capitals first (`E`, `PI`), which is the same on every computer.
4. **Functions is folded when Help is first opened,** unlike the other sections: unfolded, its 266 rows would put the errors and the app's own pages eight thousand pixels down the pane. Whether it is folded is kept with the project as the other sections are; the view file needs no new version, since a section it does not name is as it first stands.
5. **Start here does not fold:** it is three rows.
6. **The pane keeps its name, Topics,** in its link, its heading and ⌘K; the ruling calls what it holds the index, and the pages of Help now say both.
7. **The field's own words are "Search: a name, a word, R or Stata",** which fit the pane at its usual width; the words of 0.2.3 ("Search functions, codes, R and Stata names") were cut there. Its name for a screen reader is unchanged, and resting on it says the whole: a function's name, a word of what it does, an R or a Stata name, or a code.

**Tests.** Unit: the list of every function (its order, its packages, a name of two functions, the one open marked); Functions folded as it first stands, and kept unfolded. Browser, both engines: `help-search.spec.ts` as before but in the pane, with the list measured inside the pane, under the field, none of the index drawn beside it and nothing pushed sideways, in both themes and at 1,000 pixels; the field at the top of the index and not in the bar, still there with the pane moved to the end of the long list, and answering there; `/` and **Help: search** with the pane closed. `help-topics.spec.ts`: the five headings with their counts; Start here's three pages, the one open marked, by the mouse and the keyboard; Functions, 266 rows in the order of their names, `reg` with its package and its one line, `summary` twice, a row opening its page and marked on return, in both themes. `help-trail.spec.ts`: the bar's order with no field in it and nothing cut, and the field under the bar inside the pane. The whole-screen suite at 1,024 × 768: the list of eight, the sentence of nothing found, and the index with Functions unfolded. Help's own pages **Finding help** and **Keyboard shortcuts** say where the field is.

## 28 November 2026: release 0.3.1, step 11b: Help's page

**Built (#245, as completed on 28 November: Try in the console joins Run and Copy to script).** Beside a page, under the list of its sections, **See also** has the names the page gives under that heading, each a small link that opens its page. Under an example, after **Run**, **Reset** and **Copy to script**, stands **Try in the console**: the example's last statement, as it stands in the page, goes to the console's field at the foot of the window with the cursor at its end, for the reader to change and to run with Return in their own project, after their script. Help stays shown, and nothing is added to the script. A code's page links back to the line that raised it since step 6b.

**Choices, mine to take.**

1. **What the statement needs is run in the console before it.** On the engine's pages an example uses what those above it bound (`let wages = dataset(wages)` in the first, `wages.mean(wage, by: female)` in the second); the statement alone would answer that it knows no such name. So the `let` statements of the examples above it on the page, and whatever stands before it in its own example, are run in the console first, as one entry, which shows them. A statement above that binds nothing (one that only prints) is not run: its print is not asked for.
2. **A binding the console has kept already is not run again,** so trying a second example of a page runs nothing new; but one that a later statement has bound to something else is run again, so that the name is what the example made it.
3. **What is brought along is not what ↑ recalls:** the reader did not type it. The statement tried is recalled once it has been run, as any other.
4. **The last statement goes on one line,** the console's field being one line: a statement written on several lines in the page is joined with spaces. A line set in from the margin, or begun with a dot or a closing bracket, is read as going on with the statement before it.
5. **The example says where its statement went** ("in the console below: press Return there to run it"), beside its buttons, where it says how a run went; and that there is no statement to try where the reader has emptied it.
6. **See also stands beside the page only where the list of sections does,** at the right of the text. Where the place is too narrow and the list stands under the title, the page's own See also, near its end, is the only one: a second so near the title would be the same links twice on one screen. The page's own section is kept in both cases.
7. **Home, a code's page and the app's own pages have no See also:** they give none. A page that is a list (a package's, the codes by family) has no sections, so neither the list nor See also, and is drawn in two columns, the index and the page; that was so before, and is now held by a test.

**Tests.** Unit: the statements some lines hold, the name a statement binds, and what Try in the console takes of an example (the page of `reg` as the specification prints it; a statement on several lines; comments and empty lines; an example with none); which of them the console has still to run; a page's examples tried (the first, a later one as the reader changed both, one that stands apart, one emptied); the names under See also on the kept pages of `add` and `summary`. Browser, both engines (`help-try.spec.ts`): the four buttons in their order; the statement in the field with the cursor at its end and the field focused; the binding run first, as one entry; Help still shown; Return running it to what the page prints; a second example bringing nothing new, changed in the page and again in the console, seeing the script's own binding; ↑; the script unchanged; by the keyboard alone; the wrong call of A common mistake, which fails in the console with its code; an emptied example; sizes and contrast in both themes. `help-onpage.spec.ts`: See also under the list, in its column, in view as the page is read, its names those of the page in the page's order, one opened by the keyboard and Back, a name of two functions opening its chooser, both themes; none on a code's page, a page of the app's own, Home, a list, or where the list stands under the title; a list's page in two columns to the window's edge. The whole-screen suite at 1,024 × 768: an example tried in the console, and the index closed with the list and See also beside the page. Help's own page **Finding help** says both.

## 28 November 2026: release 0.3.1, step 12a: what the projects screen knows of each project

**Split.** Step 12 is split in two at the step: what the table needs to know (12a), and the screen (12b). The screen as it is today is described by about a hundred lines of tests in twenty-one files, which 12b rewrites; 12a changes nothing a reader sees.

**Built (#245, as completed).** The list of projects can be read with each project's scripts (by their paths) and the bytes it holds. As each run of a whole script ends, the browser remembers for the project how it went: its errors and its warnings, and when. And the words a row will say are written and tested: how the last run went, a size, the scripts in one line, which rows a filter keeps, and the space the browser says the site uses.

**Choices, mine to take.**

1. **How a run went is kept by the browser beside when the project was opened and exported** (its own storage for small things, under `zemp-ran`), not in the project's folder. Reason: it is this browser's memory of the project, as those two times are; a project's zip should not say how a run went on someone else's computer.
2. **A run is remembered when it is of a whole script and has ended by itself:** gone through, stopped by an error, or refused by the engine's check before anything ran. A run the reader stopped, a part of a script run, a statement of the console, a Check and an example of Help note nothing, and the record stays as it was. Reason: the row says how the project's script goes.
3. **Errors are said before warnings** ("1 error", then "3 warnings", then "clean"); a run that failed and named no error counts one. A project this browser has not run says "not run", also where it was run elsewhere and opened from a zip.
4. **A project's size is the bytes of all its folder holds in this browser,** the interface's own folder and the engine's with it: it is the room the project takes, which is what the column and the note on the storage are about. Its scripts are the files ending in `.zeff` outside those two folders.
5. **A size under a megabyte is said in whole kilobytes** ("412 kB"), and from a megabyte to one decimal as the other screens say sizes ("1.9 MB"): a new project is a few hundred bytes, and "0.0 MB" would say nothing.
6. **The filter looks in a project's name and in its scripts' names,** whatever the capitals.
7. **A project deleted is forgotten whole,** its record of a run with its times; a project renamed keeps it (it keeps its folder), and a copy starts with none.

**Tests.** Unit: the rows with their scripts and their bytes, in the list's order; the record of a run kept, replaced by the next, noted by an open project, forgotten with the project, passed over where what is kept is not a record, and nothing failing where the browser keeps nothing; a run's errors and warnings counted (clean, warnings, the error that stopped it, two the check found, a failure that names none, nothing for a run stopped, cancelled or still going); the words of the last run; sizes at the edges of each unit; the scripts' line; the filter; the space used, with and without a limit, and left out where the browser gives no number. Browser, both engines (`ran.spec.ts`): a clean run, a run with the warnings the foot counts, the console and a Check noting nothing, a run an error stops, a script the check refuses; each project its own record, and a deleted project's gone.

## 28 November 2026: release 0.3.1, step 12b: the projects screen

**Built (#245, as completed).** The projects screen is two columns. At the left, under the word Start: **Scratch project**, filled; **New project…**, which asks the name in its own place; **Open project…**; and **Open folder…**, greyed and marked "desktop app". At the foot of that column the note on where the work is kept, with the space the browser says the site uses and a thin bar of its share, and **Export all projects…**. At the right, under "Your projects": a field, **Find a project**, and the projects as a table, the last opened first: the name over its scripts, the count of scripts, how the last run went (clean, 1 warning, 1 error, not run), the size, when it was opened, when it was exported (or "never"), and **Open**, **Export…** and ⋯ at the row's end. A press anywhere on a row opens it. What ⋯ asks (a new name, a copy's name, whether to delete or reset) is asked in a row of its own under the project's. Under the table three cards: **Your first analysis**, **Coming from R or Stata** and **reg, the workhorse**. The watermark stands behind at half its strength.

**Choices, mine to take.**

1. **A first visit's table has one row: the Scratch project, not yet made** ("not run", "not opened yet", "never", and **Open** alone). The mockup says a first visit shows Scratch alone; the card "No project yet" of 0.2.4 is gone. The row and its words are shown only once the list has been read, so a visitor with projects never sees them (the test of 0.2.4 is kept, on the new row).
2. **The count is said under the heading** ("3 projects, the last opened first. Press a row to open it."), where the mockup's line stands.
3. **The note keeps what 0.2.2 made it say of the browser:** whether it has agreed not to clear the storage or may clear it when the computer runs short of room, and, in a private window, that nothing is kept. Its lead is the mockup's, "Kept in this browser." (it was "Kept on this computer."). The second half of the old note, how to take a project out, is replaced by "export the ones you keep", **Export…** on each row and **Export all projects…**.
4. **Export all projects… saves a zip for each project,** one after another, as the mockup says, whatever the field over the table keeps; and says what it saved ("2 projects exported: Survey.zip, Wages.zip"). A browser may ask once whether the site may save several files. For the owner to know.
5. **A row's ⋯ keeps Export project…** with Rename…, Duplicate… and Delete…, beside the row's own **Export…**: nothing a reader knew is taken away, and Help's pages stay true until step 14 rewrites them.
6. **The second card's words are not the mockup's.** It said "Every function's page says what it matches in R and in Stata"; 64 of the engine's 266 pages have no such section (step 7 found `reg`'s among them), so the card says "Search Help by the name you know: lm finds reg, and most pages say what they match in R and in Stata", and opens Help's page **Finding help**. The third card says "Least squares with fixed effects and clustered errors." and leaves out "checked against R", which the app cannot hold to the engine. **For the owner to read:** these two sentences are mine.
7. **The cards that lead into Help open it in the Scratch project,** Help being a place inside a project, as an address of Help has done since 0.2.4.
8. **Below 1,180 pixels the count of scripts gives way,** the scripts being named under each project; the left column is 236 pixels there, 260 above.
9. **The chips' grounds are lighter than the mockup's,** so that "clean", "1 warning" and "1 error" keep 4.5 to 1 on them in both themes (the first drawing of "clean" measured 4.48).
10. **Sizes are what the browser holds:** a new project is a few hundred bytes and the Scratch project about 11 kB, since the datasets that come with Zeff are the engine's and not the project's. The mockup's megabytes were for show.

**The deployment of step 10 stopped, and why.** After step 10's check was green, its deployment published to the trial address and then failed one of the checks made against that address: it expected the Paper place's row to read the paper's path alone, and step 10 had made the row say also where the table and figure come from. The public address was therefore not updated, which is what that check is for. The checks of the address are not part of the routine here, and I had not run them; the test is corrected in a commit of its own, and from this step **the nine checks of the address are run here against the built app before a step is committed**, in Chromium (`ZEMP_ADDRESS` set to a local preview).

**Tests.** Browser, both engines: `welcome.spec.ts`, rewritten (eleven tests): the column's four entries, the filled one in the button's colour, the table's headings, the note and the faint watermark; a first visit's row and the Scratch project made from it; no first-visit row for a visitor with projects; three projects with a clean run, an error and no run, their order, Export… on a row, the menu and its question under the row, a project opened by its name, by Open and by a press on the row; the field by a name, by a script's name, with nothing found, emptied; Export all projects… with the field keeping one row, and for one project; the space used said with its bar, and left out; the three cards and where each leads; the Tab key's order; 12.5 pixels and 4.5 to 1 at 1,440, 1,024 and 1,000 pixels in both themes, with every state of a last run, a long name, nothing wider than its room, and a row rested on. The tests of where the work is kept, of a zip refused, of the first screen and of the whole (`keeping`, `kept`, `open-zip`, `page`, `front-whole`) say the new words; a shared helper finds a project's row. The whole-screen suite at 1,024 × 768 has a question under a row and the field with nothing found.

## 28 November 2026: release 0.3.1, step 13: the front page

**Built (#245, as completed).** The front page has, at the left, the headline "Reproducible empirical research, _in your browser._" (Newsreader, the last words in italic and in the accent), the line the owner chose with it ("Regressions, tests, tables and figures from a short script, run on this computer with nothing installed. The same script gives the same numbers wherever it runs."), **Start**, open when the engine is ready and pressed by Return, and three facts: Runs here, Stays here, No account. At the right the card **Starting the engine**: one bar over three numbered steps, the first with the engine's size as it travels, and under them "What a run looks like": three lines of script in the editor's colours and what the engine prints for them. The watermark stands behind at half its strength. The foot gives the versions, the licence, **What is counted** and how to report a problem. The page a window narrower than 1,000 pixels is shown (step 3) is drawn the same way: the mark and the name over it, its heading in the headline's face with "for a computer" in the accent, the watermark faint behind.

**Choices, mine to take.**

1. **The example is three lines that fit the card at every width, and its print is shown whole:** a sample of the wages panel, a regression of the log wage on schooling with errors clustered by worker, and the coefficient of schooling, which prints one number (0.0545115 at Zeff 0.9.0). The mockup drew a regression's table cut to two of its lines and five of its columns; a print cut by hand is not the engine's, and the whole table is 77 characters wide, wider than the card. **For the owner to read:** the example is `examples/front/example.zeff`; another three lines can stand there, and the build takes their print.
2. **The print is taken from the carried engine when the app is built** (`tools/facts.mjs`, as the engine's size is, by #220's rule), never typed. The build stops, with a sentence, where the example does not run to its end on the engine, prints nothing, or is not three lines.
3. **The first fact's words are not the mockup's.** It said the engine "works offline once loaded"; the app keeps the engine but not its own page for a visit with no network, so that is not yet true. It says "The engine runs in this browser; your scripts and data are never sent anywhere." **For the owner to read**; and for the coordinating session, whether working offline is wanted (it would be a release's work).
4. **The fourth promise of the old band, that the next visit opens at once, is gone with the band:** the first step still says how the engine came ("already in this browser").
5. **The foot names the licence and gives no link to the source,** the app having none anywhere; the ruling's line lists the versions, the licence, what is counted and how to report a problem.
6. **The headline is set smaller in a narrower window** (76 pixels from 1,281 pixels of width, 60 to 1,280, 50 to 1,100), so that the page keeps to one screen at a laptop's size and at a tablet's held sideways.
7. **The steps keep their words of 0.2.4,** which say more than the mockup's ("Checking that it is the engine of this release", "its digest against the one this release was built with").
8. **"The first start no slower than the goal" is held where it is measured, at the address** (`tests/host/host.spec.ts`: 2,000 ms from the first request to the engine ready); run here against the built app it took 229 ms. A second measure in the routine would only measure this computer.

**Tests.** Of the build's tool (`tools/facts.test.mjs`): the example is the kept script and its print is what the engine, run again, prints, to the character, and what the tool gives the build; an example that fails, prints nothing or is not three lines stops the build with a sentence. Browser, both engines (`start.spec.ts`): the headline's face, size, italic and accent, unbroken; its line; the three facts side by side under the button; the old band and words gone; the faint watermark; the foot; the page on one screen at 1,440 × 900, 1,280 × 800 and 1,024 × 768; the example as the kept script in the editor's colours, its print equal to the build's and to what the engine just started prints for it in a project; no line of it cut or broken at 1,440, 1,024 and 1,000 pixels; and, as before, the button grey until the engine runs, opened by the mouse and by Return, the bar, a failure and Try again, 12.5 pixels and 4.5 to 1 in both themes. The notice's tests hold it to the window at a phone's and an upright tablet's width (the watermark first made it 53 pixels wider than a phone's window; it is now held inside).

## 28 November 2026: release 0.3.1, step 14: Using Zemp Lite and its pictures

**Built.** The fourteen pages of Using Zemp Lite say what the new screens hold, and their fourteen pictures are made again by the picture suite (`npm run pictures`), in light, at 1,200 × 750 pixels, from the Scratch project. Five pages had been brought up to date with the step that changed their screen (Getting started's places, The notes, The Data place, The Plots place, Papers and PDFs, Finding help, Keyboard shortcuts); this step did the rest and read every page against the app.

**What changed at this step, page by page.**

- _Getting started_: the front page starts the engine and opens the app; the Scratch project is at the head of the column on the left.
- _Projects, scripts and files_: the projects as a table (scripts, last run, size, opened, exported), a press on a row, **Find a project**, **Open** and **Export…** on a row beside its menu; **Project** is in the row over the script; a file that is read only says so at the top of the window.
- _Running a script_ and _Sections and the outline_: "the row over the script" where they said "the bar".
- _The Data place_ and _The Plots place_: what their pictures show.
- _Where the work is kept_: the picture's words; the note at the foot of the screen of projects, with the room used; **Export all projects…**.
- _Exporting and opening a project_: **Export…** on a row, **Projects** at the top left, **Export all projects…**, and that a browser may ask once about saving several files.
- _Reporting a problem_: **Report a problem…** in **Projects**.
- _Commands with ⌘K_, _The notes_, _Papers and PDFs_, _Finding help_, _Keyboard shortcuts_: read against the app, unchanged at this step.

**For the owner to read, when he wishes:** the fourteen pages, in Help under Using Zemp Lite (their text is in `src/using/pages/`): Getting started; Projects, scripts and files; Running a script; The notes beside each statement; Sections and the outline; The Data place; The Plots place; Papers and PDFs; Finding help; Commands with ⌘K; Keyboard shortcuts; Exporting and opening a project; Where the work is kept; Reporting a problem.

**For the coordinating session: what release 0.3.1 built, for section 5 of the Zemp Specification and the design guide.**

- _Computers only (#243)._ Below 1,000 pixels of width a page over the app says Zemp Lite is made for a computer, with **Go on anyway** (kept for the visit). The phone layouts are gone. Where the pointer is a finger, whatever is pressed is at least 32 pixels.
- _Cobalt (#244)._ The accent and its hover, soft and button values in both themes; a function's name in teal and an operator in slate in code; cool greys.
- _The frame (#245; #33 amended)._ A top bar of 38 pixels: **Projects ▾** (All projects, Export project…, Rename project…, Report a problem…), the project and file with `saved`, the field of commands, the code's size, **Dark**, **Check**, **Run**. A side menu of 52 pixels: five icons (Script, Data, Plots, Paper, Help) and **All projects**, each named with what it holds and its key on hover and on focus; ⌘1 to ⌘5. A line of 26 pixels at the foot: the console's field, how the results stand to the script, the run's line, the warnings, the reminder on where the work is kept with **Export project…**, and the engine.
- _Script._ A row of 36 pixels: **Project**, **Outline**, **Notes** as words, the run's line, **Export script with output…**, **Fold all**, **Unfold all**. A result's head on one line (name, line, time, **Copy as text**, **Fold**); **Explain** opens the code's page in Help, which links back to the line; a note leads to Data or Plots; a function's card under the pointer and by ⇧F1.
- _Data._ One row: the frames as a menu, the frame's facts, **Data** and **Variables**, **Keep rows where**, **Search the cells**, **Copy as Zeff**. Rows of 25 pixels. A column selected by its head, with its summary in a line under the table.
- _Plots._ The run's plots as a strip in the row, with **Compare**; **Fit**, **One column**, **Two columns**, **Slide**; **Pop out**; the plot under the row; a panel of 300 pixels at the right (**The plot**) with its statement, the format, **Save…** and the statement that saves it.
- _Paper._ A row: **Project**, **Outline**, the paper and where its tables and figures come from, **Close**, **New paper…**, **Export PDF…**, **Page**. The Outline lists tables and figures among the headings.
- _Help._ The index at the left: the search field (/), **Start here**, **Packages**, **Functions**, **Errors and warnings**, **Using Zemp Lite**; what the search finds stands in the index's place. **Back**, **Forward**, **Home** and the trail in the bar. **See also** under "On this page". **Try in the console** under an example.
- _The projects screen._ A column (Scratch project, New project…, Open project…, Open folder… for the desktop app; the note, the room used, **Export all projects…**) and the projects as a table with a field that finds one, **Open**, **Export…** and a menu on each row, and three cards. The browser remembers how each project's last run went.
- _The front page._ The headline, its line, **Start**, three facts; the engine's card with three lines of script and their print from the carried engine; the versions and the licence at the foot.
- _Kept with a project._ The view file is at version 6: the panes of Data and of Plots are as the steps left them.
- _Drawn in the mockup and not built, each for a ruling:_ a favicon; ⇧⌘E; the coloured dots of a note's kind; "Past runs" in the Project panel; a page "Coming from R or Stata"; the app working with no network; a regression's table on the front page. _Found in the engine:_ 64 of its 266 help pages have no section on R and Stata, `reg`'s among them. _Counted here:_ a figure's number in a paper's Outline, in the order of the paper.

**Tests.** The help suite (`using-controls.spec.ts`): every control a page names is on the screen by that name, with the scenes extended to the projects' table with a row, the note on the screen of projects, and the list **Projects** opens; the unit test that holds the pages and the pictures to each other; the pictures' suite, whose scenes for the menu of a project, the screen of projects and the Paper place were brought to the new screens. Each of the fourteen pictures was looked at: none shows the old frame.

## 28 November 2026: release 0.3.1, step 15: the pre-release routine

**Done.** The whole routine is green on GitHub in both browsers on the commit of step 14 (`f4dccdd`): 604 unit tests, 936 browser tests passed and 4 skipped by design, the ten samples identical, the engine 3,089.0 kB with its script and the Paper module 7,542.9 kB. That commit was sent to the trial address and then to the address, and all 18 checks passed at each. The notes are `docs/releases/0.3.1-notes.md`. The release itself waits for the owner's word.

**Measures, and how they were taken.**

1. **What the release added to the interface's own files: 9.9 kB packed** (270,073 to 279,935 bytes; every script, style and page of the built app but the engine, Typst and the fonts, each packed at brotli's highest setting). The build of 0.3 was made for the comparison from the tag `v0.3.0` in a scratch folder outside the repository, with this tree's installed packages and built engine; nothing of it is kept.
2. **The first start is no slower than at 0.3.** At the address it is the network's time and moves by half a second between deployments (1.45 to 1.67 s in Chromium and 1.67 to 1.98 s in WebKit at this release's two; 1.05 s and 2.00 s at 0.3). So the two builds were also started on the owner's Mac, three times each, with the check of the address's own clock: 0.22 to 0.35 s for 0.3, 0.21 to 0.22 s for this one.
3. **The ten sample projects were not read by eye again:** the engine is the one of 0.3, where they were read, and the routine holds each to `zeff run`'s print byte for byte.

**The walk at the address** was made in the app's own browser pane, which was 410 pixels wide: the address showed the page for a narrow window, as it should. At 1,280 pixels: the front page, Start, the projects screen on a first visit, the Scratch project run. The pane was not on the screen, the owner being away, and the bar of the front page, which moves with the screen's own drawing, waited some seconds there before it filled; on a screen that is being drawn it fills within a second, as the checks of the address time it.

**The specification's copy.** The coordinating session entered the release's report in the Zeff repository at its commit `97634636` (section 5 of the Zemp Specification, the design guide, and the open decision #247 for the eight things left for a ruling) and asked that the copy here be brought to it. `docs/spec/` is now that commit's, each file taken from the commit itself and compared byte for byte; six files changed. The unit tests that read the catalogue pass on it.

**For the owner, at "Release 0.3.1":** nothing to decide. The release then sets the version to 0.3.1, makes the pictures that show the version again, tags `v0.3.1`, pushes, and publishes the GitHub release with the notes.

## 28 November 2026: release 0.3.1

**Released, on the owner's word ("Release 0.3.1").** The version is 0.3.1 in the seven places that carry it; the commit is "Release 0.3.1", tagged `v0.3.1` as `v0.3.0` was (a tag on the commit, with no message of its own), and the GitHub release carries the notes and is marked a pre-release, as every release of the preview is.

**At the release.** The tree was clean and `v0.3.0` tagged; GitHub's check of the commit before (`abaaefd`) was green in both browsers and that commit had passed all 18 checks at the trial address and at the address. On the release's own tree the whole routine is green on the owner's Mac in both browsers (604 unit tests; 936 browser tests passed and 4 skipped by design), the Mac's screen being unlocked again: the tests that had failed there at a real press of the mouse through the release pass. The nine checks of the address pass there against the built app.

**The pictures.** Made again after the version was set: eleven of the fourteen changed, for the version they show or a time of day.

**The functions' catalogue** (`docs/spec/zeff_functions.csv`) has no status to update for this release: it ships no function, and the file here is a copy of the Zeff repository's.

**The registers** are reviewed in the notes ("For the coordinating session: the registers"): none of the open decisions is due at this release; #247 and #232 are the owner's to decide at the planning of Zemp Lite 0.4; R4, R11 and R13 are as they were.

## 28 November 2026: after release 0.3.1: GitHub's check of the release's commit

**What happened.** GitHub checked the release's commit twice, the branch and the tag. The tag's check passed in both browsers. The branch's failed at one test in WebKit, and so the release's build was not sent to the addresses. I asked GitHub to run the failed check again; it passed, and the build was deployed: 18 checks at the trial address and 18 at the address, all passing, and the address shows 0.3.1.

**The test, and its mending.** It is the test of step 11b for pages with no See also, the same that had asked for four pages without waiting (corrected before the release). Its last part made the window narrower and read at once whether the list of a page's sections stood under the title; the page moves the list a moment after it has measured its new width. The test now waits for that, as the older test beside it does. The app was right both times. The tag stays on the release's commit; the mended test is the commit after it.

**A habit taken from it.** A test of mine that reads where something stands after the window's size changes, or after an address is asked, waits for what it reads; I looked through the tests written at steps 11 to 13 for the same haste: the others that read after a change of the window's size read what the styles alone decide, which is settled at once, and not what the page moves after measuring itself.

## 3 December 2026: release 0.3.2 planned

**On the owner's word ("start release zemp lite 0.3.2").** `v0.3.1` is tagged and the tree was clean. Read: the row of 0.3.2 in section 15 of the Zemp Specification and the entries it names (#254, #255, #257, #262, #263, #232, #247, #267) in the Zeff register at its head (b5b2d1ac), taken from that commit itself; the coordinating session's draft (`zemp-lite-0.3.2-and-0.4-plan.md` in the handbook folder); the testing handbook; and the code each ruling touches. The plan is `docs/releases/0.3.2.md`: sixteen steps. No code is written until the owner says "go".

**What the reading corrected in the draft** (finding 9 of the plan): the release itself is not a step, and waits for "Release 0.3.2"; three of the draft's twelve steps are split, which makes sixteen; a script with its output as HTML does not exist today and is a step of its own, tagged `[engine]`; the console line is a plain field, so brackets are closed there by code of its own; the ellipses are removed after the controls have moved, and a check of the routine then holds every name.

**One question for the owner,** with a recommendation: whether **The script alone**, in the menu **Export ▾**, is the script set as a PDF with no output (A, recommended: what **Export the script alone** gives today) or the script's own file (B).

**Engineering choices of the plan.** The order is the draft's: the faults first, then the editor, the controls, the polish, Help, the routine. The checks of the address are run here before each commit, and GitHub's check of a step is read before the next is committed, as from step 12b of 0.3.1.

## 3 December 2026: release 0.3.2, step 1: the release opened

**The owner's answer ("go").** **The script alone**, in the menu **Export ▾**, is the script set as a PDF with no output: option A, which "go" takes. The script's own file stays where it is saved today, from the Project pane.

**Done, step 1.** Version `0.3.2-dev` in the seven places that carry it (the two package files, the two crates' manifests and lock files, and the Paper module's list of dependencies). `docs/spec/` is the copy at the Zeff repository's commit b5b2d1ac, each of its ten files taken from the commit itself and compared byte for byte; two had changed since the copy of 0.3.1 (the register and the Zemp Specification). Nothing of the app changes.

**The progress record** has release 0.3.1 folded into one paragraph, with what is carried from it.

## 3 December 2026: release 0.3.2, step 2: the three faults met in use

**Mended (#255, #257, #263).** A result's heading is the name its statement binds, else the function the statement calls last, else the statement itself; it is never what the statement printed. A result and its note stay with their statement when a line is typed at the end of the statement's last line. Help's home says that every function is checked against R.

**Choices, mine to take.**

1. **"The function the statement calls last" is read from the statement's text:** the last name followed by an opening bracket that stands outside every bracket, text and comment. In a chain that is its last method (`summary` for `wages.where(year > 2012).summary(lwage)`); around a call inside another it is the outer one, which the engine calls last (`print` for `print(mean(x))`). The engine does not say which function a statement called last, so the app reads it; a reading of the text can be wrong only for a heading, never for a number.
2. **A statement that calls nothing is its own heading, on one line,** its comment left out and its spaces run together, cut at 40 characters with an ellipsis: `xs[1]`, `f["x"][3]`. (An ellipsis in a heading is cut text, not a control's name: #263's rule is for names.)
3. **The note keeps its form,** as the ruling says: for a statement that binds no name it still begins with the head of what was printed (`4.66667 Float`). Only the heading changed.
4. **How a result is kept with its statement.** A result and a note stand at the end of a line. Through an edit, each is now held at the end of the line it is then on, and what is typed at that very place counts as before it: Return there opens the new line under the result; a letter typed there leaves the result at the line's end; Return inside the statement's last line leaves the result under the statement's last part. One piece of code does it for results, for a refused check's findings and for notes (`src/editor/held.ts`).
5. **Undo, and a line joined.** Return undone leaves the result where it was. Backspace at the start of the line after a statement joins the two lines and leaves the result at the end of the joined line, marked as edited; at 0.3.1 that result was dropped and placed again. A result goes only when the text on both sides of it is deleted.

**Tests.** Unit: the heading of a binding, a call, a chain, a call around a call, an index, a long statement, and what stands in brackets, texts and comments; the headings of the owner's script of 29 November on a run's notes, none of them its print, and a statement of several lines; where the end of a line stands after Return at it, writing on it, a line added above, the line broken in two, Return undone, the next line joined, and a deletion around it. Browser, both engines (`result-stays.spec.ts`): the owner's script, its six results headed `type_of`, `mean`, `sd`, `xs[1]`, `xs[2..5]`, `f["x"][3]`, with 4.66667 once under `mean`; the Scratch project's script after a run, Return at the end of line 10 opening the line under the result with the note beside the statement, typing there, and undo; a line added above; a letter typed at a statement's end; Return inside a statement. The Return test was run against 0.3.1's behaviour and fails there. Help's home is held to the new sentence.

## 3 December 2026: release 0.3.2, step 3: brackets and quotes closed as typed

**Built (#254).** In a script and in the console line, `(`, `[`, `{`, `"` and the backtick are closed after the cursor; a closing half typed where the same one stands is stepped over; Backspace between the halves of an empty pair deletes both; an opening character typed on a selection wraps it; a quote or a backtick straight after a letter or a digit is one character. It is on when the app first opens. **Close brackets and quotes as typed**, in ⌘K, switches it and says whether it is on, and the choice is remembered between visits as the code's size is.

**Choices, mine to take.**

1. **In the script it is the editor's own library that closes them** (the part of CodeMirror already carried for completion), told which five characters by the language. No code of the app's own decides a case there, and nothing is added to the download but its few hundred bytes.
2. **In the console line it is written here** (`src/app/pairs.ts`), the console's field being a plain field of the page and not the editor; it is written to the same table and tested row by row.
3. **A bracket is closed only where its closing half would not run into what follows:** at the end of the line, before a space, or before a closing bracket, a colon, a semicolon or `>`. Typed straight before a word, `(` is one character. That is the editor's library's rule, and the console follows it, so the two behave alike.
4. **A quote is one character before a letter or a digit as well as after one,** for the same reason: a word can be put in quotes by hand from either end.
5. **A paper's source is not touched.** The ruling is of the script and the console line; in Typst a quote and a bracket are words of the text, and nothing is closed there. A file opened to be read is not either.
6. **The choice is the browser's, not a project's** (under `zemp-close-brackets`), as the theme and the code's size are: it is how a person types.

**A flaky test of 0.3.1, mended.** GitHub's check of the plan's commit (documents only) failed at one test of the Data place in WebKit: the shared helper that opens Variables pressed the word while the place's row was still being drawn, and the press was lost. The same test passed in the check of step 1. The helper now waits until the place says which frame it shows, and presses until the view is there.

**Tests.** Unit: each row of the table for the console's field, with the cases around it (another character after the cursor, a selection at Backspace, a bracket before a word); the choice kept, read back, on where nothing is kept, and holding for the visit where the browser keeps nothing. Browser, both engines (`brackets.spec.ts`): every row typed in the script and in the console; Backspace in an empty pair and in a full one; a selection wrapped; a statement typed whole and run in each; the command, off in both, off after the page is loaded again, on again; a paper's source written as before.

## 3 December 2026: release 0.3.2, step 4: the run key

**Built (#255).** On the line the cursor is on, and on no other, the key itself stands in a small outlined box in the accent at the right end of the code's column, just before the notes: ⌘↵ on a Mac, Ctrl+↵ elsewhere. A blank line and a comment show none. Resting on it says **Run this statement**, its key, and what it runs. A click does exactly what ⌘↵ does there, and leaves the cursor in the script. While anything runs there is no key; the note beside the statement says "running…".

**Choices, mine to take.**

1. **What it says it runs is what the app runs.** The ruling's words are that the key "first runs any statement it reads that is out of date or not yet run". In a browser the engine keeps nothing between two runs, so a statement run alone is run with every statement it reads, each time (#176, R9, as built at 0.2). The box says so: "Runs line 4; first, the statement it reads (line 1)." The lines are the engine's own answer, asked when the pointer first rests on the key. **For the owner to read**; when the engine keeps its values between runs, the sentence becomes the ruling's.
2. **Every line leaves 62 pixels at its right end for the key,** so that the key is in the same place on every line and never over a line's last words; and the script's column is 62 pixels wider for it, so that a line of 100 characters, the longest the formatter leaves, still stands on one row beside the notes from 1,440 pixels of width, as before.
3. **The key adds no word to the script's lines.** It is drawn from an attribute, and what it says is put on the page itself only while the pointer rests on it: a reader of the script, and anything that copies it, meets the script's own words alone. A screen reader is told the button's name with its key.
4. **A statement of several lines** has the key on whichever of its lines the cursor is on, and the box names the lines ("Runs lines 5 to 7.").
5. **Until the engine has read the script as it stands,** a moment after each key typed, the line counts as a statement of its own where it holds something that is not a comment; when the engine's reading arrives the key stays as drawn and what it is saying is said afresh.
6. **The key is not a stop of the Tab key:** Tab indents in the script, and the key's own keys do what it does. It is a way for the pointer.
7. **The cursor's line is drawn in the tint,** the ground on which every colour of code is held to 4.5 to 1. It was the accent at 7 per cent, on which a function's name in teal measured 4.45 in the light theme: found by this step's test of contrast, the first to measure a line with the cursor on it and a function on the line.

**Tests.** Unit: the statement a line is of (the engine's ranges; a blank line, a comment, a line in no statement; before the engine has read); what the key says (one line, several, with the lines it reads). Browser, both engines (`run-key.spec.ts`): the key on the cursor's line alone, its place against the line's end and the note, the same place on a short line and on one longer than the column, none on a comment or a blank line, kept while a line is written on and gone when it is emptied; what it says, with the lines the engine names, for one line and for three; a press and the keys doing the same run, the cursor left in the script; no key while a run goes; 12.5 pixels and 4.5 to 1 at 1,024 pixels in both themes, the key in the accent in its outline; no key in a paper. The whole-screen suite at 1,024 × 768 has the key and what it says. The two tests of the column's width are of 982 pixels of code in place of 920.

## 3 December 2026: release 0.3.2, step 5: the cursor moves on, and the view follows the result

**Built (#257, as amended on 30 November).** After ⌘↵, and after a click on the run key, the cursor goes to the start of the next statement, past blank lines and comments, so that the keys pressed again and again run a script one statement at a time; on the last statement it stays. **Run the statement and stay**, in ⌘K, runs the statement and leaves the cursor. When the run has ended the view shows the result of the statement run: it scrolls just enough when the result fits below its statement, puts the statement near the top when the result is taller than the place, and does not move when the result is in view. It follows the result, not the cursor. **Run** of the whole script does not move the view.

**Choices, mine to take.**

1. **The cursor moves at the press, the view when the run has ended.** The cursor's place does not depend on what the statement prints, so it goes on at once and the next statement can be read while the first runs; the view waits for the result, since until it is drawn there is nothing to measure.
2. **While a run goes the keys do nothing, and the cursor does not move.** Were it to move at each press, statements would be passed over without being run.
3. **The next statement is the engine's own reading of the script** (the ranges it reports); until it has read the script as it stands, a moment after a key typed, it is the next line that holds something other than a comment.
4. **"Run the statement at the cursor" in ⌘K moves on as the keys do,** being the same command by another way; the command that stays is the new one, and says so in its hint ("the cursor does not move on").
5. **The view moves at once, not by a glide.** A glide of the script under a person about to press the keys again is a thing to wait for; and a setting of the system that asks for less motion would have to switch it off in any case.
6. **A statement that prints nothing is itself kept in view,** by the same rule with the statement in the result's place: after `let d = ...` at the foot of the window the view moves just enough to show the line.
7. **Twelve pixels are left** between the result's end and the foot of the place, and between the statement and the top when it is put there, so that neither touches the edge.
8. **The view does not follow the cursor.** After a result that fills the place, the cursor's line may be below it; the next press runs that statement and brings its result, and the statement with it, into view. That is the ruling's own order (the result first), and what the owner met on 30 November was the opposite fault.

**Tests.** Unit: the next statement from a line (the next line; past blank lines and comments; from a statement of several lines; from the last, none; before the engine has read); how far the view moves (in view, not at all; below, just enough; taller than the place, the statement near the top; above the view; nothing printed). Browser, both engines (`run-on.spec.ts`): the keys pressed through the owner's script of 29 November with a comment and blank lines in it, one statement at a time, staying on the last, the cursor at the start of the line; a click on the run key moving on, the key then on the new line; the two commands of ⌘K; nothing run and the cursor still while a run goes; the owner's case of 30 November at 1,280 by 800 (`d.summary()` then `d.describe()`), the view moved and the result in view; a result already in view, the view still; a result taller than the place, its statement near the top; the whole script run, the view where it was.

## 3 December 2026: release 0.3.2, step 6: completion, when it opens, what it offers and in what order

**Built (#262).** The list opens after two characters of a name; at once after a dot and where an argument of a call begins (after `(`, a comma or `name:`); and on ⌃Space anywhere. At the start of a statement it offers the script's own names, then `dataset`, `import` and `frame`, then the rest. After `x.` it offers what may follow a value of the type of `x`, the methods the script already calls first. Inside a call it offers the frame's variables in the frame's order, then the call's argument names; after `se:` the four values this engine has (`classical`, `robust`, `hc2`, `hc3`). Within each: names beginning with what was typed, then names whose words begin so (`ft` finds `fisher_test`), then names used recently, then A to Z. Every name is the engine's own, so no function it lacks is ever offered.

**The fault of 0.3.1 (a plot's methods after `wages.`), found.** It is the engine's rule, not the app's reading: where the language server cannot say what type a name has, it offers every function that takes a first argument, 237 names, a plot's `scale`, `scale_x` and `scale_y` among a frame's. That happens where the name is not yet bound at the line being written: in the Scratch project, on any line above `let wages = ...`. At the script's end, and in a new project after `let d = dataset(wages)`, the engine's answer was right at 0.3.1 too. **Mended here where the app can tell:** for a name the script binds further down, the app asks the engine again at the script's end, where the name is bound, and shows that answer. For a name bound nowhere the engine's whole answer stands. **Reported to the Zeff session** as the engine's to settle (section 12 says "every method valid for a Frame"; what an untyped value is offered is not said).

**Choices, mine to take.**

1. **The app asks the engine for the place where the word begins, and puts the answer in order itself.** The engine's server keeps only names that begin with what was typed, so `ft` could never bring `fisher_test`; asked at the word's start it names everything that may stand there, once, and the list is narrowed in the app as the word is written, with nothing asked a second time.
2. **Capitals and small letters are told apart,** as the engine tells them: `pi` does not find `PI`.
3. **"Names whose words begin so":** what was typed is cut into pieces, each the beginning of the name's next word, from the first word on. `ft` and `fit` find `fisher_test`; `test` does not.
4. **"Recently used"** is, first, the names taken from the list in this visit, the latest first; then the names the script already calls. It orders functions and methods. A frame's variables stay in the frame's order, a fixed list's values and a call's arguments in the order the engine names them (the order of the usage line), and the script's names from A to Z: a list whose rows keep their places is found by the eye.
5. **Inside a call, with nothing typed, the list is what the call asks for and no more:** the variables, the values, the argument names; and the script's own names where the place takes no variable (`print(`). The functions come when a letter is typed. The mockup's list after `recent.mean(` is drawn so ("11 variables, then 3 options").
6. **One character opens the list only where nothing typed would have:** after a dot, and where an argument begins. Further on in an argument (after `~ ` or `+ ` in a formula) it waits for two, as at the start of a statement.
7. **A word written whole that is the only name found opens nothing:** there is nothing to offer, and Return then makes a new line.
8. **After a dot every row is a method,** in one list from A to Z: the functions any value takes (`print`, `type_of`) are written there as methods are.
9. **`dataset`, `import` and `frame` come after the script's names wherever a value may begin,** so also after `let d = `; never among the methods after a dot.
10. **The engine's four templates stay,** last in the list at the start of a statement, found by their word (`regression table` by `re`); #262 does not speak of them and 0.3.1 offered them.
11. **A name taken replaces the whole word,** with its letters after the cursor, as the engine's answer says; 0.3.1 left those letters standing.
12. **Left to step 7:** a row's look and its word for the kind, the foot of the list, the panel beside it, Tab as a second key for taking a name, and the brackets a function comes with.

**Tests.** Unit (`complete.test.ts`): what a typed word finds (the beginning; the words' first letters, with the letters marked; not the middle; capitals); the order at a statement's start, after a dot and inside a call, with nothing typed and with something; recent names, taken and called; the values of a fixed list; where the list opens by itself; the names a script calls. Browser, both engines (`completion.spec.ts`): `f`, then `fi`, then narrowed and deleted back; `ft`; a word and a number that open nothing; `re` at a statement's start; ⌃Space on an empty line and after one letter; `wages.` and `wages.s` in the Scratch project at its end and on its first line, with no method of a plot; a fitted model's and a plot's own methods; `d.s` in a new project; `wages.reg(`, on in its formula, after a comma, after `se:`; `dataset(`; a name taken in the middle of a word; a name taken once coming first; and no request made from the page while the list is used.

**A slip in the record, mended.** The commit of step 5 (b3f17c1) carries `docs/progress.md` at 79,391 lines: the replacement that entered step 5's paragraph matched nothing and put the paragraph between every two characters. It was found before anything was pushed and mended in the next commit (0e2eac8), the file as it was at step 4 with the paragraph entered once. The commit of step 5 is left as it is, history not being rewritten without the owner's word; packed, the faulty file is some 90 kilobytes. From here a paragraph is entered in the records only against a line that is counted and found once.

## 3 December 2026: release 0.3.2, step 7: completion's look, the panel beside it, and taking a name

**Built (#262, as amended on 1 December from the mockup).** A row is the name in the code's face, the letters typed in the accent, and at its right end one faint word for its kind (`method`, `function`, `binding`, `option`, `value`, and `variable · Float` with the type); no usage in the row and no drawing before it. The list is 300 pixels wide with eight rows of 26 pixels in view; at its foot, how many are found (`10 of 70 methods`, `10 names`, `11 variables, then 4 options`, `4 values`) and the keys. Beside it, for the row marked alone, a panel 360 pixels wide: a function's usage and its line; a binding's line, type and, for a frame after a run, its rows and variables; a variable's frame, label, type and count of missing values; a value's argument, the argument's line and the default; a dataset's size; a template's statements. Tab or Return takes the row: a function or a method with its brackets, the cursor inside them and its usage under the line, the argument being written underlined in the accent; a variable, a value or a name alone.

**Choices, mine to take.**

1. **The counts are the engine's.** After `recent.` the foot says 70 methods where the mockup says 64: the mockup left out the six that any value takes (`is`, `to`, `print`, `type_of`, `attempt`, `timer`), which the engine offers and which are written there as methods are. The foot does not say "of a Frame": the engine's answer does not name the type.
2. **What the panel says of a variable is what the engine knows without being asked again:** its label, its type and how many values are missing. "Present" is said only where that count is the last run's and the frame's rows are known from the same run (rows less missing). No example of its values: that is #265's, of Zeff 0.12.0.
3. **Of a value, the panel says the argument's own line** from the function's page, and the default where the usage names one. The mockup's sentence on `robust` alone was written by hand; the engine says nothing of each value apart. Passed to the Zeff side with the rest of this step's notes.
4. **Of a binding, the size is the note's** that stands beside its statement after a run; before a run there is none to say. The panel's "Panel worker × year" of the mockup is left out: the app is not told a frame's panel without printing it.
5. **The usage stands under the line, and over it while the list is open under the line,** so that both are read and neither covers the other; it begins where the line's code begins. At 0.3.1 it was always over the line, from the bracket.
6. **After a function is taken the list does not open by itself** (the mockup's last moment shows the usage alone); the first letter typed inside the brackets opens it. After an argument's name is taken (`se: `) what it takes is offered at once.
7. **A function that takes nothing** (`n_rows()`, `PI()`) comes with both brackets and the cursor after them. **A name taken before a bracket already written** comes alone, the cursor inside that bracket.
8. **The brackets are written as a pair typed by hand is** (step 3), so the closing one typed is stepped over and never doubled. **Where the reader has switched off the closing of brackets,** a function comes with its opening bracket alone.
9. **Tab takes the row marked, as Return does;** with no list open Tab indents as before. In its first moments (75 thousandths of a second, the editor library's own rule) a list takes no key, so that a key meant for the script is not taken by a list that has just opened.
10. **The row the reader has marked stays marked** as the word is written on, while it is still in the list.
11. **The row marked** is on the accent's soft ground with a bar in the accent at its left, as the cursor's line has; the word for the kind is in the third ink, and the second on the marked row, each at 4.5 to 1 or more in both themes.

**Tests.** Unit (`complete.test.ts`): a row's word; the foot for each place; what taking a function, one that takes nothing, one before a bracket, a variable, a value and an argument writes; what the panel says of each kind, with and without a run. Browser, both engines (`completion-look.spec.ts`): the mockup's moments (`recent.`, `recent.s`, `re`, `ft`, inside `recent.mean(`, after `se:`, and Tab); a row's parts, faces and sizes, the letters in the accent; the foot's count in each; the panel for a method, a binding, a variable, an argument, a value with and without a default, a dataset and a template, beside the list and following the mark; Tab and Return; the usage under the line, and over it with the list open; the closing bracket not doubled; a name before a bracket; an argument's values offered; Tab indenting with no list; the opening bracket alone where closing is off; at 1,024 × 768 in both themes, inside the window, 12.5 pixels and 4.5 to 1. Two older tests now expect the brackets a method comes with.

**A fault of step 5, found by this step's routine and mended.** The keys pressed within a moment of a key typed, before the engine had read the script as it then stood, moved the cursor by the plain rule (the next line that holds something), which put it inside a statement of several lines: after a loop of three lines, on the loop's second line. One browser test of step 5 met it once in the routine. The keys now wait for the engine's reading before the cursor moves, a few thousandths of a second, and do nothing more while they wait.

## 3 December 2026: release 0.3.2, step 8: where the controls sit

**Built (#263).** The top bar is the same in every place: the mark, **Projects ▾**, the project and its file with `saved`, the field of commands, **Dark**. The size of code text, **Check** and **Run** have left it. Script's row: **Project**, **Outline**, **Notes**; and at its right end **Fold all**, **Unfold all**, a thin rule, the export, the code's size, **Check** and **Run**. Paper's row ends with the code's size and **Run**, after a thin rule. Data, Plots and Help have none of the three. ⌘⇧↵ runs the script from any place.

**Choices, mine to take.**

1. **The run's line is the foot's from this step,** written whole with the time of day (`run 3 · 11:14 · 9 statements in 155 ms`), so that the time is not lost between this step and step 11, which redraws the foot. Script's row no longer says "not run yet"; before the first run the foot has no line of a run, and its state says the rest, as before.
2. **The run's facts and what the run said** are opened from the foot, in every place, by the same two buttons that opened them there at 0.3.1; the row's two buttons went with the run's line.
3. **Run names ⌘⇧↵,** the keys of the whole script (Ctrl ⇧ ↵ on Windows and Linux): ⌘↵ in Script runs the statement at the cursor (step 4), and the top bar's Run had named both.
4. **"Stop the run" is a command of ⌘K while a run goes,** so that a run begun by the keys from Data, Plots or Help, which have no Run to read Stop, can be stopped there.
5. **Paper has Run and no Check,** as the ruling's table has it. Run there does what the keys did there at 0.3: it runs the scripts that write the tables and figures the paper uses.
6. **The row of a place has an end of its own,** after the words of its right panes and a thin rule, for what stands last in it: in Paper, after **Page**.
7. **The code's size is still changed from any place by the commands of ⌘K** ("Code text: larger", "smaller", "default size"); only its control has moved.
8. **The export is still one word, "Export script with output…",** until step 9 makes it a menu, and names keep their ellipses until step 10 takes them all away at once.

**Tests.** Browser, both engines (`controls.spec.ts`): the top bar's controls in every place; Script's row and Paper's, each control in its order, the rule, the row's height and its end; none of the three in Data, Plots and Help; ⌘⇧↵ from Data, from Plots and from Help, the place staying shown; a run stopped from ⌘K in Data, and no such command when nothing runs; the code's size from Script's row and from Paper's, the same in both; the Tab key through Script's row and on into the script. Sixteen older files now look for the controls where they are (the run's line at the foot, Run and Stop in the row, the code's size by the commands where a place has no control of it); the test of Script's row is written again for the new order, and none is weakened.

**The routine of step 8.** Every part passed but fifteen WebKit tests, which stood still for minutes each: the Mac's lid was closed while they ran and it slept (the system's own log has the sleep from 11:32 to 11:56). Chromium passed whole in that run; the WebKit tests were run again whole with the Mac awake and all passed (499, three skipped by design).

**A check of the address, mended beside step 8.** One of the nine checks of the address read the run's line where Script's row had it. It was run against the built app before the push, as the rule from 0.3.1 has it, and failed there; but the step had been committed on the count of the checks that passed, read without the count of those that failed. It now reads the foot's line, in a commit of its own that is pushed with step 8. From here the nine are counted before a commit, not only read.

## 3 December 2026: release 0.3.2, step 9: Export ▾, and a script with its output as HTML

**Built (#263).** In Script's row **Export ▾** is a menu of three items in place of the one long word: **Script with output, as PDF**, **Script with output, as HTML**, and **The script alone** (the script set as a PDF with no output: the owner's answer A of 3 December). The HTML is a new kind of document (`src/paper/script-html.ts`): one page with the script's lines and their numbers, each result under its line (what the engine printed, its figure, what the engine said), and the run's line at its foot. It follows the PDF's rules: a statement edited since it ran, one below such a change and one never run are said to be so, and no older result is set. A script not run is asked about as before, for either kind.

**Choices, mine to take.**

1. **The page asks nothing of any server and holds no script.** Its looks are written in it; its faces are the reader's own (the system's, and its fixed face for code and prints), so no face travels with it; nothing in it names an address. The test opens the saved file and hears every request the page makes: there is none.
2. **Each figure is the engine's own SVG, whole, carried inside the page as a picture** (in base 64), not written into the page's own markup: the engine names the parts of a figure (`clip-1`), the same names in every figure, and two figures written into one page would take each other's. As a picture each keeps its own.
3. **Black on white, whichever theme the window is in,** as the PDF is: it is a document to send and to print.
4. **The run's line at the foot is the window's,** with the run's number, the time of day it began and how long it took. They are the run's, so the same run gives the same file, which a test holds.
5. **Writing the page needs no Typst:** it is saved at once, where the PDF fetches Typst the first time.
6. **"Export the script alone" in the line that asks** gives the kind that was asked for (a page of the script's lines, where HTML was chosen); **The script alone** in the menu is always the PDF, as the owner chose.
7. **Export ▾ has an outline,** standing among Check and Run, which have one; it waits while a run goes. **⌘K has the three** as commands ("Export: script with output, as PDF", "... as HTML", "Export: the script alone").
8. **The page of Help on papers and PDFs says the menu now,** not at step 15: a test holds every control a page names to the screen, and the page named the old word.

**Tests.** Unit (`script-html.test.ts`, on the script and run the PDF's tests use, now shared in `script-fixture.ts`): the head; every line once with its number; each result under its line and every character of it; a figure carried whole; no address, no script, nothing fetched; the same file for the same run; the run at the foot; an edited script; a script not run; what the check found, and an error as the engine wrote it. Browser, both engines (`export-menu.spec.ts`): the menu by the mouse and by the keyboard (opened, moved through, closed, chosen from); each item's file, the script alone the same bytes before a run and after; the HTML opened as a file of its own, its lines, the summary's table as the engine prints it under line 8, the two figures drawn, the warning, the foot, no request made, 12.5 pixels and 4.5 to 1; a script not run asked about for HTML, with both answers; the menu at 1,024 × 768 in both themes. The older tests of the export choose from the menu.

**The test of the app's fonts, and the page.** The test that holds every rule of the app to its three shipped fonts read the page's own rules, which name the reader's faces on purpose (choice 1). The page is no screen of the app: the test now passes over that one file by name, and the page's faces are held by a test of its own (none of the app's fonts, no face fetched, each list ending with a kind any computer has).

## 3 December 2026: release 0.3.2, step 10: no ellipses, and ⇧⌘E

**Built (#263; #247, K4).** No control, menu item or command ends in "…": **Export project**, **New project**, **Open project**, **Open folder**, **New paper**, **Export PDF**, **Save**, **Save the report**, **Report a problem**, **Rename**, **Move to**, **Delete**, **Duplicate**, **Reset**, **Add files**, **Save a copy**, **Save as a zip**, **Export all projects**, and every command of ⌘K ("Project: export", "File: rename main.zeff", "Paper: new paper"). Forty names in the app; the sentences that name them, the pages of Help and the tests follow (301 mentions in 49 files). ⇧⌘E (Ctrl ⇧ E off the Mac) exports the project from any place, and is shown at the end of **Export project** in **Projects ▾** and in the command's line in ⌘K.

**Choices, mine to take.**

1. **What an ellipsis still says, and only that:** work going on, after its word (`running…`, `checking…`, `Opening…`, `drawing…`, `setting the paper…`); a value not yet known, alone in its place (`…`); and a text the code cuts short (a long statement as a result's heading). None is a control's name.
2. **The field of ⌘K says "Type a command",** without the ellipsis it had: it is what a control says of itself.
3. **The routine's check reads the sources** (`npm run check:names`, in the routine after the edition check, and in GitHub's check): every "…" that is drawn, in every screen's source and every page of Help's own, is passed only where it is one of the three of choice 1; anything else is named with its file and line, and the check fails. It has tests of its own. **A browser test reads the screens** as they are drawn (`names.spec.ts`): the projects screen, every place, each menu opened, the window of a report, and every command of ⌘K in Script and in Paper; more than 120 names, none with an ellipsis.
4. **The keys are not given where the browser keeps them for itself:** in Edge (its search in the sidebar) and in Firefox off the Mac (its network tool), by what the browser says of itself. There the menu shows no keys and the keys do nothing in the app. **To be checked by hand at step 16** in each browser the app supports, as the plan has it; the list (`src/app/keys.ts`) is corrected by what is found.
5. **The keys stand at the item's end and are no part of its name:** the item is "Export project" to the eye, to a screen reader (which is told the keys apart) and to a test.
6. **Pressed inside the script, the keys export and type nothing.**

**Tests.** The routine's check and its own tests (what it passes, what it refuses, comments not read, a tree of sources, this repository). Unit (`keys.test.ts`): the keys on a Mac and elsewhere; not given in Edge and in Firefox off the Mac; which key pressed is theirs. Browser, both engines (`names.spec.ts`): every name on every screen and every command; ⇧⌘E from each of the five places and from inside the script, the project's zip given each time; the keys in **Projects ▾** and in ⌘K; a browser that keeps them (by its name), where none is shown and the keys do nothing, the menu's item still exporting. Thirty-six files of older tests name the controls by their new names.

## 3 December 2026: release 0.3.2, step 11: the foot as a status bar

**Built (#263, as amended on 1 December, option A; #232, P1).** The foot is one bar of parts, each set off from the one before it by a hairline, the same in every place: the console; the run, a light and one sentence with its first words in bold; a button for the run's error or its warnings, which goes to the line in Script from whichever place; space; the export (**Not exported**, with **Export project**); and the engine, named once, as **Zeff 0.9.0** alone under 1,100 pixels. In sync the light is green (**Run 10** · 23:39 · 7 statements in 14 ms); edited and not run, amber (**Edited since run 10** · 23:39 · results out of date), with **Run ⌘⇧↵** beside the words; running, blue and pulsing (**Running** · statement 4 of 7); stopped at an error, red (**Run 11** · 23:41 · stopped at line 5), with **Error Z0001 ›**. The words "in sync" and "done", the count of warnings apart from its button, and the sentence on the browser's storage have left it: nothing on a screen is said twice.

**Choices, mine to take.**

1. **The states the ruling's four leave unsaid:** a script not run yet (a quiet light, **Not run yet**); one the check refuses (red, **Not run** · 1 error found by the check, with the first error's button); one just checked (**Checked** · what the check said; green where it found nothing, amber for warnings, red for an error); checking (blue, **Checking**); and a run the reader stopped (amber, **Run 2** · 12:54 · cancelled after 2 statements).
2. **"done" is not drawn, and a screen reader is still told it.** What was last done is kept as the page's status, which a reader who cannot see the light is told when a run ends. It is drawn, quietly, in the bar's space only while no part of the bar says it: "saved as main.pdf", "formatted", "fetching Typst: 40%". "done", "running", "checking", the run's exit code and "engine Zeff 0.9.0 ready" are each said by a part already, and are not drawn.
3. **The warnings' button and the error's go to the line** (the ruling); until 0.3.2 the count of warnings opened the list of what the run said. That list and the run's facts are commands of ⌘K ("Run: what the run said", "Run: the run's facts"), and the run's part of the bar, pressed, still opens the run's facts.
4. **The warnings are of the text that ran:** edited since, the bar shows **Run** in their place and no count, as the mockup's second moment has it; where the bar has an error to go to it shows that and not the warnings.
5. **Run in the bar is named "Run the script"** to a screen reader and to a test, so that it is told apart from **Run** in Script's row when both are on the screen; its words are **Run** and the keys.
6. **The export says two words:** **Not exported** in amber while the project never was, or was not for thirty days; **Exported today**, **Exported 3 days ago**, quietly, after. What the browser does with the project (it may clear it; it keeps none after the tab is closed) is the whole note, said on resting over the part.
7. **While the engine sets a document or saves a file, which is no run,** the bar's light does not say "Running": the run's sentence stands, and the space says what is being done.
8. **The console is a part of some 320 pixels** with its key at its end (the placeholder no longer names the key), and never under 180; the space takes what room is left.
9. **The light's pulse stops** where the reader has asked the system for less motion.
10. **The page a script is exported as says the run at its foot in the bar's words** ("Run 3 · 11:14 · 9 statements in 155 ms"; "Not run yet").

**Tests.** Unit (`foot.test.ts`): the run's sentence in each of the four states and in the five of choice 1; the warnings' count and first line; the error's code and line, for a run and for a refusal; the export's words; what of the status is drawn. Browser, both engines (`foot.spec.ts`): the parts and their order at three widths, the hairlines, 26 pixels; before, during and after a run, with the light's colour in each; a run stopped; the warnings' button from Data to line 8; an error's button from Plots to its line, and a refusal's; edited, with Run pressed from Data; the same bar in the five places, the run, the warnings, the export and the engine each said once on the screen, and "in sync", "done" and the storage's sentence not drawn; 1,024 × 768 in both themes and three states, 12.5 pixels and 4.5 to 1. The older test of the foot's line is written again as these; twenty files of older tests read the bar's parts (a state by the run's part, the run's sentence with its capital, the warnings with their arrow, the export's note by its title), and the tests that opened what the run said do so from ⌘K.

**The routine of step 11.** Every part passed but one browser test of step 5 in Chromium (the keys pressed through a script): its helper took the page's "done" of the run before for the end of the run it had just begun, pressed the keys again while that run went, and the press did nothing, as it should. The helper now waits for the foot's sentence to become another run's. The test passed three times over in both browsers after; the rest of the routine (704 unit tests, 1,027 browser tests) was green in the same run, and the nine checks of the address pass.

**GitHub's check of steps 6 and 7, read: one test's haste, mended.** The check of the push that carried steps 6 and 7 failed at one test in WebKit (of 992): the arrow that moves the list's mark was pressed in the list's first moments, in which the list takes no key (choice 9 of step 7), so Return took the first row. The app was right. The test now presses the arrow a moment after the list is drawn and sees the mark on the second row before Return. Steps 8 to 11, each green here, are pushed together with this mending, the address having stayed at step 5 meanwhile.

## 3 December 2026: release 0.3.2, step 5 amended: after the last statement, a new line

**The ruling.** #257 was amended by the owner on 3 December 2026 (the Zeff register at 010f4af0, "Amended (3 December 2026): the last statement"), passed on by the coordinating session: "in zemp, when running a line like d.variables(), it executes the statement but cursor not moving automatically to new line as in R, it stays inside the bracket of variables()". Step 5 as first built left the cursor on the last statement, and with brackets closed as typed (step 3) that was between the brackets of `d.variables()`: writing at the foot of a script, the commonest case, was where the rule failed.

**Built.** After ⌘↵, or a click on the run key, on the script's last statement, the cursor goes to the start of an empty line under the statement. The line is added where the script ends with the statement; where an empty line is already under it the cursor goes there and none is added. The line added is an edit as typing is: it is saved, and ⌘Z takes it away. **Run the statement and stay** leaves the cursor and adds nothing; so does **Run** of the whole script. The view follows the result as before, and the result stays with its statement, over the new line.

**Choices, mine to take.**

1. **The line is added before the run begins,** so that the run is of the script with it: otherwise the page would say at once that the script was edited since its run, for one empty line.
2. **Where a comment is written straight under the last statement,** the line is added between the two: the cursor is always on the line under the statement it ran.
3. **On a line that is in no statement** (the empty line itself, a comment) the keys move nothing and add nothing, however often they are pressed.
4. **A line of spaces alone is an empty line.**

**Tests.** Unit: where the cursor goes after the last statement (a line added; the empty line already there; a statement of several lines; a comment under it; a line in no statement; without the engine's reading). Browser, both engines (`run-on.spec.ts`): the keys through the owner's script to its last statement, the line added between it and the comment under it, the result over the new line, the page not "edited since"; the keys on the empty line; the next statement typed there and run; ⌘Z; the owner's case, `d.variables(` typed at the foot of a script and run from between its brackets, and the next statement after it; an empty line already there; a click on the run key; **Run the statement and stay**, and **Run**. The check of the address that presses the keys twice at the script's end stands as it was: its cursor is on the empty line under the last statement, from which the keys move nothing.

**The specification.** The copy of the register in `docs/spec/` is at the Zeff commit of step 1 and does not yet hold this amendment, nor #298 to #300; it is brought to the head at step 15, as planned. Keyboard shortcuts in Help says the rule at step 15.

**The routine of the amendment.** Every part passed but fifteen browser tests in Chromium, which stood still while the Mac slept with its lid closed (13:28, by the system's own log), as at step 8. The browser tests were run again whole with the Mac awake: 1,030 passed in both engines, four skipped by design. The nine checks of the address pass.

## 3 December 2026: release 0.3.2: the list of completions under the cursor after a dot

**The fault, found in the built app by the coordinating session and passed on at the owner's word.** Straight after a dot typed at the end of a line (`y2019.`), the list of completions opened at the far right of the code's column, under the run key, its panel to its left; a letter on, it stood where it should. Seen in a copy of this repository's build of 13:34 on 3 December, at 1,440 by 860 in the Scratch project; measured here in both engines (the list's left edge at 1,043 pixels, the cursor at 215).

**The cause.** The run key (step 4) and the note beside a statement belong to the end of their line's text, where the editor keeps them, and are drawn at the right end of the row. A place asked at the line's end, with nothing after it but the key, was answered with where the key is drawn. A note did the same at the end of a statement's line, and had since 0.2.

**Mended.** The key and the note now answer such a question with where the line's text ends (`src/editor/apart.ts`). The list opens under the cursor after a dot, by itself and on ⌃Space, on a new line and at the end of a line with a note.

**Tests.** Browser, both engines (`completion-look.spec.ts`): after `recent.` on a new line the list's left edge is at the cursor and far from the key, and under the line; a letter on, and on ⌃Space after the dot alone, it stands in the same place; at the end of a statement's line with its note, under the cursor too. The test fails on the build as it was. Step 7's tests held the list inside the window and beside its panel, and none held it to the cursor at a line's end.

## 3 December 2026: release 0.3.2, step 12: the polish, first part

**Built (#232, P2 to P4).** A comment of the script that wraps is continued under its own text, after its two strokes and their space, and its last two words are kept on one row, so that no word is left alone on the last. In the Data place's grid a column of numbers is drawn with one count of decimals, the most any of its values has, each shorter value filled with zeros (`22.2` beside `40.41` is drawn `22.20`), in figures of one width, so that the points stand in line. A heading is aligned as its column: it was already so since the Data place was redrawn at 0.3.1 (right over numbers, left over text), and a test now holds it.

**Choices, mine to take.**

1. **Only what is drawn is filled.** A cell copied, searched or counted is the engine's own figure: `22.20` on the screen is copied as `22.2`. A test copies such a cell and reads the clipboard.
2. **The count is the most among the rows fetched so far,** which are those near the window and those passed on the way; it can only grow as more of a long frame is read, and then the column is drawn afresh with the longer count. It is not asked of the engine, which has no such figure of a column.
3. **What is not a plain number is left as written:** a missing value (`NA`), a number the engine writes with an exponent (`1.5e+12`), `inf`, and all text. A column of whole numbers gains nothing.
4. **A comment after code on the same line is left as it was:** it is the code's line, and a hanging indent would take the code with it. A comment set in is continued under its own words, further in.
5. **The last two words are kept together by how the line is drawn,** not by a rule of the browser for evening out a paragraph, which the two engines do not both have for text that keeps its spaces. A comment of one or two words has nothing to keep.
6. **Nothing of the script changes:** both are how a line is drawn, and what is typed into a comment goes where it is typed.

**Tests.** Unit: the decimals of a column (whole numbers; mixed; the ruling's own column; very large and very small; missing values; text; no value changed); where a comment is continued, and its last two words. Browser, both engines (`polish.spec.ts`): a long comment at 1,024 pixels, every row after the first beginning under its words and the last row holding its last two; a comment set in; six widths from 1,024 to 1,440; the script unchanged, and written in; `wage` and `hours` with one count of decimals and every point at one place; `year` with none; the headings' alignment; a cell drawn with a zero added copied without it.

**The routine of step 12.** Every part before the unit tests passed; one unit test of zip files then ran out of its five seconds, the machine being busy with a trial of the engine I was running beside the routine (the sample's figure, for step 13). The unit tests were run again alone (724 passed), then every browser test (1,036 passed in both engines, four skipped by design), and the nine checks of the address. From here nothing is run beside the routine.

## 3 December 2026: release 0.3.2, step 13: the polish, second part

**Built (#232, P6, P8, P9, P10).** **Plots, with no plot to show,** has one state in the middle of the place: the plot's picture, "The last run drew no plot.", "A plot is drawn when a statement ends in one.", and which scripts of the project draw one ("In this project plots.zeff draws plots."), each with a button that opens it; before any run it says so instead. **Headings and short lines wrap evenly,** never one word alone on the last row: every heading of the app, the front page's three facts, and each entry's line of the projects screen. **In dark, Paper's page has a soft shadow** under it. **The sample paper's figure** is drawn by the layered plot with see-through points, its fitted line kept as a second layer. **The whole label of a note cut short** is shown under it while the pointer rests on the note or the keyboard is on it.

**For the owner to read: the sample's figure has lost its band.** The figure as it was (`scatter(educ, lwage, fit: linear)`) drew the fitted line with a grey band, the 95% confidence interval of the line, and said so under the axis. The ruling asks for see-through points with the line kept, and the line is kept; but the layered plot of Zeff 0.9.0 has no layer that draws such a band from a fit, so the new figure has the points and the line and no band. To keep the band the script would have to work out the interval itself (some six lines of algebra in a sample meant to be read at a glance), or the figure stays as it was. Built as ruled; his to say if the band matters more than the see-through points.

**Choices, mine to take.**

1. **Which scripts draw a plot is read from the scripts as written, by the engine's own list:** a script draws one where a statement of it calls a function of the engine's plot package that begins a plot (called on a frame or a result, not on a plot) and does not hand the plot to a file with `export` or `save`. The engine reads each script's statements; nothing is run. The script whose run drew none is not named.
2. **While Plots has no plot it offers no side pane and no row of plot controls:** at 0.3.1 the pane beside it still said "No plot is shown.", a second line for the same thing.
3. **Even wrapping is the browsers' own** (`text-wrap: balance`), which both engines have for a block of a few lines. The front page's facts were set as running text inside their item and are now blocks of their own, which the rule needs.
4. **The sample's line is drawn from the fit itself:** the script fits `lwage ~ educ`, takes the two coefficients, and draws the line between the least and the greatest schooling of the year. The sample's script is nine lines longer for it, in plain statements a reader can follow.
5. **The figure kept with the sample is the engine's own, written afresh** by the test that holds it byte for byte (`sample.node.test.ts`, with `ZEMP_KEEP_SAMPLE_PAPER=1`). The sample paper's PDF has another digest for it, and the three places that hold it hold the new one: the Paper module's own test of the file with no time in it, the browser's test of **Export PDF** (the same bytes in both browsers, and the same as the module's), and the reference with a time in it, **retaken from the desktop Typst 0.15.1** (the build kept from the trial of 0.3, in the handbook folder) with the same command, fonts and time as on 27 November: the desktop's file and the module's are again the same, byte for byte.
6. **A note's whole label is put on the page, not in the script's line,** as the run key's words are; it is shown only where the note is cut, and goes when the pointer or the keyboard leaves. A note that is words alone, with nothing to unfold and no place to go to, is no stop of the keyboard and shows its whole label to the pointer.

**The outline that shows where the keyboard is, gone through** (#232, "not yet looked at"). Every screen was gone through with the Tab key, in both themes, by a script that lists each stop whose own element shows no mark of the keyboard (no outline, no ring, no change of ground): the projects screen (11 stops), Script (19), Data (59), Plots (27), Paper (9), Help (44). Found, and listed for the coordinating session as P11 onward, not built: (a) the console's field in the foot shows only its caret; (b) the field **Keep rows where** in Data's row shows only its caret; (c) in Help's Topics pane the three headings that fold (**Packages**, **Errors and warnings**, **Using Zemp Lite**) show no mark; (d) the edge between Help's left pane and the page, which the arrow keys move, shows no mark. Every other stop shows one. (A mark drawn on what holds a field, and not on the field, is not seen by the script; (a) and (b) were checked by eye: neither has one.)

**Tests.** Unit: which functions begin a plot, by the engine's index; a statement that draws one, that hands it to a file, that names one in a comment or a text; the scripts of a project, and the sentence. Browser, both engines (`polish-two.spec.ts`): Plots before a run and after a run that draws none, its one state in the middle, the scripts named, no pane and no row, the button opening the script; the projects screen's entries and headings and the front page's heading and facts at 1,024 pixels, each asking for even wrapping and none ending in one word; Paper's page in light and in dark, its shadow wide and black under a white page; the sample's script and its figure (a thousand points at a quarter's strength in one layer, one straight line in the next), and Run in Paper writing it again; a long note by the pointer and by the keyboard, a short one showing nothing.

**The routine of step 13.** Its first run stopped at the Paper module's own tests, which hold the sample paper's PDF by its digest in two more places than the browser's test: they were given the new digests (choice 5), the one with a time in it retaken from the desktop Typst. The routine was then run whole and is green: 731 unit tests, 1,048 browser tests in both engines (four skipped by design), and the nine checks of the address.

## 3 December 2026: release 0.3.2, step 14: the note's dot, and the favicon

**Built (#247, K5 and K3).** A small round dot, seven pixels across, stands before each note in a colour for the kind of what its statement made: plum for a frame, olive for a table, pink for a fit, orange for a plot. The note's words still say the kind, so it is never told by colour alone; the dot is not read aloud. A result that is none of the four (a number, a text, a list, nothing) has no dot. The favicon is the mark in the logo's cobalt: a scalable picture, which has its dark colours where the browser asks for them, and the same mark at 32 and at 16 pixels; every page of the site names the three.

**Choices, mine to take.**

1. **The four colours** (`src/theme/tokens.ts`: `dot-frame`, `dot-table`, `dot-fit`, `dot-plot`), light and dark: plum `#8b3fa0` and `#dba0ee`; olive `#667a00` and `#c3d45a`; pink `#c2317a` and `#ff8fc0`; orange `#c2540a` and `#ff9d5c`. They were chosen from twelve candidates as the four that stand furthest, in both themes, from each other and from the accent, the teal of a function's name, and the colours of in sync, a warning and an error. Held by a test: each pair at least 20 apart by the measure of colour difference the eye's own scale gives (CIE L\*a\*b\*; the least here is 23), and each at 3 to 1 or more against the note's grounds, which is what a mark that is not text needs.
2. **The kind is the engine's own name of the type:** `Frame`, `Table`, `Plot`, and any type whose name ends in `Fit` (`RegFit`, `GlmFit`). A statement that drew a plot has the plot's dot however it is typed.
3. **A dot is told by its place as well as its colour:** it stands only before a note, and a note's words follow it.
4. **The two fixed sizes are drawn from the scalable picture by a tool** (`tools/favicon.mjs`), in the light colours on a clear ground, and kept in the repository; a browser that takes a scalable picture is given that one, named last, and shows its dark colours in a dark window.
5. **The favicon asks for nothing:** it is a file of the site's own, with no address in it.

**Tests.** Unit: a note's kind from its type, and none for the rest; the four colours, apart from each other and from the accent, the teal and the three colours of state, and seen on the note's grounds, in both themes; the favicon's points as the logo draws them, its colours the logo's in both themes, its two pictures of 16 and 32 pixels, and every page naming the three. Browser, both engines (`dots.spec.ts`): a script that makes one of each kind and three things that are none, each dot's size, roundness, colour and place before the words, in both themes, the words unchanged; the Scratch project's own script (two frames, two tables, three fits, two plots); the page's three names of the icon, each file served as what it is said to be, the pictures' sizes, and the page of what is counted.

## 3 December 2026: release 0.3.2, step 15: Using Zemp Lite and its pictures; the specification's copy brought to Zeff bd232f09

**Built.** Twelve of the fourteen pages of Using Zemp Lite say the app as steps 3 to 14 left it, and the fourteen pictures are taken afresh by the picture suite. _Running a script_ says where **Run** and **Check** stand, that the keys run the script from every place and how a run is stopped where there is no **Run**, has a section of its own for one statement at a time (the cursor moving on, the new empty line after the last statement, the key in its box at the line's end, `Run the statement and stay`), and describes the foot: its four lights and what each sentence says, the run's facts, the warnings and the error that go to their line, the engine. _Keyboard shortcuts_ gains ⇧⌘E, ⌃Space with the keys of the list, what ⌘↵ now does, and the closing of brackets with its command. _Finding help_ gains a section, **As you type**, on the list of names, its panel and the usage under the line. _The notes_ says the dot and its four colours, a cut note read whole, and where **Fold all** stands. _Getting started_, _Commands_, _The Data place_ (one count of decimals), _The Plots place_ (its empty state), _Papers and PDFs_, _Projects, scripts and files_, _Exporting and opening a project_ and _Reporting a problem_ are brought to the same. No page names a control with an ellipsis: the check of names reads them at every build.

**Choices, mine to take.**

1. **A menu is named with its sign, as the screen names it:** **Projects ▾** and **Export ▾**, not **Projects**.
2. **⌃ is written for the Control key itself,** with one sentence at the head of _Keyboard shortcuts_ saying so, because the app's own foot and its list of commands write ⌃ with the backtick on every computer and the ruling writes ⌃Space; "Ctrl" on that page stays what takes the place of ⌘ on Windows and Linux. The console's key is therefore written with ⌃ there, where it was written with Ctrl.
3. **The foot is described in words, and only what stands on the screen is given as code:** `results out of date` and `Running`. The standing rule of 24 November holds every piece of code in a page to the app, and a sentence with a run's number and its clock cannot be held; a made-up example would be the one piece of a page no test reads.
4. **Three commands are listed only while a run goes or once there is one** (`Stop the run`, `Run: what the run said`, `Run: the run's facts`), so the test that looks for a page's commands in a fresh project cannot find them. They are held by two scenes of their own, in which each is typed in ⌘K and found under its name.
5. **Where ⇧⌘E is not given** (Edge; Firefox off the Mac), the pages say so and name the command that does the same. The list of browsers is still to be confirmed by hand at step 16.
6. **The words under three pictures** say what the pictures now show: the row and the foot, the command that stays, the dot.

**The specification's copy** is brought to Zeff `bd232f09` ("Warn when margins takes a slope through a term that jumps"), each file taken from the commit itself and compared byte for byte. Four files differ from the copy of step 1: the register of open decisions (#257 as amended, and #297 to #300), and three of the engine's own (the Engine Specification, the Language Reference and the catalogue of functions, for work of Zeff after 0.9.0 that this app does not yet carry). Nothing in them asks more of 0.3.2 than is built.

**Tests.** Unit: the page of keys held to the tests that press its keys, with the three new ones (⇧⌘E, ⌃ with the backtick, ⌃Space); every piece of code of every page held, with the new entries. Browser, both engines: every control a page names is on the screen by that name (`using-controls.spec.ts`); what the pages quote is on the screen, with the two new scenes (`using-engine.spec.ts`); the two pages whose controls and keys are listed one by one, with the new ones (`help-using.spec.ts`). The pictures' suite, 14 of 14.

## 3 December 2026: release 0.3.2: the list's foot says how many match what was typed

**Raised by the owner, in use.** He typed `d.va`, read "3 of 70 methods" at the list's foot, and asked how to scroll to the rest: he took it for the first three of seventy. The coordinating session put other words to him, he said "Yes, pass it on", and they were passed here for 0.3.2 as the finish of #262's look; the register is not changed.

**Built.** After a dot, with letters typed, the foot says `3 match "va" · 70 methods in all`, and for one, `1 matches "va" · 70 methods in all`; the letters stand in straight quotes as typed. With nothing typed it says `70 methods`, as before. A record's fields still come first: `2 fields, then 1 matches "s" · 2 methods in all`.

**Choices, mine to take.**

1. **A record's fields are no longer counted among its methods.** The whole count was every row of the place, fields with methods; it is now the methods alone, as the sentence says.
2. **Where the line has no room for both, the keys give way whole.** The list is 300 pixels wide; a long word typed (`1 matches "variance_" · 70 methods in all`) leaves no room for "↑↓ · Tab or ↵" beside it. The keys then go to a second line of the foot, which is out of sight: the count is never cut for them nor drawn over them. The keys are said in Help.
3. **No other place is reworded.** At a statement's start and inside a call the foot gives one count ("7 names"). Data's "188 of 15,571 rows" stands beside the field that keeps rows and over a table that shows them all by scrolling, and says what it means there.

**Tests.** Unit: the sentence for several matches, for one, and after a record's fields. Browser, both engines (`completion-look.spec.ts`): the sentence after `recent.s`; and with `variance_` typed the count whole on its line, inside the foot, and the keys out of sight.

## 3 December 2026: release 0.3.2: two answers of the owner, passed on by the coordinating session

**The keyboard's outline** (step 13's four findings). The owner chose "Record for 0.4": they are P11 to P14 of #232, built at Zemp Lite 0.4, and none in 0.3.2.

**The sample paper's figure** (#232, P9). The owner chose "No band now; add alpha later": the figure stays as built at step 13, see-through points and the fitted line with no band, and its caption says "with the line of best fit" and names no band (read again today). The engine gains `scatter(alpha:)` at Zeff 0.11.0 (#301); the Zemp Lite release that carries that engine draws the sample's figure with `scatter(educ, lwage, fit: linear, alpha: …)` again, with the band and its caption back.

**The specification's copy** is at Zeff `30ee16a7`, which holds both (register commit `087a4541`): each file taken from the commit and compared byte for byte; the register and the Language Reference differ from the copy of step 15.

## 3 December 2026: release 0.3.2: GitHub's check of steps 12 and 13 failed at three tests; one was a fault of the app

**What happened.** GitHub's check of the commit of steps 12 and 13 (`a31d289`) failed at three browser tests, each in one engine, none of them a test of those steps, and all three passing here. What each page held when it failed was fetched from GitHub's own record of the check and read.

**1. Stop pressed at the start of a run was lost (the app's fault, there since 0.2).** `run-key.spec.ts`, Chromium: Stop was pressed and the run went on. A run is first made ready: what was typed last is stored, the engine is brought in step with the files, and for a statement run alone the script is checked and what it needs is asked. Until then the run is not the engine's. Stop pressed meanwhile found no run in the engine, ended the engine's worker, and stopped nothing: the run then began in a new worker. On a slow machine that moment is long; a person who presses Run and at once Stop would meet it on any. **Mended:** Stop pressed while a run is being made ready is remembered, and the run does not begin (`Session.run` asks at the last instant before the engine is asked; `NOT_BEGUN`). Results that were on the page stay; the worker is not ended. From then on Stop goes through the engine as before. The fault became visible at step 11, where the test began to wait for the foot's word "Running", which is said from the first instant, where it had waited for the statement's note, said by the engine.

**2. The list read before it was placed (the test's haste).** `completion-look.spec.ts`, WebKit: the editor puts a new list on the page and places it a moment after; until then it is far above the window at its left edge, and "visible" to the test. The test of the placement fault read where the list stood in that moment: 188 pixels from the cursor, which is the cursor's own distance from the window's left edge. It now waits until the list is placed. The app was right.

**3. The page's size read before it was fitted (the test's haste, a test of 0.3).** `whole-03.spec.ts`, WebKit, dark: the stops of the Tab key in Paper were read while the page was still being fitted to its pane, the two panes beside it having just opened; for that moment its size was the least there is and **Smaller page** could not be pressed, so it was no stop. The test now waits until it can be. The app was right.

**No test was weakened.** Each of the two waits for the thing it then reads, and reads the same as before. **A test added** for the first: Run and Stop pressed in one turn of the page, before any answer of the engine or of the browser's storage can come; the run is not going, nothing was printed, and the next run runs. It was run once against the old code and fails there in both engines. Unit: a run stopped before it began asks the engine for nothing, and the question is put after the engine holds the project.

## 3 December 2026: release 0.3.2: a run takes away the list of names and the usage under the line

**Raised by the owner, in use** ("completion box still showing after execution"), reproduced by the coordinating session and passed here for 0.3.2: after `y2019.su`, Tab and ⌘↵, the usage of `summary` stayed open over the head of the new result until the cursor moved.

**Mended.** As a run begins, by ⌘↵, by a click on the run key, by **Run**, by ⌘⇧↵ or from ⌘K, the editor closes the list of names and the usage under the line. It is done once, as the run begins: what is opened while a long run goes is left. (The usage went when the cursor left its line; after the last statement the cursor goes to a line that is added, which the usage followed as it follows typing.)

**Tests.** Browser, both engines (`completion-look.spec.ts`): the usage open after Tab, gone after ⌘↵ and still gone when the result is drawn; the usage and the list open inside a call, gone at ⌘⇧↵; the usage open, gone at a click on the run key.

## 3 December 2026: release 0.3.2, step 5 amended again: the view keeps the cursor's line

**The owner's ruling** ("also afterexecution view should follow the cursor in the next step"; offered the choice, "Keep the cursor's line in view"), entered in the register as an amendment of #257 at the Zeff commit `3999df75` and read there. After ⌘↵ or a click on the run key: where the result and the cursor's new line both fit, the view scrolls just enough to show the result's last line and the cursor's line under it; where they do not, the cursor's line is put near the foot of the place with as much of the result over it as fits, its end showing; where both are in view it does not move. The cursor's line is never left out of view. **Run the statement and stay** shows the result from its start, as before; **Run** of the whole script does not move the view.

**Choices, mine to take.**

1. **What must fit is from the statement's first line to the cursor's line,** with 12 pixels of room above and below. Where comments or blank lines lie between the result and the next statement, they count: the cursor's line comes first.
2. **Near the foot is 24 pixels of room under the cursor's line.** The move is made at once, not drawn out, as before.
3. **Where they do not fit and the cursor's line is already in view,** the view still goes to put that line near the foot: it shows more of the result.
4. **Where everything stands is now asked of the editor itself,** which knows the height of every line and result of the script whether drawn or not. Until now the lines were counted on the page, and the editor draws only the lines near the window: in a script longer than a few screens the wrong line would have been measured. Found in the reading for this amendment; no test had a script long enough.

**Tests replaced, by the ruling.** The two browser tests of the view (`run-on.spec.ts`) held the rule of 30 November (the statement near the top under a tall result; "the view stayed with the result"). They now hold the amended rule: the owner's case of 30 November run through to the last statement, the cursor's line in view each time and near the foot where the result is tall; a result of thirty lines, the cursor's line near the foot, the result's end over it and its start above the window; **Run the statement and stay** on the same statement, the statement near the top and the start of the result showing; the whole script. Unit: seven cases of the new rule, and the old rule where the cursor stayed.

**Help.** _Running a script_ says where the window goes. _Keyboard shortcuts_ says plainly that ↑ in the console line brings back the statement typed last (asked for with #302).

**Also passed on, for Zemp Lite 0.4** (#302, decided by the owner): a searchable history, ⌃R in the console line, of the statements run in this window. Noted in the progress record.

**The specification's copy** is at Zeff `f012b313`, which also holds #303 (a bar over a paper's source, decided by the owner for Zemp Lite 0.4 and noted in the progress record): each file taken from the commit and compared byte for byte.

## 3 December 2026: release 0.3.2: a whole number's least and greatest, as the engine prints each alone

**Raised by the owner, in use,** and passed here by the coordinating session for 0.3.2 ("Yes, in 0.3.2"): in Data, with `female` selected, the line under the table read "min 0.000 · median 0 · max 1.000". The least and the greatest were cells of the engine's `summary` table, which prints every figure to three decimals; the median was the engine's print of the value itself.

**Mended.** For a variable of whole numbers (`Int`) the pane asks the engine two statements more, `frame.min(x)` and `frame.max(x)`, and shows what it prints for each: `min 0 · median 0 · max 1`. The same two figures stand in the variable's table of statistics and at the ends of its histogram. The mean and the sd stay cells of the summary (`0.483`, `0.500`); a median that falls between two values is as the engine prints it (`1020.5`). For a `Float` nothing changes. No figure is formatted by the app: each is still a print of the engine's.

**Not built, as told:** shares in place of the mean for a variable of two values or with value labels (#306, decided by the owner for Zemp Lite 0.4), and whether the engine's summary should print a whole number's least and greatest without decimals (#307, open, the engine's).

**Tests.** The kept prints (`tests/scripts/properties.json`) gain the two statements for `educ` and for `union`, each with what the released Zeff 0.9.0 command line printed for it today (`8`, `20`, `0`, `1`); the worker's native test runs all 28 through the engine, and the unit test holds the statements asked to them in order. The second kept file (`properties-kinds.json`) gains them for a serial number, written by the engine. Browser, both engines (`data.spec.ts`): for `female` and for `educ` the line's min, median and max are what the console prints for `wages.min(x)`, `wages.median(x)` and `wages.max(x)`, whole numbers; the mean and the sd are cells of `wages.summary([x])`, to three decimals; `wage`, a `Float`, is as it was. **Two expectations replaced, by the ruling:** the statistics of `educ` and of `union` in the Variables view held `8.000`, `20.000`, `0.000` and `1.000`; they hold `8`, `20`, `0` and `1`.

**The routine of this mend.** Every part before the browser tests was green. In the browser tests eight failed in WebKit in one cluster and the run took twice its time: the Mac's display went off at 16:22, by the system's own log, and the failures fall in that stretch. The browser tests were run again whole and are green in both engines: 1,064 passed, 4 skipped by design.

**Also passed on, for Zemp Lite 0.4,** and noted in the progress record: #305 (suggested kinds of variables in the Variables view, with #266; the app works them out by the entry's rules until it carries Zeff 0.11.0, and then takes them from `suggest_kinds()`), and #306. **The specification's copy** is at Zeff `a44107ec`.

## 3 December 2026: release 0.3.2, step 16: the pre-release routine

**Done.** The whole routine is green on GitHub in both browsers on the last commit of the work (`3bfa3d4`) and on the one before it (`151812b`): 754 unit tests, 1,064 browser tests passed and 4 skipped by design, the ten samples identical, the engine 3,086.9 kB with its script and the Paper module 7,535.8 kB. Each of the two was sent to the trial address and then to the address, and all 18 checks passed at each (at the first, one at its second attempt). The notes are `docs/releases/0.3.2-notes.md`. The release itself waits for the owner's word.

**Measures, and how they were taken.**

1. **What the release added to the interface's own files: 7.0 kB packed** (279,936 to 286,939 bytes; every script, style and page of the built app but the engine, Typst and the fonts, each packed at brotli's highest setting). The build of 0.3.1 was made for the comparison from the tag `v0.3.1` in the session's scratch folder, outside the repository, with this tree's installed packages and built engine; the same count gave 279,936 for it, one byte from the 279,935 recorded at 0.3.1, which checks the way of counting.
2. **The first start is no slower than at 0.3.1.** At the address it is the network's time (0.92 s and 1.82 s at the last build; 1.22 s and 2.32 s at the one before). The two builds were also started on the owner's Mac in turn, three times each, by the address check's own clock: 0.33, 0.22 and 0.32 s for 0.3.1; 0.22, 0.22 and 0.22 s for this one.
3. **The ten sample projects were not read by eye again:** the engine is the one of 0.3, and the routine holds each to `zeff run`'s print byte for byte.

**The walk at the address** was made in the app's own browser pane at 1,280 pixels on the build of `151812b`: the front page, the Scratch project, ⌘↵ pressed through two statements, the list after `wages.va`, Tab and ⌘↵ on the last line. It is in the notes. The pane's own storage holds the line that was typed; nothing of the owner's browser was touched.

**Not done, and said in the notes:** the checks by hand, among them whether Edge and Firefox off the Mac in fact keep ⇧⌘E; the reader test (#230).

**The scratch folder** holds the build of 0.3.1 made for the comparison. It is outside the repository and is left for the system to clear: nothing is deleted by a command of mine without the owner's word.

**For the owner, at "Release 0.3.2":** nothing to decide. The release then sets the version to 0.3.2 in the seven places that carry it, makes the pictures that show the version again, tags `v0.3.2`, pushes, and publishes the GitHub release with the notes.

## 3 December 2026: release 0.3.2

**Released, on the owner's word ("Release 0.3.2").** The version is 0.3.2 in the seven places that carry it; the commit is "Release 0.3.2", tagged `v0.3.2` as `v0.3.1` was (a tag on the commit, with no message of its own), and the GitHub release carries the notes and is marked a pre-release, as every release of the preview is.

**At the release.** The tree was clean and `v0.3.1` tagged; GitHub's check of the commit before (`19bb66e`) was green in both browsers and that commit had passed all 18 checks at the trial address and at the address. On the release's own tree the whole routine is green on the owner's Mac in both browsers: 754 unit tests; 1,064 browser tests passed and 4 skipped by design; the ten samples identical; the nine checks of the address passing against the built app. The routine's first run stopped at one unit test, the one that times every example of Help: one example (`export`) took 1.8 s while the Mac was busy with other work, its load three times the usual. Nothing printed wrongly. The unit tests run again alone all pass, in 7.5 s, and the browser tests, which the routine had not reached, were then run whole.

**The pictures.** Made again after the version was set: eleven of the fourteen changed, for the version they show or a time of day.

**The functions' catalogue** (`docs/spec/zeff_functions.csv`) has no status to update for this release: it ships no function, and the file here is a copy of the Zeff repository's.

**The specification's copy** is at Zeff `f1536203`, each file taken from the commit itself and compared byte for byte.

**The registers** are reviewed in the notes ("For the coordinating session: the registers"): every decision placed at this release is built; #298, #300 and #302 to #306 are decided for Zemp Lite 0.4, with P11 to P14 of #232; R4, R11 and R13 are as they were.

## 3 December 2026: after release 0.3.2: GitHub's check of the release's commit, and the address

GitHub checked the release's commit (`f603efa`) twice, the branch and the tag, and both passed in both browsers. The build was then sent to the trial address and to the address, and all 18 checks passed at each; the first start at the address was 1.60 s and 1.94 s. The address shows 0.3.2 (read there in the app's own browser pane). Nothing failed and nothing was run again.

## 3 December 2026: after release 0.3.2: open decision #313 noted for Zemp Lite 1.0

The coordinating session passed on the owner's decision #313 (larger screens, each way with Classic in Settings; the Zeff register at `dccb9d84`), with his words "Record and pass on after release of 0.12.0". It is not 0.4's: the release plan has no Zemp Lite release carrying Zeff 0.12.0, so it is built after Zeff 0.12.0 is released, for Zemp Lite 1.0. **The choice:** it is noted in `docs/progress.md` under that release and nowhere else, and nothing is built. The copy of the specification here stays at Zeff `f1536203`: no release is open, and the copy is brought forward when the next one is planned; the entry is read in the Zeff repository until then.

## 10 December 2026: open decisions #377 and #376 noted for Zemp Lite 0.4

The coordinating session passed on two of the owner's decisions for the editor: #377, errors and warnings on the line (the Zeff register at `3503c858`), and the part of #376 that is Zemp Lite's, indenting as one types without formatting on save (the Zeff register at `f4c94252`). Both are for Zemp Lite 0.4, the next release. **The choice:** they are noted in `docs/progress.md` under 0.4 and nowhere else, and nothing is built; the copy of the specification here is brought forward when 0.4 is planned, and the entries are read in the Zeff repository until then.

## 11 December 2026: open decisions #184 to #186 moved to after 1.0 (#383)

The coordinating session passed on the owner's decision #383 (the Zeff register at `ea68d0ea`), with his words "yes, defer 184 and 185 to after 1.0". Searching the passes of a block (#184), opening a call or a pass by replay (#185) and the console line inside one (#186, which rests on #185) are no longer planned before Zemp Lite 1.0; their engine pieces (C24, C25, C27 and the change of each field from the pass before) leave Zeff 0.11.0. Still planned before 1.0: the error's trail through the script's own functions, **Run to here** and the loop inspector of #76, whose fields of each pass stay at Zeff 0.11.0. Item 16 of `docs/releases/0.2.md` and the list of what the margin editor gains before 1.0 (section 5 of the Zemp Specification, amended when 0.5 is planned) read with this change.

## 11 December 2026: open decision #384 noted for Zemp Lite 0.4 and 0.5

The coordinating session passed on the owner's decision #384 (the Zeff register at `fe8deeef`), with his words "Yes, record it": the app loads what a start needs first and the rest quietly afterwards. **For 0.4:** once the app has started and is idle, the Paper module and its fonts are fetched in the background, checked against the build's digests as now, and kept, so that opening Paper is immediate; nothing is fetched when the browser says the user is saving data or the connection is metered. **For 0.5, on Zeff 0.11.0:** the engine's browser build leaves the full help pages and the sample datasets out of its file, as files of the same build named with its version and digest; the app fetches them after the start, refuses one whose digest does not match the carried engine, keeps them for working offline, and a page asked for before its file has arrived says it is on its way. The messages, one lines, usages and names stay in the engine's file. Measured on 0.3.2: about 0.5 MB of the engine's 3.07 MB packed.

## 12 December 2026: release 0.4, step 1: the release opened

**The plan.** On the owner's word ("Start release zemp-lite 0.4. Show the plan first"), after the reading the rule for starting a release asks: `docs/releases/0.4.md`, 28 steps, committed as 6bc1da5 before any code. What the reading found and what it corrected in the coordinating session's draft are in the plan itself ("What the reading found", findings 1 to 9).

**The owner's answers ("Go", 12 December 2026).** A on all four questions of the plan.

1. **The Article template's face** is Libertinus Serif, with Libertinus Math, both carried by Paper under the Open Font Licence. New Computer Modern, which #124 names, is not shipped: it is under the GUST Font Licence, which the licence rule does not allow (recorded at release 0.3, step 2). The rest of #124's look stands.
2. **The theme's button on the front page and on the projects screen** becomes the same wordless sun-and-moon switch as the top bar's (#300, the point it left to this release).
3. **A variable's shares** (#306) stand in its card and in the summary column of Variables; the line under Data's grid counts the rows, as #266 has it.
4. **#193:** Copy as Zeff gives a diagram's dragged positions as `layout:` or `at:`, built with dragging at Zemp Lite 0.5 (#350); nothing at 0.4.

**His way of working through this release** (12 December 2026): "Every step to be done as per my instruction as I select the engine". Each step is begun on his word, after he picks the model its line recommends.

**Done, step 1.** Version `0.4.0-dev` in the seven places that carry it (the two package files, the two crates' manifests and lock files, and the Paper module's list of dependencies). `docs/spec/` is the copy at the Zeff repository's commit 1d87c1c4, each of its ten files taken from the commit itself and compared byte for byte; five had changed since the copy of 0.3.2 (the two volumes, the catalogue, the register and the risk register). Nothing of the app changes.

**Choices, mine to take.**

1. **The version is `0.4.0-dev`, and the release's tag will be `v0.4.0`:** a crate's version must have three numbers, and every tag of this repository has them (`v0.3.0`). The plan's `0.4-dev` is corrected. The notes keep the name `0.4-notes.md`, as `0.3-notes.md` did.
2. **Zeff 0.10.0 is carried at step 2,** not after the app's own work as the draft had it: the engine is tagged, so every screen is built once, on the prints, help pages and plot calls that ship (the plan, finding 9.1).
3. **The engineering choices of the plan** (finding 9): #377's fix link is not shown until the engine gives the replacement as data, which the language server and the browser build of 0.10.0 do not; nothing formats a whole script in this release, the formatter's new rules being Zeff 0.11.0's; spelling's word lists are settled at step 23, and put to the owner there if none can ship; the memory budget of several runs at step 6; an edit's statement goes after the last statement that makes or replaces the frame the row shows, before any statement that reads it, with its tests at step 9; the habits of 0.3.2 kept (the address checked here before each commit, GitHub's check read before the next step, each green push sent to the trial address and then to the address).

**For the coordinating session** (also in the progress record). Section 15 of the Zemp Specification still holds row 0.4 of #267, here and at the Zeff head; #361, #366, #349 (as amended), #376, #377 and #384 say it is amended at this opening, under the freeze and logged in the Zeff repository's `docs/spec_changes.md`, which a Zemp session does not edit. Until it is written the plan follows #361. For the register: the four answers above (#193 decided; #300's open point; #306 read with #266; the Article template's face, an amendment of #124); and #377's fix link, whose engine part is a step of a Zeff release.

**The progress record** has release 0.3.2 folded into one paragraph, with what is carried from it.

**The routine.** Its first run stopped at one unit test, and the browser tests, run next, at three more in each engine: the four tests that hold the version on screen and in the build to the release's series (`version.test.ts`; `first`, `page` and `start` among the browser tests). Each named 0.3 and now names 0.4, as each was moved at the opening of 0.3 (08bc9f0); nothing else in them changes. Run again whole: 754 unit tests; 1,064 browser tests passed in both engines and 4 skipped by design; the ten samples identical; the nine checks of the address pass against the built app. The engine is still Zeff 0.9.0, so no measure changes.

## 12 December 2026: release 0.4, step 2: the worker on Zeff 0.10.0

On the owner's word ("Continue with step 2"). The engine is the released Zeff 0.10.0: tag `v0.10.0`, commit `80a8f9f7dcf79d2ac839c11dce7a7a01ba762a98`, carried as 0.9.0 was at release 0.3, step 3 (the pins moved, the released command line built, each kept output made again and read, the tests brought, the measure taken).

**The pins.** The nine pins of `worker/Cargo.toml` name that commit. The lock file was resolved again and compared with the engine's own: the engine's crates go from 0.9.0 to 0.10.0 and three of them are new (`zeff-identify`, `zeff-measure`, `zeff-publish`, the packages the release adds); no crate from anyone else is added, removed or moved. The toolchain stays 1.99.1, the engine's own.

**What the engine's changed interfaces ask of the worker** (its notes, breaking change 12).

1. **A plot is drawn in the theme its script gave it.** The engine's `svg_at` takes two more arguments, a theme and its form, light or dark; the worker gives neither, so a figure is what `export` writes, as before. Plots are shown as they were until step 5, which is where the app begins to choose.
2. **A run's list of plots says more,** as the engine's own host says it: `themed` (true only where the script itself calls `theme`), `mode` (`dark`, where the script asks the dark form) and the kind `diagram` for a causal graph drawn. The app's types carry the two new fields; nothing reads them yet.
3. **The app takes no scene.** The plan said "a scene of a diagram (`zeff_scene: 2`) taken by the app". Reading the code showed that the app has never read a scene: scenes belong to the engine's own browser interface, and the app's worker asks the engine for each figure as the SVG it writes. So a causal graph arrives as every plot does, and what is held is stronger than a version number: the figure the worker gives for the graph's statement is, byte for byte, the file the released command line writes for the same script (`tests/scripts/figures/diagram-figure-1.svg`), and a browser test draws the graph under its statement.

**Help: one function, one page, in the engine's words.** Zeff 0.10.0 does for itself what the app did at 0.2.3 for a name of several functions (#215): `zeff help summary` prints a chooser, `zeff help summary of a frame` prints one function's page, and the page's first line says which it is. So:

1. **The words are the engine's.** The index the worker gives carries, for every function, what it is called on (`called`: "of a frame", "of a plot", "of a result", "of a causal graph", "of a list", "of values"), from the engine's own `called_on`. The app's own rule for those words is removed. One reading changes: `quantile` of a distribution, which the app worded "of a distribution", reads "of values", the engine's word (see "For the coordinating session").
2. **Each function's page is asked for by name,** `summary of a frame`, and shown as printed; the app no longer cuts a print of two pages in two. The reader of a page takes "· of a frame" from the first line. The bare name still opens the app's chooser, a list set from the index like a package's page, which says the same as the engine's printed chooser and is kept because its rows open pages.
3. **`plot` is three functions,** the third the drawing of a causal graph, of the package `identify`. The chooser says "three"; the trail of the bare name reads "Packages › plot · identify › plot".
4. **A usage is the engine's line.** The index's `usage` is now the engine's `usage_text`, which writes a constant bare (`PI`) and a block as it is written (`dag { a -> b -> c }`); the worker's test holds each to the first usage line of its page.
5. **References are read by the engine's own lines.** 0.10.0 prints each reference of a page from a line of its own, its further lines set in, and marks no title with asterisks. The app's reader guessed where one reference ended by how an author's name opens; it now reads what the print says, which is exact (a standard cited by its number, with no author, was beyond the guess). A unit test holds this on every page that has references. No title is set apart any more, the engine marking none.
6. **Search lists the functions of one name in the engine's order of packages,** which is by tier, where it listed them by the package's name. For every name of 0.9.0 the two orders agree, so nothing that was shown moves; for `plot` it puts the plot of a frame and of a result before the drawing of a causal graph, as the engine's own chooser does. Left as it was, typing "plot" would have offered the causal graph first, because `identify` comes before `plot` in a dictionary.

**The counts,** each read from the released command line: 282 functions under 272 names in 14 packages (266 in 11 at 0.9.0; the new packages are `publish`, `measure` and `identify`), 5 shipped datasets (`engagement` is new), 154 explained codes in 12 families (148; the six new are Z0508, W0213, W0510, W0511, W0512 and W1009). Every page now has "Coming from R or Stata"; every page of `regress`, `glm` and the three new packages opens with "In brief", as most others now do.

**The kept outputs.** First the way of making them was proved: with the command line of 0.9.0 every kept file came out byte for byte as kept. Then each was made with the command line of 0.10.0 and every change read. 35 files are unchanged, among them everything a script prints (`*.stdout`), every check, `explain-W0201.txt`, the refusal of the specification's sample and the sample paper's table. What changed, and why:

1. **The note on rows dropped** names only the variables that had missing values ("26 rows with NA in lwage dropped", where it named two): the example's and the Scratch project's `stderr`, the two widths, and the same line in the two kept texts of the example as the screen shows it.
2. **Every figure,** the engine's fonts being new (Atkinson Hyperlegible Next): the example's two, the 21 digests of the showcase, the one-column figure in its three formats, the Scratch project's `schooling.svg`. With them the digest of the example exported as a PDF with its output, and the two digests of the sample paper's PDF, whose figure that is: the file with no time in it, held in three places, and the file with a time, which is the desktop Typst's. That one was taken again from the desktop Typst 0.15.1 (the program built at release 0.3), after the way of taking it was proved by making the old digest again from the old figure; the Paper module writes the same bytes, as before.
3. **Every line that names the engine:** the two manifests (`zeff = "0.10.0"`, the comment still at its column), the refusal of a project that names another engine, the console's two files, and the two reports, whose file names end in a digest that follows the version.
4. **The help:** `help-add.txt` (its wording, and a paragraph on accuracy); `help-summary.txt`, now the chooser; the two pages of `summary`, new files; the lists of the packages, now all fourteen and made with `zeff help package <name>`.
5. **`code-examples.txt`:** six lines for the six new codes.

The plan named two more changes of the engine's prints, a small estimate written to two significant digits and the interval of a ROC curve's area: no kept file of the app holds either (the script of the binary models binds its curve and draws it, and prints what it printed), so they change nothing here. They are in the engine's own samples, which hold.

All eleven sample projects of the engine run through the worker byte for byte, `causal_graph` among them; it is added to the browser's samples too.

**The breaking changes of the engine's notes (1 to 11), against what the app ships.** The three scripts of the Scratch project, the sample paper, the front page's example, the scripts the tests run and the code in Using Zemp Lite were searched for each: none gives `NA` where a variable is named, uses weights, removes a term from a range in a formula, calls `curve` without `type:`, exports a table with `size:` or `notes:`, indexes inside a formula, takes `ci` of a ROC curve, or defines a function by one of the eleven names the release takes. The 1,499 examples of the 287 pages that have any are run as Help runs them, and each prints what its page says. A project made on 0.9.0 is offered the move to 0.10.0 by the line of release 0.3, step 3b; the manifest it writes is the one `zeff new` of 0.10.0 writes, the comment keeping its column though the version is a character longer (tested from 0.8.0 and from 0.9.0).

**Tests.** Brought to the new engine, none weakened: 46 of the worker in Rust and 27 under Node, the unit tests, and the browser tests that name the engine, its counts, its lists or its pages. Added: the worker's list of plots with `themed`, `mode` and a diagram; a causal graph's figure held to the command line's file; the fixture's rule for "called on" held against all 282 functions; each of the 19 pages of a name of several functions; the references of every page; the order of a name's functions in search; a causal graph drawn under its statement in the browser; the third `plot` through the screens. One check of the worker was restated: a usage begins as its kind of thing does (a function `name(`, a constant its bare name, a block `name {`) and is the first usage line of its page, which is more than it held.

**Two things met on the way, and mended.**

1. **The line that watches the engine's size** in the browser tests stood at 3,100,000 bytes, a little above the engine of 0.9.0 (3,069,812 as it travels). The engine of 0.10.0, with three packages more, travels as 3,384,521 bytes, so the line is moved to 3,450,000, with its history written beside it. The limit itself is R4's, 5 MB, which the measure holds and which is far off.
2. **Two browser tests made a folder once and took it away after their tests;** run side by side, a worker given two tests of the file apart found the folder gone at the second. It showed once in this step's runs (a zip the test could not write), and is no matter of the engine: both now make the folder again where it is missing.

**For the coordinating session.**

1. **Two wordings of "called on" look like slips of the engine.** `quantile` of a distribution reads "of values": the rule looks for the word `Dist` and the type is written `Distribution`. A function of either of two fits (`RegFit | GlmFit`) reads "of values" too, where "of a result" is meant. Neither is mended here; the app shows the engine's words.
2. **The hover on `normal(0, 1).quantile(0.5)`** gave the page of a frame's `quantile`. Not looked into against 0.9.0.
3. **The worker does not use the engine's browser interface** (`zeff-web`'s `Engine`), though linking it brings its exports into the module (`methods`, `method`, `language`, `statements` and others): steps 3 and 4 may use them.
4. **Section 15 of the Zemp Specification,** the register's entries for the owner's four answers, and #377's fix link stand as recorded at step 1.
5. **The app's page "Finding help"** says that a few names are two functions. `plot` is three from this engine, and its chooser says so; the page's words are for step 27, which goes through those pages.

**Measured (R4).** The engine as it travels: 3,384,521 bytes packed at brotli's highest setting, of 17,532,883 (3,069,812 of 15,870,911 on 0.9.0), 10 per cent more, for three packages and sixteen functions more; by the measure of R4, with the worker's script, 3,402.3 kB of the 5,000 allowed. A cold start under Node: 61 ms of the 1,000 allowed (load 14 ms, a project opened and a one-line script run 47 ms). At an address on this Mac serving the built app: the first start 338 ms (the goal 2,000), the engine sent as those 3,384,521 bytes, a statement run alone 20 ms from the key to done, a plot drawn afresh in 102 ms, the first paper 830 ms. The Paper module is as it was (7,535.8 kB of 8,500): nothing of it changed.

**The routine.** Green here, whole, in both browsers: 89 native tests of the worker and the Paper module (46 of them the worker's against the released engine), 27 of the worker under Node and 8 of the Paper module, the two measures, the eleven sample projects identical, the 18 checks of the facts, 762 unit tests (754 at step 1), 1,068 browser tests passed and 4 skipped by design (1,064 at step 1), and the nine address checks against the built app.

**A slip of method, for the record.** The routine was run three times before it was green, and the first two stopped at the unit tests: a test that writes a zip of 66,000 files ran out of its five seconds, then others with a time limit did. Nothing was wrong with the tests or the code. The Mac was on its battery at 2 per cent and had slowed its processors; the same unit tests took 8 seconds or 29 from one run to the next. Half an hour went on looking for a cause in the tests before the battery was read. Once the charger was connected and the speed was steady, the whole routine ran green at the first attempt. No time limit was lengthened and no test changed for it. The browser suite, still running after forty minutes at its first attempt on the slowed machine, took six.

## 12 December 2026: release 0.4, step 3: the release's methods in the app

On the owner's word ("Continue with step 3"). Most of what the step names the engine of 0.10.0 brought with it, and step 2 carried: a `dag { }` block runs, its value is named `Dag` in the margin; a fit's `check` against it gives W0510 and W0511 at the check's line, in the margin, under the statement and in the foot's count; `g.plot()` is a figure under its statement and a plot of Plots, saved as any plot is; completion after `g.` lists a graph's methods from the engine's language server, and the usage stands under the line once one is taken; Help lists `identify`, `measure` and `publish` with their pages, whose examples run in the page, and the codes of 0.10.0 by family. Two things the app did not do, and does now.

**1. The editor reads a graph's block.** Its reader of Zeff's words read one line at a time, knowing nothing of what lines above opened. It now carries one thing from line to line: whether a `dag { }` block is open, counting its braces. Inside one, `--` is an operator (elsewhere `a--b` is `a - -b`, section 7.3, and is coloured as two minus signs); `latent` and `selected` are keywords at the start of a line of the block before a name, and names anywhere else (section 2.2: contextual words); every other name is a node, coloured in the main ink of code even before a bracket or a colon. The same reader colours code outside the editor (Help's examples and usages, a plot's statement in Plots), so each line of an example shown apart is given the state the lines above it left. The language server's semantic tokens would know this without the app's reading, and the reader's header still says they will replace it; they are not used yet.

**2. Completion inside a graph's block.** The engine's language server offers there what it offers at the start of a statement, every function (273 at 0.10.0), and nothing of the block: no function can stand in a graph, and typing two letters of a node opened a list of functions, Return taking one with its brackets. Inside a block the app now asks the engine nothing, and offers what the script says may stand there: the graph's nodes in the order first written (the word being written left out), and, where a line of the block begins, the block's two words, each with what it declares in the panel beside the list (from the table of section 7.3). Two kinds are added to the list's words for them, `node` and `keyword`. This is the app's reading of its own script, as the list's order already was, and offers no name the engine does not take there.

**Kept outputs.** `tests/scripts/figures/graph.zeff`, the graph of section 7.3 with a fit of `staff` checked against it and the graph drawn as `drawn`; `graph-one-column.svg`, `.pdf` and `.png`, what the released command line wrote for it with `export` at one column, made twice to the same bytes.

**Tests.** Unit: the reader across a block's lines (its links, its two words, its nodes, a block on one line, `--` outside a block, the sample script of the specification read with the state carried, its `latent` a keyword); the place in a block, the nodes and the two words offered, what is said and written of each. Browser, in both engines (`graph.spec.ts`): the step's graph typed, coloured, run, its warnings at line 11 and its drawing under line 12; the graph saved from Plots at one column in each of three formats, byte for byte the command line's file; completion inside the block and after `g.`, with the usage under the line; the page of `check` reached from the package `identify`, its example run in the page with W0510 at its line, `latent` coloured, the code opening its page.

**Left for later steps, as the checklist has them.** A new line inside a block keeps the block's indent, and `}` typed is not set back: indenting as one types is step 11.

**The routine.** Green here, whole, in both browsers: 766 unit tests (762 at step 2), 1,080 browser tests passed and 4 skipped by design (1,068 at step 2), the eleven samples identical, the measures unchanged (the engine 3,402.3 kB of 5,000, a cold start 62 ms), and the nine address checks against the built app.

## 12 December 2026: release 0.4, step 4: Help's methods and language from the engine

On the owner's word ("Continue with step 4"). Stage 2 of #211 as the engine of 0.10.0 gives it: the index of the methods (98 in 17 topics, #315) and the eighteen pages of the language (item 8), each page of either with its parts apart.

**1. Asked of the worker.** The engine's browser crate already exports `methods`, `method`, `language` and `language_page` into the worker's module; the worker wraps them under names of its own, as it wraps `explain` (`methodsIndex`, `methodPage`, `languageIndex`, `languagePage`), so that the four are tested natively with the rest and answered by the worker under types of their own (`methodsIndex`, `methodPage`, `languageIndex`, `languagePage`): the language server's answers are of type `language` already. A page is asked for by its name, its file name, or for the language a word it is found by (`NA`, `for`); a name neither has is the engine's error, shown as its sentence.

**2. A page set from its parts, not read from its print.** The reader of a function's print does not know a method's: its first line is a title of several words and its one line is indented under it. The engine gives every part apart, so the page is set from them (`help/methods.ts`): the title and its line, a label (`method · Causal graphs`, or `the language`), and the sections in the print's order with the print's headings, each only where the page has it: Call, What it is, Example, What it uses, Coming from R or Stata and See also for a method; What it is, Example, Rules worth knowing, Coming from R or Stata and Functions for a page of the language. Two kinds of block are added to the page: the functions a method uses (each a link to its page, the one of its name it is called on where the name has two, its line, and the options the method uses of it), and links to other methods by their titles. A method's example is an example of Help like any other: run as the page opens, with **Run**, **Reset**, **Copy to script** and **Try in the console**. A title that sets code apart (`` `for` loops ``) shows the code in the code's type without the backticks, in the page, the lists, Topics and the search; the trail and the history's buttons give its words alone.

**3. Where they stand.** Home's topics open with **Methods** and **The language**, each a card with its count, a sentence of Zemp's and a line of counts ("98 methods in 17 topics", "18 pages"); the cards are there only where the engine gives the indexes. Topics gains the two sections, in that order before Packages, as the design of 23 November 2026 has its five; the methods fold by topic, as the codes by family. Beside a method's page stand the methods of its topic; beside a page of the language, all eighteen. The methods' page lists them under their topics; the language's page lists its pages. Addresses: `#/help/methods`, `#/help/methods/<title>`, `#/help/language`, `#/help/language/<title>`.

**4. Search and F1.** The search looks through the methods by their titles and lines, and the pages of the language by theirs and by the words of the language each is found by, which count as names (`while` finds Repeating to convergence; `NA` finds Missing values). A title gets no forgiveness of a slipped key, as the app's own pages get none. Return in the field opens a method or a page of the language the field puts first. F1 on a word of the language that no function has (`for`) opens its page of the language: the engine's `help` now prints such a page plain, which the app would otherwise show as a terminal's text.

**5. A name, mended before it shipped.** The module was first called after the word "guides", and the edition check refused it: no module of Zemp Lite may be named as a dialog, a guide or a builder, which are Zemp Studio's. It is `help/methods.ts`, and nothing in it is a guide in Studio's sense: it sets the engine's pages, writing no Zeff.

**Tests.** Native, in the worker: both indexes, every method and every page of the language opened by its file name, one found by its name and one by a word, and an error for a name neither has. Under Node, the four messages (`worker.test.mjs`). Unit, on the engine as built for the browser (`help/methods.node.test.ts`): the two indexes; every one of the 98 methods and 18 pages opened, with the sections of its print in its order and its example line for line; the example of each of the 116 run as its page runs it and printing what the page says; the search finding a method by its title and its line and a page of the language by its words. Unit, on indexes written by hand: the addresses, the names of the new pages, the trail, the neighbours and Home's cards. Browser, in both engines (`help-methods.spec.ts`): Home's two cards with their counts and sentences and the list beside them; the methods by topic and the language's pages; Adjustment sets opened, its example run with the engine's `{ age }`, its functions, its table of R and Stata, its topic beside it, a function opened and Back; a method's See also; Missing values with its sections and its example run; F1 on `for`; the search finding methods by `causal` and a page by `while`, Return opening each. Seven browser tests brought to the two new cards and sections, none weakened: Home's panels and its look, Home's list On this page in two tests, Topics' sections and the sections again after a function's neighbours, and the search for `histogram`, which now finds the method Histograms and densities after its two functions.

**Measured (R4).** The engine as it travels: 3,385,212 bytes packed tight; by the measure of R4, 3,402.0 kB of the 5,000 allowed; a cold start under Node of 63 ms. The four wrappers cost the module nothing to speak of: the engine's pages were in it already.

**The routine.** Green here, whole, in both browsers: 782 unit tests (766 at step 3), 1,088 browser tests passed and 4 skipped by design (1,080 at step 3), 47 native tests of the worker and 28 under Node, the eleven samples identical, and the nine address checks against the built app. Its first whole run stopped on two things: the search for `logit` in `binary.spec.ts` now also finds the method Logit model, second after the function, and the test is brought to it; and a test of Return under a result failed once in WebKit and passed on its own and in the whole suite run again, a slip of timing under load, with nothing changed for it.

**For step 27.** The page "Finding help" should say that Help has the methods and the language, and that the search finds them.

## 12 December 2026: release 0.4, step 5: plots drawn in `screen`

On the owner's word ("Continue with step 5 and immediately after that step 6 and then stop"). Open decision #349, points 4 and 5, on the engine's part of it, which came with Zeff 0.10.0 (step 2).

**1. The worker chooses the theme, the app only says light or dark.** The worker's `plot_shown` (the message `plotSvg` with `screen: "light" | "dark"`) lays out a plot the engine kept: in the theme `screen`, in the form asked for, where the plot's script names no theme (the engine's own `themed`), and in the plot's own theme and form where it names one. With no `screen` it is `plot_svg` as it was, every plot in its own theme, which is what the script with its output (a page of print) still asks for. So the question "does this script name a theme?" is answered in one place, by the engine, and the app cannot get it wrong for a plot of a list, of a loop or of a causal graph. The answer says the theme, whether in its dark form, and `themed`; the app keeps the last two facts by the statement's line (`plotThemes`) for the viewer's panel and for Save.

**2. The switch turns a figure by asking again.** A figure is asked for with the app's form, and the dark form has a name of its own in the app's store of figures (`17@567x352@dark`; the light form keeps the name it had). When the switch turns, each figure on the page asks for the other form; the engine lays it out from the plot it holds, and no run is made (about 55 ms for the plot shown and the strip, here). The figure before stays in its place until the new one comes, as when a pane is resized.

**3. The place takes the figure's own ground.** The engine's SVG paints its ground itself (`<g id="background">`): white for a theme of print, `#15171D` for the dark form of `screen`. The frame a figure stands in reads that colour from the figure (`groundOf`) in place of being white always, so no edge of another colour shows while a figure of another size is on its way; until the first figure comes it has the ground of the app's form.

**4. After a statement run alone, the engine is asked too.** Until now a page of more than one run (after ⌘↩ on one statement) had its figures drawn by a run with an `export` after the script, so they would have come out in `journal`, on white, the moment a statement was run alone. The engine's last run is then of the text with the other statements blanked, which it knows is another text; so the app asks it as on any page, is told the run was not of this text, runs the text once and asks again, as it already did after a console line. One run, as before; the figures in `screen`; and a figure above a failing statement is now drawn here too. The run with an `export` stays only for a statement the engine holds no plot of its own for, and writes the plot's own theme.

**5. Save.** For a plot whose script names no theme the panel has, under the format, **In the theme**: `screen, as shown` first and `journal, for print` beside it. With `screen` the statement shown, the one copied and the one the save runs give the plot the theme before the `export` (`shape.theme(screen).export(…)`); with `journal` they name none, since `export` writes `journal` unasked. A file is always the light form: in the dark theme a line under the choice says so ("A file is written in the light form of screen."), as #349 has it ("`screen` in light"). For a plot whose script names a theme there is no choice: it is shown and saved in that theme. The panel's facts gain **Theme**: "`screen`, the viewer's: the script names none" or "`slide`, named in the script". The choice is the window's, not kept in the project's view file: it is the look of a file about to be saved, as the format beside it is.

**6. Everywhere a plot is shown.** Under its statement in Script, in the strip and the stage of Plots, in Compare, at the sizes of a page (a sheet in the dark form, in the dark theme), in a window popped out, and under an example of Help. A popped window now follows the switch of the window it came from (its own colours too, which it had only as they were when it opened). An example's figure is laid out in both forms when the example has run, because the worker's session for examples holds the last example alone: the switch then turns every figure of a help page at once, with nothing asked of the engine. The stored figures of the engine's help pages, and every file (`export` in a script, the script with its output, a paper's figures), are untouched.

**Not done, and why.** The widths are not rounded to whole millimetres any more finely than before: a place of whole pixels is given to the engine as millimetres to a hundredth, as `export` would be given it, which moves a line by a fiftieth of a pixel at most. A causal graph's nodes keep their own colours in `screen` (#365, the engine's).

**Kept outputs.** `tests/scripts/figures/screen-figures.sha256`: the SHA-256 of twelve files the released command line 0.10.0 wrote, six as the viewer shows them (the example's two plots and a causal graph, light and dark, at 150.02 by 93.13 mm) and six as Save writes them (`schooling` and the graph at one column, SVG, PDF and PNG), from `example-screen.zeff`, `diagram-screen.zeff` and the statements Save runs. The way of making them was proved first by making the kept `journal` files again with the same program, byte for byte.

**Tests.** Native, in the worker: a plot with no theme and a causal graph in `screen` light and dark, on the ground of each; equal to the figure of a script that names `screen` itself; `minimal`, `journal`, `screen` and its dark form named in a script shown as named, whichever form is asked; a word that is no form refused; a page too small. Under Node: the four plots of the example in both forms against the command line's digests, with nothing run; an example's plot in the dark form. Unit: the theme Save gives (a themed and an unthemed plot, each choice, and before the engine has said); the statement and the run that name it; the figure's name in each form; the ground read from a figure; the engine's calls with and without a form; and, on the engine as built for the browser, the six figures against the digests. Browser, both engines (`plots-screen.spec.ts`): the Scratch project's first script in both themes, in Plots, in the strip and under its statement, the switch turned with a plot shown and no run made; the showcase's 21 plots one by one, twenty in `screen` in both themes and the one that names `journal` on white; a script naming `journal`, `slide` and the dark form of `screen`; Save in the dark theme writing the light form, and `journal` beside it, each the command line's file; after a statement run alone; 1,024 × 768 in both themes. The older tests of a saved plot and of a saved graph now save both looks, each byte for byte (or by its digest); the pop-out follows the switch; Help's example figure turns with no example run again.

**Measured (R4).** The engine as it travels: 3,396.5 kB packed tight with its script 3,401.8 kB of the 5,000 allowed; a cold start under Node of 63.5 ms of 1,000. The layout in a theme was in the engine already; the worker's part costs nothing to speak of.

**The routine.** Green here, whole, at its first run, in both browsers, on battery power: 788 unit tests (782 at step 4), 1,100 browser tests passed and 4 skipped by design (1,088 at step 4), 48 native tests of the worker and 28 under Node, the eleven samples identical, and the nine address checks against the built app.

**For step 27.** The page "The Plots place" should say that a plot is shown in `screen`, light or dark with the app, unless its script names a theme, and that Save offers `screen` and `journal`; its picture is made again there.

## 12 December 2026: open decision #386 noted for Zemp Lite 0.4 and 0.5

The coordinating session passed on the owner's decision #386 (the Zeff register at `bb5c6ec4`), with his words "record decision 1 option A and decision 2 option A. Don't need to make any changes in "Plans", only applicable to zeff and zemp": a house style for what users read in Zeff and Zemp. **The look:** the pill labels, the small capitals above headings and the coloured bars down the side of boxes go (the front page's "Start" heading and its "desktop app" label, the place titles, the project tree, the Data and Plots viewers, the side bars of Paper's notes); each becomes a plain heading or a few words, and a note keeps a thin border on all four sides. The cards, colours (#244), fonts and logo stay. **The words:** a colon after a name and commas between facts in place of the raised dot; two sentences in place of a semicolon; one colon in a line at most; no sentence over 40 words; arrows in running text as words; "uses", "kept" or "stored", "built-in" and "fixed" in place of "carried", "held", "shipped" and "mended". No figure changes. **For 0.4:** the Using pages are written in the style at the step that revises them. **For 0.5, on Zeff 0.11.0:** the app's own screens and messages, in the same release as the engine's headings so that the two never differ, and the three places that find an engine heading by its raised dot (the plot heading in `src/output/run.ts`, the notes in `src/margin/notes.ts`, the column heads in `src/data/DataViewer.svelte`) moved to the colon. Plans, checklists and the working records, these notes among them, are left as they are.

## 13 December 2026: open decision #387 noted for Zemp Lite 0.5

The coordinating session passed on the owner's decision #387 (the Zeff register at `17c350fa`), with his words "A with C's column" and "Yes, record it": the Help place redesigned at 0.5. **The place:** a page is one column of about 700 pixels with "On this page" and See also at the right; the trail, Back and Forward in the row with the search field at its right; the index column at the left goes. The front is a search field and plain lists (Start here, the functions the open script uses, read lately, methods by topic, the reference). **Search:** / opens it from anywhere in Help; results as one types in a panel under the field, the kinds as words with counts, the list at the left and a preview at the right; ↑ and ↓, Return, ⌘Return copies the example, Esc. **Beside the script:** F1 opens or closes a column of 450 pixels (360 at 1,024) that follows the cursor: an error or warning on the cursor's line first, with its message, meaning and fix; otherwise the name under the cursor with its signature, one line, options (those the call gives marked "yours" with their values) and first example; on a blank line what it showed last. ⇧F1 or **Open the page** opens the page, which keeps the line it came from with **Back to the script**. State and width kept for each project. The fix button rests on #377's fix link; until its engine part is built the column gives the fix in words. The order of a page's parts stays open in #223. The mockup is in the owner's handbook, `zemp-lite-help-place-alternatives/help-place-chosen.html`.

## 13 December 2026: release 0.4, step 6: every script's latest run kept, in Plots

Open decision #298, points 1 to 5, as the owner's mockup draws it (`zemp-lite-plots-by-script-mockup.html` in the handbook). The engineering choices, each the build's:

**1. Where the runs are kept.** In two places, each holding what it alone can. The app keeps the latest run of each script in the window (what it printed, its plots' statements, the time and number of the run), beside the run the Script page shows. The worker keeps the plots themselves, the engine's own objects, for each script's latest run, so that a figure of any script is laid out at any size and in either form of `screen` with nothing run, as step 5 does for the last run.

**2. A run takes its script's place when it ends.** Until then the script's earlier plots stay in the strip; a run the engine refuses, and a check alone, replace nothing. **Run** on a script replaces that script's group and no other.

**3. A statement run alone joins its script's run.** After ⌘↩ on one statement the page holds that statement's results over the earlier ones, as before. Where another script ran in between, the statements run now are joined to the run kept of their own script, so that a statement run alone replaces its own plot in its script's group and takes none of the script's other plots away. This is for Plots alone; the Script page is as it was.

**4. A run made aside.** A figure of a script that is not the page's is sometimes not the engine's to lay out any more: the script was renamed, its plots were let go under the budget, or a statement of it was run alone. The app then runs the text of that script's latest run once more, aside (`aside: true` in the worker's `run`): the run keeps its script's plots and leaves the frames, the prints and the last run of the page exactly as they were, and its outcome lists no frame. Data and the console go on reading the script that ran last. One such run serves all the figures of its script.

**5. What is let go first when the memory budget is reached.** The plots kept are measured by the frames they are drawn from: 8 bytes for each cell (rows by variables) of every distinct frame, a frame that several plots or several scripts share counted once. They may hold a quarter of the memory budget a run has by default on the device (the smaller of 3.5 GB and half the device's memory, so 0.5 GB on a machine of 4 GB and 0.875 GB at the most), whatever the project's own `memory` says. Past that, the plots of the script whose latest run is the oldest are let go first, then the next oldest; the plots of the run just made are never let go, whatever they come to. A script let go keeps its group in the strip, for the app still holds its run: its figures are made again by a run aside when they are next asked for, which may in its turn let the oldest other go. Nothing is lost to the reader; the cost is a run. The frames of several scripts (#298, point 6) are step 7's, and will share this budget and this order.

**6. A plot's name.** A plot is known by its script and, within the script, by the name it had at 0.3.2 (its line and its order on the line). What `.zemp/views.json` kept at 0.3.2 for the order of the strip, the pins and the plot shown is still read and still matched. `plots.script` is added to that file (the script whose plots are shown alone; none for every script) with no rise of its version: a file without it reads as every script, and 0.3.2 reading a file with it passes it by. The rise is step 7's, with Data's part.

**7. The strip.** Groups in the order of the Project pane, each headed by its script's file name and the time of its run, the head held at the strip's left edge while its group passes under it. A plot is moved along its own group and not into another's. **‹** and **›** move the strip by its width less one picture, smoothly unless the reader asks for less motion, and each fades (to 0.35) and cannot be pressed where nothing lies further. The picture of the plot shown is brought into view, clear of its group's head; where the strip is too narrow for a whole picture beside the head (at 1,024 pixels), the picture's start is what is shown. The strip draws no bar of its own.

**8. After a run.** Where the plot shown is another script's, the first plot of the run just made is shown; where the menu holds another script alone, it turns to the script just run. A run that drew no plot changes nothing of what the place shows.

**9. The menu.** **Every script ▾** lists every script of the project in the Project pane's order, each with its count of plots and the time of its run, or "not run", or "no plot · ran 10:12". A script alone that has no plot gives the place a sentence saying so and a button, **Show every script**.

**10. A script edited since its run.** Its group is hatched in the warning colour and its head says *edited*; its plot, when shown, is at 0.55 under a line, "scripts/main.zeff has changed since this plot was drawn at 10:12.", with **Run main.zeff**, which runs that script as it stands, whichever script the page shows. The plot is never taken away. The pane's **Drawn** says "run 2 · 10:12 · script edited since".

**11. Renamed, moved, deleted.** A script renamed or moved keeps its run, its plots, their order, pins and figures under its new path, and its group moves to its new place in the order; the worker knew the plots by the old path, so the first figure asked for afterwards costs one run aside. A script deleted takes its run and its plots with it, in the app and in the worker; so does a folder deleted, for every script in it.

**12. The pane and the side menu.** The pane's **Line** gives way to **Script**, a link ("scripts/main.zeff, line 11") that opens that script at the statement whichever script was shown, and **Drawn**, the number and time of the run. The side menu says "23 plots of 2 scripts" where more than one script drew, and "2 plots of the run" as before where one did. **Clear** takes the run of the page's script; the other scripts' plots stay.

**Not done, and why.** The console's plots are not in the Plots place, as before ("the console's plots apart"); the mockup's menu line for the console and its count at the strip's foot are left out with them. The runs are the window's: a project opened again begins with none, as at 0.3.2. The thin rule at the left of the row belongs to the frame every place shares and is older than this step; it is left for the look of #386.

**Found on the way.** One older test of the Data place failed once in WebKit in a whole run of the routine, and passed six times of six alone: its first press, on **Variables**, was lost while the place's row was still being drawn, the race recorded on 3 December 2026. The Data tests now wait until the place says which frame it shows before their first press, as the shared helper already did. The engine declines to draw one plot of `plots.zeff` (twelve panels) at the size of a small picture and says so in its place, as at 0.3.2: 20 of that script's 21 small pictures are pictures. WebKit's test browser keeps nothing over a reload outside the tests of `kept.spec.ts`, so the test that the menu's choice is kept is there.

**Tests.** Native, in the worker (3): the plots of every script's latest run kept, each replaced by its own script's run alone; a run aside keeping its plots and leaving the last run's frames and prints; the oldest let go first under a budget and the run just made never. Under Node (1): the same through the worker's messages. Unit: a plot's name by script, and figures and themes forgotten script by script; the groups in the Project pane's order, one script alone, the menu's lines and counts; a script renamed, moved and deleted; a view file of 0.3.2 still matched; `plots.script` read and written; the side menu's count. Browser, both engines, `plots-scripts.spec.ts` (7): `main.zeff` then `plots.zeff` of the Scratch project, 2 and 21 plots both kept, the first script's figures drawn with nothing run, the pane's link and run, **Run** replacing one group alone; ‹ and ›; the menu; an edited script; a rename and a deletion, with Data still on the script that ran last; a statement run alone; the row at 1,024 by 768. In `kept.spec.ts` (1): the menu's choice kept with the project. The older tests of plots name the strip by its new label, and the test of every screen at 1,024 by 768 names an arrow as faint on purpose only while it cannot be pressed.

**Measured (R4).** The engine as it travels: 3,398.3 kB packed tight, with its script 3,403.7 kB of the 5,000 allowed (3,401.8 at step 5); a cold start under Node of 63.0 ms of 1,000.

**The routine.** Green here, whole, in both browsers, on battery power: 805 unit tests (788 at step 5), 1,116 browser tests passed and 4 skipped by design (1,100 at step 5), 51 native tests of the worker and 29 under Node, the eleven samples identical, and the nine address checks against the built app. Three whole runs stopped before it: one on the layout of a line in a test file, one on a rule of the lint about how a space was written, and one on the Data test above.

**For step 27.** The page "The Plots place" should say that the strip holds the plots of each script's latest run, group by group; what ‹, › and **Every script ▾** do; what *edited* means and that the plot stays; and that the pane names the script and the run. Its picture is made again there.

## 13 December 2026: release 0.4, step 7: Data, the values, and the frames of every script

**1. The frames of several scripts, one script's at a time in the worker.** Step 6's record said the frames of several scripts would share the plots' memory budget and its order. They do not: the worker holds the frames of one script only, those of its last run that was not made aside, as at 0.3.2. The app keeps, for each script, the frames its latest run made (their names and sizes), the text that run read and the run itself. When Data asks for the rows of another script's frame, the app runs that script's kept text once more, aside from the window's count of runs, and then reads the rows; one such run serves every page asked for meanwhile, and the engine's determinism (Engine Specification, section 8.3) gives the same frame. Why: a frame is the heaviest thing a run makes, often many times a plot; holding every script's would spend the budget the plots were given, for frames the reader rarely moves between. The cost is a run when the reader turns to another script's frame, and none when they stay with one script. A run of chosen statements and a console line set their script's kept text as the run did (a console line's composed after it), so that a frame made again is the one the reader saw.

**2. A frame named by its script.** A frame is known in the view file by its script's path and its name, on two lines, so that the two `wages` of the Scratch project are two frames. A name of 0.3.2's file (version 6), with no script, is matched to the frame of that name of the script shown in Script, then to any script's; written again, the bare name is dropped for the key. A script renamed or moved takes its frames' keys with it. The view file's version is 7; one of 0.3.2 opens with nothing lost (`src/data/frames.ts`; a unit test reads one).

**3. The heads, the card and Columns ▾.** A head says the type in words: *whole number* (`Int`), *decimal* (`Float`), *labelled* (an `Int` whose values carry labels other than the numbers themselves), *category*, *date*, *time*, *date and time*, *text*, *true or false*; any other type by the engine's own name. A column is as wide as its head in those words. The card opened by a head is, until step 8 rebuilds it, the card the Variables tab showed at 0.3.2, at 320 pixels at the grid's right, with **Show in Variables ›** and a × that closes it. **Columns ▾** is a list under its button, inside the window, that Escape or a press elsewhere closes, with the focus back on the button; the hiding is the view's alone, as before. To fit the row at 1,024 pixels, **Keep rows where** may shrink to 170 pixels and **Search the cells** to 96.

**4. The line under the grid.** It counts the rows and the columns shown; while rows are kept it says how many of how many and gives the statement that keeps them; until a head is pressed, and while no rows are kept, it says how a card is opened. It stands under the Variables tab too, so that rows kept are said wherever the frame is shown.

**5. The menu of frames.** The row's menu lists every script's frames under a heading of the script and the time of its run, in the Project pane's order; an edited script's heading is hatched and marked *edited*, and its frames are still listed and shown. The side menu counts the frames of every script, "12 frames of 2 scripts" where more than one script made them, as Plots counts its plots.

## 13 December 2026: release 0.4, step 8: Variables, the dictionary, and the card

**1. The dictionary's figures, every one the engine's.** The summary column asks the engine, after the script, one `summary` of every number (its mean and its sd, as the engine prints them, to three decimals), a `tabulate` of each variable of shares and of each category, the count of distinct values of a text, and the least and greatest of a date; they are asked again when the frame, the rows kept or the run change, as the card's are (`src/data/dictionary.ts`). The column says, for a number, "mean 28.424 sd 14.270"; for a category, its largest level and share; for a variable with value labels or of two values, the shares of #306. The dictionary shows the summary's mean and sd for every number, an identifier or the panel's time included: they are the engine's figures, and choosing another statistic for some numbers would be a rule of the app's own.

**2. The shares (#306; the owner's answer to question 3 of 12 December, A).** For a variable with value labels, or of two values as the engine counts them in its column's header (a category excepted), the shares are each value's share by its label, in the order of the codes, at most three and then "and N more", then the count of missing values or "no NA": every figure a cell of the engine's `tabulate`. They stand in the summary column of Variables and on the card, over its table of value labels.

**3. The five examples (#265).** The card asks the engine `v.select([x]).drop_missing([x]).distinct([x]).head(6)` and shows the first five values of its print, with "…" where there is a sixth: the first five distinct values that are not missing, in the order they first appear, by the engine's own reading of them.

**4. The statements that read a variable.** The card names the statement that made the frame (the line the menu gives) and those after it, in the same script, whose text names the variable as a word, comments and strings left out. It is a reading of the text, not of the engine's analysis: a statement that reads the variable through another name is not found, and one that names it for another frame is. The engine says nothing at 0.10.0 of which variables a statement reads; the reading is enough to lead the reader to the lines, which is all the card does with them. Each line is a link to it.

**5. What stays and what goes.** The Variables tab is the dictionary, with the card at its right; the list of names with their boxes and **‹ All variables** go, their boxes to **Columns ▾** (step 7). The card keeps the facts, the distribution and the numbers it had (the numbers now tiles, three to a row), and gains the shares, the five examples, the missing values in words and the script's lines; **Hide from the grid** goes to **Columns ▾**. The role of a variable in a panel is read from the frame's header ("panel worker × year"). The chips are All, Numbers (whole numbers and decimals without value labels), Labelled, Categories and With missing; Find matches names and labels, and marks the match.

## 13 December 2026: release 0.4, step 9: edits in Variables, written as statements

**1. Where an edit is made, and how it begins.** The card is one card in both tabs (#266), so it is edited in both: a line under its label, "Edit", offers **Name**, **Label**, **Value labels** (a whole number of few values, labelled or not), **Type** and **Levels** (a category whose levels the engine lists, at most 24). In the dictionary the label, the type and the values of a row begin the same edits, and open the card for them; they are not stops of the Tab key, which reaches every edit through the card, so the dictionary keeps one stop a row. The row being edited says "editing". Another variable, another frame or the card closed ends an edit with nothing written; Escape and **Cancel** end it. An edit is kept from one tab to the other, as the card is.

**2. The statements (`src/data/edits.ts`).** Each binds the frame again under its own name: `let wages = wages.rename(gross = wage)`; `let wages = wages.label(wage, "Hourly wage")`; `let wages = wages.label(female, [0 => "man", 1 => "woman"])`, every code of the variable; `let wages = wages.add(educ = educ.to(Float))`; `let wages = wages.add(industry = category(industry, levels: [...]))`, the levels in their new order, with `ordered: true` where it is asked. A text is written as a Zeff string with the escapes of section 3.2. An edit that changes nothing, a name that is no identifier or that another variable has, and a value left without its label write no statement: the card says why in the statement's place, and **Add to script** and **Copy** wait.

**3. The types offered** are those the language converts to (Language Reference, section 3.7, checked on the engine of 0.10.0): from Int, Float, Bool and Str; from Float, Int and Str; from Str, Int, Float, Bool, Category and Date; from Bool, Int, Float and Str; from Category, Str and Int; from Date, Str. No other is offered, so no statement is written that the engine refuses.

**4. What `add` does not carry.** On the engine of 0.10.0, `add(educ = educ.to(Float))` makes the variable anew, without its label, its unit or its value labels. So a type or a set of levels is written with the label after it where the variable has one, `.add(educ = educ.to(Float)).label(educ, "Years of schooling")`, and the dictionary keeps what it said; the unit and the value labels cannot be written back (no function sets a unit), and the card says so under the statement: "add makes the variable anew: its unit (years) is not carried." Whether `add` over a variable of the same name should keep its label and unit is the engine's question, passed to the coordinating session.

**5. Where the statement goes (the plan's finding 9.9).** The script is read as it now stands, by the engine's own division into statements, not as it stood at the run. The statement goes on a line of its own after the last line of the last statement that binds the frame's name with `let`: after a chain's last line; after the frame made again later; and after an edit added before it, so edits stand in the order they were made. Statements above that place that read the frame read it as it was, and the card counts them ("One statement above it reads wages as it was"). Where no statement of the script binds the name (a frame made at the console line, or a script since rewritten), the statement can be copied and is not added. For a new name the card names the lines after that place that still say the old one, by the reading of step 8.

**6. Add to script is an ordinary edit.** It is written through the editor, as **Copy to script** in Help and ⌘↵ on the console line are, so undo takes it back; the script is shown at the new line, with the cursor at its end, and nothing is run. The results under the script go stale as after any edit, and the frame changes when the script next runs. **Copy** says "Copied" only where the browser let the text be copied.

## 13 December 2026: release 0.4, step 10: suggested kinds

**1. What is asked, and of what (`src/data/kinds.ts`).** A variable is asked of only where it carries nothing: no label, no value labels, no Category type and no measurement level; and the unit and the time of a panel already declared are asked nothing, since they carry their part in it. Of each the carried engine is asked, after the script and of the whole frame whatever rows the view keeps: its values that are not missing (`f.select([v]).drop_missing([v]).n_rows()`), its distinct values (the same with `.distinct([v])`; `n_distinct` counts NA as a value, so it is not used), for a number `f.min(v)` and `f.max(v)`, and for a text how many of its values read as a date (`.add(v = to(v, Date)).drop_missing([v]).n_rows()`). A second round counts the distinct rows of each pair of a unit and a time, at most eight pairs. The app computes no statistic of its own: every figure is the engine's, as it prints it. The counts are asked when the dictionary or a card is shown and again when the run changes, never while a script only stands open.

**2. The rules, as applied (#305, point 2).** Yes / no: a number, Int or Float, of exactly two values, 0 and 1. A code: whole numbers of more than 50 distinct values that are exactly 1 (or 0) up to their count, with no gap. Dates held as text: a text whose every value that is not missing reads as a date. A category: a text of at most 50 distinct values; by the letter of the rule a text of one value is one too. A panel: a unit (a code or a text) that repeats and a time (a Date, or whole numbers from 1800 to 2100), each with no missing value, whose pairs are as many as the rows; the first such pair in the order of the columns. The panel comes first, so its unit is called "panel unit" and not "a code", and its time is never read as a measurement; then yes / no, a code, dates, a category, each variable given at most one. Anything else is a measurement and is given none, and its card says what was seen ("13 whole numbers from 8 to 20: it reads as a measurement").

**3. The statements.** Yes / no: `let w = w.label(female, [0 => "no", 1 => "yes"])`. The engine of 0.10.0 refuses value labels on a Float (Z0401, "value labels name the codes of an Int variable"), so a 0/1 column stored as Float is written `let w = w.add(x = to(x, Int)).label(x, [...])`. A category: `let w = w.add(industry = category(industry))`. Dates: `let w = w.add(d = to(d, Date))`. A panel: `let w = w.panel(unit: worker, time: year)`, the same on the card of each of its two variables. A code is given no statement: nothing is wrong with it as a number, and the card says to write `category(firm)` where a model needs it. A variable asked of carries no label, so `add` here loses nothing (step 9, point 4).

**4. Accept and Not now.** **Accept** writes the statement as step 9 writes an edit: after the last statement that makes the frame, through the editor, so undo takes it back, with the Script place shown and nothing run. For a yes / no, as the mockup has it, Accept first shows two fields, "0 =>" and "1 =>", with no and yes standing in; the statement follows what is typed, and the button reads **Write into the script**, which waits while either word is empty. The suggestion stays until the script runs and the variable carries what was accepted. **Not now** is kept as view state with the project (`data.putOff`, by the frame's key, each entry the variable and the kind, "union:yes / no"; a panel's two entries together), written into no script. A variable renamed, or a different kind seen later, is suggested afresh. The version of the view file stays 7: a file without the entry reads as nothing put off.

**5. What the screen shows.** The band, the column **Suggested** and the filter **Suggestions N** are there only while the frame has a suggestion that is not put off, so a frame that carries its labels looks as it did at step 9. A panel counts once in N and in the band, and the filter keeps both of its rows. The column is last, as in the mockup, and stays at the table's right edge where the table is wider than its place (a window of 1024 with the card open), so the kind is never out of sight. A code, and a panel's unit that is one, is summed up by "distinct N" in the dictionary and has no mean or sd in its card, with a line saying why; once put off, it is a number again and its mean returns.

**6. For the coordinating session, so that `suggest_kinds` agrees when the engine has it (#305, point 4).** The thresholds above (50; 1800 to 2100; a code starting at 0 or 1 with no gap); Float 0/1 counted as yes / no; the panel's precedence over a code and a measurement; no suggestion for the unit and time of a declared panel; a text of one value being a category. When the engine's function ships, the app should call it in the place of its own rules and keep only the screen.

## 13 December 2026: release 0.4, step 11: indenting as one types

**1. One rule, read from the script as it stands (`src/editor/indent.ts`).** Each new line, and each line re-indented as a closing bracket or a dot is typed at its start, asks the editor's indentation service, which reads the script above the line with the same reader that colours it, so that a bracket, a comma or an operator inside a text, a backticked name or a comment counts for nothing. The script is read from its first line each time: a script of a few hundred lines is read in well under a millisecond, and a window of lines would miss a statement that began above it.

**2. "One level deeper than its statement", inside brackets.** Taken literally, every member of a call broken over lines would stand one level in from the statement's first line, however deep the call. Read as the formatter of 0.11.0 lays the code out (#376, rules 4, 7 and 9): after an opening bracket or a comma, the new line stands one level in from the line that holds the innermost open bracket, so the members of a call stand together and a call inside a call goes one level deeper; after an operator, or before a dot, it stands one level deeper than the member's own first line (one level in from the bracket's line where the member began on it). At the top level the statement is the statement: `let y =` and then `a + b +` both give four spaces for the next line, not eight.

**3. The dot and the closing bracket are typed, not foreseen.** At Return the new line is empty, so it cannot yet begin with a dot: it keeps the line above's indentation, and the dot typed at its start indents it (the editor library's re-indenting on input, with the pattern of a closing bracket or a dot alone before the cursor). Undo takes the indentation back with the dot. A text pasted, or written by Zemp, is never re-indented. Return between the two halves of a pair the editor closed puts the closing half on a line of its own under the line that opened it, as the library does.

**4. The rule's "otherwise", kept to the letter.** After the last step of a chain, or after a member of a call, a new line keeps the line above's indentation, even where the next statement will start at the left edge: the rule says so, and guessing that a statement has ended would be wrong whenever a step follows. A line of nothing at all is read as no line, so Return at the start of a line moves it down with the indentation of the line before it. **Format the script** and formatting on request come with the formatter of Zeff 0.11.0 (#376, Q4); nothing here formats.

## 13 December 2026: release 0.4, step 12: errors on the line

**1. One source for the red lines: the engine's check.** A line is red for an error in the `findings` of the engine's check, and for nothing else: from **Check**, from a run the check refused, and from a check made by the language worker when typing pauses and when a script is first shown (`Language.check`, so that a run never holds it up; open decision #377, rule 4: "errors from the check, whether as one types, on Check or on a refused Run"). The language server's own errors, which arrive at every key, are no longer underlined: they are the same errors without the words the engine writes at the place, and showing both would mark a line twice. What else the language server says keeps its underline as before. The pause is 900 ms, as in the owner's mockup (`LINE_PAUSE`). Errors are shown only while the script is the text the check read; between checks they follow their lines through the edits.

**2. The place (`src/editor/errors.ts`).** The engine counts a finding's column in characters from 1, with the end not included; the editor counts from 0 in UTF-16 units. Probed on Zeff 0.10.0 with `print("é𝒳日", d.discribe())`: the engine says column 16, the language server character 16 from 0 (the letter 𝒳 is two units). An empty place is given the character at it, or the last of its line; a place of several lines is kept; a finding of another file, or with no place, is not on a line.

**3. What the block says.** The engine's message, then after a colon what it writes at the place itself ("expected one of classical, robust, hc2, hc3"), then each line of its help, then "Page of Z0402" as a link to Help. The words at the place are kept because rule 2 takes away the copy of the line that carried them, and without them several messages lose their point. Code the engine writes between backticks is set as code, without the backticks. Two errors on one line stand in one block, in the order of their places. No fix link (finding 9.4): for every script probed, the engine's `fixes` is empty. For the coordinating session: a fix link needs the engine to fill `fixes` in the check's findings.

**4. Nothing opens by itself, and what the reader opened stays.** A block is opened and folded by its line's link alone. A new check leaves an open block open if its line still has an error; **Fold all** and **Unfold all** act on a run's outputs and do not touch it. Typing in the line closes its block, and it stays folded when the line turns red again. Which blocks are open is the editor's own state: it is not kept when the Script place is left or the page is loaded again.

**5. Fading.** A change that touches a red line fades it (30 per cent of the tint on the window's ground), takes away its dot, its underline and its link, and it stays so until the next check. While the list of names is open on a line, a check that still finds it wrong leaves it faded, and it turns red when the list closes. Other red lines stay red meanwhile.

**6. The run key.** Not drawn while the cursor's line has an error, red or faded. On another line of the same statement it is drawn, as the rule's letter has it ("on a red line the key is not shown"); pressed there, the check refuses the script and the line stays red. Every line keeps the key's 62 pixels.

**7. With Notes closed** there is no notes column, so the link stands at the right end of the red line, where the key would be, and the line keeps 104 pixels for it.

**8. The colour.** A new token `error-line` (#fdf2f1 light, #2a1715 dark) is the ground of a red line and of its block. On the specification's soft red (#fcf0ef) a function's teal measures 4.47 to 1, and on the mockup's #fdf0ef 4.48; on #fdf2f1 every colour of code keeps 4.5 to 1, which the colours' test now holds (rule 8). The specification's table of tokens is untouched: soft red stays what it was, for everything else that uses it.

**9. What stays as it was.** A statement that fails in a run keeps its block under it, always unfolded, with **Explain**: it is not an error of the check (rule 4), and rule 3 speaks of the block that opened after Check and a refused Run. What the check finds with no line, or in another file, and a warning of the check, keep their block until step 13 takes the warnings. For the owner: whether a statement that fails in a run should be shown on its line too.

**10. The foot after a refused Run** still counts the errors the run itself named, which is the first thing the engine could not accept; the check of the lines goes on and may mark more (the specification's sample script: one in what the run said, three red lines). The foot's count is step 13's (rule 7).

**11. The way back from Help.** The page of a code opened from a red line says "Back to line 2 of main.zeff, where the check found Z0103", and the way back stands until a run is made.

## 13 December 2026: the owner's answer: a statement that fails in a run is shown on its line too

Asked after step 12 whether a statement that fails during a run (a missing data file, say) should also be shown as a red line with **Show error**, instead of the block that opens under it, the owner said: "Yes, red line too".

**What it means.** An error a run reports for a statement of this script is shown as the check's errors are (#377, rules 1 to 3 and 5 to 8): the line tinted faint red, the dot, the underline at the engine's place, **Show error** in the notes column opening the engine's message, its help and the link to the code's page, and **Fold** while open. Nothing opens by itself: the failed statement's block, which today always opens and which **Fold all** leaves open, is no longer drawn for its error. What the statement printed before it failed, if anything, stays its output under the line, as any statement's. The statements after it keep their `not run` notes, and the foot keeps "stopped at line N". The red goes when the line is edited, as a check's does, and the next run says whether it is still wrong.

**Where it is placed.** In step 13, with the warnings of a run on their lines: both take what a run says of a statement to its line, by the machinery of step 12, so building them apart would build that path twice. The step's tag and recommendation stay `[function]`, model 2 · high: the work follows the pattern step 12 laid down.

**For the coordinating session.** Rule 4 of #377 reads "Warnings come from a run; errors from the check". The owner's answer adds a run's error for a statement to the errors shown on the line; the register's entry should say so.

## 13 December 2026: release 0.4, step 13: warnings on the line, a run's error on its line, the foot's count and F8

Open decision #377, rules 4 and 7, with the owner's answer of the same day ("Yes, red line too").

**1. What a run says of a line (`src/output/problems.ts`).** The error that stopped a run comes with the engine's record of it, with the same fields as a finding of the check, so it is placed by step 12's code at the engine's place. A run's warnings come only as the engine's text, with the line they name and no column: each stands on the line it names, or on its statement's first line where the line named is outside the statement. A warning is never underlined, since the engine gives no place within the line. What is said of another file, and notes, are not on a line: they stay in the block under their statement.

**2. Two sources in the editor.** The check's lines and the run's are held apart in the editor and drawn as one: a line is red where anything said of it is an error, amber where all of it is warnings, and its block lists the errors first. Each source is told anew on its own: a new check replaces the check's lines, a new run the run's. A line edited since the run fades as a red line does (rule 5) and, once the typing pauses, is the run's no longer, since only a run can say whether it still warns or fails. A line not edited keeps the run's amber or red, carried to where it now stands; so the foot keeps counting it, where until now the warnings' button went away at the first keystroke.

**3. The note's place.** On an amber line **Show warning** stands in the notes column in the place of the statement's note, as the approved mockup draws it (`zemp-lite-error-lines-in-app-mockup.html`, the link drawn where a note would be). The statement's result is under it as before, and the run key stays on the line (rule 6). With Notes closed, the link stands just before the key, and an amber line keeps 190 pixels for both.

**4. The blocks.** A statement's block no longer carries its warnings, nor the error that stopped it where that error has a place in the script; a block left with nothing is not drawn. What the statement printed before it failed stays under it. An error raised in another file keeps its block, with **Explain**, as before.

**5. The colour.** The amber line and its block take the soft amber token already in the theme (`warning-soft`, #fbf6e9 light), with the warning colour for the dot, the link and the code: every colour of code keeps 4.5 to 1 on it (the lowest, a function's, 4.61), which the colours' test now holds. No new token.

**6. The foot's count.** One button counts what stands on the lines of the script Run runs: "1 error", "2 errors, 1 warning", "3 warnings"; red where any is an error, amber otherwise; none while anything runs. It replaces the two buttons of 0.3.2 (the run's error by its code, the run's warnings by their number). Pressed, it does what F8 does.

**7. F8.** From any place, F8 shows the script and puts the cursor on the next line with an error or a warning after the cursor's, going round to the first after the last; ⇧F8 goes back. The line's block opens, and the block F8 opened before folds; blocks the reader opened stay open.

**8. A refused first Run.** Found while testing this step: in a project with no run before, a Run the check refused said "ended with an error", though nothing had run, because the refusal was looked for only beside the results of an earlier run. The foot now takes the last run itself as the refusal where it is one, and says "Not run · 1 error found by the check" (rule 7's last clause).

**9. The help pages.** "Running a script" gains "A line with a warning" (the amber, a run's error on its line, F8, the count); "Keyboard shortcuts" gains F8; "The notes", "Finding help" and "Reporting a problem" no longer send the reader to **Explain** beside a warning, and "The notes" no longer lists `failed`, which is now a red line.

**For the coordinating session.** Rule 4 of #377 reads "Warnings come from a run; errors from the check". Since this step a warning of the check, which the engine gives with a place, is amber on its line too, as a run's warning is, and a run's error for a statement is red (the owner's answer).

**10. A check as every run ends.** The lines are checked again as soon as a run ends, whether the check refused it or not, so that a line faded by an edit made just before the run does not wait for the pause in typing to go (found in the tests: a whole script written over and run at once left the old red line faded beside the new one for a moment).

**11. A warning of the check is amber too.** The engine's check also warns, with a place (W0101, "`n` hides the function `data::n`"): such a warning is now amber on its line, as a run's is, where until now it stood in a block under the line.

## 13 December 2026: release 0.4, step 14: a searchable history

Open decision #302, points 1 to 5.

**1. What is remembered.** A statement typed in the console line, as it begins to run (a command such as `:vars` is not a statement and is not remembered); every statement of a Run, in the order they ran; and of ⌘↵ or Run section, only the statements asked for, not those run before them because they are needed. A statement run again moves to the top. What **Try in the console** brings from a help page is not remembered, the reader not having typed it, as ↑ already leaves it out.

**2. The same statement.** Two statements are the same when their text is the same, room at the end aside. A statement of two lines taken onto the console line is joined into one line there (each line's indentation dropped, the lines joined by a space), so when it is run from the line it is a statement of its own in the list, beside the one of two lines from the script: the reader sees both as they ran.

**3. The matching.** As completion's (#262): the statements that begin with the letters first, then those with a word that begins with them, or whose words begin with the letters' pieces in turn (`lm` finds `let m = …`); capitals and small letters told apart, as the engine tells them; within each, the newest first. A word is a run of letters, digits and `_`, so `fisher_test` is one word of a statement, where completion counts it as two words of a name; across a statement the words of the statement are the useful ones. The letters found are marked in the accent on the first line; letters found past it are not marked.

**4. The keys.** While the list is open the line holds the letters that narrow it, and what the line held before is put back by Esc, or after ⌘↵. ↑ and ↓ move in the list; ⌃R again goes to the next statement, as in a shell. ↵ puts the statement on the line; a click does the same. Leaving the line closes the list as Esc does. A screen reader hears the chosen statement through the line's active descendant.

**5. Where it is kept.** In the project, as `.zemp/history.json`, with the interface's other state (`views.json`), which an export leaves out; at most 500 statements, the oldest going first. Written after each run, behind the project's other writes.

**6. ⌘K.** "History: the statements run", with ⌃R beside it; it puts the cursor in the console line with the list open.

**For the coordinating session.** #302 says section 5 of the Zemp Specification, the console line's paragraph, is amended at the step that builds it and the change logged. Under the freeze the copy here is not edited: the paragraph should gain ⌃R, the list, its keys and **History** in ⌘K, as point 1 to 5 of #302 and this entry say.

**7. The mark of more lines.** A statement of several lines is listed on its first line with a faint "+1 line" or "+3 lines" after it, not an ellipsis: an ellipsis in the app says only work going on or a value not yet known (the names check holds that), and the count says more.

## 13 December 2026: release 0.4, step 15: the Settings place, and the sun-and-moon switch

Open decision #300, points 1 and 3 to 9, as the mockup kept outside the repositories draws it (`zemp-lite-settings-mockup.html`), and the owner's answer A to the release's question 2: the same switch on the front page and the projects screen.

**1. The place.** A place of its own (`view:settings`), drawn in the window's main pane as the other places are, with the side menu beside it: the gear above **All projects** marks it, and no place of the work is marked while it is shown. Reached by the gear, by ⌘, (where the browser leaves the key to the page), and from ⌘K, as **Settings** and as each setting by its name ("Settings: Theme", "Settings: Completion opens", …), which brings the row into view and gives its control the keyboard. At the left the five groups, each a link to its part; the one at the top of the page is marked, and at the page's foot, where the last groups cannot reach the top, the one chosen stays marked.

**2. Where each setting is kept.** In this browser's storage for the site, for every project, under the names the app already used: the theme under `zeff-theme` (the website's), the code's size under `zemp-code-size`, the brackets under `zemp-close-brackets`; so nothing chosen before is lost. The theme "as the computer" is the key taken away, as before any choice, so the website reads it as it always has. The new ones: `zemp-after-run` (`move-on` or `stay`), `zemp-completion` (`two-letters` or `on-key`) and `zemp-run-key` (`on` or `off`); where nothing is kept each is as before Settings.

**3. The theme as the computer** follows the computer's setting while the window is open, and changes when it does; a theme chosen stays whatever the computer does.

**4. After ⌘↵, Stay.** ⌘↵ and the run key then leave the cursor on the statement, and ⌘K offers the other way, "Run the statement and move on", in place of "Run the statement and stay".

**5. Completion only on ⌃Space.** The list then opens by itself only after a dot, as #300 says ("at once after a dot either way"); not after two letters, and not where an argument of a call begins.

**6. The run key not shown.** Nothing is drawn, and every line keeps the room the key would take, so that no line's words and no red line's link move when the choice is changed.

**7. Quick controls.** The switch in the top bar, **A− 14 A+** in Script's row and Paper's, and **Close brackets and quotes as typed** in ⌘K read and change the same state as Settings, so each shows the other's change at once; under each setting that has one, a line says where it is.

**8. The sun-and-moon switch.** A pill of 50 by 26 pixels: a sun at the left in the warning's amber, a moon at the right, the knob over the one not in use; the track in the theme's soft ground, so it darkens with the dark theme. It replaces the word **Dark** in the top bar and the round button of the front page and the projects screen (that component is removed). A screen reader hears "Dark theme, switch, on" or "off"; resting the pointer says which theme is on and what a click does.

**9. This browser.** The number of projects kept (with "the Scratch project among them" where it is), the space the browser says the site uses with its share of what it allows, and whether the browser has agreed to keep them, in the projects screen's words; **Export all projects** gives each a zip of its own, by the same code as the projects screen's (`src/app/export-all.ts`, which step 17 uses too), after what is typed in the open project is saved.

**10. About.** The version as the projects screen shows it, the engine carried, the licence (Apache 2.0, the repository's), **What is counted, and what never is ›** to the page the front page links, and **Report a problem**.

**11. The footer** is #300's paragraph word for word; each clause is true of this build (nothing of the settings is sent, they are in the site's storage, which an update of the app leaves as it is and clearing the site's data empties). It links to "Where the work is kept", which gains a sentence on the settings; "Keyboard shortcuts" gains ⌘, and the choice after ⌘↵.

**12. Not in this step.** The interface's text size (#300, point 2; #33) is step 16's; the Appearance group gains its row there.

**For the coordinating session.** #300 says section 5 of the Zemp Specification (the top bar's table, the side menu, what ⌘K and the foot reach) and section 9 of the design guide are amended at the step that builds it. Under the freeze the copy here is not edited: they should gain the Settings place and its gear, ⌘,, and the switch in place of **Dark**.

## 13 December 2026: release 0.4, step 16: the interface's text size

Open decision #300, point 2 (#33's larger type, at the sizes #300 gives).

**1. The sizes.** Standard, 13.5 pixels, the design guide's; Large, 15; Larger, 16.5; never smaller. Chosen in Settings, Appearance, under the code's size, and found in ⌘K as "Settings: Interface text size"; kept in this browser under `zemp-text-size` (`standard`, `large`, `larger`), the standard where nothing is kept.

**2. How the interface follows it.** Every size of the interface's text up to 17 pixels, 221 of them in the styles and the editor's own boxes (the usage under a line, the run key, Run to here), is drawn at its size times a scale (`--ui-scale`: 1, 15/13.5 or 16.5/13.5), the body's text with them; so menus, rows, labels, the foot, the panes and Help grow together, and in proportion, from the 12.5-pixel floor up. The code keeps its own size (`--code-size`, Code size in Settings): the script, its outputs, the notes and the console line. The six display headings of 18 pixels and over (the front page's, the projects screen's) keep theirs, being large already. The bars keep their heights, which hold the larger text.

**3. The Data place's row at the larger sizes.** At 1,024 by 768 it is the one row that ran past the window: there, at Large and Larger, the words "Keep rows where" go into the field as its example ("Keep rows where: year >= 2010"; the field keeps its name for a screen reader), **Columns** shows "Columns ▾" (its name still says how many are shown), the script and line that made the frame give way after the frame's facts down to a short width with the whole in their title, and the two fields may narrow a little more. At the standard size the row is as before.

**4. The tests.** The whole-screen suite at 1,024 by 768 now runs at the standard size in both themes, at Large in the light, and at Larger in both: every place, nothing cut or overlapping, nothing under 12.5 pixels, nothing fainter than 4.5 to 1.

## 13 December 2026: release 0.4, step 17: Zemp Lite on a shared computer

Open decision #304, points 1 to 3, as the mockup draws them.

**1. The second note.** Under the note on where the work is kept, in the colour of the accent: "A shared computer? Projects belong to this browser, not to a person: anyone who uses it sees them", with **Finish on a shared computer** and **How to keep work apart ›**. A private window (any browser that gives the page no private storage) has instead, in the colour of a warning, "On a shared computer a private window is the safest way: nothing is left behind. Export your project before you close the tab, and open its zip next time with **Open project**", and no Finish, there being nothing to remove.

**2. How to keep work apart ›** opens the page of Help "Where the work is kept", which gains a short section "On a shared computer", until step 27 writes the page of its own that #304, point 4, asks for; step 27 points the link there. The section names no control in bold, so that the check of Help's controls needs no new screen before then.

**3. ⌘K.** "Finish on a shared computer" in a project writes what is typed, closes the project and opens the projects screen with the band, its heading taking the focus.

**4. The band.** In the page above the table, not a dialog, with **Close**. A box on each row, in a column of its own at the left; a ticked row has a bar of the accent at its left edge (a tint over the whole row made the green "exported" mark fainter than 4.5 to 1). While the band is open a press on a row ticks it, rather than opening the project: a student finishing should not be taken into a project by a stray press.

**5. The pass.** (1) **Save N projects** saves each project ticked and not yet saved, one zip each, as Export project writes it, and lists the zips. (2) **Remove N projects**, in the colour of a deletion, is shown but disabled until every project ticked has been saved in this pass; ticking another after saving disables it again until that one is saved. It removes the projects ticked and saved, and nothing else. The Scratch project, if ticked, is removed as a first visit finds it: not yet made, with its examples given afresh when it is (`removeScratch`, which `resetScratch` now uses). (3) The closing line, "Nothing of yours is left in this browser. You can close the tab. Next time, open your zip with **Open project**, here or on any computer", with "but the settings" added where the box was left unticked.

**6. The settings' box.** "Also put the settings back to the usual ones", off until ticked: it puts the theme back to as the computer, the code's size to 14, the interface's text to Standard, brackets on, and the three of Editing to their usual answers, in the page at once, and the browser then forgets the seven names they were kept under. The projects screen's own records of the projects removed (opened, run, exported) go with them, as a deletion already did; the history of statements run lives in each project.

**7. The tests.** `shared-computer.spec.ts` in both browsers: three projects, two ticked, saved (two downloads, named as Export project names them) and removed, the third untouched and opening; Remove not offered before saving, and withheld again when a third is ticked; the settings' box both ways; a press on a row ticks it; Close; both second notes. The whole-screen suite at 1,024 by 768 adds the band with a row ticked, and saved, at every text size in both themes.

## 13 December 2026: release 0.4, step 18: working with no network once loaded

Open decision #247, K2 (answer A); risk R13. Every choice here is engineering, as the ruling says; none changes the specification.

**1. The keeper.** The browser keeps the release's own files through a service worker, written by the build at the root of the site as `/sw.js` from `tools/keeper.js`. It is asked for once the app has started (the Start screen passed, or a later visit's first screen up) and the page is at rest, so that a first visit fetches the engine first and nothing beside it. A browser without one (some private windows) goes on as before: the app needs the network to open, and Settings says so.

**2. The list the build publishes.** Once every file of the build is written, `tools/keep-lib.mjs` lists each file a browser may ask for by its address, with its size and its SHA-256: the page, the page at `app/`, "What is counted", the three icons and every built file; not the host's own files, the keeper, or the packed copies the host's function sends in a file's place. The list has an id, sixteen hexadecimal digits made from every address and digest, so two builds that differ in one byte are two releases. The list is put into the keeper itself with the host's isolation headers, so one file a browser fetches says what a release is; and the page is told its release's id in a `meta` of its head. A file of a kind the keeper cannot answer stops the build.

**3. Each file kept only when it is the file.** The keeper fetches each file and keeps it only when its digest is the list's. A file that differs is asked for once more past whatever the browser had kept by itself; so a wrong file told to be kept for a year (R13) no longer stops the app for good, and the browser's own copy is mended by the same asking. If it is wrong again, or the host does not send it, the keeping fails: the fetching in hand is let end, what this try kept is removed, and nothing of the release is used; the browser tries again at a later visit. Last, every file is looked for where it was put, and the keeping fails where one is missing. (The last two came from the tests: WebKit lost track of files written while a keeper was giving up, and a later keeping then ended with files missing.) A file an older release keeps, checked when it was kept, is copied from it and not fetched again.

**4. What is kept at the start, and what later.** 49 of the 59 files at 0.4.0-dev, about 20 MB as the browser holds them (the engine is 17.5 MB unpacked): all the app needs to start, run a script and read Help, its pictures included. The Paper module and the nine fonts of a paper are not fetched at the start, for their size (R4); each is kept, checked in the same way, the first time a paper asks for it, so Paper works with no network once it has been opened. Step 19 fetches them quietly in the background.

**5. A release whole, never mixed.** Each release is kept under a name of its own. A newer release is a newer keeper: the browser sees that `/sw.js` has changed (the host says it is to be asked for afresh at each visit, `Cache-Control: no-cache`), the new keeper keeps the new release beside the old one, and only when it is whole does it answer for the site. A page loaded from then on is the new release. A window already open goes on with its own: its built files, named by what they hold, are answered from its release.

**6. How long an old release is kept.** A window holds a lock of the browser's (Web Locks) under its release's id from the moment its page is read until it is closed or loaded again; a keeper at work holds its own release's. A kept release that is not the newest and that no window holds is removed when a page that has just started asks for the tidying. So an old release stays exactly as long as a window is open on it, and no longer. A browser without locks removes the older releases when a newer keeper takes over.

**7. The visitor sees the newer release at the visit after it arrives.** A visit opens at once from what is kept, and the browser looks for a newer keeper meanwhile; the newer release is fetched in the background and used from the next loading of the page. The page is therefore not asked of the host first: that would make every start wait on the network, and a slow one would be worse than none. To tell the visitor, the foot shows **Newer version ready: load again**, which finishes the project's writing and loads the page again; Settings says the same. Not in the ruling's words; added because without it a visitor (and the owner, looking at the address after a deployment) would see the old release once and not know why.

**8. The foot.** While the browser says there is no network, the foot of the Start screen, the projects screen and a project says **No network**, with an amber dot and, on hover, that Zemp Lite goes on working from what the browser keeps. It goes when the network is back.

**9. Settings, This browser.** A new line, **Zemp Lite itself**: "Kept in this browser: it opens and runs with no network" with the size kept; "Being fetched, to be kept in this browser"; "Kept in this browser. A newer version has arrived: load the page again to use it"; or "Not kept", with the reason (a file did not arrive; or this browser cannot). The space used, there and on the projects screen, is now the browser's figure for the site less what the keeper holds of the app, so that it still says what the projects take.

**10. One thing Chromium does, found while building.** A message sent from the page to the older keeper at the moment a newer one is ready stops the newer one taking over until every window of the site is closed. The page therefore asks a keeper nothing while a newer one is arriving, and hears of the newer one only when it has taken over. Ordinary requests for files at that moment do no harm (tried with one every 40 milliseconds).

**11. The host.** `public/_headers` gains the block for `/sw.js`. The check of an address after a deployment (`tools/check-host.mjs`) now fetches the keeper and every file its list names, and fails where one is not the file by its size and digest, or where the page says another release than the keeper lists: a host that rewrote a page as it sent it would otherwise stop every browser keeping the release, silently. The checks of the address in a browser are ten: the new one visits, waits for the release to be kept (and says how long that took), cuts the network, and opens the address again, runs the Scratch project, reads Help and opens "What is counted".

**12. The tests.** Unit, under Node, the keeper run in a browser of the test's making (23): what is listed and what is left out; an id for every difference; each file kept with its type and the host's headers; a wrong file asked for afresh; a file answered with the page refused and nothing left; a release already kept left as it was; what is answered from what is kept, and what is left to the browser; an older release's files for a window still on it; the tidying with and without locks. Unit, the page's side (8). Browser, both engines, each test with a host of its own that changes what it serves and can be cut off (`tests/browser/release-host.ts`): a first visit; a second with the network cut (isolated, the Scratch project run, Help read with a picture, the foot, nothing asked of the host, nothing pushed out of the foot at 1,024 pixels); a paper set with the network cut once one has been opened; a newer build replacing the old whole with two windows open; the update from a release that had no keeper, one of its kept files wrong; a file answered with the app's page refused, then mended. The second release of those tests is made from the build's own files with the functions the build uses.

**13. The binding tool, found where it stands (a change beside the step, in a commit of its own).** The routine stopped at `build:worker`: the machine's one `wasm-bindgen` had been replaced that afternoon by 0.2.130, which the Zeff repository now builds with, and Zemp Lite must bind with 0.2.129, the version the released engine it carries is pinned to. Nothing of the shared tool was changed. The pinned version is installed in a folder of its own under cargo's home (`~/.cargo/tools/wasm-bindgen-0.2.129`, by `cargo install --root`), and the two builds (`worker/build.mjs`, `paper/build.mjs`) now look for the pinned version on the path, as CI and a machine with only this repository have it, and then in that folder (`tools/bindgen-lib.mjs`, with its tests in the routine). Where neither is the pinned version the build stops as before, and says how to install it beside the other.

**14. The older tests the keeper touched.** With the keeper in every test's browser, the routine's first whole run passed 1,274 browser tests and failed 6, none of them a fault of the app. (a) The test of the host's function read every header of the headers file and met the keeper's `no-cache`; it now reads the two blocks the function answers with, by their names, and holds that the file has exactly three. (b) Two tests that hold "nothing is asked of the network" (completing a name, searching Help) could catch the keeper's own script being asked for, once, after the start; that one address is left out of what they count, and said so beside them. (c) Two tests of Paper answer for the host themselves (the module held back to show the fetching; 503 in its place), which a test can do only for what the page itself asks of the host; the page's requests now pass through the keeper, so these two run in a browser with no keeper, as a private window may be, and a sixth test of `offline.spec.ts` holds the other side: a paper's ten files arrive through the keeper, each is kept by its digest, and a paper is set with the network cut and nothing asked of the host. No test was skipped or made to assert less than it did of the app.

**15. GitHub's check, which had not been green since step 12 (found at this step's push; mended in a commit of its own).** After a push GitHub runs the routine on Linux, and only a green run sends the build to the addresses. Read after this step's push, it showed every push from step 13 to step 17 red, each for tests that pass on this Mac, so the addresses still carried step 12's build; the habit kept from 0.3.1, to read GitHub's check of a step before the next is committed, had lapsed. Four tests failed there every time, and none for a fault of the app. (a) Two tests of the plots (`figure.spec.ts`, `plots-screen.spec.ts`): after a statement run alone, the place that first asks for its figures has them drawn by one run of the script, and every later figure is laid out by the engine; the tests opened Plots at once and held that Plots was first, which a quick machine bears out and a slow one does not (a pause of 2.5 seconds before Plots is opened fails them here too). They now wait for that one run, made for the Script place's figures, then hold that Plots' figure is laid out by the engine and that nothing more is run: the same on any machine. (b) Settings' test of step 15 read "⌘K", where off a Mac the page rightly says "Ctrl K"; it reads either. (c) The two tests of step 17 that read a saved zip's name: WebKit on Linux hands "Homework 2.zip" on as "Homework_2.zip", that browser's doing; the tests read an underscore as the space it stands for, the name as the app gives it being held by the band's own list. Three more tests fail on GitHub's WebKit now and then and never here (`indenting.spec.ts`, a closing bracket; `result-stays.spec.ts`, Return at a statement's end; `first.spec.ts`, the Scratch project's two scripts): not mended at this step, noted for the owner.

**16. The host's counting line (found by the trial address at this step's first deployment; a commit of its own).** GitHub's check of the commit with point 15's mends was green, the first since step 12, and the build went to the trial address, where the new check of the keeper's list stopped it before it reached the address itself: each of the three pages (`/`, `/app/`, `/counted.html`) was sent 214 bytes longer than the build made it, so no browser would have kept the release. The 214 bytes are Cloudflare Pages' own counting of visits, the one "What is counted" describes: as it sends a page the host sets one line at the very end of the page's body, a script of `static.cloudflareinsights.com` with the site's token between two comments that name it. It is the host's, the build knows nothing of it, and the tests' own host did not do it. The keeper now takes a page to be the file where its digest is the list's, or where it is the list's once exactly that line is taken out: the two comments and one script of that one address, directly before the end of the body, once. Anything else added, the line twice, the line elsewhere, a script of another address between the comments, or the line in a file that is no page, is refused as before. The page is kept as the host sent it, line and all, so a visit answered from what is kept is counted as any other (with no network the line's script simply does not arrive). The check of an address applies the same rule and says how many pages carried the line; the same line is written in `tools/keeper.js` and `tools/keep-lib.mjs`, and a test holds that the two are one. Tests: three more of the keeper under Node (26 in all), and a seventh in `offline.spec.ts` with a host that sets the line as Cloudflare does: the three pages kept as sent, Settings saying the app is kept, and the app opened and run with the network cut. If Cloudflare changes the line's shape the next deployment's check says so before the build reaches the address; a browser that already keeps a release goes on keeping it.

**17. The keeper's header at the owner's own address (found at this step's second deployment; a commit of its own).** With point 16 in, GitHub's check was green and the trial address passed everything: the check of the host (the keeper's 59 files at their addresses with the list's digests, the three pages carrying the host's counting line and nothing else) and the ten checks in each browser, the one with the network cut among them (the release kept 3.7 seconds after the first request). The build was then sent to the address. At `zemp-lite.pages.dev` nothing was lacking. At `lite.zeff-lang.dev` one thing was: the keeper's file arrived with `Cache-Control: max-age=14400` in place of `no-cache`. That address stands behind the cache of the owner's Cloudflare zone, which takes a `.js` file for an ordinary script, keeps it, and where the host says less than its own "browser cache" setting of four hours, says four hours (an icon is treated the same; a page is not, and the engine and the built files, which the host's function sends as `private`, are left as they are). No browser known to us obeys that header for a keeper's own file: each asks afresh for it at every check whatever the header says, so the app at the address works and updates; but the header was wrong, and a release must never wait on an old keeper. The file is now sent as `private, no-cache`, as the engine is sent `private`, so that the zone's cache leaves it alone, and the check of an address also refuses any `max-age` above nought on it. The other way, the zone's setting "Respect Existing Headers", is the owner's to choose and changes every file of the domain; not needed if this holds.

**18. The step closed at the addresses.** Commit 1012663: GitHub's check green in both browsers; the trial address, `zemp-lite.pages.dev` and `lite.zeff-lang.dev` each serving the release as they must, the keeper's file `private, no-cache` and passed by the zone's cache; the ten checks in a browser green in Chromium and WebKit at the trial address and at `lite.zeff-lang.dev`, the visit with the network cut among them. What the three stops taught, kept as habits: the check of an address compares what a host sends with what the build made, byte for byte, because a host may change either a page or a header on the way and nothing else would say so; a build is tried beside the real one before it is sent; and GitHub's check of a step is read before the next step is committed.

## 13 December 2026: open decision #390 noted for Zemp Lite 0.4

The coordinating session passed on the owner's decision #390 (the Zeff register at `d12d0821`), with his words "default data view freezes column 1. User can set choose columns to freeze. plan" and "Yes, as recommended": frozen columns in the Data grid chosen by the user. **The default:** the row numbers and the frame's first column frozen, as step 7 built them; a panel frame freezes its unit and time columns instead (`worker` and `year` in `wages`). **Choosing:** any column, not only a block from the left; frozen columns gather at the left in the frame's order, parted from the rest by a thin line. Three ways: the right-click menu of a column's head (**Freeze this column**, **Unfreeze**), the click on a head still opening its card (#266); a pin beside each variable in **Columns ▾**; ⌘K (**Freeze columns…**, **Unfreeze all**). **A limit:** at most half the grid's width; a column past it is not frozen and a short note says why. **View state:** never written to the script, no **Copy as Zeff**, kept for each frame of each project as the columns shown are; **Unfreeze all** returns to the default. **Show in Data** from Variables keeps them. **Release:** 0.4, as a [function] step of its own (model 2 · medium) before step 27, so that the Data place's pages and pictures show it; the checklist gains the step from this session's next reading. Section 5's "frozen first column" in the Zemp Specification is amended at that step, and logged.

## 14 December 2026: release 0.4, step 19: the Paper module fetched in the background

Open decision #384, point 1. Engineering choices; none changes the specification.

**1. When.** Once the app has started (the Start screen passed, or a later visit's first screen up), the browser has done keeping the app (step 18: kept, or not keepable, or failed; not while it is keeping), a keeper that has kept it answers the page (or ten seconds have passed), and the page is at rest (the browser's idle time; WebKit, which has none, a second and a half). Once in a window. So a first visit fetches the engine, then the app's own files, then Paper; nothing of Paper competes with the start.

**2. What.** The module's WebAssembly and its nine fonts, by the same code that fetches them when a paper is opened, each checked against the build's digest; nothing is started (no worker, no memory taken) until a paper asks for it. Passing through the keeper, each is kept with the release's other files (step 18 keeps a file of the list when first fetched and right), so Paper then works with no network. Where the keeper already keeps all ten, checked, nothing is fetched. A failure says nothing: a paper opened then fetches the files as before, with its bar.

**3. Not when the browser saves data.** Nothing is fetched ahead where the browser says that its user is saving data (`navigator.connection.saveData`), or that the connection is a mobile network's (`type` "cellular"), taken as the sign of a metered one: no browser says "metered" itself. Safari and Firefox say neither, so they fetch ahead. Paper then loads when opened, with its bar, as before.

**4. A paper opened.** Where the files are here (fetched ahead in this window, or found kept from before; the browser's store is looked in first, a few milliseconds), the page's pane says "Starting Typst, which this browser already has." and shows no bar; the module reads its files from what is kept and starts. Where they are being fetched ahead at that moment, the bar shows that fetching, which is waited for, and nothing is fetched twice. Otherwise, as before.

**5. Help.** The page "Papers and PDFs" said Typst "is fetched the first time a paper is opened"; it now says it is fetched quietly once Zemp Lite has started, and only when a paper is first opened where the browser saves data or is on a mobile network. Step 27 writes the pages on working offline.

**6. The start, measured no slower** (the build served on this machine, eight first visits in each browser, before and after): to the engine ready on the Start screen, median 303 ms then 301 ms in Chromium, 367 ms then 360 ms in WebKit; from Start to the Scratch project ready, 150 then 103 ms, and 168 then 138 ms. Paper is first asked for 0.21 to 0.24 s after Start in Chromium, after the project is ready, and 3.2 s after in WebKit.

**7. The tests.** Unit: when it fetches and when not (14 cases: before the start, while keeping, saving data and a mobile network in every state, a browser that says nothing); the holder of the module: fetched once, nothing started, a paper then opened with nothing to tell; a paper opened during the fetching hears it and fetches no more; a failed fetching ahead leaves a paper to fetch as before; files kept from before found; a store that cannot be read; the pane's new words. Browser, both engines (`paper-ahead.spec.ts`): a first visit, the module and its fonts kept with the release, a paper opened with no bar and every file answered from what is kept, then the address opened again with the network cut and a paper set at once, with no bar; the start no slower: nothing of Paper asked for before the Scratch project's engine is ready and the app's own files are asked for; a browser saving data: nothing fetched ahead, the bar as before. A test setting `saveData` gives a test the browser of a user saving data. Eight older tests held that nothing of Paper is fetched until a paper is opened, which this step changes on purpose: the six whose subject is that fetching (the bar, its failure, the place with no paper, the script as a PDF, the app's start fetching nothing of Paper) and the two that hold that nothing leaves the page as one types or searches now run in a browser saving data, where that is still so, each with the reason beside it; step 18's first two offline tests now wait for the release whole, Paper included.

## 14 December 2026: release 0.4, step 20: a paper's settings file and the Article template

Open decisions #124 and #264, and the owner's answer to question 1 (Libertinus Serif, with the rest of #124's look). Engineering choices; none changes the specification.

**1. The rule.** A paper `<name>.typ` that has a file `<name>.yml` beside it is set by the Article template from those settings. A paper with no such file is set as it is written, by no template, exactly as at 0.3: so a paper of 0.3, a table opened as a paper, and a paper brought from elsewhere are untouched. The file is the switch; nothing else records which papers are templated.

**2. How the template reaches a paper that names none.** The paper holds only its writing: no `#import`, no `#show`. Typst is given a main file of the app's own, three lines held in memory only, in a folder no file of a project can be in (`.zemp/typst/`): it imports the template, reads the settings with Typst's own `yaml`, sets the template over the paper, and includes the paper. So Typst itself reads the settings file; no YAML reader and no dependency is added, and neither the Rust module nor the worker's messages change. The paper's own file stays as written, and what it names beside itself (`../output/fit.typ`) is found as before. The template is `paper/templates/article.typ`, carried in the app's own code (about 6 kB).

**3. The settings**, one to a line, as the 0.4 mockup writes them: `title`, `subtitle`, `author` (one name, a list of names, or a list of authors each with `name`, `affiliation`, `email`), `date` (the words as written; `today` gives the reader's day), `abstract` (an empty line parts two paragraphs), `keywords` (a list, or one line parted by commas), `template` (only `article`), `paper` (`a4`, the default; `us-letter` or `letter`), `font` (the default Libertinus Serif). A setting left out, or left empty, takes the template's. A setting the template does not know is passed over, so that `bibliography` and `citation-style` (step 21) and `uses` (after 1.0) can be written now. A title, an author and an abstract are plain words, not Typst markup: a `*` or a `#` in a title is a sign of the title.

**4. The look**, that of Quarto's default PDF in the faces Zemp Lite carries: Libertinus Serif at 11 points, Typst's own leading (single spacing) and its space between paragraphs, justified, no first-line indent; mathematics in Libertinus Math; the margins of the class Quarto uses (of eleven strips of the page, one and a half at each side, one at the head, two at the foot); the title bold and centred at 20.74 points, the authors and the date at 14.4, up to three authors abreast; the abstract and the keywords at 10 points, inset, under a centred bold "Abstract"; headings bold with no numbers (14.4, 12 and 11 points); a table's caption above it and a figure's below; the page's number centred at the foot. The title, the authors and the keywords are also the PDF's own.

**5. Refusals placed.** The template refuses a setting it cannot use in a sentence that begins with the setting's name ("paper: the Article template is set on `a4` or on `us-letter`"). Typst says that of a line of the template, which is none of the reader's, so the app says it of the settings file, at the line of that setting. A line YAML cannot read is Typst's own words, already at its line of the settings file. A face the machine lacks is Typst's warning, placed at `font`. Shown with the settings, each stands under its line; shown with the writing, it names the settings file and its line, and a press goes there (and the other way about).

**6. The screen.** In Paper's row, **Writing** and **Settings** choose which of the two files the source pane shows, the page beside either; they are there only for a paper that has a settings file. What is chosen is kept with the place. The top bar names the file shown and whether it is saved. A settings file pressed in a Project pane, in any place, opens in Paper on its paper with **Settings** chosen; a `.yml` that is no paper's settings opens as text in Script. A press on the page's title, authors or abstract leads to the settings.

**7. A new paper** gets two files: the paper, holding one heading to write under ("= Introduction"), and its settings, with the title made from the name, the other settings as lines to uncomment, `template: article` and `paper: a4          # or us-letter`. It no longer begins with the line that names the face of its mathematics, which the template now gives. (A paper with no settings file still gets Typst's warning for a formula, with the line to add.)

**8. Renamed, moved, deleted.** A paper renamed or moved takes its settings file with it, where the new name is free. The settings file deleted, the paper is set as written, at once; made again, by the template.

**9. A consequence to know.** A paper that writes its own `#set page(...)` under a title has its title on a page of its own: Typst begins a new page where the page is set again. The paper size belongs in the settings.

**10. The sample paper** of the Scratch project is moved to its settings file: `paper/paper.yml` holds its title, author, date, abstract and keywords, and `paper/paper.typ` only its writing, now two sections on two pages (the figure and the equation on the first, the table on the second). A visitor who was given the sample before keeps it as it was: it has no settings file, and is set as before.

**11. Not done.** A paper saved as a Typst project that sets the same outside Zemp Lite (the template and the main file written out) is not offered; the PDF is. It can be asked for later.

**12. The kept bytes.** The sample's PDF with no time in it is now `f97725c0…e7c11fd928`, and with the time 1796126400 `cab402e8…ba7670032`; the desktop Typst 0.15.1 (the reference program), given the same main file, template, settings and paper, writes the second byte for byte.

**13. The tests.** Unit: the three lines of the main file; the settings read by the real Typst module (the title, authors and keywords in the PDF; a setting left out taking the template's; A4 and US Letter by their sizes; an unknown setting passed over; an empty file; each refusal with its words and its line; a line YAML cannot read; the title's words leading to the template's file); the live page with a settings file (typed settings set at once; the file deleted); what is said placed in the other file; the sample (two pages, its headings, its figure and its table). Native and Node: the sample's PDF through the main file, the digests above, the same twice. Browser, both engines (`paper-settings.spec.ts`, and the kept profile in `kept.spec.ts`): the sample set from its settings and its PDF the kept bytes, twice; a new paper's two files; a title and the paper changed in the file, seen on the page as typed and in the PDF; a refusal marked at its line and gone to from the writing; the settings file opened from either Project pane; a renamed paper keeping its settings; a press on the title; the settings kept and shown again after the page is loaded again. Eleven older tests were brought to the new first lines of a paper; those that test what Typst does with a paper's own text now take the settings file away first, as a reader would, so they test what they did.

**14. Help.** "Papers and PDFs" gains "Its settings" (the settings file, **Writing** and **Settings**, A4 and `paper: us-letter`), and its picture is made again from the new sample. Step 27 writes the fuller pages.

**Found on the way.** For a moment after a file is renamed or deleted the list of files still names it; the Paper place, seeing a settings file it had not read, read it then and was left holding an empty text under its name, which a settings file named back would have been shown as (the file itself was untouched). The settings file is now read only while the project holds it, and a file that moves takes the place of anything kept under its new path. Found by the test that names a settings file away and back, which holds it.

**15. The formatter** leaves `examples/**/*.yml` as written: the sample's settings are laid out as a reader would write them. No dependency is added.

**16. At the trial address (a commit of its own).** GitHub's check of the step's commit failed once, on the test of the script editor that fails there now and then in WebKit and never here (`indenting.spec.ts`, a closing bracket; step 18, point 15), and passed when its failed part was run again on the same commit. The build then went to the trial address, where the checks of the address stopped it before it reached the address itself: the check that opens Paper as a first visitor types a letter at the end of the sample paper's title line, which the paper no longer holds (its title is in its settings file). The check now types at the end of the paper's first heading, on the same first page; nothing else of it changes. It was not run here before the push, since the routine does not hold the checks of an address. Kept as a habit: when the sample paper or a first visitor's screen changes, the checks of the address are run against the built app before the push (`ZEMP_ADDRESS` set to the build served here; the two checks of sizes in WebKit need the host's own packing and fail here by design).

## 14 December 2026: the three browser tests that failed now and then in WebKit on GitHub

Outside the checklist of release 0.4 (after step 20), at the coordinating session's asking: the three tests that step 18, point 15, left noted (`indenting.spec.ts`, a closing bracket; `result-stays.spec.ts`, Return at a statement's end; `first.spec.ts`, the Scratch project's two scripts). Each cause was read from GitHub's logs and the pages it kept, then made to happen on this Mac, where the tests never fail by themselves, by slowing the one thing the cause turns on. Engineering choices; none changes the specification.

**1. `indenting.spec.ts`: the app was at fault, and is mended (`src/editor/typed-over.ts`).** Seen in five of GitHub's runs, always alike: the test replaces the script's four lines by three, and the editor then holds the three and one empty line more. The editor's library (`@codemirror/view` 6.43.15) lets the browser put typed text into the page and reads the page to learn what was typed. Where the text replaces a selection that crosses a line's end, and the selection's last line carries something that is no text of the script (here the key that runs the statement, which stands on the last line once `]` has closed the list; a note or the link to an error does the same), the browsers move what is left of that line about, and the library takes the text the browser announced in place of its reading, but only when it reads within 50 milliseconds of the announcement. Read later, it takes from WebKit's page one empty line too many. A quick machine never takes 50 milliseconds; GitHub's, with two browsers at work on a few cores, does now and then. **Made to happen here** by putting the page's clock 60 milliseconds on once the browser has announced the insertion: the same text with the same empty line, in WebKit and not in Chromium. **It is not the test's doing alone:** a reader who selects all and types one letter got the letter and an empty line under it, and an opening bracket typed over the selection did not go round it. **The mend:** text typed over a selection of several lines is put into the script from the browser's announcement itself, at once, and the browser is told to leave the page as it is; it goes first to whatever handles typed text (a bracket still wraps the selection, a closing bracket is still indented), then into the script as one step of typing, which one undo takes back. Left as they were: text typed within one line, which the page gives rightly however late it is read; text being composed (an input method, a dead key), which is the browser's until it is done; a file shown to be read; more than one selection at once. **Its test** (`tests/browser/typed-over.spec.ts`, three tests in both browsers) types with the clock put on in the same way; in WebKit all three fail without the mend. The test of the indenting is unchanged. **Not chosen:** having the tests' helper delete the selection before it writes, which would have made the test pass and left the reader's case as it was; a newer library, which is a dependency's upgrade and a step of its own.

**2. `first.spec.ts`: the test was at fault, and is mended.** Seen in two runs, both at the second script: what the page printed stopped after "Cragg–Donald F 0.16", the last 34 lines never drawn. The status line says "done" from the end of one run until something else is done, and the start of a whole script's run is not such a thing (a statement run alone says "running"; a whole run leaves the word to the foot, which says "Running"). So after Run was pressed for the second script the test read the first run's "done", and made the window as tall as a page whose outputs were yet to come: on this Mac that run takes 30 milliseconds and is over before the window is measured; on GitHub it took 865, the window was left as it was, and the editor, which draws only the lines near the window, never drew the last outputs. **Made to happen here** by holding each of the engine's answers back a quarter of a second: the same failure to the line. **The mend:** the test waits for the foot to name the run by its number ("Run 2 · …"), which it does only once that run has ended, and then for "done", as `figure.spec.ts` and others already do after a second run. Nothing it holds is changed.

**3. `result-stays.spec.ts`: mended already at step 13; nothing is changed.** Its five failures on GitHub are all of 10 to 13 December, before step 13's commit, and all alike: after the two undos the script read was its first eleven lines. The test then read the script once just after the run and once after the undos, in a window of the usual height. At the instant a run ends the editor still holds every line (seen here: 24 lines for two frames, then the 11 that a window of that height shows); a quick machine made both readings after that instant and found the same eleven lines twice, a slow one made the first within it and compared 24 lines with 11. Step 13 made the window as tall as the page before each reading, which is the right mend for this cause, though the cause was not written down then. In the 16 runs of GitHub's check since, the test has not failed; here it passes 30 times of 30 in WebKit, and with the engine's answers held back. The form it had before step 13 could not be made to fail here in three tries (the engine held back; the page watched after each step; 36 runs twelve at a time), a Mac being too quick for the first reading to fall within those two frames.

**4. Found on the way, and left.** (a) Other tests press Run a second time and wait only for "done". Where what follows is a waiting check they are safe, since it waits for the results themselves; where it is a single reading or `wholeScript`, they can fail as `first.spec.ts` did. They were not read through one by one here. (b) The status line is how a reader who cannot see the foot's light is told that a run has ended (release 0.3.2, step 11, point 2). A second whole run that ends well leaves the word "done" as it was, so nothing may be told; not tried with a screen reader. (c) On this Mac, and never on GitHub, the test of **Run to here** on a line number (`margin.spec.ts`) fails about three times in a hundred in WebKit: the press does nothing and the status stays as it was. It failed once in this work's first routine; run 120 times against the app as it was before the mend it failed 4 times, and against the app with the mend twice, so it is not the mend's doing. Here WebKit's mouse does not land where it is aimed and the tests press a control by another way (`support.ts`), which GitHub's machines do not need. Not looked into further. All three are for the coordinating session to place.

## 14 December 2026: release 0.4, step 21: a paper's citations and cross-references

Open decision #124 (its `refs.bib`, `@key` and `@tbl-main`), with #303, point 3 (the page of before kept while the text does not set). Engineering choices; none changes the specification.

**1. Typst is the checker.** `@card2001` and `@tbl-main` are Typst's own syntax, and Typst already says, at the name's exact place, when a name is neither a label of the paper nor a key of its references. The app adds no second reading of the paper to decide what is right: it takes Typst's refusal and makes it useful (points 6 and 7). The page of the text as it last set stays, marked as not the present text, as for any other refusal; nothing is printed on the page in the wrong name's place.

**2. The settings.** `bibliography:` names the file of references, or a list of them; `citation-style:` names a style Typst carries (`chicago-author-date`, the default, as #124 asks author-date; `apa`, `ieee` and the rest), or a `.csl` file of the project. A path is found from the folder of the settings file, as a reader expects of `../refs.bib`, or from the top of the project where it begins with `/`. A new paper's settings show the two lines commented out, so that a paper that cites nothing asks for no file.

**3. How the template finds the file.** Typst reads a path from the file in which the call is written, which for the template is the app's own folder. So the app's main file now passes the folder of the settings (`folder: "/paper"`), and the template joins the two. The three lines of the main file are held by the same tests as before.

**4. The list of works** is set by the template at the paper's end, under **References**, in the chosen style. Where the paper cites nothing, neither the list nor its heading is set (a paper that only names a file is not given an empty section). Tried with the desktop Typst for a citation as `@key`, as `#cite(<key>)`, for none, and for a cross-reference alone.

**5. What Typst says of the settings and of the file.** A line of the template that reads a setting ends with a mark naming it; what Typst says at such a line is said of the settings file, at that setting's line, begun with its name ("citation-style: unknown style: chicago"; "bibliography: file not found"). An entry of the references file that Typst cannot read is said in Typst's own words at its line of that file, which is given to Typst as text so that its lines are known.

**6. The app reads the references file only to name things.** A small reader of BibTeX in `src/paper/references.ts` takes each entry's key, authors, year and title; it follows braces, quotes, bare values and joined values, passes over `@comment`, `@string` and `@preamble`, an entry it cannot follow, and an entry in a line begun with `%` (as Typst's reader does: tried). It decides nothing about what is valid; Typst does. No dependency is added.

**7. The nearest name.** For a name that is not there, the nearest among the keys of the references and the labels of the paper (and of the sources it includes) is offered: by the count of letters put in, taken out, changed or swapped with a neighbour, capitals apart, within a third of the name's length (two at the least; one for a name of three letters or fewer), the first of two as near. The words are the mock-up's: "No entry mincr1974 in refs.bib. The nearest is mincer1974, Mincer (1974)."; "Nothing in the paper is labelled tbl-mian, and refs.bib has no entry of that name. The nearest is the label tbl-main."; and, where the settings name no file, "… and its settings name no file of references."

**8. One press.** The wrong name is underlined on its line (wavy, in the error's colour), and the words under the line carry a button, **Use mincer1974**, which writes the nearest name in its place: an edit as any other, taken back by ⌘Z. ⌘. (Ctrl+. elsewhere) does the same with the cursor on the line; the key was free in the app and is the one editors use for a quick mend. The list above the page keeps its link to the line and has no button, so that there is one place to mend.

**9. References, beside Writing and Settings.** Where the paper reads a file of references, a third choice in Paper's row shows it as the source beside the page, to paste entries into; the page is set again as it is typed, from the window's text, as for the settings. A paper that reads none has no such choice. The choice shown is kept with the project (`paper.references` in the views file; a file of 0.4, step 20, is read as before). The file pressed in a Project pane opens there too.

**10. `.bib` is written, not only read.** Open decision #228 opens a project's other text files to be read; a file of references is now one the app writes, as `.yml` became at step 20: a `.bib` that no open paper reads opens in a tab of Script and can be edited.

**11. A file named and not there.** The page's pane says so and offers **Make refs.bib**, which makes the file with a few lines of comment that say what it is for and show an entry, and shows it beside the page. A file of comments alone is valid to Typst.

**12. The Outline** lists **References** after the paper's headings, with no line (the heading is the template's), and goes to its page: what the Outline already did for a heading that is not written in the paper.

**13. The sample paper** cites two works (Mincer 1974, a book; Card 2001, an article in Econometrica) from `refs.bib` at the top of the Scratch project, as the mock-up places it, and refers to its figure and its table by their labels (`@fig-schooling`, `@tbl-returns`). A chapter of a handbook was tried first and set aside: Typst's Chicago style prints the book's title twice for it. The title of Mincer's book protects its "and" with braces, as BibTeX's readers do, since the style would otherwise capitalise it. A visitor who already has the sample keeps theirs.

**14. The kept bytes.** The sample's PDF with no time in it is now `cb1adc5b…b92bcb91`; with the time of the comparison, `27c0f177…c5254b28`, byte for byte what the desktop Typst 0.15.1 writes from the same sources, fonts and time (made again on 14 December 2026).

**15. Tests.** Unit: the reader of references, the labels, the count and the nearest name, the words (`references.test.ts`); where a name stands in a line (`said.test.ts`); the live page with a references file typed in the window (`live.test.ts`); with Typst itself, ten cases of citing, listing, styles, a missing and a faulty file, and wrong names (`references.node.test.ts`). Browser, both engines (`paper-references.spec.ts`): the file made by one press and typed in beside the page, a work cited and listed; a wrong key marked and mended by its match, by the button and by the key, and undone; the sample's citations, and a cross-reference to the table and to the figure the script writes, one mistyped and mended.

**16. Help.** "Papers and PDFs" gains "Citations and cross-references"; "Keyboard shortcuts" gains "In a paper" with ⌘.; the picture of the Paper place is made again with the sample as it now is.

**17. Before the push** the checks of the address were run against the built app on this computer (step 20, point 16): the check of Paper passes in both browsers with the new sample (the first paper set with nothing said, a keystroke to its page), but for its limit on the bytes as they travel packed, which a server on this computer, sending nothing packed, cannot meet; that limit is read at the trial address.

**18. At the trial address (a commit of its own).** GitHub's check of the step's commit was green at its first run, and the deployment green. At the trial address the check of Paper opened for the first time failed once in Chromium and passed at its second try: at the first, the foot of the paper's page ("Typst 0.15.1 · set in …") was not there after ninety seconds, while WebKit fetched the same module beside it; at the second, the whole check took four seconds. The log keeps no picture of the page, so what the page showed in those ninety seconds is not known: whether Typst was still being fetched, or the sample paper not yet opened. It was not passed over, because none of the eight deployments before had a check pass at a second try. Tried afterwards: the same check twelve times at `lite.zeff-lang.dev` (six in each browser), all passed; and forty times against the built app on this computer (twenty in each browser, six at once), all passed. Nothing of the step changes what is fetched (the module and its fonts are byte for byte those of step 20; the sample gains one small file). Left as seen once, with no cause found and nothing changed in the app or in the test; if it is seen again, the deployment is to keep the page's picture and the browser's record of the failed try, so that the cause can be read.

## 14 December 2026: release 0.4, step 22: the bar over a paper's source

The owner's instruction: "continue", on model 2 at high effort, as the step recommends. Open decision #303, points 1 to 4 (Spelling is step 23), after the mock-up `paper-bar.html`.

**1. The bar.** A row over the source, as tall as the row of the page's tools beside it (34 pixels): **Insert ▾**, the length, Typst's problems, and at the right **Show in page**, **Find** and **Wrap**. Insert, the length and Show in page are for the writing, and stand only while it is shown; the problems, Find and Wrap stand over the settings and the references too. Where the source is narrow the length gives way first, its end cut, so that no control is lost; at the usual width of 1,200 pixels the whole bar shows, with room to spare.

**2. Insert ▾ is a menu of its own** (`InsertMenu.svelte`), not the app's menu of a row, which has no list beside an item: "Table from a script ›", "Figure from a script ›", "Citation ›" and "Cross-reference ›" open their choices beside the menu, as the mock-up draws them. The arrow keys move through it, → opens an item's list and ← or Escape closes it, and the focus goes back to Insert where the menu is left. An item that cannot be chosen is dimmed and says why on resting: no script exports a table (a `.typ` file), or a figure (a picture); the settings name no file of references, or it has no entry; the paper has no label.

**3. What Insert writes, and where** (`bar.ts`). A heading, a table, a figure and an equation are blocks: on the cursor's line where it is blank, and otherwise after the paragraph the cursor is in, with a blank line between it and the text before and after. A footnote, a citation and a cross-reference are written at the cursor, over what is chosen; a citation gains a space before it where it would join the word before. A table is `#figure(kind: table, include "…", caption: [],) <tbl-…>`, a figure `#figure(image("…", width: 80%), caption: [],) <fig-…>`, as the sample writes them; the file is named from the paper's own folder (`../output/returns.typ`), and the label is made from the file's name (`tbl-returns`, `fig-schooling`), with `-2`, `-3` where the paper has that label already. The cursor waits in the caption, and a heading's word is chosen, to be typed over. The menu shows beside each item what it writes (`= Heading`, `$  $`, `#footnote[]`): the mock-up's `= …` would break the app's rule that an ellipsis says only work going on (the check of names).

**4. One edit, taken back by ⌘Z**, as any typing is, and shaded in the theme's soft green for 1.6 seconds; the editor has the focus once it is written.

**5. What is offered.** The tables and figures the project's scripts write with `export`, found in their text as it stands (as typed, where a script is open), each with the line of its `export`: a Typst file is a table, a picture (`.svg`, `.png`, `.jpg`, `.gif`, `.webp`, `.pdf`) a figure; a data file is not offered. A file two scripts write is offered once, with the first by its path. They are read again each time the paper is set, with the scripts that write the paper's files.

**6. The length** is the words of the writing that a reader reads, counted from the source by its shape as one types (`wordsOf`): its headings, paragraphs and lists, the captions and footnotes (the content in square brackets of a call), and what the code shows where it is shown (`#if`, `#for`, `#context`). Not counted: comments, code (statements to the end of their line, calls, strings), equations, raw text, labels, and the cells of a table or a grid written in the paper. A citation or a cross-reference is one word, as it stands in its sentence. A word is letters and figures, with an apostrophe, a hyphen, a full stop or a comma inside it (`worker's`, `author-date`, `15,366`, `0.153`). The sample paper has 130. The tables and figures are those Typst numbered as it last set the paper: a figure of tables is a table, one of any other kind a figure; a count of none is left out, the words always said.

**7. The problems** are all Typst says of the paper, errors and warnings: "● No problems" in the theme's green, or "1 problem ›" in red, a button that goes to the next problem after the cursor's line, and after the last to the first; one of another file goes to that file.

**8. Show in page (⌘J).** The Paper module gains `spot`: where a line and column of a source are set on the pages, by Typst's own `jump_from_cursor`. Where nothing of the cursor's place is set (code, a blank line), the line's first text is taken, else that of the twelve lines after it, else of the twelve before. Never from the pages of a later setting than those shown. The page is opened where it was closed, scrolled so that the spot stands a third of the way down, and a band across the page marks it for 1.6 seconds; the page then has the focus, and ⌘J there goes back to the source, its cursor where it was. A press on the page already went to its place in the source (step 14). A line set nowhere is said in the status line.

**9. Find (⌘F)** is CodeMirror's own search with replace, at the top of the source, in the app's words and look: find, the next and the one before, all, match case, a pattern, whole words, replace and replace all. Only ⌘F and Escape are given as keys (with Enter and ⇧Enter in its field); the library's other keys (⌘G, ⌘D, ⇧⌘L, ⌥⌘G) are left out, so that the source answers only to keys Help lists.

**10. Wrap** is kept with the editing choices (`zemp-paper-wrap`: `wrap` or `one-line`), on by default as the source was; switched without the editor being made again. It is also in Settings, under Editing ("Wrap a paper's long lines"), found by ⌘K, and forgotten with the other settings on a shared computer.

**11. Dependency.** `@codemirror/search` 6.7.3, MIT, by the maker of the editor; it needs only `@codemirror/state`, `@codemirror/view` and `crelt`, all three already installed. It saves a find-and-replace panel written from nothing.

**12. Help** gains a page of its own, "Writing a paper", with a picture of the bar and Insert open, linked from "Papers and PDFs", which stands at the limit of 24 blocks a page may have; "Keyboard shortcuts" gains ⌘J and ⌘F under "In a paper". The picture of the Paper place is made again with the bar.

**13. Tests.** Native: a line found where it is set, and back by a press (`places.rs`); the worker answers `spot` (`worker.test.mjs`). Unit: the words counted, what Insert offers and writes and where, the problems gone to, the setting kept (`bar.test.ts`, `editing.test.ts`), the spots never of a later setting (`live.test.ts`). Browser, both engines (`paper-bar.spec.ts`, seven tests, forty-two of forty-two in three runs): each item of Insert, shaded, then ⌘Z; an item that cannot be chosen, and the menu by the keyboard; the length as one types; a problem and its line; ⌘J both ways; Find and replace; Wrap kept after a reload and in Settings.

**14. The test of Wrap needs no kept profile.** Its first form reloaded the sample paper in a WebKit profile kept on disk, the one such test that loads Typst. With it, the whole routine twice failed another test that reloads in a kept profile (`kept.spec.ts`): the page was still blank five seconds after the reload. The same WebKit files run together failed now and then with it (three of six runs) and never without it (nine of nine, on the last commit and on this step's work alike), and the app's first start at the addresses on this computer was 386 and 439 ms, so the app is not slower to start. The choice is kept with the settings, which survive a reload without a kept profile; the test now checks it there, by Settings and by what is kept, and switches it both ways from the bar and from Settings before the reload. Run with the same WebKit files, three of three green.

**15. Placed, at the owner's asking (relayed by the planning session):** step 27a, the WebKit test of **Run to here** on a line number (point 4 (c) of the entry on the three WebKit tests), before the pre-release routine.

**16. At the addresses: green at the third run of the deployment, nothing changed between runs.** At the first, the check of the trial address began one second after the upload succeeded and found, for its full minute, the address answering as if the app's caching rules and its function were not there; the deployment stopped before the real address. At the second, the trial passed 20 of 20 and the build went to the real address, where the check of every answer lost its connection (`ECONNRESET`) after 13 minutes, before any finding was printed. Tried from this Mac meanwhile: `lite.zeff-lang.dev` sent the engine and the Paper module packed to the byte as GitHub's build packed them (3,383,790 and 5,797,172), and the twenty browser checks passed there. The check of headers cannot be judged from this Mac for the Paper module, whose packed size it compares with the module built here, not GitHub's. At the third run all was green. Seen twice in one deployment, after none in the eight before: a host slow to serve a new upload, and a lost connection. If either is seen again, the check is to give each request a time limit and say which answer it waited on, so that a lost connection is a finding and not a crash.

## 15 December 2026: release 0.4, step 22a: Settings no longer moves the bottom bar

**1. The column that scrolls holds what is placed in it.** Settings' scrolling column (`.body`) is now `position: relative`, and so is each choice of a segmented control. The hidden input of a choice, placed absolutely, had no containing block short of the page itself, so it was placed below the window and made the page taller than the window at 1,024 × 768; now it stands inside its own label. Its place inside the label is left as the browser puts it: pinned to the label's top-left corner it fell in the control's rounded, clipped corner, and a click on the choice reached nothing (the text-size test timed out in Chromium).

**2. The test is of every place, not Settings alone.** One browser test opens each place at 1,024 × 768 and at 1,440 × 900, and focuses each choice of Settings' four segmented controls: the window's scroll is 0, the page is exactly the window's height, and the bottom bar's foot is the window's foot. So any place that grows the page later is caught, not only this one.

## 15 December 2026: release 0.4, step 23: Spelling in a paper

**1. Typst's own parser says which words are text.** The Paper module reads a source with Typst's parser (`paper/src/spelling.rs`, the binding `prose`) and gives each word of the text by its place, counted in UTF-16 units as the editor counts: the words of headings, paragraphs, captions, items and footnotes. Never a word of code, a label, a reference, a link, an equation, raw text or a comment; nor a "word" that holds a digit (`x1`, `2SLS`) or a full stop (`refs.bib`, `e.g`), which is a name or a short form. Each word is told as beginning a sentence or not (after a full stop, a paragraph break, a heading's or an item's mark, the opening of a block of content), since there a capital says nothing. A hand-written scanner, as the length of step 22 has, would tell these apart less surely than Typst does. The module grew by 7 kB packed (5,799,853 bytes).

**2. The checker is `nspell` 2.1.5 (MIT), with `is-buffer` 2.0.5 (MIT), in Paper's worker.** It reads Hunspell's two files and says whether a word is known; a list loads in about 60 ms and holds about 14 MB. The worker's script grew by 3.8 kB. The browser's own spelling was not used: it cannot be kept off code, labels and equations in every engine, it checks in the browser's language and not the paper's, and no test can see what it underlines.

**3. The word lists: SCOWL's Hunspell dictionaries of British and American English,** as the packages `dictionary-en-gb` 3.0.0 (`en_GB-ise`) and `dictionary-en` 4.0.0 (`en_US`) carry them, each stating `(MIT AND BSD)`. Read in full: the collective work is under SCOWL's MIT-style licence, the affix file and some lists under Ispell's BSD licence, the other sources in the public domain; the UK Advanced Cryptics Dictionary, whose notice asks to be kept, enters from size 80, above these (size 60). All within the licence rule. The notice must travel with every copy: the build writes each dictionary's `license` file out whole (`paper-words-notice`), and Settings, under About, has a row **Word lists** that names SCOWL and shows it. `paper/words/SOURCE.md` has the account.

**4. The lists are not copied into the repository.** Each holds six ordinary English words that contain the letters of a word the repository forbids, so the hooks would rightly refuse the files; and taking those words out would have real words underlined. So the lists stay in their packages, pinned exactly and held to their digests by the lock file, and the build takes them from there. Nothing in the repository holds a forbidden word. The app as it is served does carry the dictionaries whole, as any English spelling checker does; told to the owner.

**5. Fetched when Spelling first wants it, never at the start (R4).** Each list is a file of its own in the build (`paper-words-en-gb`, `paper-words-en-us`: 555 kB whole, about 200 kB as the host packs it), with the project's own words (`paper-words-statistics`, 2.5 kB packed) and the notice. None is fetched by the app's start, by opening a paper, or by the keeper when it first keeps a release (`tools/keep-lib.mjs`); each is kept, checked against the build's digest, when it is first asked for. A browser test holds that nothing is fetched before **Spelling** is pressed, and that an American list is not fetched for a British paper. Off the network, a list never fetched cannot be: the control says so and asks again as one types.

**6. The language.** `#set text(lang:, region:)`, the first of each in the source. No language named, or English: British, unless the region is `us`, then American; English of any other region is judged by the British list, the nearer one. Another language: no list, nothing underlined, and the control and the foot of the window say so (`no word list for German: spelling is not checked`). Text marked as another language's (`#text(lang: "fr")[..]`) is passed over. Which further languages are carried is the owner's to say: most Hunspell dictionaries are under the GPL, the LGPL or the MPL, which cannot ship; a few are permissive.

**7. How a word is judged** (`paper/js/spelling.mjs`), for a paper as a statistician writes one. Known to the list: right. In British English `-ize` is right where the list has `-ise` (organize, standardized), but not for the words that are `-ise` in every English (advise, exercise, surprise, otherwise): the first rule tried let `surprize` through, and a list of those words mends it. A word with an accent is right where the list has it without (the lists are built with accents stripped: café, naïve). A word in capitals (OLS, RCTs) and a single letter are not judged. A word with a capital that the list lacks is taken for a name (Hausman, Pischke) and let be, unless it begins a sentence, where it is judged; one with a capital inside (McFadden) is a name anywhere. This lets a misspelt word in a heading written in capitals pass, and is the price of not underlining every author a paper cites. Hyphenated words are judged part by part, a prefix (non-, semi-, quasi-) being right before its hyphen.

**8. The words of statistics** (`paper/words/statistics.txt`: 301 terms and 157 names, written for this project). Plain word lists lack covariate, quantile, logit, regressor, heteroskedasticity and the like. The list was drawn up by reading Zeff's 275 help pages and the specification (444,262 words) with the dictionaries: the words marked fell from 6,922 to 5,177, and what is left is the names of code those documents write. A test holds that each word is one a dictionary lacks.

**9. In the editor.** A wavy line in the colour of an error under each word, as the mockup draws it. The text is read again 400 ms after the last key, whole (a word once judged is remembered). A word is not marked while the cursor stands at its end, being typed; a marked word that is typed in loses its mark until the text is read again; a reading that comes back for a text since changed is let go.

**10. Off until asked for, and kept.** As the mockup has it, **Spelling** is off at first. The choice is kept in the browser as `zemp-paper-spelling` (`underlined` or `off`), with a switch in Settings under Editing, an entry in ⌘K, and the usual value put back by **Remove**'s reset. It stands in the bar only over the paper's writing, not its settings or references.

**11. No suggestions and no words of one's own.** #303 asks for underlines only. A list of suggestions on a press, and "add to my words", would make Spelling more useful and are put to the owner as a later ruling; nothing of them is built.

**12. The bar's room.** With **Spelling** the bar holds seven things. With the sample paper it fits whole from a window 1,280 wide; at 1,200 the length gives up its end (`130 words · 1 table · …`), as it was built to at step 22. Help's two pictures of the Paper place were retaken.

**13. The specification is not amended,** as at step 22: #303 is the ruling, and the frozen text is the coordinating session's to amend.

**14. A test's note.** In Chromium a press leaves the focus on the control, where a space typed would press it again: the test returns to the text before typing, as a writer does.

**15. With no network.** The lists are not fetched ahead with Paper's module (step 19): that fetching is the ruling of #384 for the module and its fonts, by the build's own table of digests, and the lists' files are named by the build and known to the keeper alone. So a browser keeps a list from the first time Spelling used it there, and Spelling then works with no network; where it was never used, it says that the list could not be fetched, underlines nothing, and asks again at the next key. A browser test, with the host not answering, holds this; it found that the foot's line stayed after the list had come, and the line now gives way (`spelling is checked again, in British English`, or `spelling is off`). The offline tests count the four files apart: neither of the start nor of Paper's ten. Whether the lists should be fetched ahead as well, about 400 kB, is put to the owner.

## 15 December 2026: release 0.4, step 24: the page "Coming from R or Stata"

**1. A page of its own kind, not a page of Using Zemp Lite.** It is about Zeff, not about the app, and it is made from the engine, not written: so it is a kind of Help's page of its own (`{ kind: "coming" }`), at the address `#/help/coming-from-r-or-stata`, with a trail of its title alone, the fourth entry of **Start here** (after Help home, Getting started and Finding help), and found by the search by its title. It stands under no other list.

**2. Made at the build from the carried engine's pages, read by Help's own reader.** The build's tool (`tools/coming.mjs`) asks the engine for its index and every function's page, one function of a name that has two by what it is called on (`summary of a frame`), and reads each page with `src/help/read.ts`, the reader that sets the function's page in Help; `src/help/coming.ts` takes the rows of the table under _Coming from R or Stata_. Node runs both files as they are (it strips their types), so the tool and Help cannot read a page differently. In Zeff 0.10.0 every function has the section: 694 rows, 282 functions, 14 packages.

**3. What the page holds.** One table for each package, in the order the engine lists them, headed Zeff, R and Stata; every row of every function's table, in its page's order. The line "Equivalents" and the notes under each table stay on the function's page. The call in Zeff is the link to the function's page (a row such as `percent: col` under `tabulate` names no function, so the link, not the cell, says whose row it is: its title "Open the page of tabulate"). The packages are listed under On this page. No field to filter the rows: the browser's own find and Help's search serve, and none was asked for.

**4. The build fails where a row calls a name the engine does not have** (#211, item 12). Every name a Zeff cell writes before a bracket, outside quotes, is checked: a function of the engine, a method by the part after its last dot (`mean` of `d.mean(`), a function with a dot in its name whole (`dist.normal`), or a word of the language as the engine's index of the language lists it (`fn`). The build stops with a sentence naming each call, its cell and its function's page. On Zeff 0.10.0 none fails; a test holds that without the language's words `fn` would.

**5. A file of its own, kept with the release.** The page is a module of the build (`coming-from-r-or-stata-*.js`, 75 kB, 19 kB as it travels) fetched when the page is first opened. Unlike the word lists of step 23 it is kept with the release at the first visit, being small and part of Help, which works with no network. In the development server before the worker is built the page says it was made without it; a build stops instead.

**6. The front page's card.** "Coming from R or Stata" now opens this page; it opened **Finding help** while the page did not exist (#247: "the card on R and Stata says 'most pages say what they match', since 64 of the engine's 266 pages … have no section"). Every page has the section now, so its words became "Every function beside what you write in R and in Stata; and search Help by the name you know: lm finds reg." The owner may reword it.

**7. Finding help** says that Start here stands over this page too. No picture was retaken: none shows Start here.

**8. The specification is not amended:** #247, K1 is the ruling.

**9. Step 24a placed** (after the step, on the report of the planning session): the owner met the host's "not yet" (503) at about 15:27, and Paper said "the host answered 503". The report took it for a place of the host without a new deployment's file, but no deployment was running (the last ended at 12:57; step 24's commit had only been pushed), and the public address, asked here that day for a Typst file name it never had, answered the same 503 "not yet". So the guard cannot tell "not yet" from "of an older release", and the likelier cause is a window older than the morning's deployments asking for its own release's Typst after the browser had kept the newer release in its place (step 18). Asking again would never mend that. Placed in 0.4 as 24a, before the pre-release routine, as 22a was: the host tells the two apart by the release's list; the app asks again for a bounded time on "not yet", offers **Load again** on "gone" or where a newer release is already kept, and says each in plain words. Tagged `[engine]` and model 1 · high, not the `[function]` · model 2 · medium suggested, since it changes the host's function and the keeper's part in a window's life.

## 15 December 2026: release 0.4, step 24a: a file the host does not have

**1. What the owner met, and why.** "Typst could not be fetched: zemp_paper_bg.wasm could not be fetched: the host answered 503", at about 15:27, with no deployment running. A browser that has kept Zemp Lite shows a visitor the release it keeps and fetches a newer one meanwhile (step 18). The Paper module is not kept with a release at the start: it is fetched, and then kept, by a window of that release (step 19). Four deployments went out that day, and step 23's, at 10:42, changed Typst. So the window was most likely of a release from before it, kept by the browser at an earlier visit, whose Typst no window had fetched, and the host no longer had that file. (This is read from the records and from the code, and shown by a test; the owner's browser was not looked into.) The host answers "not yet" for any name under `/assets/` that it does not hold, one it never had among them (asked that day: a made-up name, 503, to be asked again in 5 seconds). Asking again would never have brought it. A reader meets the same who returns after a release that changed Typst, in a browser that keeps the app and has not fetched Paper's files: one that saves data, or one whose only visit was short. It is held in two tests of `offline.spec.ts`.

**2. The host's function is not changed.** The step as first placed (step 24, point 9) had it answer "not yet" for a file of the release it serves and "gone" for any other name. It cannot know. For some seconds after a deployment a place of the host may still be the old deployment, asked for a file of the new one: the very case the guard was made for (27 November 2026) is a name the function does not have in its list. A file of an older release is one too. "Gone" for every unlisted name would tell a new window, in those seconds, that its release was no more. The window can tell the two apart, since it knows whether its browser keeps a newer release than its own; so the telling apart is the window's.

**3. Asking again** (`src/app/again.ts`). On the host's "not yet" (503) the file is asked for again after the wait the answer gives (`Retry-After`), never under 1 second nor over 10, and 5 where it gives none; for 30 seconds in all, and no wait is begun that would pass them (seven askings at the host's 5 seconds). Any other refusal ends the asking at once, and so does no answer at all (no network). Paper's files use it, at a paper and when fetched ahead; the engine at the loading screen; and the keeper while it keeps a release (`tools/keeper.js`, its own few lines, since it is not a module), where before one "not yet" left the release unkept until the next visit.

**4. A newer release.** At the first "not yet" the window asks the browser to look at the keeper's file afresh (`lookForNewer`, `src/app/offline.svelte.ts`), which is how a browser learns of a release. The asking stops as soon as a newer release is kept, looked for every quarter of a second through the wait: in the test, within the first wait. Where one was kept already, as at the owner's visit, the file is asked for once. The window then says so and offers **Load again**. A browser with no keeper (a private window of some browsers) has nothing to look with: there the file is asked for the 30 seconds and the window says to try again in a minute. That is left so and noted; such a window keeps nothing of a release, and a reader who loads the page again has the new one.

**5. The words** (#386: plain, two sentences for a semicolon, the status out of the sentence). While asked for again: "The server did not send Typst just now. Asking again, for up to half a minute." Not the planning session's "still reaching the server after an update", which the app does not know to be so. Failed after the 30 seconds: "Typst could not be fetched just now. Try again in a minute." A newer release: "Zemp Lite was updated while this window was open, and the server no longer has this window's Typst. Load the page again to use the new version. Your work is kept in this browser." Any other refusal: "Typst could not be fetched. Try again." No network: "Typst could not be fetched, because nothing answered. Check the network, then try again." Not this release's file: "Typst could not be fetched: what came was not the file of this version. Try again." The loading screen says the same of the engine. The file and what the server answered ("zemp_paper_bg.wasm: the server answered 503, asked 7 times") stand under **Details**, closed until opened, for whoever is asked to report it. "The server", not "the host", in what a reader reads.

**6. A browser that keeps no projects.** Where the browser gives a page no private storage (a private window; the projects screen says "Not kept"), loading the page again loses the project. There the sentence ends: "This browser keeps a project only until the page is loaded again. Export the project first, then load the page again." Found by the test in WebKit, whose test profile is such a browser. The foot's **Newer version ready: load again** (step 18) loads the page again in such a browser without a word: left as it is, and put to the owner.

**7. The other files fetched after the start.** The word lists of Spelling and their notice are scripts the browser fetches by itself, so the app sees that one did not come and not what the host answered: it then looks for a newer release, and where one is kept Spelling's control says "Zemp Lite was updated while this window was open, and the server no longer has this window's word list. Load the page again to check spelling" in place of "it is asked for again as you type". The page Coming from R or Stata does the same; it is kept with the release at the first visit, as every other script, style and picture is, and the pages of Using Zemp Lite are in the app's own script: none of these is asked of the host by a window whose release is kept. A first visit's own scripts, asked for by the page before the app runs, have the page's own word of 27 November 2026, as before.

**8. A paper opened while its files are fetched ahead** now hears at once where that fetching stands, so that it says "asking again" where it is; before, it heard only what came next.

**9. Tests that changed.** The two browser tests that answered 503 for Typst and for the engine and looked for the failure at once now answer 500, a fault of the host, which still fails at once; a 503 is what is asked again. That a lasting "not yet" fails after the bound is held in unit tests on a clock of their own (the page's asking, Paper's fetching, the keeper), not by a browser waiting half a minute.

**10. "asking again…"** at the loading screen's first step is work going on, as "starting…" and "checking…" are: it is added to the words an ellipsis may follow in the check of names (#263).

**11. The tag.** `[engine]`, model 1 · high, as placed. The specification is not amended.

**12. After GitHub's check of the step's first commit (afb35e2), which failed on two of the new tests.** One was the test's own fault, in Chromium: after **Load again** the place says for a moment that no paper is open before it opens the paper it had, and the test pressed at that moment for a list that was gone an instant later; the page kept at the failure shows the paper open and set. The test now waits for the paper. The other, in WebKit, was Typst's file in the newer release stopping at 55 per cent, through the keeper, and never going on in the test's minute: not met here in 36 runs of the three tests, nor before at GitHub in the older test that fetches Typst through the keeper, so its cause is not known. What it showed is a fault of the app whatever the cause: a file that begins to come and stops leaves the pane at its percentage for good, with nothing to press. So a file of Paper's that sends nothing for 20 seconds is taken to have stopped and is asked for afresh, from its beginning, twice at most, the pane saying that it is asked for again; then the pane says "Typst stopped arriving before all of it had come. Try again." Twenty seconds with not one byte is no slow line, and the cost of a wrong guess is the file begun again. The engine at the loading screen has no such guard: its file is kept with the release, and only a first visit fetches it from the host. Held in unit tests (a file that sends three bytes and no more), since a test's browser cannot make the host stop part of the way.

**13. The address check of the first start is given time to say what it saw.** At the deployment of the step's record (2749cb1), Chromium's first visit to the public address did not start the engine in 30 seconds, once, and started in 1.4 seconds at the check's second try; WebKit beside it took 4.1 seconds, and every timing of that run was slow. The check waits 30 seconds for the engine and had 30 seconds in all, so it could not print what the loading screen said, and the cause is not known. From the owner's Mac the same evening, 30 first visits to the public address all started (2.2 to 3.2 seconds one at a time, on a home line). The check's wait is left at 30 seconds, so that a start that fails there still fails; the test as a whole is given 60, so that the loading screen's words are printed. No guard is added to the engine's fetch on a guess. If the words, when next printed, show the engine's file stopped part of the way, the guard of point 12 is to be given to the loading screen too.

## 16 December 2026: release 0.4, step 25: the front page

**1. The example.** `let w = dataset(wages).where(year == 2015)`, then `let m = w.reg(log(wage) ~ educ + exper, se: robust)`, then `m`: one year of the shipped `wages`, two regressors and robust standard errors, so that the print is the engine's whole table of a regression (#247, K6). It is still three lines, which the build checks, and its print is still taken from the carried engine at the build, as at 0.3.1. Two other forms were tried on the engine and set aside. The former example's sample with standard errors clustered by worker printed a note beside the table, on singleton clusters, which the page would not show and the console would. The same model without `se:` gives classical errors, a weaker showing of what a first reader expects. The unit test of the facts now checks that the print is a regression's table and that the engine says nothing beside it.

**2. The print is never broken.** The table's widest line is 75 characters. The print is set with no wrapping, and the card's column is never narrower than it (`minmax(min-content, 1fr)`), so that the table sets the card's least width. Script and print are now 12.5 pixels, the page's least size, where they were 13: at 13 the card would have left too little room beside it at 1,000 pixels. Below 900 pixels, where the page is not laid out for, a line is broken, not cut, as before.

**3. At 1,100 pixels and under.** The left column is narrower there, so the three facts stand one under another, the headline is 44 pixels, and the spacing is a little closer. This keeps the page to one screen at 1,024 by 768, which an earlier test holds; at 1,280 and 1,440 the page is as it was, the facts side by side.

**4. The sentence.** "Runs here" now reads "The engine runs in this browser, and your scripts and data are never sent anywhere. Once loaded, it works with no network." Two sentences in place of the semicolon (#386); the promise of K2 is made now that step 18's test with the network cut passes.

**5. Tests.** One new browser test, in both engines, at 1,024 by 768, 1,000 by 768, 1,280 by 800 and 1,440 by 900: the print in the card equals the build's, as many lines drawn as printed, nothing hidden at the side, and the card within the window, whole at 1,024 by 768. The test of the page's words takes the new sentence. The test that runs the example in the app and compares its print with the card's stands as it was.

**6. After GitHub's first check (171f71e).** On GitHub's Linux machine the page at 1,024 by 768 was 13 pixels taller than the window, where here it had 13 to spare: its fonts set text a little taller. At 1,100 pixels and under the headline is now 42 pixels, the line under it 16, and the facts a little closer, leaving about 40 pixels to spare here. The headline is back on three lines.

## 16 December 2026: release 0.4, step 26: the keyboard's outline

**1. What was found.** Of the four stops of #232 that showed no mark at 0.3.2, two still showed none: the console's field in the foot (P11), which showed only its caret, and the field **Keep rows where** in Data's row (P12), whose edge turned to the accent and nothing more. Help's headings that fold (P13) and the edge between Help's left pane and its page (P14) were found marked, in both browsers and both themes: the ring of the pane's other rows, and the edge's accent line. When that came about was not traced. Both are now held by the step's test, as the other two are.

**2. The console's field.** A ring of 2 pixels in the accent, drawn 2 pixels outside the words with rounded corners, as the app's other stops have it. The field has no box of its own in the foot, so the ring is the field's only mark; it sits inside the foot's height and is never cut.

**3. Keep rows where.** Marked as every other field of the app is with the keyboard in it (the line that asks a name, the projects screen's fields): its edge in the accent and a ring of 1 pixel about it. The search of the cells beside it is given the same, so that the two fields of the row agree.

**4. The test.** One new file, `keyboard-mark.spec.ts`, in both browsers and both themes. Each of the four stops is reached by the keyboard, the Tab key or Shift and Tab, from a stop beside it; the mark is then looked for in a picture of the screen around it, as points in the accent that were not there before. So a mark cut off by its pane, or drawn in a colour no one sees, does not pass. The test failed on the console's field before the change, finding no point of the accent.

## 16 December 2026: release 0.4, step 27: Using Zemp Lite and its pictures

**1. What was already written.** Each step of 0.4 that changed what a reader sees had brought its page up to date in the same commit: the Data place and Variables, edits and suggested kinds, errors and warnings on the line with F8, Paper's settings, citations and its bar, Spelling, and the keys ⌃R, ⌘,, F8 and ⌘J on Keyboard shortcuts. The settings' sentence on Where the work is kept was there from step 15. This step went through every page against the build and wrote what was missing.

**2. Two new pages.** *Settings*, after Keyboard shortcuts: how to open the place, each group and each setting by its words on the screen, and where the settings are kept. *On a shared computer*, after Where the work is kept (#304, point 4): who sees the projects, finishing in three steps, and a private window. Where the work is kept keeps a short section that points to it, and **How to keep work apart ›** on the projects screen now opens it, as step 17 planned. Using Zemp Lite has 17 pages.

**3. What the pages now say that they did not.** The Plots place: each script's latest run in a group of its own, the menu of scripts, a script edited since its run, the plots drawn in the window's theme, and the theme of a saved file. Where the work is kept: a section on working with no network, with Paper's files and a newer version. Running a script: the console line and the history of statements run. Getting started: writing a statement (the list of names, brackets, indenting, a red line before a run), Plots by script, and the gear that opens Settings.

**4. The limits the tests keep.** A page has at most 24 parts, so in Running a script four short paragraphs were joined to the ones before them; no sentence was dropped. A control named in bold is one the help suite finds on the screen. The foot's "Newer version ready: load again" shows only when a newer version has arrived, so it is quoted, not set in bold; so are Wrap, Spelling and A− and A+ in Settings, which the Settings screen does not show. The band of a shared computer is reached in the help suite from ⌘K in a project, since the WebKit the tests drive keeps nothing, as a private window, and has no button for it on its note.

**5. The pictures made again.** All seventeen, from the built app, by `npm run pictures`: the fifteen there were and two new ones, the Settings place and the band of a shared computer with the Scratch project ticked. The scene of the Plots place was behind the build (it looked for "Plots of the last run", the strip's name before step 6) and now looks for the strip's name since. The words of two pictures were brought up to what they show.

**6. What was built, for the specification.** `docs/releases/0.4-built.md` lists what 0.4 built under sections 2, 5 and 7 of the Zemp Specification and for the design guide, each with its ruling and its step, for the coordinating session, which amends them (the release plan, point 11). The specification here is not changed. No coordinating session was running when the step ended, so nothing was sent to one: the file is where it will look.

## 16 December 2026: release 0.4, step 27a: the test of Run to here on a line number in WebKit

The step asked first whether a press of **Run to here** on a line number starts the run every time. Engineering choices; none changes the specification.

**1. What was seen.** The test was run 120 times in WebKit with a record, kept in the page, of every press that reached the document and of the button the test had found. It failed twice, alike: the button found was no longer on the page, another stood in its place on the same line, and no press had reached the document. The run had not been asked for at all: none of the measures the app takes of a part run (`zemp one statement: …`) was there. So the press went to a button the editor had just taken away.

**2. The cause: the app's.** After an edit the engine is asked for its reading of the script twice: at once by the Script place (`MarginPane.svelte`), and again 120 milliseconds after the last key (`workspace-state.svelte.ts`), for the places that are not the Script place. Each reading that arrives is put in `workspace.now`. The Script place made, from each, the lines to offer **Run to here** on and a new function for what a press does; the editor's marker for the words compares that function (`RunToMarker.eq`), found it changed, and drew every button afresh, on the same lines. A press that falls in that moment is lost. The test's other way of pressing (`support.ts`, used where WebKit's mouse does not land where aimed) sends the press to the button it finds, at once, which is why the fault showed here and never on GitHub, where the real mouse first waits for the button to stand still and looks for it again if it has gone. A reader could meet it only by pressing with the mouse within a fifth of a second of a key, and holding the button across that moment; the words under a resting pointer were also drawn twice.

**3. The mend.** What a press does is one function for the life of the place (`runBefore`), as the run key's functions beside it already were, for the same reason. A second reading that changes nothing now draws nothing. One line of the app; the test's way of pressing is unchanged.

**4. The test that would have caught it** (`margin.spec.ts`, "Run to here is drawn once for a script as it stands…", both engines). A word is added to the comment of line 1, the cursor staying on its line; a watcher in the page counts each button newly made for line 8, not counting the same button put back. After 600 milliseconds, well past the second reading, the count is to be one; then the words are pressed and the two statements run. Against the app as it was: 2 or 3 in place of 1, 20 times of 20 in both engines. With the mend: 20 of 20, and 120 of 120 in WebKit. The fixed wait can only make the test pass wrongly on a machine too slow to give the second reading in time, never fail wrongly. The test of the step itself: 360 of 360 in WebKit on this Mac, where 2 or 3 in a hundred failed (at that rate, a chance of about one in ten thousand).

**5. Found on the way, and left.** (a) The second reading itself: it serves the places other than Script, and with the mend it draws nothing in Script. Whether an equal reading redraws anything else (the notes, the Outline) was not looked into; the run key was already guarded. (b) The editor's library (`@codemirror/view`) keeps a gutter's elements by their order, and gives the line the cursor is on an element in every gutter; so when the cursor moves to a line above or below the offered ones, every **Run to here** button after it is drawn afresh. This happens within the key that moves the cursor, so no press can fall inside it; left as the library has it. (c) In step 27's last routine a second WebKit test failed once under load (`kept.spec.ts`, a project made while the app stood at /app/, 32 seconds); alone it passed 10 of 10. Not this fault; to be looked at if it returns in step 28's runs.
