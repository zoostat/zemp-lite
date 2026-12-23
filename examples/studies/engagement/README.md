# Six statements about work

A complete study in Zeff: a staff survey, from the raw answers to a reliable scale, and what a training course did and did not change. The data were made for the purpose, so the right answers are known.

## Run it

    zeff run scripts/1_the_answers.zeff
    zeff run scripts/2_one_thing.zeff
    zeff run scripts/3_the_course.zeff

Each script stands alone, so they run in any order. They write the figures, the tables and the numbers that `paper/paper.typ` sets.

## The data

The study uses the datasets `engagement` and `staff`, which come with Zeff, so this folder holds no data file. The two are matched by the number of the employee. `zeff help engagement` and `zeff help staff` tell how they were made. Both are synthetic and in the public domain (CC0 1.0).

## Try this

1. In `2_one_thing.zeff`, leave out one statement at a time. Does alpha ever rise?
2. In `3_the_course.zeff`, forget to turn the fourth statement round. Which of the results change, and which do not?
3. In `3_the_course.zeff`, use only the employees who answered all six statements. How much does it matter here, and why might it matter more in a real survey?
4. Is the effect of the course on the recommendation the same at every site? Add the site to the model as a factor and see.
