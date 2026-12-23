// a Zeff export: place it in a document with `#include`
#layout(size => {
  let body = table(
    columns: 4,
    align: (left, right, right, right,),
    stroke: none,
    table.hline(stroke: 0.8pt),
    table.header("", "(1)  ", "(2)  ", "(3)  "),
    table.hline(stroke: 0.5pt),
    "(intercept)", "131.044***", "", "",
    "", "(16.457)  ", "", "",
    "Partly Lambeth", "-3.846   ", "", "",
    "", "(19.729)  ", "", "",
    "1854", "7.665   ", "", "",
    "", "(10.576)  ", "", "",
    "Partly Lambeth:1854", "-53.237** ", "-53.237** ", "-56.995** ",
    "", "(16.137)  ", "(15.984)  ", "(17.865)  ",
    table.hline(stroke: 0.5pt),
    "Fixed effects", "none", "sub_district, year", "sub_district, year",
    "SEs", "cluster sub_district", "cluster sub_district", "cluster sub_district",
    "N", "56", "56", "56",
    "R²", "0.199", "0.283 (within)", "0.271 (within)",
    table.hline(stroke: 0.8pt),
  )
  let notes = (
    text(size: 0.85em, "* p < 0.05, ** p < 0.01, *** p < 0.001"),
    text(size: 0.85em, "(1) to (3) warning[W1002]: few clusters: 28 clusters give clustered errors little to rest on"),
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
