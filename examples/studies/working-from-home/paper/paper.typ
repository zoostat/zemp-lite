// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/lot.typ": *
#import "../output/work.typ": *
#import "../output/people.typ": *
#import "../output/choice.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

Do people work at home, or do they only say so? For most of the time that offices have had telephones and computers, managers have suspected the second. The records of ordinary firms cannot settle it. Those who work at home asked to, or were allowed to because they were trusted, or had a kind of work that suits it. In 2010 a travel agency in Shanghai settled it for its own call centre by drawing lots.

= The history

*The idea.* Jack Nilles, an engineer in California, proposed in the 1970s that offices should be broken up and joined by telephone lines, to spare people the journey and cities the traffic @nilles1975. The practice came slowly. Of all workers in the United States, 0.75% worked mainly at home in 1980 and 2.4% in 2010 @mateyka2012 @bloom2015.

*What was known.* There was no lack of studies. By 2007 Ravi Gajendran and David Harrison could put 46 of them together, with nearly 13,000 employees. People who worked at home were a little more satisfied, a little better at their work and a little less inclined to leave @gajendran2007. But hardly any of these people had been sent home by chance.

*The trial.* Ctrip, the largest travel agency in China, had 16,000 employees, a call centre in Shanghai, and a rent that rose every year. Its founder and chairman, James Liang, was at the time a doctoral student at Stanford, and with three economists there he turned the question into an experiment. The firm's #n_asked people in airfares and hotels were asked whether they would like to work at home four days in five, and #n_volunteers said yes. Of these, 249 had been with the firm for six months and had broadband and a room of their own. In a public ceremony Liang drew a ball from an urn. It said _even_: those born on an even day of the month went home on 6 December 2010, with the same computers, the same calls and the same pay, for nine months. The others stayed @bloom2015.

*Afterwards.* The firm was so pleased that it offered the choice to everyone in both departments. The article came out in 2015 and became the best-known study of its subject. Five years later a pandemic sent much of the world home without any lot. By the middle of 2023, 28% of all paid days in the United States were worked at home, about four times as many as in 2019 @barrero2023. New studies followed. In the call centres of a large American firm, those who had chosen remote jobs before the pandemic answered 12% fewer calls an hour than those at the office, and much of the gap was a matter of who had chosen them @emanuel2024. A second trial by lot in Liang's firm, with 1,612 graduates at home for two days a week, found no effect on the work and a third fewer resignations @bloom2024.

= The data

The authors published their records and their program in 2018 @bloom2018. This study reads thirteen of their files as they stand. The largest has a row for each person and week from January 2010 to August 2011: the calls answered, the minutes on the telephone, and a score of the work that is on the same scale for every kind of job. The mean of the score is 0 and its standard deviation 1 before the trial. Two further groups are in it for comparison: #n_others people of the same office who could have taken part and did not volunteer, and #n_nantong people of the firm's other call centre, in Nantong.

= The method

The lot makes the comparison fair, and the year before the trial makes it more exact, since each person can be compared with the same person earlier. For person $i$ in week $t$,

$ y_(i t) = alpha_i + gamma_t + beta ("home"_i times "trial"_t) + epsilon_(i t) $

where $alpha_i$ holds everything lasting about the person and $gamma_t$ everything about the week, such as a holiday. The effect is $beta$. Weeks of the same person are not independent, and the standard errors allow for this. Where $y$ is a logarithm, $beta$ is close to a change in per cent, and the exact change is $e^beta - 1$.

Everybody drawn for home counts as at home, whether they were there or not. This is the effect of being sent, and it is what the lot makes fair.

= The results

*Who came forward.* Those who volunteered had longer journeys, #commute_yes minutes a day against #commute_no, more often a bedroom of their own (#room_yes% against #room_no%), and less often a college education (#college_yes% against #college_no%). Nearly half of the people asked did not want to work at home at all.

*The lot was fair, and it was kept.* The two groups differ clearly in one thing: #children_home% of those drawn for home had children, and #children_office% of the others. In a dozen traits one such difference is no surprise, and together the traits do not tell the groups apart (_p_ = #p_lot). During the trial between #lowest_home% and #highest_home% of those sent home worked there in any week, and of the others nobody did (@fig-kept).

#figure(
  image("../output/kept.svg", width: 66%),
  caption: [The share of each group at home on at least one day of the week. The broken lines mark the beginning and the end of the trial.],
) <fig-kept>

*The work.* The score rose by #score_sd of a standard deviation, with an interval from #score_low to #score_high (@tbl-effect). Among the #n_phones people who take calls, those at home answered #more_calls% more. @fig-weekly shows the calls as they came: they rise and fall together until the desks are moved, and then part. For those who were really at home the gain was #there_calls%.

#figure(
  image("../output/weekly.svg", width: 66%),
  caption: [Calls answered per person and week. The broken line is the week of the move.],
) <fig-weekly>

#figure(
  kind: table,
  include "../output/effect.typ",
  caption: [What working from home did: (1) the score of the work, and the logarithms of (2) the calls answered in a week, (3) the minutes on the telephone, (4) the calls in a minute and (5) the pay of a month.],
) <tbl-effect>

*Where it came from.* Those at home spent #more_minutes% more minutes on the telephone and took #more_per_minute% more calls in each minute. The shifts were the same. The minutes came from fewer breaks and late starts, #more_a_day% more in a day, and from fewer days off sick, #more_days% more days. In interviews people said that at home the kettle is nearer and that it is quieter @bloom2015. Their pay, about half of which hangs on the calls, rose by #more_pay%.

*Three doubts.* Had the groups been drifting apart already? @fig-monthly sets them side by side month by month. In the ten months before, the differences cannot be told from nothing (_p_ = #p_before together). Did those who lost the lot sulk, so that the winners only seemed better? Against the people in Nantong, those sent home gained #nantong_home, and those kept in the office moved by #nantong_office, no more than chance would. Did the gain last? It is largest from the second month to the sixth. Later it is smaller and less certain. By then many of the weaker people had left the office, and some of those at home had grown tired of it.

#figure(
  image("../output/monthly.svg", width: 64%),
  caption: [The difference between the groups in each month, set against November 2010, with 95% intervals.],
) <fig-monthly>

*Those who stayed.* By the end of the trial #left_office% of those in the office had left the firm, and #left_home% of those at home (@fig-leaving). In the office half of the weaker half left (#weak_office%), and at home a quarter did (#weak_home%). So the office lost its weaker people faster, which makes the gain from working at home look smaller than it was. Those at home also said that they were more satisfied, and they were less exhausted (@tbl-feelings).

#figure(
  image("../output/leaving.svg", width: 60%),
  caption: [The share of each group who had left the firm, by the week of the trial.],
) <fig-leaving>

#figure(
  kind: table,
  include "../output/feelings.typ",
  caption: [The logarithms of (1) satisfaction with the work, (2) general satisfaction, (3) satisfaction with life, and (4) exhaustion. The second row is the week or so between the lot and the move.],
) <tbl-feelings>

= Out of sight

Of those at home #up_home were promoted by September 2012 and of those in the office #up_office, or #share_home% against #share_office%. Chance could do that (_p_ = #p_raised). The article goes one step further. It compares people whose work was equally good, finds that those at home were promoted less often by 9 in a hundred, and offers the saying _out of sight, out of mind_. @tbl-promoted gives both answers.

#figure(
  kind: table,
  include "../output/promoted.typ",
  caption: [The chance of being promoted: the effect of working from home, (1) as the lot gives it and (2) among people with the same score. Probit, effects at the means.],
) <tbl-promoted>

The second answer is not one that the lot makes fair. The score was measured during the trial, and working at home had already raised it. To hold it fixed is to compare a person at home with one in the office who did as well without that help, and who may well be the abler of the two (@fig-graph). If ability also leads to promotion, the person at home will seem to be passed over even where nobody passes them over. The saying may be true. These data cannot show it.

#figure(
  image("../output/graph.svg", width: 52%),
  caption: [Why the work must not be held fixed. Talent is not in the records. Among people whose work is equally good, home and talent are no longer independent.],
) <fig-graph>

= Did the choice double the gain?

When the trial ended on 14 August 2011, everyone could choose. Of the #stayers people still in the group at home, #returned asked to come back, and they were those who had done less well there. Of the #office_left in the office #joined asked to go home. By the spring of 2012 about #spring_home% of the first group and #spring_office% of the second worked at home on some day of the week. The reason most often given for coming back was loneliness.

The article then makes one of its best-known claims: that people sorted themselves so well that the gain nearly doubled, to 22%. Its files give this back exactly. The effect on the logarithm of the calls is #c_trial during the trial and #c_chosen after the choice.

It rests on very few weeks. The article counts only the weeks in which a person answered more than 20 calls. In the file, the number of calls is blank in every week of 30 calls or fewer, #n_blank weeks out of #n_calls, though its logarithm is there. The authors' program is in Stata, where a blank counts as larger than any number, so these weeks pass a test that most of them were meant to fail. After the choice, #few_office of them belong to people in the office and #few_home to people at home. Three people in the office have #three. They may have been on other duties. The mean of the calls hardly feels a week with 20 calls among weeks with 450. The mean of their logarithms does, since 20 is a long way below 450 on that scale.

#figure(
  image("../output/cuts.svg", width: 62%),
  caption: [The effect on the logarithm of the calls, by the number of calls a week must have to be counted.],
) <fig-cuts>

@fig-cuts and @tbl-cuts leave these weeks out by degrees. With the rule as it was meant, more than 20 calls, the gain is #up_trial_20% during the trial and #up_chosen_20% after the choice. Without any of the blank weeks it is #up_trial_30% and #up_chosen_30%. With every week kept and no logarithm it is #plain_trial calls a week and #plain_chosen, a difference that chance could make (_p_ = #plain_p). The score, which covers every kind of job, rises from #z_trial to #z_chosen, and that too is within chance (_p_ = #z_p).

#figure(
  kind: table,
  include "../output/cuts.typ",
  caption: [The effect on the logarithm of the calls, in weeks with more than (1) no calls, (2) 20, (3) 30 and (4) 100. Column (1) has the weeks that the article used.],
) <tbl-cuts>

So the gain lasted after the choice. That it doubled is not shown.

= The article's figures and ours

@tbl-both sets the main results side by side. The effects agree to the last digit. The errors differ by one in the third decimal where the programs count the freedom of the fixed effects differently. In one place the article prints an error of 0.001. The data give 0.013, which is also what the two stars printed beside it call for.

#figure(
  kind: table,
  table(
    columns: 3,
    align: (left, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    [Effect of working from home], [The article], [Here],
    table.hline(stroke: 0.5pt),
    [Score of the work], [0.232 (0.063)], [#c_score (#s_score)],
    [Calls, logarithm], [0.120 (0.025)], [#c_calls (#s_calls)],
    [Minutes, logarithm], [0.088 (0.027)], [#c_minutes (#s_minutes)],
    [Calls in a minute, logarithm], [0.032 (0.001)], [#c_per_minute (#s_per_minute)],
    [Pay, logarithm], [0.094 (0.032)], [#c_pay (#s_pay)],
    [Left the firm], [−0.172 (0.055)], [#c_quit (#s_quit)],
    [Promoted, at the same score], [−0.087 (0.048)], [#c_up (#s_up)],
    [Calls after the choice, all weeks], [0.220 (0.059)], [#c_chosen (#s_chosen)],
    table.hline(stroke: 0.8pt),
  ),
  caption: [The article's results and those of this study, with standard errors. From Tables II, V, VIII and IX of the article @bloom2015.],
) <tbl-both>

= Findings and limits

Sent home by lot, people at a call centre did 13% more work, mostly because they worked more of their shift, and half as many of them left the firm. The months before the trial and the call centre in Nantong bear this out. What the trial cannot show is that they were passed over for promotion, or that free choice made the gain twice as large.

The limits are plain. These were young people who took calls alone, paid in part by the call, with every minute on record. All of them had volunteered, and half of their colleagues had not. They came to the office one day in five. The trial says little of work that is done together, or of a life spent wholly at home. The authors worked with the firm, one of them was its chairman, and they said so. They also published every record and every line of their program, and without that nothing in the last sections could have been found.
