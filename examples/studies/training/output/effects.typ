// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 6,
    align: (left, right, right, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)    ", "(4)    ", "(5)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "50.499***", "51.051***", "", "", "",
    "", "(0.169)  ", "(0.272)  ", "", "", "",
    "Took the course", "5.432***", "4.318***", "4.603***  ", "4.582***  ", "3.871***",
    "", "(0.241)  ", "(0.498)  ", "(0.428)    ", "(0.423)    ", "(0.485)  ",
    "Age", "", "", "-0.00041   ", "-0.00048   ", "0.001   ",
    "", "", "", "(0.00947)  ", "(0.00946)  ", "(0.009)  ",
    "Tenure (years)", "", "", "", "", "0.805***",
    "", "", "", "", "", "(0.112)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "none", "none", "site", "site", "site",
    "Instruments", "", "offer", "offer", "offer, distance", "offer",
    "SEs", "robust", "robust", "robust", "robust", "robust",
    "N", "2,400", "2,400", "2,400", "2,400", "2,400",
    "R²", "0.175", "", "", "", "",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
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
