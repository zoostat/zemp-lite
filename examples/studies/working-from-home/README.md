# Working from home at a call centre

A complete study in Zeff: the trial of 2010 in which a Chinese travel agency drew lots to decide who would work at home. It gives back the main results of the article by Bloom, Liang, Roberts and Ying (2015), and looks again at two of its conclusions.

## Run it

    zeff run scripts/1_the_lot.zeff
    zeff run scripts/2_the_work.zeff
    zeff run scripts/3_the_people.zeff
    zeff run scripts/4_the_choice.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

1. **The lot**: who volunteered, whether the two groups were alike, and who worked at home and when.
2. **The work**: the score, the calls, the minutes and the pay; the groups month by month; the comparison with Nantong.
3. **The people**: who left the firm, how they felt, and who was promoted.
4. **The choice**: what happened when everyone could choose, and which weeks the answer rests on.

## The data

Thirteen of the authors' own Stata files, unchanged, in `data/`:

| File | A row for each | What it holds |
|---|---|---|
| `summary_volunteer.dta` | person asked | who volunteered, and their traits |
| `tc_comparison.dta` | person in the trial | the traits of the two groups |
| `daysathome.dta` | week | the share of each group who worked at home |
| `performance_during_exper.dta` | person and week | calls, minutes, and the score of the work |
| `wage_new.dta` | person and month | pay |
| `satisfaction.dta`, `exhaustion.dta` | person and survey | how people felt |
| `quit_data.dta`, `attrition.dta` | person; person and week | who left, and when |
| `promotion.dta` | person in the trial | who was promoted by September 2012 |
| `selection_new.dta` | person and week | calls during the trial and after the choice |
| `switch_gohome.dta`, `switch_return.dta` | person | who changed places when they could |

In these files `personid` is the person, `expgroup` is 1 for those drawn for home and 0 for the others, and `perform1` is the score of the work in standard deviations.

Source: Nicholas Bloom, James Liang, John Roberts and Zhichun Jenny Ying (2018), Replication Data for: "Does Working from Home Work? Evidence from a Chinese Experiment", Harvard Dataverse, https://doi.org/10.7910/DVN/PZQOB1. Dedicated to the public domain by its authors (CC0 1.0). Fetched on 21 December 2026.

Cite the article when you use the data: Quarterly Journal of Economics 130(1), 165–218.

## Try this

1. In `4_the_choice.zeff`, find the three people who supply most of the weeks with few calls, and leave them out. What is the effect after the choice?
2. In `2_the_work.zeff`, estimate the effect for women and for men, and for those with a long and a short journey. Who gains?
3. In `3_the_people.zeff`, draw the causal graph without the arrow from talent to the work. Which estimate of the effect on promotion is then the right one?
4. The firm saved a desk for each person at home, and trained fewer new people. What would you need to know to turn the results into money?
