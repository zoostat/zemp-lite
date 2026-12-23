// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/experiment.typ": *
#import "../output/scores.typ": *
#import "../output/size_numbers.typ": *
#import "../output/afterwards.typ": *

// A figure or a table goes to the top or the foot of a page, and the text runs on.
#set figure(placement: auto)

= The question

Do children learn more in a small class? Parents and teachers think so, and it is the dearest thing a school can be asked for, since a third fewer pupils in each class needs half as many teachers again. The records of ordinary schools cannot settle it. Small classes are found in rich districts, in empty villages and wherever a head teacher has gathered the children who need most help. Between 1985 and 1989 Tennessee settled it another way, by lot.

= The history

*Before.* By the late 1970s there were dozens of studies of class size and no agreement. Gene Glass and Mary Lee Smith put them together, in one of the first works of what Glass had named meta-analysis, and found that the gain was large only once a class fell well below twenty pupils @glass1979. A State that wished to act on this would have to pay for a great many teachers, on the strength of studies of mixed quality.

*The project.* In May 1985 the legislature of Tennessee paid for an experiment instead. Four universities and the State's department of education planned it, under the name of Project STAR, for Student/Teacher Achievement Ratio, and it cost about 12 million dollars @finn2007. Only a school with at least 57 children entering kindergarten could take part: enough for one class of each of three kinds. A small class had 13 to 17 pupils, a regular class 22 to 25, and the third kind was a regular class with a full-time teacher's aide. Within each school a lot decided which class a pupil entered and which class a teacher taught. In the first year 79 schools took part.

*What happened to the plan.* The pupils were to stay in their kind of class for four years. After kindergarten the regular pupils and those with an aide were mixed again by lot. About one pupil in ten moved between small and regular classes for other reasons, families came and went, and pupils who entered later were given a class by lot as they arrived @krueger2001.

*The findings.* The project's own report came in 1990, and its evaluators set out the result in the same year: small classes did better in every kind of school, and an aide helped little @word1990 @finn1990. Frederick Mosteller, the statistician, held it up as an example of what research on schools should be @mosteller1995. In 1999 the economist Alan Krueger went through the records again. He asked whether the leaks in the plan could explain the result and found that they could not: a small class was worth about four percentiles in the first year and about one more in each year after it @krueger1999. Eric Hanushek read the same data more coldly. He doubted the size of the effect, pointed to the pupils who had left and the tests that were missing, and argued that whatever gain there was came from the first year or two @hanushek1999.

*The pupils grow up.* With Diane Whitmore, Krueger followed the pupils to the end of school. More of those who had begun in small classes took a college entrance test, and the gap was widest among Black pupils @krueger2001. A group led by Raj Chetty linked the pupils to tax records. At twenty, those from small classes were more often at college. At twenty-seven their earnings could not be told apart from the others' @chetty2011.

= The data

The records of the pupils have been public since 2008 @achilles2008. From the published file, with one row for each of 11,601 pupils and 379 variables, this study takes two small tables. One has a row for each pupil. The other has a row for each pupil and grade, #n_rows in all: the school, the teacher, the kind and the size of the class, whether the pupil had free lunch, which is a sign of a poor home, and the scores in reading and mathematics of the Stanford Achievement Test.

The tests differ from grade to grade. As in the earlier studies, each score is therefore replaced by its place among the scores of the pupils in regular classes, with and without an aide, from 0 to 100. The measure is the mean of a pupil's places in reading and in mathematics.

= The method

The lot was drawn within schools, so pupils must be compared within schools. For pupil $i$ in class $c$ of school $s$,

$ "score"_(i c s) = alpha_s + beta_1 "small"_(c s) + beta_2 "aide"_(c s) + bold(x)'_i bold(gamma) + epsilon_(i c s) $

where $alpha_s$ holds everything lasting about the school, and $bold(x)_i$ the pupil's sex, race and free lunch. The lot makes these last needless for a fair answer, but they make it more exact. Pupils of one class share a teacher, a room and a year. Their scores are not independent, and the standard errors allow for this by class.

After the first year the class a pupil sits in is no longer the one drawn. A family that asks for a move may also be one that helps with reading, and then the size of the class and the score have a cause in common that nobody recorded (@fig-graph). So a second set of estimates counts the pupils in the class and uses the lot drawn on arrival as an instrument for their number. The lot owes nothing to the home, and it reaches the scores only through the class.

#figure(
  image("../output/graph.svg", width: 56%),
  caption: [What is assumed. The home is not in the records. Within a school, the lot is an instrument for the size of the class.],
) <fig-graph>

= The results

*The experiment as it was run.* In kindergarten the small classes had #size_small pupils on average, the regular classes #size_regular, and those with an aide #size_aide. The two groups hardly overlap (@fig-drift). The lot was fair. Within schools the kinds of class do not differ in the share of pupils with free lunch (_p_ = #p_free), of girls (_p_ = #p_girl) or of white and Asian pupils (_p_ = #p_white).

#figure(
  image("../output/drift.svg", width: 62%),
  caption: [Pupils by the size of the class they sat in, over the four grades. Regular classes include those with an aide.],
) <fig-drift>

*Kindergarten.* A small class raises the score by #krueger_here percentiles (@tbl-kindergarten, column 2). That is a fifth of the standard deviation among the regular pupils. The gain is not confined to the weak or to the strong: the whole curve of @fig-curves is moved. An aide in a regular class adds #aide_here, which cannot be told from nothing. To hold the pupil's own traits fixed hardly moves either figure, as one expects after a fair lot.

#figure(
  image("../output/curves.svg", width: 58%),
  caption: [The scores of kindergarten pupils in small and in regular classes. The places are counted among regular pupils.],
) <fig-curves>

#figure(
  kind: table,
  include "../output/kindergarten.typ",
  caption: [Mean percentile in reading and mathematics at the end of kindergarten. Standard errors allow for the class.],
) <tbl-kindergarten>

*The next three grades.* The gain is there in every grade: #e_k percentiles in kindergarten, #e_1 in the first grade, #e_2 in the second and #e_3 in the third (@fig-grades). It does not grow with the years in this comparison. Two things pull against each other in it: some pupils have had more years of small classes, while others have only just come.

#figure(
  image("../output/by_grade.svg", width: 58%),
  caption: [The effect of a small class on the mean percentile in each grade, with 95% intervals.],
) <fig-grades>

*One pupil fewer.* @tbl-size counts the pupils in the class, with the lot as the instrument. One pupil fewer is worth #fewer_k of a percentile in kindergarten and #fewer_1 in the first grade, so the seven fewer of a small class are worth about #seven_k in kindergarten. Ordinary least squares gives a little less, #ols_k in kindergarten.

#figure(
  kind: table,
  include "../output/size.typ",
  caption: [The effect of the number of pupils in the class, by two-stage least squares with the lot drawn on arrival as the instrument. Columns (1) to (4) are kindergarten and grades 1 to 3.],
) <tbl-size>

*Who gained most.* Over the four grades a small class raised the scores of Black pupils by #small_black percentiles and those of all others by #small_white (@tbl-who). Pupils who ever had free lunch gained #small_free and the rest #small_paid, a difference that chance could make.

#figure(
  kind: table,
  include "../output/who.typ",
  caption: [Who gained most. All four grades together, within school and grade.],
) <tbl-who>

*Ten years later.* Of all the pupils, #took_share% are known to have taken a college entrance test by the end of school. Among Black pupils, those who had drawn a small class took one more often by #took_black in a hundred, compared within the school and grade where they began. Among all others there was no difference (@fig-tests and @tbl-later). For everyone together the gain is #took_all, with an interval from #took_low to #took_high.

#figure(
  image("../output/tests_taken.svg", width: 58%),
  caption: [Pupils who took a college entrance test, by the class they drew on arrival.],
) <fig-tests>

#figure(
  kind: table,
  include "../output/later.typ",
  caption: [Taking a college entrance test, in per cent of the pupils. Within the school and grade in which a pupil began.],
) <tbl-later>

= Krueger's figures and ours

@tbl-krueger compares the kindergarten estimate with the one Krueger published. The rules for the percentiles were rebuilt here from the descriptions, and the count differs by 13 pupils in nearly 6,000. The effect and its error agree closely.

#figure(
  kind: table,
  table(
    columns: 4,
    align: (left, right, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    [], [Small class], [Standard error], [Pupils],
    table.hline(stroke: 0.5pt),
    [Krueger], [5.37], [1.25], [5,861],
    [Here], [#krueger_here], [#krueger_se], [#n_scores],
    table.hline(stroke: 0.8pt),
  ),
  caption: [The effect of a small class on the mean percentile in kindergarten, within schools. Krueger's figures are taken from the appendix of a later study @chetty2011.],
) <tbl-krueger>

The college tests are counted in another way. Krueger and Whitmore looked at the pupils who had not been held back, since those a year behind had not yet reached the test. They found that 43.7% of those from small classes and 40.0% of those from regular ones took it. Here every pupil counts, so the shares are lower and the difference is smaller.

= Findings and limits

A class of 15 and not 22 moved a young child up by about five places in a hundred. The result does not hang on a model, since the plain difference within schools says the same as every refinement of it. An aide is no substitute. The gain was largest for Black pupils, and for them something of it can still be seen when they leave school.

The limits are those of the experiment. Nobody was tested before the lot, so its fairness can be checked only on what the records hold. About half of those who began in kindergarten had left the project by the third grade, and those who left were not a random half. The later grades compare the pupils who were still there. The schools were large enough for three classes and had chosen to take part, and they are not all schools. And a gain is not yet a reason to pay for it. That needs its price, and the gain that the same money would have bought elsewhere.
