// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/estimates_numbers.typ": *
#import "../output/held_numbers.typ": *
#import "../output/exact_numbers.typ": n_workers, a_worker, se_rows, se_workers, se_means, b_means, times, as_many, year_low, year_high, holds
#import "../output/reports_numbers.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

People who stayed longer at school earn more. How much more does one year add? The answer matters to a family that decides whether a child should go on, and to a government that pays for the school. It is also harder to get right than it looks, and the ways of getting it wrong are the ways of getting many other things wrong.

= The history

*The idea.* Adam Smith compared a man educated at the cost of much labour and time to an expensive machine. The work he learns to do must pay for the learning, as the work of a machine must pay for the machine @smith1776. For nearly two centuries this stayed a comparison.

*The equation.* Jacob Mincer made it arithmetic. Someone who stays at school a year longer gives up a year of earnings. If all are to be equally well off over a lifetime, each year must raise the wage by the same proportion, so it is the logarithm of the wage that rises in a straight line with schooling @mincer1958. In his book of 1974 he added the years of work, during which people go on learning, though less and less. The logarithm of the wage depends on schooling, on experience and on the square of experience @mincer1974. The equation has carried his name ever since.

*What experience did.* In the census of 1960 Mincer found a return of 7% from schooling alone. With experience in the equation it was 10.7% @mincer1974. Those who had been longer at school had been shorter at work, and the first figure charged the one against the other.

*The doubt.* The abler may both stay longer at school and earn more anywhere. Then a part of the return is a return to ability. Zvi Griliches worked through the matter in 1977 and warned that a second error pulls the other way: people report their schooling wrongly, and a variable with errors in it has its effect understated @griliches1977. Orley Ashenfelter and Alan Krueger went to a gathering of twins and asked each about both. Identical twins share their ability, or most of it, and two reports of the same schooling can be set against each other. They found hardly any bias from ability, a good deal from misreporting, and a return of 16% @ashenfelter1992.

*Natural experiments.* Others looked for something that moves schooling and has nothing to do with ability. Joshua Angrist and Krueger took the quarter of birth. Where the law lets pupils leave on a birthday, those born early in the year may leave with less schooling, and they earn a little less @angrist1991. The instrument turned out to be so weak that even a third of a million people did not make it safe, and a whole literature on weak instruments began there @bound1995. By 2001 David Card could compare many such studies. Their answers were as large as the plain equation's or larger @card2001.

*Today.* A review of 2018 gathers 1,120 estimates from 139 countries. The average return is 9% a year, and it is higher for women than for men @psacharopoulos2018.

= The data

The data are `wages`, a panel that comes with Zeff. They were made and not collected, and so the true answer is known: a year of schooling adds 0.074 to the logarithm of the wage. The panel follows workers from 2010 to 2021, each for two to twelve years. This paper keeps the years from 2012 and the workers of 25 and over, who have left school: #n_workers workers and #n_rows rows with a wage. @fig-schooling shows those of 2019.

#figure(
  image("../output/schooling.svg", width: 62%),
  caption: [The log wage and the years of schooling of #n_2019 workers in 2019, with the line of least squares. The points are spread a little sideways.],
) <fig-schooling>

= The method

Mincer's equation, for worker $i$ in year $t$, is

$ ln(w_(i t)) = alpha + beta thin "schooling"_i + gamma_1 thin "experience"_(i t) + gamma_2 thin "experience"_(i t)^2 + epsilon_(i t) $

The coefficient $beta$ is close to the share by which a year raises the wage, and the exact share is $e^beta - 1$. A worker's rows are not independent, since what makes one year's wage high makes the next year's high as well. The standard errors allow for this by taking each worker as one cluster.

= The results

*The return.* With experience held fixed a year of schooling adds #b_mincer to the log wage (@tbl-estimates). With sex and union membership held fixed too it is #b_full, from #b_low to #b_high, and within an industry and year #b_industry. The first of these is #exact% more pay for a year, and #four_years% more for four, which is about what separates a degree from the end of secondary school. Experience raises the wage as well, by less each year, and the rise would end after about #turns years.

#figure(
  kind: table,
  include "../output/estimates.typ",
  caption: [The log wage on schooling and experience, 2012 and later, workers of 25 and over.],
) <tbl-estimates>

*What is held fixed.* @tbl-held shows what happened to Mincer. Schooling alone gives #b_alone. The workers with 16 years of schooling have worked for #exper_16 years on average, and those with 12 for #exper_12. The short equation compares people who differ in both, and books the lost years of work against the school. The difference between the two answers is exactly what goes through experience, #through.

#figure(
  kind: table,
  include "../output/held.typ",
  caption: [The return with (1) nothing held fixed, (2) experience and (3) age.],
) <tbl-held>

Many studies hold age fixed, because age is what a survey asks for. That gives #b_age, and it is not a mistake but an answer to another question. Of two people of the same age, the one with a year more of schooling has a year less of work. Column (3) counts the gain of the one less the loss of the other. A family that weighs another year at school may well want that figure. It should not be mistaken for the first. @fig-profiles shows both: the distance between the lines is the return to four years of schooling at the same experience.

#figure(
  image("../output/profiles.svg", width: 62%),
  caption: [The mean log wage at each year of experience, for workers with 12 and with 16 years of schooling. The lines are those of column (2).],
) <fig-profiles>

*How exact it is.* There are #n_rows rows, and a program that takes them for independent people gives the return a standard error of #se_rows. But schooling does not change from one row of a worker to the next. The #a_worker rows of an average worker say much the same thing over again. With the workers as clusters the error is #se_workers, or #times times as large. In what they say of schooling, the rows are worth about #as_many independent ones. There is a plain check: give each worker one row, the mean of all their years. The return is then #b_means and its error #se_means. Brent Moulton drew attention to this trap in 1990, with a wage equation and variables that were the same for all workers of a state @moulton1990.

*Year by year.* Taken one year at a time, the return runs from #year_low to #year_high (@fig-years). The true value never changed, and #holds of the ten intervals hold it. The last years look lower than the first, and an analyst without that knowledge could be tempted to explain why. It is chance.

#figure(
  image("../output/each_year.svg", width: 62%),
  caption: [The return in each year with its 95% interval. The broken line is the true value.],
) <fig-years>

= When schooling is misreported

Nobody in the panel misreports anything, so this section makes them do it. Each worker's schooling is reported twice. Each report has an error of its own, a year up or down for most. The two reports agree for #same% of the workers and have a correlation of #agree. That sounds like good data, but the return drops to #b_reported, a loss of #lost% (@tbl-reports). An error that is as often up as down does not cancel out. It spreads the workers along the axis without spreading their wages, and the line grows flatter.

#figure(
  kind: table,
  include "../output/reports.typ",
  caption: [The return from (1) the true schooling, (2) one report, and (3) one report with the other as its instrument.],
) <tbl-reports>

The second report mends this. Its error has nothing to do with the error of the first, so what the two have in common is the true schooling. Used as an instrument it gives #b_mended, from #mended_low to #mended_high. This is what the twins were asked about each other for. The instrument is anything but weak: its _F_ is #strength.

= The answers and the truth

#figure(
  image("../output/answers.svg", width: 74%),
  caption: [Six answers to the question, with their 95% intervals. The broken line is the true value, 0.074.],
) <fig-answers>

@fig-answers sets six answers beside the truth. The intervals are of much the same length, and three of them leave the truth out. Nothing in the output of a regression says which three. More rows would only make the wrong ones look surer.

= Findings and limits

In these data a year of schooling raises the wage by 7.7%, and Mincer's equation finds it. The equation goes wrong when experience is left out, when age is taken for experience, and when schooling is badly reported. It looks more certain than it is when the same worker is counted many times.

The data are kind in one respect. Nothing hidden acts on both schooling and the wage, because none was put in. In life ability may, and so may the parents' means, the neighbourhood and the school itself. No choice of columns in a table can settle that. It takes twins, a law, a lottery or some other push from outside, and the work of nearly seventy years told above are largely the search for one.
