// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/flights.typ": *
#import "../output/model.typ": *
#import "../output/launch.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

On 28 January 1986 the space shuttle Challenger broke up 73 seconds after its launch, and its crew of seven died. Hot gas had escaped through a joint of one of its rockets, past two rubber rings that should have sealed it. The morning was the coldest on which a shuttle had flown. Could the danger have been read in the record of earlier flights? This paper tells what was asked of that record the evening before, and what it says when the whole of it is used.

= The history

*The joint.* Each of the shuttle's two rockets came in sections that were put together at the launch site, and each had three such field joints. A joint was sealed by two O-rings: thin rings of rubber, one behind the other, that had to spring into the gap as the rocket fired. The design dated from 1973. After some flights the rockets, fished out of the sea, showed rings that hot gas had scorched or passed. A cold ring springs back more slowly than a warm one, and in 1985, after the coldest launch until then, the makers wrote that low temperature made such leaks more likely @rogers1986.

*The evening before.* On 27 January, with a freezing night forecast, the makers' engineers asked for the launch to be put off. Their advice was not to fly below 53 degrees Fahrenheit, the temperature of the joints on the coldest flight so far, in January 1985. The space agency's managers questioned this. Rings had been damaged on a warm day too, and among the flights with damage no pattern could be seen. The makers asked for five minutes to think it over among themselves and took thirty. Then their managers withdrew the advice, against the judgement of the engineers, and the launch went ahead @rogers1986.

*What the Commission found.* The Presidential Commission called the decision flawed. It also put its finger on a mistake of statistics. The discussion had looked only at the flights that had shown damage. Had the others been set beside them, the pattern would have been plain: three flights with damage out of twenty at 66 degrees or more, and four out of four at 63 degrees or less @rogers1986.

*The statisticians.* The Commission had shown a picture. Siddhartha Dalal, Edward Fowlkes and Bruce Hoadley turned it into a probability. In 1989 they fitted a logistic regression to the 23 flights whose rockets had been recovered, and put the chance of a disaster at 31 degrees at 13 per cent or more @dalal1989. Others took the same few numbers further. Michael Lavine pointed out how much of an answer at 31 degrees comes from the model and how little from the data @lavine1991, and David Draper used the case to show what is lost when a single model is trusted @draper1995. The data have since become an exercise in many textbooks.

= The data

There were 24 flights before the accident. The rockets of one were lost at sea, which leaves 23. For each the file gives the temperature of the joints at the launch, the pressure at which the joints had been tested for leaks, and how many of the six main rings of the field joints were found damaged by hot gas. The file is the one Draper gave to the archive at Irvine @draper1993.

The temperatures run from 53 to 81 degrees. Sixteen flights had no damage, five had one damaged joint and two had two.

= The method

Let $p$ be the chance that a joint is damaged at temperature $T$. A straight line will not do for a chance, since it would soon leave the space between none and one, so the logarithm of the odds is taken instead:

$ log (p / (1 - p)) = alpha + beta T $

If the six joints of a flight fail independently, the number damaged is binomial, and $alpha$ and $beta$ are found by maximum likelihood. The model is fitted twice: to the joints, six for each flight, and more simply to the flights, asking only whether any joint was damaged. A likelihood ratio test asks whether the temperature is needed at all.

= The results

*A part of the record, and the whole.* The left panel of @fig-both shows the seven flights with damage. A line through them is flat (_p_ = #p_seven). This is what was seen that evening. The right panel adds the sixteen flights without damage, all made at 66 degrees or more. Below 65 degrees every one of the four flights had damage, and above it three of nineteen. Chance alone would seldom divide the flights so sharply: Fisher's exact test gives _p_ = #exact_p.

#figure(
  grid(
    columns: 2,
    gutter: 12pt,
    image("../output/part.svg", width: 100%),
    image("../output/whole.svg", width: 100%),
  ),
  caption: [Damaged joints and temperature. Left, the seven flights with damage. Right, all 23. Darker points are two or more flights.],
) <fig-both>

*The model.* @tbl-fits gives the fits. By joints the coefficient of the temperature is #slope, so ten degrees colder multiply the odds of damage by #odds_ten. Without the temperature the fit is clearly worse ($chi^2$ = #lr on one degree of freedom, _p_ = #lr_p). Flight by flight the slope is steeper, #slope_flight, because the question is another one: a flight has damage if any of its six joints has. The test pressure adds little once the temperature is known (_p_ = #lr_pressure_p).

#figure(
  kind: table,
  include "../output/models.typ",
  caption: [Logistic regressions. Column (1) explains whether a flight had any damage; columns (2) and (3) whether a joint had, with 138 joints on 23 flights.],
) <tbl-fits>

*The launch.* @fig-expected carries the second fit down to 31 degrees. It expects #at_31 of the six joints to be damaged there, with a 95% interval from #low_31 to #high_31. At 53 degrees, the lowest the engineers would accept, it expects #at_53, and at 70 degrees #at_70. @tbl-launch turns these into the chance that at least one joint is damaged.

#figure(
  image("../output/expected.svg", width: 64%),
  caption: [Damaged joints expected of six, with a 95% band. The points are the 23 flights, and the broken line marks the forecast for the launch.],
) <fig-expected>

#figure(
  kind: table,
  table(
    columns: 3,
    align: (left, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    [Temperature of the joints], [Joints damaged, of six], [Chance of any damage (%)],
    table.hline(stroke: 0.5pt),
    [31 °F (−1 °C), the forecast], [#at_31], [over 99],
    [53 °F (12 °C), the coldest flight], [#at_53], [#any_53],
    [60 °F (16 °C)], [#at_60], [#any_60],
    [70 °F (21 °C)], [#at_70], [#any_70],
    table.hline(stroke: 0.8pt),
  ),
  caption: [What the model of the joints expects at four temperatures.],
) <tbl-launch>

= How far to trust it

*The distance.* The forecast lies 22 degrees below the coldest flight. Nothing in the record says how a ring behaves there; the shape of the curve does. If a probit takes the place of the logit, the two agree wherever there are flights and part company beyond them: at 31 degrees the probit expects #probit_31 joints and not #at_31. The band of @fig-expected holds only what the model does not know about its two numbers. It leaves out the doubt about the model.

*The independence.* Six joints on one rocket stack share a morning, a crew and a history. Pearson's statistic divided by its degrees of freedom is #spread, where independent joints would give about one, so the true intervals are rather wider.

*One flight.* The flight at 53 degrees weighs a great deal. Without it the slope is #slope_without and no longer clear of chance (_p_ = #p_without). With 23 flights and nine damaged joints, that is to be expected.

= Findings and limits

The record of the earlier flights held a warning, and it was visible only with all the flights in view. The flights without damage were not a lack of evidence. They were half of it. The general lesson is an old one: choosing cases by their outcome hides whatever the outcome depends on.

A model turns the warning into a number, and the number should be read with care. Damage to a ring is not the loss of a shuttle, and a chance for 31 degrees is a guess about a place where nobody had been. For the decision this hardly matters. The best estimate said that damage was all but certain, and the honest interval said that nobody knew. Both were reasons to wait for a warmer day.
