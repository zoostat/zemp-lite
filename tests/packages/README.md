# Replication packages for the tests

The nineteen zips here are replication packages made by the command line of the released
engine, Zeff 0.11.0, on 31 December 2026: one of each of the twelve samples of the engine
(`sample-<name>.zip`) and one of each of the seven studies of the example projects
(`study-<name>.zip`). Each script was run with `zeff run`, in the order of its name, and the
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
  from the list of commands, with its first page.

Of each package the released `zeff verify` says *identical*.
