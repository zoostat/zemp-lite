// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 3,
    align: (left, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "-4.440***", "-4.697***",
    "", "(0.341)  ", "(0.354)  ",
    "Recommended it before", "2.032***", "2.049***",
    "", "(0.147)  ", "(0.149)  ",
    "Engagement (1 to 5)", "1.117***", "1.155***",
    "", "(0.105)  ", "(0.107)  ",
    "Offered the course", "0.457** ", "",
    "", "(0.145)  ", "",
    "Took the course", "", "0.727***",
    "", "", "(0.147)  ",
    table.hline(stroke: 0.5pt),
    "SEs", "classical", "classical",
    "N", "1,176", "1,176",
    "R²", "0.278 (McFadden)", "0.287 (McFadden)",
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
