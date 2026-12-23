// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/answers.typ": *
#import "../output/one_thing.typ": *
#import "../output/course.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

How engaged are people in their work? Nobody can read it off a dial. So a survey puts six statements to them, such as "My work matters to me", and each is answered from 1, strongly disagree, to 5, strongly agree. The mean of the six is then treated as a measurement.

Three questions should come before any use of it. Do the six answers agree well enough to be added up? Is there one thing behind them, or several? And when the firm does something, here a training course, does the number tell what changed?

= The history

*Asking people to agree.* Louis Thurstone showed in the 1920s that an attitude could be measured, at a price: judges first had to sort the statements and give each its place on the scale @thurstone1928. In 1932 Rensis Likert found that the judges could be spared. Give each answer a number, add the numbers up, and the scale does about as well @likert1932. The rows of boxes in every staff survey descend from that paper.

*One thing behind many answers.* Charles Spearman had met the same problem with school marks. In 1904 he saw that marks in quite different subjects went together, and explained it by a single ability behind them all @spearman1904. If one thing is behind several measurements, that alone settles how strongly each pair of them must be correlated, so the claim can be tested.

*How reliable is a sum?* For a test of right and wrong answers, Frederic Kuder and Marion Richardson gave a formula in 1937 @kuder1937. Louis Guttman found the general case among a family of lower bounds in 1945 @guttman1945. Lee Cronbach studied it in 1951 under the name alpha, and the name stayed @cronbach1951. It has become the figure most often reported of a scale and one of the most often misread. A high alpha says that a sum is reliable. It does not say that the parts measure one thing @sijtsma2009.

*Engagement.* The word came into business in the 1990s with the surveys of the Gallup organisation. In research it began with William Kahn, who described in 1990 how people put themselves into their work or hold back @kahn1990. Wilmar Schaufeli and his colleagues gave it a scale in 2002, with three parts: vigour, dedication and absorption @schaufeli2002. What the many surveys sold under the name have in common is less clear @schaufeli2012.

= The data

The data are `engagement` and `staff`, two of the datasets that come with Zeff. They were made and not collected, so the right answers are known. The survey was answered by #people employees of a firm of 2,400. Each was given an engagement, which is not in the file, and answered six statements that depend on it more or less closely. The fourth is "I often think of leaving", where to agree means to be less engaged. The firm also asked, before and after a training course, whether the employee would recommend it as a place to work. Half of the firm had been offered the course, drawn by lot.

About three answers in a hundred are missing, and #complete of the employees answered all six statements. A person's score is the mean of the answers given, and needs at least four.

= The method

*Reliability.* Alpha compares the variance of the sum with the variances of its $k$ parts:

$ alpha = k / (k - 1) (1 - (sum_j s_j^2) / s_"sum"^2) $

It is high when the parts vary together.

*One thing.* If a single cause lies behind the statements, the correlation of two of them is the product of their loadings on it, $r_(i j) = lambda_i lambda_j$. Six loadings must then account for fifteen correlations. They are found by least squares, and what they leave over is looked at pair by pair.

*The course.* The offer was drawn by lot, so those offered the course are compared with those not offered it. The recommendation was asked of the same people twice. The two answers are paired, and only those who changed their mind carry information about a change. McNemar's test compares the two directions @mcnemar1947. A logistic regression then takes the first answer and the engagement into account.

= The results

*The answers.* Each statement is answered over the whole of the scale, with the middle chosen most often (@fig-spread). Nothing in this picture warns of trouble. The correlations do (@fig-tiles): five of the statements go together, and the fourth runs against them all.

#figure(
  image("../output/spread.svg", width: 82%),
  caption: [How many people gave each answer to the six statements, from 1, strongly disagree, to 5, strongly agree.],
) <fig-spread>

#figure(
  image("../output/tiles.svg", width: 52%),
  caption: [The correlations of the six statements. The fourth is worded the other way round.],
) <fig-tiles>

*Reliability.* Added up as they stand, the six have an alpha of #alpha_wrong, which would sink the scale. With the fourth turned round, so that 5 becomes 1 and 1 becomes 5, alpha is #alpha_right, with a 95% interval from #alpha_low to #alpha_high. The mean correlation of two statements is #mean_r. Three such statements would reach #alpha_three: length buys reliability, and each further statement buys less of it.

*One thing.* The loadings run from #lowest to #highest. @fig-gaps sets the fifteen correlations against those that one cause would give. The largest gap is #widest, and a correlation from #complete people is uncertain by about #chance. One cause is enough. That could not have been read from alpha, which could be as high for two groups of three statements that hold together well within each group.

#figure(
  image("../output/gaps.svg", width: 48%),
  caption: [The fifteen correlations of the six statements against those that a single cause gives. On the line the two are equal.],
) <fig-gaps>

*What the scale is good for.* Of the third of the employees with the lowest scores, #third_low% would recommend the firm. Of the third with the highest, #third_high% would.

*The course and engagement.* Those offered the course score #score_more higher on the scale of 1 to 5 (_p_ = #score_p). There is no evidence that it moved engagement.

*The course and the firm's good name.* It did move the recommendation. Of all who answered twice, #to_yes went from no to yes and #to_no from yes to no ($chi^2$ = #chi2, _p_ < 0.001). @fig-waves shows where. Among those not offered the course the share went from #before_not% to #after_not%, and among those offered it from #before_offered% to #after_offered%. @tbl-recommend holds the first answer and the engagement fixed: both the offer and the course raise the odds of a yes. With the offer as an instrument, the course makes #by_course people in a hundred more willing to recommend the firm, with a 95% interval from #by_course_low to #by_course_high.

#figure(
  image("../output/waves.svg", width: 58%),
  caption: [The share who would recommend the firm, before and after the course, by whether the course was offered.],
) <fig-waves>

#figure(
  kind: table,
  include "../output/recommend.typ",
  caption: [Logistic regressions of the second answer, yes or no, to whether one would recommend the firm.],
) <tbl-recommend>

= The estimates and the truth

@tbl-truth compares the results with the numbers the data were made with. All of them are close. For the course on the scale of engagement the truth is nothing at all, and that is what the test reports.

#figure(
  kind: table,
  table(
    columns: 3,
    align: (left, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    [Quantity], [Truth], [Estimate],
    table.hline(stroke: 0.5pt),
    [Alpha of the six, the fourth turned round], [0.85], [#alpha_right],
    [Effect of the course on engagement], [0], [#score_more],
    [Course, on the log-odds of a yes], [0.80], [#by_took],
    [Yes at first, on the log-odds of a yes], [1.80], [#by_before],
    table.hline(stroke: 0.8pt),
  ),
  caption: [What the data were made with, and what was found. The second row is what the offer did to the score.],
) <tbl-truth>

= Findings and limits

Six statements made a usable scale once one of them had been turned round, and a glance at the correlations was enough to see the need. The scale measures one thing. And it did not move when the firm ran its course, although people came to speak better of the firm. A firm that had looked only at its engagement score would have called the course a failure. One that had looked only at the rise in recommendations among all who answered could not have said that the course was the reason.

Some cautions belong to any such survey. A reliable scale need not measure what its name says; that has to be shown in other ways, such as what the score predicts. The answers are ranks, and to take means of them assumes that the steps from 1 to 5 are about equal. Here the missing answers are missing by chance, while in a real firm those who feel worst about it may be the ones who do not reply. And the survey was answered by half of the firm. With real people, the first question to ask would be which half.
