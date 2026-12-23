# What a year of schooling adds to the wage

A complete study in Zeff: Mincer's equation, what must be held fixed, how sure the answer is, and what happens when people misreport their schooling. The data were made for the purpose, so the true answer is known: 0.074 on the log wage, or 7.7% a year.

## Run it

    zeff run scripts/1_the_estimates.zeff
    zeff run scripts/2_what_is_held_fixed.zeff
    zeff run scripts/3_how_exact.zeff
    zeff run scripts/4_two_reports.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

1. **The estimates**: the usual equation, three ways.
2. **What is held fixed**: schooling alone, with experience, and with age.
3. **How exact**: rows and workers, clustered errors, and the return year by year.
4. **Two reports**: schooling reported with an error, and a second report as the instrument.

## The data

The study uses the dataset `wages`, which comes with Zeff, so this folder holds no data file. `dataset(wages)` opens it, and `zeff help wages` tells how it was made. It is synthetic and in the public domain (CC0 1.0). The errors in the reports of script 4 are drawn there, from a seed of its own, so every run gives the same ones.

## Try this

1. In `4_two_reports.zeff`, make the errors twice as large. What is the return from one report, and does the second still mend it?
2. In `1_the_estimates.zeff`, let the return differ between women and men with `educ * female`. The data were made with one return for all. Does the interval say so?
3. In `3_how_exact.zeff`, keep only the workers with a single row. What becomes of the difference between the first two standard errors, and why?
4. In `2_what_is_held_fixed.zeff`, hold both age and experience fixed. What happens to the standard error of schooling?
