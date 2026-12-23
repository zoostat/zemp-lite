// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/trial.typ": *
#import "../output/test.typ": *
#import "../output/compared.typ": *
#import "../output/hands.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

Ten people try two drugs. Nine sleep longer on the second and one the same on both. Is the second drug better, or could ten other people have shown the opposite? Before 1908 nobody could say, with a reason, how sure to be. The paper that gave the answer used these ten people as its first example, and nearly every student of statistics has met them since, usually without being told who they were.

= The history

*The patients.* Many substances come in two forms that are mirror images of each other. Arthur Cushny, a professor of pharmacology at the University of Michigan, wanted to know whether the two forms do different things in the body. With Roy Peebles he came to hyoscine, a drug that was given to make people sleep, though it often failed. Nature makes one form. The chemist's product is an equal mixture of both, called racemic, and they suspected that the mixture was the weaker. Animals gave no clear answer. So two physicians of the Michigan Asylum for the Insane, at Kalamazoo, gave tablets to patients who slept badly, on every other night, and wrote down how long they slept @cushny1905. A third drug, hyoscyamine, was tried beside the two.

*The brewer.* William Gosset was a chemist at Guinness in Dublin. He had to judge barley and beer from a handful of trials, and the theory of his day was made for hundreds. In 1906 and 1907 he worked on the question in London with Karl Pearson. The firm did not let its staff publish under their own names, and the paper appeared as by Student @student1908. For an illustration he took ten patients and two columns from the table of Cushny and Peebles.

*The fame.* Student's algebra had a gap, which Ronald Fisher closed in 1915 @fisher1915. In 1925 Fisher put the test in the form it has had ever since, in a book for research workers, and the ten patients went with it @fisher1925. They have been in textbooks from then on, and not always to their advantage @preece1982.

*The letter.* On the last day of 1934 Isidor Greenwald, a biochemist in New York, wrote to Fisher. He had looked up the paper of 1905, and the names of the drugs were wrong. The first column was not the right-handed form of hyoscyamine but its natural, left-handed form. The second was not hyoscyamine at all. It was hyoscine. Student answered that it did not matter two straws, and that he could not remember how he had come by the figures. Stephen Senn and William Richardson tell the story, with the life of everyone in it @senn1994.

= The data

There are three sets. `kalamazoo.csv` holds the whole table of 1905: for each of eleven patients and each drug, the mean hours of sleep and the number of nights it rests on, #n_nights nights in all. The authors speak of ten patients. The eleventh has no night without a drug, and is left out here as it was by them. The dataset `sleep` comes with Zeff and holds Student's twenty figures, under the names that he gave them. The third set is a pack of cards, and the last part of this paper tells what it is for.

@fig-slept shows the ten patients. Without a drug they slept #nothing hours on average, one of them only #least hours and another #most. On hyoscyamine it was #hyoscyamine, on hyoscine #hyoscine, and on the racemic mixture #racemic.

#figure(
  image("../output/slept.svg", width: 62%),
  caption: [The mean hours of sleep of ten patients, on nights without a drug and on each of the three. A line joins the nights of one patient.],
) <fig-slept>

= The method

If the errors of measurement follow the normal curve, the mean of $n$ of them follows it too, with a spread smaller by $sqrt(n)$. That is of no use while the spread itself is unknown. To put in its place the spread of the few measurements at hand makes a new quantity:

$ t = (overline(x) - mu) / (s \/ sqrt(n)) $

When $n$ is small, $s$ is often too small by accident, and $t$ then too large. Student found the curve that $t$ follows. It is lower in the middle than the normal curve and longer in the tails, and it depends on $n$ alone. He worked with $z = t \/ sqrt(n - 1)$. The change to $t$ came with Fisher.

To compare two drugs, subtract. Each patient is compared with that same patient, and whatever makes one person sleep longer than another drops out.

= What Student found

@tbl-his follows his steps. He asked three questions, and for each gave the chance that the answer is yes. For the second drug against the first the odds were about 666 to 1 by his table, which had to be read between its lines. They are #o_3 to 1 by the exact curve. The normal curve would have said #normal_3 to 1.

#figure(
  kind: table,
  table(
    columns: 5,
    align: (left, right, right, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    [], [$z$], [Chance, 1908], [Chance, today], [Odds, today],
    table.hline(stroke: 0.5pt),
    [Does the first drug help?], [#z_1], [0.887], [#c_1], [#o_1 to 1],
    [Does the second drug help?], [#z_2], [0.9974], [#c_2], [#o_2 to 1],
    [Is the second better than the first?], [#z_3], [0.9985], [#c_3], [#o_3 to 1],
    table.hline(stroke: 0.8pt),
  ),
  caption: [Student's three questions, with the chances he printed and those of the exact curve.],
) <tbl-his>

Today the same calculation is put in other words. The second drug gave #d_3 hours more, with a 95% interval from #l_3 to #u_3. With no difference between the drugs, a gap as wide as this would come up #p_3 of the time ($t = #t_3$).

#figure(
  image("../output/gains.svg", width: 50%),
  caption: [Student's figures: the extra hours of sleep on his two drugs. A line joins the two figures of one patient.],
) <fig-gains>

*The pairs do the work.* Take the twenty figures for those of twenty people, and the difference is no longer sure (_p_ = #p_apart). The patients differ a great deal from one another, but whoever gained much from one drug gained much from the other (@fig-gains). The correlation is #r_pairs. Student saw this too, and gave it as the reason for the small spread of the differences.

*Other ways to ask.* Nine of the nine patients with a difference did better on the second drug. If each drug were as likely to win, that would happen in two cases of 512 (_p_ = #p_signs). Fisher gave this check in his book. The ranks say the same (_p_ = #p_ranks). One patient gained 4.6 hours, far more than anyone else, and by a test of normality the ten differences are not quite normal (_p_ = #p_shape). It makes the case look weaker and not stronger: without that patient the mean gain is #d_nine hours, and _p_ falls to #p_nine.

= What was compared

Student took it that the authors' point was the second drug against the first. It was not. @fig-compared gives the comparisons that their table allows, with the names put right.

#figure(
  image("../output/compared.svg", width: 74%),
  caption: [Five differences in hours of sleep among the ten patients, with 95% intervals.],
) <fig-compared>

What Student tested was hyoscine against hyoscyamine, and that difference is real. Hyoscyamine by itself added #d_hyoscyamine hours, which chance could do (_p_ = #p_hyoscyamine). Hyoscine added #d_hyoscine hours (_p_ = #p_hyoscine), and the racemic mixture #d_racemic (_p_ = #p_racemic).

The trial had been made for the last line of the figure: the natural form against the mixture. The difference is #d_forms hours, less than a minute. Cushny and Peebles printed no test, since there was none to print, and concluded that the two act about alike. They were right, and the interval adds how far they could be wrong. It runs from #l_forms to #u_forms, so either could be better than the other by nearly half an hour. Not to find a difference is one thing, and to have shown that there is none is another.

= Samples of four

Before he had his formula, Student tried the matter out. A paper of 1902 gave the height and the length of the left middle finger of 3,000 men in the prisons of England and Wales @macdonell1902. He wrote each man on a piece of card, shuffled the cards, and dealt them into 750 hands of four. For each hand he worked out how far its mean lay from the mean of all, in terms of the hand's own spread.

`cards.csv` holds the 3,000 men, and script 4 deals them again. The mean finger is #mean_finger cm long, with a standard deviation of #sd_finger. @fig-hands sets the 750 hands beside the two curves.

#figure(
  image("../output/hands.svg", width: 58%),
  caption: [The finger lengths of 3,000 men, dealt into 750 hands of four: the distance of each hand's mean from the mean of all, in standard errors of the hand itself. A few hands lie beyond the ends of the axis.],
) <fig-hands>

A rule of thumb puts the mean within 1.96 standard errors of the truth 95 times in 100. Of the 750 hands #s_two break it, or #wrong in 100. The normal curve allows #g_two, and Student's curve expects #e_two. Beyond 5 standard errors, where the normal curve expects nobody at all, there are #s_five hands, and Student's curve expects #e_five. He judged his own fit to be very close, and so is this one.

= Findings and limits

Ten patients were enough to tell that hyoscine lengthens sleep and that it does so better than hyoscyamine, by about an hour and a half. They were not enough to tell the two forms of hyoscine apart, and nobody has reason to think from these data that they differ.

Much about the trial would be done otherwise now. The drugs followed one another in a fixed order and not by lot. A night without a drug was a night without a tablet, so patients and staff could tell the two apart. The means rest on two to nine nights each, and all are treated alike. We do not know what was wrong with these people, how they were chosen, or whether anyone asked them.

Student's slip changed nothing in his method. It went unnoticed for so long because everyone who used the figures wanted them as an example and nobody wanted to know about sleep. The remedy is Greenwald's. He looked up the source.
