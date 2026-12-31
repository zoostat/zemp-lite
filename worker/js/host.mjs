// The messages of the engine's worker (Engine and Project Specification, section 8.3, point
// 7). The interface and the worker speak in messages; this file is the worker's side, the
// same in a Web Worker of the browser and in a worker thread of Node, where it is tested.
// The messages are those of the worker of the Zeff repository's own browser build, with two
// additions: a file of the project is given back (`read`), and a message that carries an
// `id` is answered with the same `id`, so that the interface can tell its answers apart.
//
// From Zeff 0.11.0 the engine a browser is sent is without its full help pages, its sample
// datasets and its large readers (open decision #384, point 2): three files of the same
// build, which the interface fetches by the names the engine asks for them by and gives here
// (`engineFiles`, `supply`). The engine checks each and takes it whole or refuses it. The
// readers' file is a WebAssembly file, started here once the engine has taken it
// (`readers.mjs`).
//
// Messages in:
//   { type: "open", name, cancel, budget, keptFrom }   a project called `name`; `cancel` is a
//                                       SharedArrayBuffer of four bytes, the cancel flag;
//                                       `budget`, where the app around gives one, the bytes
//                                       a run, a filter and a report of the project may use;
//                                       `keptFrom`, where a test gives one, the microseconds
//                                       from which a statement's result is kept in the
//                                       result cache, in place of the engine's 10,000
//   { type: "engineFiles" }             the three files of the engine's build, each by its
//                                       name and whether the engine is still without it
//                                       (needs no project)
//   { type: "supply", which, bytes }    one of the three, "help", "data" or "readers", as a
//                                       Uint8Array (needs no project)
//   { type: "file", path, bytes }       a file of the project, as a Uint8Array
//   { type: "run", script, text, width } run the text of a script of the project, its tables
//                                       printed at `width` characters (0 or none: 118)
//                                       with `only`, a list of lines, the statements that begin
//                                       on them run alone, the others blanked
//                                       with `aside: true`, a run for the plots of its script
//                                       alone: the engine keeps them, and leaves the frames
//                                       and the prints of the last run as they were
//                                       with `fresh: true`, a run that reads no result kept
//                                       of an earlier run (release 0.5, step 27)
//   { type: "standing", script, text, width }   whether each statement's result in the
//                                       script's last recorded output still stands, for the
//                                       text as it stands and without a run; `width` is the
//                                       width that run was printed at
//   { type: "statements", script, text } the statements of a text, without running it
//   { type: "check", script, text }     the engine's check of a text, as `zeff check` makes it
//   { type: "dependencies", script, text }  what each statement of a text needs
//   { type: "language", body }          a message of the Language Server Protocol for the
//                                       engine's language server, over the project
//   { type: "rows", name, offset, limit, sort, desc, filtered, search }   rows of a frame of
//                                       the last run as the data viewer shows it, each cell as
//                                       the engine prints it: sorted by the variable `sort`
//                                       (descending where `desc`), kept to the rows of the
//                                       last filter where `filtered`, and to those `search` finds
//   { type: "report", script, text }    the bug report of the script's failure, as `zeff
//                                       report-bug` builds it; written nowhere, sent nowhere
//   { type: "vars", script, text }      the bindings of a text with their types, as `zeff
//                                       repl`'s `:vars` lists them
//   { type: "runs" }                    the runs recorded in the project, as `zeff runs list`
//                                       gives them (release 0.5, step 25)
//   { type: "runShown", run }           one recorded run, as `zeff runs show` gives it
//   { type: "runsCompared", first, second }   two recorded runs, as `zeff runs diff` compares
//                                       them
//   { type: "verify", shown, runs }     verify the replication package the project was opened
//                                       from, as `zeff verify` does (release 0.5, step 31):
//                                       `shown` its name, `runs` its author's runs
//   { type: "lastOutput", script, kept }   the last output of a script, for its page when a
//                                       project is opened (release 0.5, step 26); `kept` is
//                                       the text the interface kept of the run, or null
//   { type: "filter", name, condition } keep the viewer's frame to the rows of a condition,
//                                       as `name.where(condition)` keeps them
//   { type: "importPreview", script, call, rows, look?, member? }   read a data file for the import
//                                       preview, by the one statement that binds `call`, apart
//                                       from the runs of the page (release 0.5, step 19);
//                                       with `look`, the path of the file, what there is to
//                                       choose from in it (steps 20 and 22), and with `member`
//                                       in that file of a zip archive
//   { type: "help", name, script? }     the help page of a name, as the engine's record of it
//                                       (`zeff help <name> --format json`); with `script`
//                                       ({ path, text }), a function that script defines first
//   { type: "explain", code }           the explained page of a code (needs no project)
//   { type: "codes" }                   every code with an explained page (needs no project)
//   { type: "helpIndex" }               the index of the help: the packages shipped, their
//                                       functions and the datasets (needs no project)
//   { type: "methodsIndex" }            the index of the methods, by topic (needs no project)
//   { type: "methodPage", name }        a method's page, by its name or file name
//   { type: "languageIndex" }           the pages of the language (needs no project)
//   { type: "languagePage", name }      a page of the language, by its name, its file name
//                                       or a word of the language it is found by
//   { type: "frame", name }             a frame of the last run, by the name of its binding
//   { type: "read", path }              a file of the project: one put in, or one a run wrote
//   { type: "remove", path }            forget a file of the project, or a folder with all it
//                                       holds: the reader renamed, moved or deleted it
//   { type: "example", text, width, limit, cancel }   run the text of an example of Help in a
//                                       session of its own (needs no project, and touches
//                                       none): it sees the datasets the engine ships and the
//                                       small files the engine's pages read, and nothing of
//                                       the reader's project. `limit` is the milliseconds
//                                       after which it is stopped before its next step;
//                                       `cancel` a flag of its own, as `open` has one
//   { type: "examplePlot", line, width, height, screen }   the plot a statement of the last
//                                       example made, on a page of a size in millimetres;
//                                       `screen` as `plotSvg` has it
//   { type: "plotSvg", script, text, line, width, height, screen }   the plot the statement on
//                                       `line` of the last run made, laid out on a page of a
//                                       size in millimetres with nothing run; with `screen`,
//                                       "light" or "dark", a plot whose script names no theme
//                                       is drawn in the theme `screen` in that form (#349),
//                                       and without it every plot in its own theme; with
//                                       `view`, the JSON of a view (limits along `x` and `y`,
//                                       `fit`, the keys `hidden`; "{}" for none), the plot
//                                       under that view, and the answer has `frame` (#350);
//                                       a view of a diagram may give `at`, a column and a
//                                       row to each node in the graph's order, and the
//                                       answer of a diagram has `graph`: where its nodes
//                                       and edges stand, the step of the grid of `at:`, and
//                                       the place of each node on it (#350, point 8)
//   { type: "plotScene", script, text, line, view }   the scene of that plot under a view:
//                                       every mark in the units of the data, with its row
// Messages out:
//   { type: "plotWrites", script, text, line, view }   what a script adds to the plot's
//                                       statement to draw it under a view (#350, point 5)
//   { type: "ready", version }          once, when the engine is loaded: the engine's version
//   { type: "opened", name }
//   { type: "engineFiles", help, data, readers }   the answer to `engineFiles`: each
//                                       { name, waiting }
//   { type: "supplied", which, name }   the engine took the file; a file it refuses (of
//                                       another build, damaged, cut short) is an `error`
//                                       with the engine's own words
//   { type: "filed", path }             the file was put into the project; with `readers:
//                                       true` where it is of a format the readers' file
//                                       reads and the engine is still without that file
//   { type: "removed", path, was }      the file or folder was forgotten; `was` is whether
//                                       there was one
//   { type: "ranges", statements }      first in a run: [{ line, end, kind }]
//   { type: "started" | "finished" | "pass" | "output", ... }   while a run goes
//   { type: "done", exit_code, stdout, stderr, statements, frames, written }   its outcome: each
//                                       statement with what it printed, said and made, and
//                                       the frames its bindings hold: [{ name, rows, variables }];
//                                       with `readers: true` where it stopped for want of
//                                       the readers' file (Z0723), `data: true` where for
//                                       want of the sample datasets (Z0721), and `help:
//                                       true` where it printed a help page without the rest
//                                       of it, each while the engine is still without that
//                                       file: the interface fetches it and runs again
//   { type: "statements", statements }  the answer to `statements`: [{ line, end, kind }]
//   { type: "checked", exit_code, said, found, summary, findings }   the answer to `check`
//   { type: "language", messages }      the answer to `language`: the bodies of the server's
//                                       messages, in order
//   { type: "rows", name, header, total, kept, offset, variables, rows }   the answer to
//                                       `rows`: each variable with its header's distribution
//   { type: "filter", ok, rows, said, stopped }  the answer to `filter`: `stopped` where the
//                                       flag was set before the engine's next step
//   { type: "preview", ok, total, variables, rows, said, sheets }   the answer to `importPreview`:
//                                       whether the file was read, how many rows it has, each
//                                       variable's name, type and count of missing values, its
//                                       first rows (`null` for a missing value), all the
//                                       engine said of the statement, and, of the
//                                       file `look`, the names of its `sheets`, and where
//                                       there are any its `members` (the files of a zip
//                                       archive), its `arrays` (of records of a JSON file),
//                                       and the first `lines` of a text and the characters of
//                                       its `longest`; with `readers: true` where the
//                                       engine is without the readers' file the data file wants
//   { type: "vars", printed, said }     the answer to `vars`
//   { type: "runs", text, list, more }  the answer to `runs`: what `zeff runs list` prints,
//                                       what it gives as JSON, and for each run its warnings,
//                                       its errors and whether what it printed is still kept
//   { type: "runShown", ok, run, text, record, output }   the answer to `runShown`: what `zeff
//                                       runs show` prints, the record, and what the run's
//                                       statements printed (null once let go); or ok false
//                                       and `message`, the engine's reason
//   { type: "runsCompared", ok, text, diff }   the answer to `runsCompared`: what `zeff runs
//                                       diff` prints and gives as JSON; or ok false and why
//   { type: "verified", ok, verdict, exit_code, text, report }   the answer to `verify`: the
//                                       verdict's words, what `zeff verify` prints and what
//                                       it gives as JSON; or ok false and `message`, with
//                                       `pinned` and `engine` where the package pins another
//                                       engine. With `readers: true` or `data: true` where a
//                                       script stopped for want of that file of the engine's
//                                       build, which the engine is without
//   { type: "standing", script, checked, run, statements }   the answer to `standing`, as
//                                       the engine gives it: each statement with its line,
//                                       whether it stands, whether a run would read it from
//                                       the cache, the statement of the last output it was,
//                                       and where it does not stand, the reasons
//   { type: "lastOutput", last, began, script_text }   the answer to `lastOutput`: the
//                                       engine's last output of the script (null where no run
//                                       of it is recorded with its output), when each run
//                                       named there began, and the script as it ran (null
//                                       where neither the file nor `kept` is that text)
//   { type: "report", ok, kind, code, name, text, kept, of, reduced }   the answer to
//                                       `report`; where there is nothing to report, ok is
//                                       false and `message` says why
//   { type: "help", record, message }   the answer to `help`: the engine's record (its kind,
//                                       its page in parts, its notes, its text), or null and why
//   { type: "explained", page }         the answer to `explain`: the page, as `zeff explain
//                                       --format json` gives it, its `text` what it prints
//   { type: "codes", families }         the answer to `codes`
//   { type: "helpIndex", engine, packages, datasets }   the answer to `helpIndex`: each
//                                       package { name, tier, functions }, each function
//                                       { name, summary, names }, each name of R or of Stata
//                                       { of, name, shown, from }; each dataset { name, title,
//                                       summary }
//   { type: "methodsIndex", version, topics }   the answer to `methodsIndex`: each topic
//                                       { name, slug, methods }, each method { name, slug,
//                                       summary, call }
//   { type: "methodPage", page }        the answer to `methodPage`: the page's parts, as the
//                                       engine's `method` gives them, `text` what it prints
//   { type: "languageIndex", version, pages }   the answer to `languageIndex`: each page
//                                       { name, slug, summary, words }
//   { type: "languagePage", page }      the answer to `languagePage`, as `language_page`
//                                       gives it; a name neither has is an `error`
//   { type: "dependencies", statements } the answer to `dependencies`:
//                                       [{ line, makes, reads, seeds, needs }]
//   { type: "frame", name, bytes }      the frame as an Arrow stream, in a Uint8Array whose
//                                       buffer is passed to the interface and not copied
//   { type: "read", path, bytes }       the file, passed in the same way; `bytes` is null
//                                       where the project has no file of that path
//   { type: ..., example: true }        each event of an example's run, marked as an
//                                       example's: "ranges", "started", "finished", "pass",
//                                       "output"
//   { type: "exampleDone", exit_code, stdout, stderr, statements, plots, stopped }   its
//                                       outcome, as `done` has it, with `readers`, `data`
//                                       and `help` as there; `stopped` is "slow" where
//                                       it ran beyond its limit, "asked" where the interface
//                                       stopped it, and null where it ran to its end
//   { type: "plot", line, ran, held, theme, dark, themed, svg, message, of_size }   the
//                                       answer to `plotSvg` and to `examplePlot`: the figure,
//                                       the theme it is drawn in, whether in its dark form,
//                                       and whether the script names a theme
//   { type: "scene", line, ran, held, scene, jitter, message }   the answer to `plotScene`:
//                                       the engine's scene, and for each layer of the script
//                                       whether its marks are spread at random
//   { type: "writes", line, ran, held, calls, rows, own, none, lines, message }   the answer to
//                                       `plotWrites`: the calls after the plot, the condition
//                                       that keeps the rows of its frame and of each layer's
//                                       own, whether no group is left, and whether the types
//                                       of its lines are dealt afresh
//   { type: "error", message }          a message the worker could not act on
//
// A run is cancelled by the interface writing 1 into the flag: a worker that is computing
// reads no message, so the engine reads the flag before each step. The flag is the
// interface's: it clears it before it asks for a run, and the worker never writes it. A
// filter of rows is cancelled by the same flag (release 0.5, step 28), which the interface
// clears before it asks for one, and it asks for none while a run is going.

import { readersOf } from "./readers.mjs";

// The script an example of Help is run as: the name the engine's own pages were made under.
const EXAMPLES_SCRIPT = "examples.zeff";

/** The form of the theme `screen` a message asks for, or none: the engine refuses another word. */
const screenOf = (screen) => (screen === undefined || screen === null ? undefined : String(screen));

/**
 * The time of the device as its local wall clock has it, with no zone, in microseconds since
 * 1970-01-01 00:00:00: what `today()`, `now()` and `timer(…)` of a reader's project read
 * (release 0.5, step 5; Language Reference, section 3.8), as the command line gives it. The
 * clock on the wall, so the zone's offset at this instant is taken off the instant's count.
 */
export function deviceClock() {
  const now = new Date();
  return (now.getTime() - now.getTimezoneOffset() * 60000) * 1000;
}

/**
 * Serve an engine over a port. `clock` is what the engine reads the time from, afresh at
 * each asking: the device's, unless whoever starts the worker gives another (a test's).
 */
export function serve(engine, port, deviceBytes, clock = deviceClock) {
  let project = null;
  let flag = null;
  // The session of the last example of Help, and the example that is running: its own flag,
  // the time it must end by, and why it was stopped, where it was.
  let example = null;
  let going = null;
  // The way to the readers' file, once the engine has been given it.
  const readers = readersOf(engine);
  // Whether the engine is still without a file of its build. (The help file's `waiting` is
  // how many pages the engine is without; the others' is yes or no.)
  const without = (which) => {
    const { waiting } = JSON.parse(engine[`${which}_file`]());
    return waiting === true || waiting > 0;
  };
  // What a run wanted of a file the engine is still without (release 0.5, step 4): it stopped
  // for the readers (Z0723) or for the sample datasets (Z0721), or it printed a help page
  // short, under the heading the engine ends such a page with. The interface fetches the
  // file and makes the run again.
  const wanting = (done) => {
    const wants = {};
    if (/^error\[Z0723\]/m.test(done.stderr) && without("readers")) wants.readers = true;
    if (/^error\[Z0721\]/m.test(done.stderr) && without("data")) wants.data = true;
    if (/^THE REST OF THIS PAGE$/m.test(done.stdout) && without("help")) wants.help = true;
    return wants;
  };
  // What the engine calls while it runs.
  globalThis.zeffHost = {
    now: () => clock(),
    readers: (question, file) => readers.ask(question, file),
    event(json) {
      port.postMessage(going === null ? JSON.parse(json) : { ...JSON.parse(json), example: true });
    },
    cancelled() {
      if (going === null) return flag !== null && Atomics.load(flag, 0) === 1;
      if (going.flag !== null && Atomics.load(going.flag, 0) === 1) going.stopped ??= "asked";
      else if (performance.now() > going.until) going.stopped ??= "slow";
      return going.stopped !== null;
    },
  };
  port.onmessage = (message) => {
    const said = message.data ?? message;
    // An answer carries the `id` of what it answers, where that had one.
    const answer = (reply, transfer) =>
      port.postMessage(said.id === undefined ? reply : { ...reply, id: said.id }, transfer);
    const refuse = (text) => answer({ type: "error", message: text });
    if (said.type === "open") {
      if (project !== null) project.free();
      project = new engine.Project(said.name);
      // The memory its runs may use, where the app around the engine gives it (release 0.5,
      // step 7): a browser's page gives none, and the engine reckons from the device.
      if (typeof said.budget === "number" && said.budget > 0) project.giveBudget(said.budget);
      // From how long a statement's result is kept in the result cache, where a test says.
      if (typeof said.keptFrom === "number" && said.keptFrom >= 0) {
        project.keepResultsFrom(said.keptFrom);
      }
      flag = said.cancel ? new Int32Array(said.cancel) : null;
      answer({ type: "opened", name: said.name });
      return;
    }
    if (said.type === "engineFiles") {
      const of = (line) => {
        const { name, waiting } = JSON.parse(line);
        // The help file's is how many pages the engine is without; the others' is yes or no.
        return { name, waiting: waiting === true || waiting > 0 };
      };
      answer({
        type: "engineFiles",
        help: of(engine.help_file()),
        data: of(engine.data_file()),
        readers: of(engine.readers_file()),
      });
      return;
    }
    if (said.type === "supply") {
      const bytes = new Uint8Array(said.bytes ?? []);
      const give = {
        help: () => JSON.parse(engine.supply_help(bytes)),
        data: () => JSON.parse(engine.supply_data(bytes)),
        readers: () => readers.take(bytes),
      }[said.which];
      if (give === undefined) {
        refuse(`no such file of the engine: ${String(said.which)}`);
        return;
      }
      const taken = give();
      if (taken.type === "error") refuse(taken.message);
      else answer({ type: "supplied", which: said.which, name: taken.name });
      return;
    }
    if (said.type === "explain") {
      answer(JSON.parse(engine.explainPage(String(said.code))));
      return;
    }
    if (said.type === "codes") {
      answer(JSON.parse(engine.codesExplained()));
      return;
    }
    if (said.type === "helpIndex") {
      answer(JSON.parse(engine.helpIndex()));
      return;
    }
    // The methods and the language (#211, stage 2): each index, and a page of either, under
    // a type of its own, so that a page asked for is told from the language server's answers.
    if (said.type === "methodsIndex") {
      answer({ ...JSON.parse(engine.methodsIndex()), type: "methodsIndex" });
      return;
    }
    if (said.type === "languageIndex") {
      answer({ ...JSON.parse(engine.languageIndex()), type: "languageIndex" });
      return;
    }
    if (said.type === "methodPage" || said.type === "languagePage") {
      const found = JSON.parse(
        said.type === "methodPage"
          ? engine.methodPage(String(said.name))
          : engine.languagePage(String(said.name)),
      );
      answer(found.type === "error" ? found : { type: said.type, page: found.page });
      return;
    }
    if (said.type === "statements") {
      answer(JSON.parse(engine.statements(String(said.script), String(said.text))));
      return;
    }
    if (said.type === "example") {
      // A session of its own for each: nothing is left from one example to the next.
      if (example !== null) example.free();
      example = new engine.Example();
      const text = String(said.text);
      const limit = Number.isFinite(said.limit) && said.limit > 0 ? said.limit : Infinity;
      going = {
        flag: said.cancel ? new Int32Array(said.cancel) : null,
        until: performance.now() + limit,
        stopped: null,
      };
      try {
        const ranges = JSON.parse(engine.statements(EXAMPLES_SCRIPT, text));
        port.postMessage({ type: "ranges", statements: ranges.statements, example: true });
        const width = Number.isInteger(said.width) && said.width > 0 ? said.width : 0;
        const done = JSON.parse(example.run(text, deviceBytes ?? 0, width));
        answer({
          type: "exampleDone",
          exit_code: done.exit_code,
          stdout: done.stdout,
          stderr: done.stderr,
          statements: done.statements,
          plots: done.plots,
          stopped: going.stopped,
          ...wanting(done),
        });
      } finally {
        going = null;
      }
      return;
    }
    if (said.type === "examplePlot") {
      if (example === null) {
        refuse("a plot of an example was asked for before an example was run");
        return;
      }
      answer(
        JSON.parse(example.plot_svg(said.line, said.width, said.height, screenOf(said.screen))),
      );
      return;
    }
    if (
      ![
        "file",
        "remove",
        "run",
        "frame",
        "read",
        "check",
        "printedAt",
        "plotSvg",
        "plotScene",
        "plotWrites",
        "dependencies",
        "language",
        "help",
        "rows",
        "filter",
        "importPreview",
        "vars",
        "report",
        "runs",
        "runShown",
        "runsCompared",
        "verify",
        "lastOutput",
        "standing",
      ].includes(said.type)
    ) {
      refuse(`no such message: ${String(said.type)}`);
      return;
    }
    if (project === null) {
      const what = {
        file: "a file was sent",
        remove: "a file was to be forgotten",
        run: "a run was asked for",
        frame: "a frame was asked for",
        read: "a file was asked for",
        check: "a check was asked for",
        printedAt: "the prints were asked for at another width",
        plotSvg: "a plot was asked for at a size",
        plotScene: "the scene of a plot was asked for",
        plotWrites: "the statement of a plot was asked for",
        dependencies: "the dependencies were asked for",
        language: "the language server was asked",
        help: "a help page was asked for",
        rows: "rows of a frame were asked for",
        filter: "a filter was asked for",
        importPreview: "a preview of a data file was asked for",
        vars: "the bindings were asked for",
        report: "a report was asked for",
        runs: "the runs were asked for",
        runShown: "a run was asked for by its name",
        runsCompared: "two runs were to be compared",
        verify: "a package was to be verified",
        lastOutput: "the last output of a script was asked for",
        standing: "it was asked which results still stand",
      }[said.type];
      refuse(`${what} before a project was opened`);
      return;
    }
    switch (said.type) {
      case "file":
        if (project.add_file(said.path, said.bytes)) {
          // A file of a format the readers' file reads, while the engine is without it: the
          // interface is told, and fetches the readers before a script asks for the file.
          const wanted = engine.readers_wanted(String(said.path), said.bytes);
          answer(
            wanted
              ? { type: "filed", path: said.path, readers: true }
              : { type: "filed", path: said.path },
          );
        } else {
          refuse(`the path \`${String(said.path)}\` is not inside the project`);
        }
        break;
      case "remove":
        answer({ type: "removed", path: said.path, was: project.remove(String(said.path)) });
        break;
      case "run": {
        {
          const ranges = JSON.parse(engine.statements(said.script, said.text));
          port.postMessage({ type: "ranges", statements: ranges.statements });
          const width = Number.isInteger(said.width) && said.width > 0 ? said.width : 0;
          const only = Array.isArray(said.only) ? new Uint32Array(said.only) : undefined;
          const done = JSON.parse(
            project.run(
              said.script,
              said.text,
              deviceBytes ?? 0,
              width,
              only,
              said.aside === true,
              said.record === true,
              said.fresh === true,
            ),
          );
          answer({ ...done, ...wanting(done) });
        }
        break;
      }
      case "rows": {
        const page = JSON.parse(
          project.rows(
            String(said.name),
            Number(said.offset) || 0,
            Number(said.limit) || 100,
            typeof said.sort === "string" ? said.sort : "",
            said.desc === true,
            said.filtered === true,
            typeof said.search === "string" ? said.search : "",
          ),
        );
        answer(page);
        break;
      }
      case "report":
        answer(JSON.parse(project.report(String(said.script), String(said.text))));
        break;
      case "vars":
        answer(JSON.parse(project.vars(String(said.script), String(said.text))));
        break;
      case "runs":
        answer(JSON.parse(project.runs()));
        break;
      case "runShown":
        answer(JSON.parse(project.run_shown(String(said.run))));
        break;
      case "runsCompared":
        answer(JSON.parse(project.runs_compared(String(said.first), String(said.second))));
        break;
      case "verify": {
        const runs = Array.isArray(said.runs) ? said.runs.map(String) : [];
        const found = JSON.parse(project.verify(String(said.shown), runs.join("\n")));
        // A script of the package stopped for want of a file of the engine's build that the
        // engine is without: the interface fetches it and asks again.
        const told = found.ok ? found.text : found.message;
        const wants = {};
        if (/error\[Z0723\]/.test(told) && without("readers")) wants.readers = true;
        if (/error\[Z0721\]/.test(told) && without("data")) wants.data = true;
        answer({ ...found, ...wants });
        break;
      }
      case "standing":
        answer(
          JSON.parse(
            project.standing(
              String(said.script),
              String(said.text),
              deviceBytes ?? 0,
              Number.isInteger(said.width) && said.width > 0 ? said.width : 0,
            ),
          ),
        );
        break;
      case "lastOutput":
        answer(
          JSON.parse(
            project.last_output(
              String(said.script),
              typeof said.kept === "string" ? said.kept : undefined,
            ),
          ),
        );
        break;
      case "filter":
        answer(JSON.parse(project.filter(String(said.name), String(said.condition ?? ""))));
        break;
      case "importPreview": {
        const read = JSON.parse(
          project.preview(
            String(said.script),
            String(said.call ?? ""),
            Math.max(0, Math.trunc(Number(said.rows) || 0)),
            String(said.look ?? ""),
            String(said.member ?? ""),
          ),
        );
        // Stopped for want of the readers' file, as a run is (`wanting`): the interface
        // fetches it and asks again.
        const wants = /^error\[Z0723\]/m.test(read.said) && without("readers");
        answer(wants ? { ...read, readers: true } : read);
        break;
      }
      case "help":
        answer(
          JSON.parse(
            said.script
              ? project.helpIn(
                  String(said.script.path),
                  String(said.script.text),
                  String(said.name),
                )
              : project.help(String(said.name)),
          ),
        );
        break;
      case "language":
        answer({ type: "language", messages: JSON.parse(project.language(String(said.body))) });
        break;
      case "check":
        answer(JSON.parse(project.check(String(said.script), String(said.text))));
        break;
      case "plotSvg":
        answer(
          JSON.parse(
            typeof said.view === "string"
              ? project.plot_seen(
                  String(said.script),
                  String(said.text),
                  Number(said.line) || 0,
                  Number(said.width) || 0,
                  Number(said.height) || 0,
                  screenOf(said.screen),
                  said.view,
                )
              : project.plot_svg(
                  String(said.script),
                  String(said.text),
                  Number(said.line) || 0,
                  Number(said.width) || 0,
                  Number(said.height) || 0,
                  screenOf(said.screen),
                ),
          ),
        );
        break;
      case "plotScene":
        answer(
          JSON.parse(
            project.plot_scene(
              String(said.script),
              String(said.text),
              Number(said.line) || 0,
              typeof said.view === "string" ? said.view : "{}",
            ),
          ),
        );
        break;
      case "plotWrites":
        answer(
          JSON.parse(
            project.plot_writes(
              String(said.script),
              String(said.text),
              Number(said.line) || 0,
              typeof said.view === "string" ? said.view : "{}",
            ),
          ),
        );
        break;
      case "printedAt":
        answer(
          JSON.parse(
            project.printed_at(String(said.script), String(said.text), Number(said.width) || 0),
          ),
        );
        break;
      case "dependencies":
        answer(JSON.parse(project.dependencies(String(said.script), String(said.text))));
        break;
      case "frame": {
        const bytes = project.frame(said.name);
        if (bytes === undefined) {
          refuse(`no frame called \`${String(said.name)}\` in the last run`);
          break;
        }
        // The buffer goes to the interface: named in the transfer list it is moved, and the
        // worker is left with nothing, which is how it is known not to have been copied.
        answer({ type: "frame", name: said.name, bytes }, [bytes.buffer]);
        break;
      }
      case "read": {
        const bytes = project.file(said.path);
        if (bytes === undefined) {
          answer({ type: "read", path: said.path, bytes: null });
        } else {
          answer({ type: "read", path: said.path, bytes }, [bytes.buffer]);
        }
        break;
      }
    }
  };
  port.postMessage({ type: "ready", version: engine.engineVersion() });
}
