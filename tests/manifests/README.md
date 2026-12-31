# What the engine says of a project file it cannot read

Release 0.5, step 28: where a project's `zeff.toml` cannot be read, Zemp Lite says what the engine
says of it, as the command line does, and no sentence of its own.

Each `<kind>.toml` here is a project file with a fault, and `<kind>.stderr` is what the command line
of the released Zeff 0.11.0 wrote for `zeff run scripts/main.zeff` in a folder that held the file as
its `zeff.toml` (31 December 2026):

| kind       | the fault                                              | code  | the command line ended with |
| ---------- | ------------------------------------------------------ | ----- | --------------------------- |
| `empty`    | an empty file                                          | Z0713 | 1                           |
| `not-toml` | a table's name left open                               | Z0712 | 1                           |
| `edition`  | an edition this engine does not know                   | Z0706 | 4                           |
| `memory`   | a `memory` that is no size                             | Z0713 | 1                           |
| `several`  | no name, such an edition, such a memory, a strange key | Z0713 | 4                           |

The worker's own words for a run and for a check of a project with each file are held to these texts
byte for byte, and its exit codes to the table, under Rust (`worker/tests/host.rs`) and under Node
(`src/engine/own-rows.node.test.ts`). Where that command line is on the machine
(`worker/target/zeff-0.11.0/bin/zeff`, built as the README of `tests/scripts/` says and not kept in
the repository), the test under Node runs it again in such a folder and holds what it writes, and
the code it ends with, to the same.

To make the texts again after a change of the engine: for each kind, in an empty folder, copy the
file to `zeff.toml`, write a script to `scripts/main.zeff`, and keep what `zeff run scripts/main.zeff`
writes to its error stream.
