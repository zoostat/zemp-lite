# Replication packages for the tests

The twenty zips here are replication packages made by the command line of the released
engine, Zeff 0.11.0: one of each of the twelve samples of the engine (`sample-<name>.zip`) and
one of each of the eight studies of the example projects (`study-<name>.zip`). Nineteen were
made on 31 December 2026, and that of working from home on 1 January 2027, when the study
came into the repository (`node tools/make-packages.mjs study-working-from-home`). Each script was run with `zeff run`, in the order of its name, and the
package was written by `zeff export replication`. Nothing in them was written by hand.

`tools/make-packages.mjs` makes them. It needs the released command line on this machine, at
`worker/target/zeff-0.11.0/bin/zeff`, which is neither in the repository nor on the machines
of the continuous check; that is why the packages are kept here and not made at each run.

A package holds the moment of its author's runs and how long they took, so making the
packages again gives other bytes. They are made again only when the engine the app carries
changes, at the step that carries it, and the tests that read them are run in the same commit.

The tests that read them:

- `src/project/packages.node.test.ts`, under Node: each package unpacked by the interface is
  held to the files the engine's own unpacking gives, and packages made wrong are refused.
- `tests/browser/package.spec.ts`, in both browsers: a package chosen, dropped, and opened
  from the list of commands, with its first page, and verified from that page.
- `src/project/verify.node.test.ts`, under Node: the engine the app carries verifies each
  package and answers what the released `zeff verify` answered, to the letter.
- `src/project/verdict.node.test.ts`, under Node: each answer kept is read into its parts
  with nothing taken or added.

Of each package the released `zeff verify` says *identical*.

## The studies travel with their packages' records

From release 0.5, step 41, the build takes from each `study-<name>.zip` the record of its
author's runs (the first page, the data manifest and the record of each run) and lays it in
the zip a reader downloads, beside the study's own files (`tools/studies-lib.mjs`). So a
package here must be of the study as `examples/studies/<name>/` keeps it: when a script, a
data file or the project file of a study changes, its package is made again, and the answer
of `verified/` with it, or the build stops and says why. `npm run check:studies` verifies each
study against its record with the engine the app carries, and holds the answer to the one
kept in `verified/`.

## Packages of the other kinds, and the answers kept

`more/` holds six packages that are not as an author made them, for the tests of **Verify**
(release 0.5, step 31):

- `panel-figure.zip`: the panel sample's package with one figure of a data file changed.
- `panel-missing.zip`: with a data file taken out.
- `panel-script.zip`: with a statement added to its script.
- `panel-external.zip`: with a step made outside the engine listed in its record.
- `panel-pinned.zip`: pinned to Zeff 0.10.0.
- `pay.zip`: a small project whose first script reads a data root the package leaves out.

`verified/` holds, of each of the twenty-six packages, what the released command line
answered when asked `zeff verify <name>.zip`: its exit code, what it printed, what it said in
error, and what `--format json` gave. All four verdicts are among them, and one refusal (the
package pinned to another engine).

`tools/verify-packages.mjs` makes both, by hand and with the released command line, as the
packages above are made. The first five packages of `more/` are the bytes of
`sample-panel.zip` changed and come out the same at every making. `pay.zip` holds the moment
of its runs and is made again only when asked. The answers are made again whenever a package
is, in the same commit.
