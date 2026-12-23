// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/offer_numbers.typ": *
#import "../output/naive.typ": *
#import "../output/answers.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

A firm with 2,400 employees runs a training course. Is it worth its cost? Those who took the course produce more in an hour than those who did not, and it is tempting to call the difference the effect of the course. But people chose to come. If the abler chose it more often, a part of the difference was there before the course began.

This is a very old difficulty with a good solution, when something outside the people's own choice moved some of them towards the course. Here it is a lottery: the firm could not offer places to all, and drew by lot who would be offered one.

= The history

*The programmes.* The United States began to pay for the training of workers on a large scale in 1962, and has run one programme or another ever since. Each had to be judged, and the records were at hand: the earnings of those who had been trained, before and after, and of others who had not. Orley Ashenfelter found the trap in them. The earnings of trainees fall in the year before they enter, since a bad year is what sends people to a course. Some of the rise afterwards is therefore only a return to normal @ashenfelter1978.

*The doubt.* With David Card, Ashenfelter tried one model of earnings after another on the same records, and the answer moved with the model. They concluded that only trials by lot could settle it @ashenfelter1985. In the next year Robert LaLonde showed how much was at stake. He took a programme that had been tried by lot, set aside its control group, and put in its place people drawn from national surveys, as a study without a lottery would have done. The methods in use seldom gave back the answer of the experiment @lalonde1986.

*The lottery that leaks.* A lot decides who is offered a course, and not who takes it. In the national trial that followed, of the Job Training Partnership Act, many who were offered training never came @heckman1998. To compare the two halves as they were drawn is always fair, but it measures the offer. To compare those who came with those who did not brings the old trouble back. The way out is to divide: what the offer did to the outcome by what the offer did to attendance. Several evaluators found this in the early 1980s, Howard Bloom among them @bloom1984.

*An older root.* The division was not new. In 1928 Philip Wright, writing on the tariff on oils, needed the demand for butter from prices and quantities that demand and supply had settled together. He used a third variable that moved the one and not the other, and gave the formula in an appendix that hardly anyone read @wright1928 @stock2003. Abraham Wald reached much the same ratio in 1940 for another purpose @wald1940. What the ratio means when the course helps some people more than others was worked out only in the 1990s: it is the effect on those whom the offer moved @imbens1994 @angrist1996.

= The data

The data are `staff`, one of the datasets that come with Zeff. They were made and not collected, and that is their use here. Each of the #n_all employees was given an ability, which is not in the file, just as it would not be in a firm's records. Ability raises both the chance of taking the course and output. The course itself raises output by 4 units an hour, and by half a unit more because the trained stay longer with the firm. So the true answer is 4.5, the same for all, and each method can be marked.

The file has the site, the region and the age of each employee, the distance from home to the training centre, whether the course was offered and whether it was taken, the years of tenure since, and the output per hour.

= The method

@fig-graph sets out what is assumed. An arrow says that one thing acts on another. Ability acts on both the course and output, and nobody has measured it, so no choice of control variables makes the comparison fair. The offer has one arrow only, into the course. It was drawn by lot, so nothing acts on it, and a letter with an offer in it makes nobody work faster. Whatever the offer does to output it does through the course, and that makes it an instrument.

#figure(
  image("../output/graph.svg", width: 74%),
  caption: [What is assumed. Ability is not in the file. Both the offer and the distance reach output only through the course.],
) <fig-graph>

With $Y$ for output, $D$ for the course and $Z$ for the offer, the effect is the ratio of two differences between the halves of the lottery:

$ beta = (E[Y | Z = 1] - E[Y | Z = 0]) / (E[D | Z = 1] - E[D | Z = 0]) $

Two-stage least squares gives the same number, with a standard error, and lets the site and the age be held fixed to make it more exact. The distance to the centre is a second instrument: it made the course harder to attend and has nothing to do with the work.

= The results

*The lottery was fair.* The #n_offered employees with an offer and the #n_not without are alike in what they had before it: age (_p_ = #p_age), distance (_p_ = #p_distance) and region (_p_ = #p_region).

*It leaked.* Of those offered the course #came_offered% took it, and of the others #came_not% found their way in. The offer moved #moved employees in a hundred. It raised output by #itt units an hour (@tbl-offer), with a 95% interval from #itt_low to #itt_high. That is the effect of the offer. It answers one question of the firm: what another round of such letters would bring.

#figure(
  kind: table,
  include "../output/offer.typ",
  caption: [What the offer did. Column (1) explains whether the course was taken, column (2) output per hour.],
) <tbl-offer>

*The tempting answer.* The #chose employees who took the course produce #naive units an hour more than the rest (@fig-spread). The interval runs from #naive_low to #naive_high and leaves out the true 4.5. To hold the age, the distance and the site fixed does not help: the difference becomes #adjusted, farther from the truth. These variables act on the choice, and not one of them stands for ability.

#figure(
  image("../output/spread.svg", width: 58%),
  caption: [Output per hour of those who took the course and those who did not. A part of the gap was there before the course.],
) <fig-spread>

*The lottery's answer.* The offer raised output by #itt and attendance by #moved in a hundred, so the course is worth #wald. With the site and the age held fixed it is #iv, from #iv_low to #iv_high (@tbl-effects). The distance as a second instrument gives #iv_both. The two instruments are strong, with an _F_ of #strength between them where about 20 is asked for, and Hansen's test finds them in agreement.

#figure(
  kind: table,
  include "../output/effects.typ",
  caption: [The effect of the course on output per hour. Column (1) is the plain comparison. Columns (2) and (3) use the offer as an instrument, column (4) the offer and the distance. Column (5) holds the years of tenure fixed, which is a mistake.],
) <tbl-effects>

*A mistake to avoid.* Column (5) looks more careful than the others, since it also holds tenure fixed. Its answer is #tenure_held. But the course keeps people with the firm, so tenure is a part of what the course does, and to hold it fixed takes that part away.

= The estimates and the truth

@fig-answers sets the five estimates against the true effect. Only the plain comparison leaves it outside its interval, and it is also the one with the shortest interval. More employees would shorten it further, around the wrong number.

#figure(
  image("../output/answers.svg", width: 70%),
  caption: [Five estimates of the effect of the course with their 95% intervals. The broken line is the true effect, 4.5.],
) <fig-answers>

= Findings and limits

The course raises output by about 4.6 units an hour, nearly one unit less than the plain comparison says. The difference between the two is not chance. It is the ability of those who came.

The method has its price and its conditions. Its interval is about twice as wide as that of the plain comparison, because only the employees whom the offer moved tell it anything. It needs the offer to act through the course alone. Had the firm praised the chosen in public, or had their managers treated them otherwise, the ratio would have counted that as the course. No test can rule this out, since Hansen's test asks only whether two instruments agree. And with real employees the effect would differ from one to another. The ratio is then the effect on those who came because they were asked, and says nothing of those who would have come anyway or would never come. Here all are alike because the data were made so, and that is the one comfort a real study does not have.
