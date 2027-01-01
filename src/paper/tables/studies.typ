// The six tables typed in the papers of the studies (release 0.4.1, step 17b; the sixth,
// of working from home, from release 0.5, step 41), each exactly
// as its paper writes it, for the tests of the table's bar. The names its cells use come
// from the study's script, so each is given a value here and the file sets alone.

#let w4_sv = [1.0]
#let w4_la = [2.7]
#let w7_sv = [3.4]
#let w7_la = [4.1]
#let w7_rest = [5.8]
#let w14_sv = [6.5]
#let w14_la = [7.2]
#let all_sv = [8.9]
#let all_la = [9.6]
#let alpha_right = [10.3]
#let score_more = [11.0]
#let by_took = [12.7]
#let by_before = [13.4]
#let krueger_here = [14.1]
#let krueger_se = [15.8]
#let n_scores = [16.5]
#let at_31 = [17.2]
#let at_53 = [18.9]
#let any_53 = [19.6]
#let at_60 = [20.3]
#let any_60 = [21.0]
#let at_70 = [22.7]
#let any_70 = [23.4]
#let z_1 = [24.1]
#let c_1 = [25.8]
#let o_1 = [26.5]
#let z_2 = [27.2]
#let c_2 = [28.9]
#let o_2 = [29.6]
#let z_3 = [30.3]
#let c_3 = [31.0]
#let o_3 = [32.7]
#let c_score = [33.4]
#let s_score = [34.1]
#let c_calls = [35.8]
#let s_calls = [36.5]
#let c_minutes = [37.2]
#let s_minutes = [38.9]
#let c_per_minute = [39.6]
#let s_per_minute = [40.3]
#let c_pay = [41.0]
#let s_pay = [42.7]
#let c_quit = [43.4]
#let s_quit = [44.1]
#let c_up = [45.8]
#let s_up = [46.5]
#let c_chosen = [47.2]
#let s_chosen = [48.9]

// Two captions cite a source of their papers, each of which stands here as a numbered heading.
#set heading(numbering: "1.")
= A source <chetty2011>
= Another source <bloom2015>

// cholera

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

// engagement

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

// star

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

// orings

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

// two-drugs-for-sleep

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

// working-from-home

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
