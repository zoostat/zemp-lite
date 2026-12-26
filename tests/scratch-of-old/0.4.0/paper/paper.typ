// A paper, set by Typst as you type. Its title, its author and its page are in the
// settings file beside it, paper.yml (Settings, above), and the works it cites in
// refs.bib (References, above). Its table and its figure are written by
// scripts/paper.zeff: press Run, and both are made again and set here.

= Introduction

This paper is a sample. It asks what a year of schooling adds to the wage, in the panel of wages that ships with Zeff: a question with a long history @mincer1974 @card2001. @fig-schooling shows the workers of 2019: those with more schooling earn more, as the line of best fit says.

#figure(
  image("../output/schooling.svg", width: 62%),
  caption: [The log wage and the years of schooling in 2019, with the line of best fit.],
) <fig-schooling>

= The estimates

@tbl-returns gives the usual equation, fitted to the years from 2012 for workers of 25 and over:

$ ln(w_i) = alpha + beta "educ"_i + gamma_1 "exper"_i + gamma_2 "exper"_i^2 + epsilon_i $

Column (1) is the equation above; column (2) adds whether the worker is a woman and whether a union covers the job, with standard errors clustered by worker.

#figure(
  kind: table,
  include "../output/returns.typ",
  caption: [The log wage on schooling and experience, 2012 and later, ages 25 and over.],
) <tbl-returns>
