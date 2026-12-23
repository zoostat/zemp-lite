# The O-rings of the Challenger

A complete study in Zeff: the 23 flights before the loss of the space shuttle Challenger, what was asked of them on the evening before, and what a logistic regression says of a launch at 31 degrees Fahrenheit.

## Run it

    zeff run scripts/1_the_flights.zeff
    zeff run scripts/2_the_model.zeff
    zeff run scripts/3_the_launch.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

## The data

| File | Its source |
| --- | --- |
| `data/flights.csv` | The file `o-ring-erosion-or-blowby.data` of the dataset "Challenger USA Space Shuttle O-Ring", given by David Draper to the UCI Machine Learning Repository in 1993, doi:10.24432/C5PW2T. Licence: Creative Commons Attribution 4.0 |

What was changed: the columns were given names and another order, and the file was written with commas. No value was changed. `flight` is the order of the launches among the 23, `temperature` is that of the joints in degrees Fahrenheit, `pressure` that of the leak test in pounds per square inch, `joints` the six field joints of the two rockets, and `damaged` those whose main ring showed damage by hot gas.

## Try this

1. In `1_the_flights.zeff`, move the line between cold and mild from 65 degrees to 70. What does the exact test say now?
2. In `2_the_model.zeff`, put the square of the temperature into the model. Is it needed, and what does the curve then do at 31 degrees?
3. In `3_the_launch.zeff`, widen the band by the square root of 1.43, the spread that `2_the_model.zeff` finds. Does the picture change?
4. Which temperature would you have named, had you been asked for the lowest at which a flight has less than one chance in ten of any damage?
