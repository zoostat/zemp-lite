# What a training course is worth

A complete study in Zeff: a course offered by lot, taken by choice, and three ways to say what it did. The data were made for the purpose, so the true answer is known: 4.5 units of output an hour.

## Run it

    zeff run scripts/1_the_offer.zeff
    zeff run scripts/2_the_tempting_answer.zeff
    zeff run scripts/3_the_effect.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

## The data

The study uses the dataset `staff`, which comes with Zeff, so this folder holds no data file. `dataset(staff)` opens it, and `zeff help staff` tells how it was made. It is synthetic and in the public domain (CC0 1.0).

## Try this

1. In `3_the_effect.zeff`, use the distance alone as the instrument. What happens to the interval, and why?
2. In `2_the_tempting_answer.zeff`, compare the ages of those who took the course and those who did not, among the employees who were not offered it. Who finds a way in?
3. The course costs as much as 3 units of output an hour. Is it worth its cost to the firm? To answer, do you need the effect of the course or that of the offer?
4. Draw an arrow from the offer to productivity in the graph. What does `instruments()` say then, and what could such an arrow be in a real firm?
