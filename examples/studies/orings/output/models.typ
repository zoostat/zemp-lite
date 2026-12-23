// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 4,
    align: (left, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "15.043*  ", "5.085   ", "2.520   ",
    "", "(7.379)  ", "(3.052)  ", "(3.487)  ",
    "Temperature (°F)", "-0.232*  ", "-0.116*  ", "-0.098*  ",
    "", "(0.108)  ", "(0.047)  ", "(0.045)  ",
    "Test pressure (psi)", "", "", "0.008   ",
    "", "", "", "(0.008)  ",
    table.hline(stroke: 0.5pt),
    "SEs", "classical", "classical", "classical",
    "N", "23", "138", "138",
    "R²", "0.281 (McFadden)", "0.092 (McFadden)", "0.115 (McFadden)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2), (3) note: 16 rows with a zero weight left out of the estimate and the observation count"),
    text(size: 0.85em, "(2) note: not directly comparable with (1): (1) explains any_damage, (2) explains hurt"),
    text(size: 0.85em, "(2) note: fitted on another frame than (1): 30 rows, against 23 in (1)"),
  )
  let widest = calc.max(measure(body).width, ..notes.map(note => measure(note).width + 10pt))
  block(width: calc.min(size.width, widest), {
    set align(left)
    set block(spacing: 0.65em)
    body
    for note in notes {
      block(inset: (x: 5pt), note)
    }
  })
})
