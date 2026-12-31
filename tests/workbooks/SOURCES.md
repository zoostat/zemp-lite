# Sources of the workbooks

The import preview's tests read these workbooks (release 0.5, step 20). They are copied unchanged from the tests of the Zeff engine, version 0.11.0 (`tests/reference/r/workbooks`), where what the engine reads of each is held to R.

| File | Source | Terms |
| --- | --- | --- |
| `made.xlsx` | Written by the engine's tests with R's `openxlsx` | The Zeff project's own (Apache-2.0) |
| `cached.xlsx`, `made_1904.xlsx`, `book.ods` | Written by the engine's tests from parts written by hand; `made_1904.xlsx` is `made.xlsx` with its dates counted from 1904 | The Zeff project's own (Apache-2.0) |
| `deaths.xlsx`, `deaths.xls` | Example workbooks of the R package `readxl` 1.5.0 | MIT, copyright 2026 the `readxl` authors (Posit, PBC and contributors); used in tests only, and no part of the app |
