// The paper of the project. Its tables, its figures and every number in its sentences that
// comes from the data are written by the scripts: run them, and the paper follows.
#import "../output/houses.typ": *
#import "../output/epidemics.typ": *
#import "../output/line.typ": *
#import "../output/compared.typ": *

= The question

Cholera came to London in 1832, in 1848 and again in 1853, and nobody could say how it spread. In the last of these epidemics John Snow put one question to the houses of south London: did it matter whose water came through the pipe? This paper tells how the question arose and what became of the answer. It then runs his figures again from the tables he printed @snow1855 @snow1856.

= The history

*What was believed.* In 1849 the authority on epidemics was William Farr, who kept the statistics of deaths at the General Register Office. His report on the epidemic of 1848 and 1849 weighed many causes together, and was much admired for a law that tied the deaths to the height of the ground above the river @eyler2001. Most physicians thought in the same way: a disease had several causes, and foul air was among them.

*Snow's idea.* Snow was a general practitioner in London, known for his work on ether and chloroform. He reasoned from the illness itself. Cholera begins in the gut and not with a fever, so its poison must be swallowed; it multiplies there, so it must leave with the evacuations of the sick; and in a town with sewers it can then return to others in their drinking water. He printed this in August 1849 in what he later called a slender pamphlet @snow1849. The argument was thought ingenious and unproved.

*The opportunity.* The proof needed two groups of people alike in everything but their water, and London had made them. In much of the south of the city rival companies had once competed street by street, and the pipes of the two that were left still ran down the same streets. In 1849 both drew from the river in London, below the mouths of sewers; both professed to filter the water, and Snow found it most impure all the same. In 1852 the Lambeth Company moved its works up the river to Thames Ditton, out of reach of the sewage. The Southwark and Vauxhall Company stayed at Battersea. When cholera returned, rich and poor houses side by side were drinking from the two sources, mostly without knowing it. Snow wrote that no experiment could have been better devised to test the matter @snow1855.

*The inquiry.* In August 1854 Snow began to walk the streets. He took the address of each death from the Register Office and asked at the house who supplied the water. In the first two sub-districts there had been 44 deaths, and 38 of them were in houses of the Southwark and Vauxhall Company. Tenants often did not know the company, since the landlord paid the rate, so he took a little water away and tested it for salt: the water from Battersea held some forty times as much. Farr saw the first results and ordered every registrar in the south of London to ask the same question from the end of August. The outbreak round the pump in Broad Street, for which Snow is best known, came in the middle of this work.

*How it was received.* Not well. The scientific committee of the Board of Health accepted that foul water had played a part, and refused the rest. Reviewers made a fair objection: the areas of the two companies differed in height, in income and in housing, and Snow had divided the deaths by all the houses of each company and not by those in the mixed streets @eyler2001. He answered in 1856 with the number of people each company supplied in every sub-district @snow1856. He died in 1858 with the question still open.

*What became of it.* In 1866 cholera struck the east of London. Farr traced it to one company's reservoir at Old Ford, where water had been let in that sewage had reached, and he became a champion of the theory he had once doubted @eyler2001. The organism had been seen in 1854 by Filippo Pacini in Florence, and Robert Koch found it again some thirty years later @tulchinsky2018. Statisticians now read the study as a model of what careful fieldwork can do that a regression alone cannot @freedman1991, and have run his two epidemics again as what is now called a difference in differences @coleman2018.

= The data

Everything here comes from five tables, copied from the book of 1855 and the article of 1856. They give the houses each company supplied and the deaths in them; the deaths of the later weeks by company; the population of each sub-district; the deaths of 1849 and 1854 in the 32 sub-districts that either company reached; and the people each company supplied there.

Snow printed the sum of every column, so the copies can be checked. All the deaths agree with him. Two populations do not: the book has 26,748 for the second part of Lambeth Church, where its total needs 26,784, and the article has 11,300 for Horsleydown, where its total needs 11,360. Each table is right where the other is wrong. The scripts mend both.

= The method

The first comparison is Snow's own: deaths for every 10,000 houses, by company. It is fair if the houses were alike, and he argued that in the mixed streets they were.

The second does not need them to be alike. @fig-graph shows the difficulty. A place may be low, poor or crowded, and that can decide both its water and its deaths. But a place keeps these things from one epidemic to the next, so each sub-district is compared with itself. For sub-district $i$ in epidemic $t$,

$ "rate"_(i t) = alpha_i + delta_t + beta ("lambeth"_i times "after"_t) + epsilon_(i t) $

where $alpha_i$ holds what is lasting in the place, $delta_t$ what was common to the epidemic, and $beta$ is the change the cleaner water made in the 16 places the Lambeth Company partly supplied, beside the 12 it did not reach. The four places that had the Lambeth Company alone are left out, since three of them had no company's water in 1849.

#figure(
  image("../output/graph.svg", width: 46%),
  caption: [Why a place is compared with itself: what is lasting in it may act on its water and on its deaths.],
) <fig-graph>

The third uses the figures of 1856: the deaths of each place against the share of its supplied people who had Lambeth water.

= The results

*The houses.* In the first seven weeks there were #sv deaths for every 10,000 houses of the Southwark and Vauxhall Company, and #la for the Lambeth Company: #ratio times as many. A test of the two proportions, with each death taken as a house of its own, gives _z_ = #z, far beyond chance. In the next seven weeks the figures were #late_sv and #late_la, or #late_ratio times as many. @fig-weeks shows that the epidemic rose and fell in both sets of houses at much the same time, and that the gap closed only as it ended.

#figure(
  image("../output/by_week.svg", width: 60%),
  caption: [Deaths from cholera for every 10,000 houses, by the company that supplied them, September and October 1854.],
) <fig-weeks>

*The two epidemics.* In 1849, when both companies drew foul water, the places they shared lost #both_1849 people in every 10,000, and the places of the Southwark and Vauxhall Company alone lost #sv_1849: hardly any difference. In 1854 the first figure fell to #both_1854 and the second rose to #sv_1854 (@fig-change). @tbl-did puts the change at #did fewer deaths in every 10,000 people, with a 95% interval from #did_low to #did_high. Counting each place by its people gives #did_weighted.

#figure(
  image("../output/change.svg", width: 60%),
  caption: [Deaths from cholera for every 10,000 people in the two epidemics. The Lambeth Company moved its works between them.],
) <fig-change>

#figure(
  kind: table,
  include "../output/two_epidemics.typ",
  caption: [The change from 1849 to 1854 where the Lambeth Company supplied some of the houses. Deaths for every 10,000 people. Column (3) counts each place by its people.],
) <tbl-did>

*The shares.* The more of a place that had Lambeth water, the fewer died (@fig-share and @tbl-share). The line starts at #none_of_it deaths in 10,000 for a place with none of it and ends at #all_of_it for a place with nothing else. Snow had reckoned 160 and 27 from the houses, by a different road.

#figure(
  image("../output/by_share.svg", width: 60%),
  caption: [Deaths in 1854 against the share of Lambeth water, for 31 sub-districts, with the line that counts each by its people.],
) <fig-share>

#figure(
  kind: table,
  include "../output/shares.typ",
  caption: [Deaths for every 10,000 people in 1854 on the share of Lambeth water. Column (2) counts each place by its people.],
) <tbl-share>

= Snow's figures and ours

@tbl-both sets each rate he printed beside the rate his own counts give. He dropped the decimals and did not round them. Seven of the nine agree. The other two are slips of his: the rest of London had 55 deaths in 10,000 houses and not 59, and the later weeks 587 for the Southwark and Vauxhall Company and not 537. The second works against him. The mortality in those weeks was a little over five times as high, where he wrote nearly five.

#figure(
  kind: table,
  table(
    columns: 4,
    align: (left, left, right, right),
    stroke: none,
    table.hline(stroke: 0.8pt),
    [Period], [Water], [Snow], [Here],
    table.hline(stroke: 0.5pt),
    [First four weeks], [Southwark and Vauxhall], [71], [#w4_sv],
    [], [Lambeth], [5], [#w4_la],
    [First seven weeks], [Southwark and Vauxhall], [315], [#w7_sv],
    [], [Lambeth], [37], [#w7_la],
    [], [Rest of London], [59], [#w7_rest],
    [Next seven weeks], [Southwark and Vauxhall], [537], [#w14_sv],
    [], [Lambeth], [115], [#w14_la],
    [Whole epidemic], [Southwark and Vauxhall], [160], [#all_sv],
    [], [Lambeth], [27], [#all_la],
    table.hline(stroke: 0.8pt),
  ),
  caption: [Deaths for every 10,000 houses, and for every 10,000 people in the last two rows.],
) <tbl-both>

= Findings and limits

Three comparisons that rest on different things give one answer. The houses compare the customers of two companies, the two epidemics compare a place with itself, and the shares compare places with more and less of the cleaner water. Water from among the sewers carried the disease. If the two sets of houses were otherwise alike, some seven in eight of the deaths in those that drank it would not have happened with the other supply.

There are limits. The objection to the houses still stands: Snow's counts cover all the streets of each company and not the mixed ones alone, so the houses compared were not all neighbours. The two epidemics give 28 places, which is few for errors clustered by place, and the intervals should be read with that in mind. The population is that of 1851 for both epidemics. In Putney, which lies far below the line of @fig-share, only 74 of 5,280 people had any company's water. And the figures show that the water mattered, not what was in it: that took thirty years more.
