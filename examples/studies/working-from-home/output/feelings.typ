// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 5,
    align: (left, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  ", "(4)  "),
    table.hline(stroke: 0.5pt),
    "Working from home", "0.155** ", "0.072***", "0.168***", "-0.564** ",
    "", "(0.052)  ", "(0.021)  ", "(0.047)  ", "(0.168)  ",
    "Told, not yet moved", "", "", "", "-0.102   ",
    "", "", "", "", "(0.167)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "personid, surveyno", "personid, surveyno", "personid, surveyno", "year_week",
    "SEs", "cluster personid", "cluster personid", "cluster personid", "cluster personid",
    "N", "855", "855", "855", "5,109",
    "R²", "0.011 (within)", "0.018 (within)", "0.018 (within)", "0.058 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: not directly comparable with (1): (1) explains log(satisfaction), (2) explains log(general)"),
    text(size: 0.85em, "(3) note: not directly comparable with (2): (2) explains log(general), (3) explains log(life)"),
    text(size: 0.85em, "(4) note: not directly comparable with (3): (3) explains log(life), (4) explains lnexhaustion"),
    text(size: 0.85em, "(4) note: fitted on another frame than (3): 5,109 rows, against 855 in (3)"),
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
