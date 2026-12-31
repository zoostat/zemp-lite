# Sources of the data files

The import preview's tests read these files (release 0.5, steps 21 and 22). They are copied unchanged from the tests of the Zeff engine, version 0.11.0 (`tests/reference`), where what the engine reads of each is held to R.

| File | Source | Terms |
| --- | --- | --- |
| `haven_118.dta` | Written by the engine's tests with R's `haven` | The Zeff project's own (Apache-2.0) |
| `r_frame.arrow` | Written by the engine's tests with R's `arrow` | The Zeff project's own (Apache-2.0) |
| `r_factors.parquet`, `r_wide.parquet` | Written by the engine's tests with R's `arrow` | The Zeff project's own (Apache-2.0) |
| `path.json`, `records.json`, `lines.jsonl` | Written for the engine's tests | The Zeff project's own (Apache-2.0) |
| `people.csv.gz`, `cut.csv.gz`, `several.zip`, `folder.zip` | Packed by the engine's tests (`packed_build.py`) | The Zeff project's own (Apache-2.0) |
| `people.fwf`, `positions.fwf` | Written for the engine's tests | The Zeff project's own (Apache-2.0) |

A damaged Arrow file that stops the engine (open decision #454) is made in the tests: the byte at 1,568 of `r_frame.arrow` is set to 255.
