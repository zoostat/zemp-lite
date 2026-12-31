# Sources of the data files

The import preview's tests read these files (release 0.5, step 21). They are copied unchanged from the tests of the Zeff engine, version 0.11.0 (`tests/reference/r`), where what the engine reads of each is held to R.

| File | Source | Terms |
| --- | --- | --- |
| `haven_118.dta` | Written by the engine's tests with R's `haven` | The Zeff project's own (Apache-2.0) |
| `r_frame.arrow` | Written by the engine's tests with R's `arrow` | The Zeff project's own (Apache-2.0) |
| `r_factors.parquet`, `r_wide.parquet` | Written by the engine's tests with R's `arrow` | The Zeff project's own (Apache-2.0) |

A damaged Arrow file that stops the engine (open decision #454) is made in the tests: the byte at 1,568 of `r_frame.arrow` is set to 255.
