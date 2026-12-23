# Two drugs for sleep

A complete study in Zeff: the ten patients with whom Student introduced the t test in 1908, the trial of 1905 from which he took them, and the pack of 3,000 cards with which he tried his theory out.

## Run it

    zeff run scripts/1_the_trial.zeff
    zeff run scripts/2_students_test.zeff
    zeff run scripts/3_what_was_compared.zeff
    zeff run scripts/4_samples_of_four.zeff

Each script stands alone, so they run in any order. They write the figures and the numbers that `paper/paper.typ` sets.

1. **The trial**: eleven patients, three drugs, and nights without one.
2. **Student's test**: his steps, today's t test, and four other ways to ask.
3. **What was compared**: the drugs under their right names, and the question of the trial itself.
4. **Samples of four**: 3,000 men dealt into 750 hands, and two curves.

## The data

| File | A row for each | What it holds |
|---|---|---|
| `kalamazoo.csv` | patient and drug | `nights`, the nights the mean rests on; `sleep`, the mean hours of sleep |
| `cards.csv` | man | `height_in`, the height in inches; `finger_cm`, the length of the left middle finger in centimetres |

`kalamazoo.csv` is the table of A. R. Cushny and A. R. Peebles (1905), The action of optical isomers: II. Hyoscines, Journal of Physiology 32, 501–510, copied from its reprint in Senn and Richardson (1994). Its differences agree with the twenty figures that Student printed.

`cards.csv` is the table of W. R. Macdonell (1902), On criminal anthropometry and the identification of criminals, Biometrika 1, 177–227, with a row written out for each of the 3,000 men. It follows the copy of the table that R carries as `crimtab`, with the heights put back into inches. Each measurement is the middle of its class: a class is an inch wide for the height and a millimetre for the finger.

Both tables were printed before 1909 and are in the public domain. Script 2 uses the dataset `sleep`, which comes with Zeff and keeps the names that Student gave the drugs.

## Try this

1. In `4_samples_of_four.zeff`, change the seed and deal again. How many hands lie beyond 1.96 this time?
2. In the same script, take the heights in place of the fingers. A few hands have four men of the same height to the inch. What becomes of their t?
3. In `3_what_was_compared.zeff`, give the one model of the last part `weights: nights`, so that a mean of nine nights counts for more than a mean of three. What changes?
4. Student could have kept the eleventh patient in his comparison of the two drugs. What would the test have said?
