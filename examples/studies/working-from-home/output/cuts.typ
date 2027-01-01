// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 5,
    align: (left, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  ", "(4)  "),
    table.hline(stroke: 0.5pt),
    "At home, during the trial", "0.125***", "0.113***", "0.102***", "0.084***",
    "", "(0.035)  ", "(0.028)  ", "(0.025)  ", "(0.021)  ",
    "At home, by choice", "0.220***", "0.146** ", "0.105** ", "0.053*  ",
    "", "(0.059)  ", "(0.044)  ", "(0.035)  ", "(0.026)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "personid, week", "personid, week", "personid, week", "personid, week",
    "SEs", "cluster personid", "cluster personid", "cluster personid", "cluster personid",
    "N", "13,278", "13,208", "13,173", "12,932",
    "R²", "0.013 (within)", "0.010 (within)", "0.007 (within)", "0.006 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(2) note: fitted on another frame than (1): 13,208 rows, against 13,278 in (1)"),
    text(size: 0.85em, "(3) note: fitted on another frame than (2): 13,173 rows, against 13,208 in (2)"),
    text(size: 0.85em, "(4) note: fitted on another frame than (3): 12,932 rows, against 13,173 in (3)"),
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
