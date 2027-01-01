// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 6,
    align: (left, right, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  ", "(4)  ", "(5)  "),
    table.hline(stroke: 0.5pt),
    "Working from home", "0.232***", "0.120***", "0.088** ", "0.032*  ", "0.094** ",
    "", "(0.062)  ", "(0.025)  ", "(0.027)  ", "(0.013)  ", "(0.031)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "personid, week", "personid, week", "personid, week", "personid, week", "personid, wage_month",
    "SEs", "cluster personid", "cluster personid", "cluster personid", "cluster personid", "cluster personid",
    "N", "17,806", "9,426", "9,426", "9,426", "4,648",
    "R²", "0.005 (within)", "0.007 (within)", "0.004 (within)", "0.008 (within)", "0.007 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: not directly comparable with (1): (1) explains perform1, (2) explains logphonecall"),
    text(size: 0.85em, "(2) note: fitted on another frame than (1): 9,426 rows, against 17,806 in (1)"),
    text(size: 0.85em, "(3) note: not directly comparable with (2): (2) explains logphonecall, (3) explains logcalllength"),
    text(size: 0.85em, "(4) note: not directly comparable with (3): (3) explains logcalllength, (4) explains logcallpersec"),
    text(size: 0.85em, "(5) note: not directly comparable with (4): (4) explains logcallpersec, (5) explains loggrosswage"),
    text(size: 0.85em, "(5) note: fitted on another frame than (4): 4,648 rows, against 9,426 in (4)"),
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
