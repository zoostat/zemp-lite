# Scripts with what `zeff run` printed for them

Each `name.zeff` here was run as `scripts/main.zeff` of a project by the command line of the released
Zeff 0.11.0 (26 December 2026); what it printed and said is kept beside it as `name.stdout` and
`name.stderr`. (The command lines of 0.7.0 to 0.10.0 had each printed and said the same bytes for
these files; 0.11.0 writes a heading, a number and a list otherwise, as below.) The browser tests run
the same scripts through the interface and hold what the page shows under the statements to these
files: a plain script, one with warnings, one that stops at an error, and one the engine's check
refuses before it starts.

Everything kept in this folder and in `tests/sandbox/` was made again by the command line of the
released 0.11.0 on 26 December 2026 (release 0.5, step 3), after the way of making each had been
shown to give the files of 0.10.0 byte for byte with the command line of 0.10.0. What 0.11.0 changed
is named in `docs/decisions.md` under that step: a heading is `name: fact, fact` (a colon after the
name and commas between the facts, where a raised dot stood); a decimal number is printed at seven
significant digits where six stood; the least and the greatest of a whole number are whole in
`summary`; a standard error is never printed as zero; a list is printed in brackets; messages are
whole sentences; every `import` says what it read; the pages of the help have a new first line; and
every line that names the engine. No number changed other than by more digits.

From 0.11.0 the command line ends what it says with a line `run recorded: .zeff/runs/<id>`, whose id
differs at every run. It is the command line's own, not the engine's, and is left out of every file of
what was said that is kept here and in the studies (`examples/studies/`).

`example/` is the example the browser tests are written on: the Scratch project's example of release
0.1 (`scripts/main.zeff`), with what the released `zeff run` 0.11.0 printed and said for it
(`expected/`), and in `widths/` what it printed at 40 and at 80 characters (`zeff run --width`). The
tests write it into the Scratch project, whose own scripts a visitor opens (`tests/sandbox/`, with
their expected outputs beside them, and tests of their own).

`figures/example-with-exports.zeff` is that example with the two `export` lines the interface
adds to draw its two plots at 567 by 352 pixels (150.02 by 93.13 mm); the two SVG files beside it are
what the released command line wrote for that text (0.11.0 wrote the bytes of 0.10.0). A unit test
holds the text the interface composes to this file, and the engine's worker build to these bytes.

`figures/plots-with-exports.zeff` is the Scratch project's third script, the showcase of plots
(`tests/sandbox/scripts/plots.zeff`), with the 21 `export` lines the interface adds to draw its
plots at the same size; `figures/plots-figures.sha256` holds the SHA-256 of each file the released
command line wrote for that text (2.2 MB in all, so their digests are kept in place of the files). A
unit test holds the engine's worker build to these digests.

`figures/diagram.zeff` is a causal graph written as a `dag { }` block and drawn with `plot` (from Zeff
0.10.0), and `figures/diagram-with-exports.zeff` the same with the one `export` line the interface
would add to draw it at 150.02 by 93.13 mm; `figures/diagram-figure-1.svg` is what the released
command line wrote for that text (0.11.0 joins the facts of a graph's caption with commas, so the
three figures of a causal graph kept here changed in that line). A test of the worker holds the figure it gives for the graph's
statement to this file, byte for byte, and a browser test draws the graph under its statement.

`figures/example-screen.zeff` and `figures/diagram-screen.zeff` are the example and the causal
graph with `export` lines that give each plot the theme `screen` first, in its light form and in
its dark (`.theme(screen)`, `.theme(screen, mode: dark)`), at 150.02 by 93.13 mm:
`figures/screen-figures.sha256` holds the SHA-256 of each file the released command line (0.11.0)
wrote for them, and of the six files it wrote for `(schooling).theme(screen).export(…, size:
one_column)` and `(drawn).theme(screen).export(…, size: one_column)` after the plot's statement, in
SVG, PDF and PNG, as the viewer's **Save** writes them. Tests hold the figures the viewer shows
(Zemp Lite 0.4, step 5: a plot whose script names no theme is shown in `screen`) and the files
**Save** writes to these digests, in the worker's build and in both browsers.

`figures/graph.zeff` is the causal graph of the Language Reference, section 7.3, with a fit of the
`staff` data held against it (warnings W0510 and W0511 at the check's line) and the graph drawn and
bound as `drawn` (release 0.4, step 3). `figures/graph-one-column.svg`, `.pdf` and `.png` are what
the released command line 0.11.0 wrote for it with `drawn.export("graph-one-column.<format>", size:
one_column)` added, made twice to the same bytes on 26 December 2026: the file the plot viewer's
**Save** must give for the graph, byte for byte.

`figures/schooling-one-column.svg`, `.pdf` and `.png` are what the released command line wrote for the
example with `(schooling).export("zemp-export.<format>", size: one_column)` added: the file the plot
viewer's **Save** must give for the same plot, format and page, byte for byte.

`specification-sample.stderr` is what the released command line says of the specification's sample
script (`docs/spec/zeff_samples.zeff`) run as a project's `scripts/main.zeff`. That script is written
for Zeff 1.0 and uses a module of a project of its own, so the engine refuses it before it runs; the
app must show the refusal as the command line of 0.11.0 words it.

`repl/` holds what the released `zeff repl` of 0.11.0 printed and said when it was given, in a new
project, the lines of `console.txt` (`vars.stdout`, `console.stderr`, and the script `:save` wrote,
`explore.zeff`) and of `paths.txt` (`paths.stderr`). The console line's `:vars` and `:save` are held
to them, and the console's own answers are worded as these files word them; `:clear`, which the
console line has and `zeff repl` does not, is named there as unknown.

`report/` holds the reports the released `zeff report-bug` of 0.11.0 wrote into `.zeff/reports/` for
`error.zeff` and `framed.zeff`, each run as `scripts/main.zeff` of a new project on this machine
(`platform: aarch64 macos`). A report's file name ends with a digest that follows the engine's version,
which the report states, so both names changed with the engine. The worker's report of each is held to them byte for byte; the
browser's, which names its platform `wasm32 browser`, differs in that line alone.

`packages/<package>.txt` is what the released command line prints for `zeff help package <package>`
(0.11.0), for each of the fourteen packages the engine ships: the functions with their one lines, in
the engine's order. The index of the help the worker gives is held to them. (Until 0.10.0 the command
was `zeff help <package>`, which prints the page of the function of that name for `text`, `plot`,
`datasets` and `glm`, so those four had no file.)

`help-add.txt` is what the released command line prints for `zeff help add` (0.11.0): a page with every
kind of part a function's page has (a list, sub-headings, a table of R and Stata, an example in the
prose, another function of the name to come). The browser tests hold the words of the formatted Help
page to it, and a unit test holds it to what the worker gives.

`help-summary.txt` is what it prints for `zeff help summary`, a name of two functions: from 0.10.0 a
chooser of the two, where it printed both pages one after the other. `help-summary-of-a-frame.txt` and
`help-summary-of-a-result.txt` are what it prints for `zeff help summary of a frame` and `zeff help
summary of a result`: the page of each, which says in its first line which it is (`summary of a frame:
Table of …`, with the page's facts at the right of the line, from 0.11.0). The worker gives the same
three prints once it has been given the help pages of its build, and the Help place shows each
function's page from the second and the third.
`help-nosuch.stderr` is what it says of a name it has not, and `explain-W0201.txt` what `zeff explain
W0201` prints.

`pin/zeff.toml` is the manifest the released `zeff new demo` of 0.8.0 wrote, and
`pin/another-engine.stderr` what the released `zeff run` of 0.11.0 says of a project that holds it, and
`zeff check` of 0.11.0 in the same words (both end with exit code 4): a project runs on the engine it
names and on no other (Z0710). The worker makes the same refusal, held to this file (release 0.3,
step 3b).

`binary.zeff` is the methods Zeff 0.9.0 brought, in eleven lines: a logistic regression, the same
read as odds ratios, a marginal effect, the classification table, the ROC curve drawn, and a fit the
engine refuses because one variable separates the outcomes (Z0803), after which nothing runs.
`binary.stdout` and `binary.stderr` are what the released `zeff run` of 0.11.0 printed and said for it
(it ends with exit code 1), and `check/binary.stderr` what `zeff check` said. The browser tests hold
what the page shows for it to these files (release 0.3, step 5).

`code-examples.txt` lists every explained code of the engine with whether its example, run as it stands in
the session of the examples of Help, prints what its page says (`as its page says`) or not (`otherwise`).
An explained code's example is an illustration the engine does not hold to itself, so the app does not run
it as its page opens (release 0.3, steps 9 and 10). The file is written by the test that holds it
(`src/help/examples.node.test.ts`), with `ZEMP_KEEP_CODE_EXAMPLES=1 npx vitest run src/help/examples.node.test.ts`
after `npm run build:worker`, at a new engine, and read in the change it makes.

`readers/` is a project of one script that writes three workers and their pay as a Parquet file, a
workbook and a Stata file and reads each back (release 0.5, step 3), with the three files the released
command line of 0.11.0 wrote for it (`output/`, the same bytes at two makings a minute apart) and what
it printed and said (`expected/`). In a browser the engine reads and writes the first two with the
readers it takes as a file apart, and the third by itself: the worker's build is held to these bytes
and prints, and the browser tests add the files to a project and write them from a run.

`formatted.json` holds, for every script of this repository and of the engine's sample projects, the
SHA-256 of what the released `zeff fmt` 0.11.0 writes of it (release 0.5, step 37). It is made by
`node tools/keep-formatted.mjs <the released zeff>`, at a new engine or when a script is added or
changed, and `src/editor/formatted.node.test.ts` holds **Format the script** to it.
