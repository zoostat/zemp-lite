# A run's record, and what the released command line says of it

Release 0.5, step 24: a run of a whole script leaves its record in the project, as `zeff run` leaves
one in a project's folder, and Zemp Lite keeps it in the project the browser stores.

`project/` is a small project whose one script does each thing a record notes: a seed, a file read, a
print, a draw at random, a warning and a file written.

`kept/` is the record the worker of this repository made of that script, with the clock fixed at
31 December 2026, 14:03:22: `run.json`, the record, and `output.json`, what each statement printed and
said. In a project they lie in `.zeff/runs/2026-12-31T14-03-22/`. A test under Node
(`src/project/runs-kept.node.test.ts`) makes the record again and holds it to these files byte for
byte.

`listed.txt` and `shown.txt` are what the command line of the released Zeff 0.11.0 printed for
`zeff runs list` and `zeff runs show 2026-12-31T14-03-22` in a folder that held `project/` with the two
files of `kept/` in that place (31 December 2026). They show that the released command line reads the
worker's record as one of its own. Where that command line is on the machine
(`worker/target/zeff-0.11.0/bin/zeff`, built as the README of `tests/scripts/` says and not kept in
the repository), the same test runs it again and holds what it prints to these two files.

To make the files again after a change of the engine: run the test, which says where the record
differs; copy the record it made over `kept/`; and run the two commands above in such a folder.

Release 0.5, step 25, Past runs: `listed-two.txt`, `shown-second.txt` and `compared.txt` are what the
same command line printed for `zeff runs list`, `zeff runs show 2026-12-31T14-04-27` and `zeff runs
diff 2026-12-31T14-03-22 2026-12-31T14-04-27` of two records the worker made: the run above, and a
second run 65 seconds later of the script with the seed 1909 and without its warning. The worker's own
list, run and comparison are held to these files byte for byte (`src/project/runs-read.node.test.ts`),
and where the command line is on the machine the test asks it again.

Release 0.5, step 27: the two files of `kept/` were made again, since each statement's key now names
the build by the commit of the engine the worker is built from. Fifteen lines changed, each a key. The
released command line prints of the new record what it printed of the old, so the `.txt` files stand.
